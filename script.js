(() => {
  const STORAGE_KEY = 'grid_os_tracker_v2';
  const DAYS_COUNT = 7;

  const $ = (sel) => document.querySelector(sel);
  const dayStripEl = $('#dayStrip');
  const selectedDayLabel = $('#selectedDayLabel');
  const completedCountEl = $('#completedCount');
  const progressFillEl = $('#progressFill');
  const progressPercentEl = $('#progressPercent');
  const progressTrackEl = document.querySelector('.progress-track');
  const taskForm = $('#taskForm');
  const taskInput = $('#taskInput');
  const prioritySelect = $('#prioritySelect');
  const taskListEl = $('#taskList');
  const emptyStateEl = $('#emptyState');
  const dayNotesEl = $('#dayNotes');
  const saveStatusEl = $('#saveStatus');
  const exportBtn = $('#exportBtn');
  const importInput = $('#importInput');
  const clearAllBtn = $('#clearAllBtn');
  const filterBtns = document.querySelectorAll('.pill');

  // Generate 7 rolling days starting from today
  const getDays = () => {
    const names = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
    const base = new Date();
    base.setHours(0, 0, 0, 0);

    return Array.from({ length: DAYS_COUNT }, (_, i) => {
      const d = new Date(base);
      d.setDate(base.getDate() + i);
      const key = d.toISOString().slice(0, 10);
      return {
        key,
        shortName: i === 0 ? 'TODAY' : names[d.getDay()],
        label: i === 0 ? 'Today' : `${names[d.getDay()]} ${d.getDate()}`,
        dayNum: d.getDate()
      };
    });
  };

  const days = getDays();
  let activeDayKey = days[0].key;
  let activeFilter = 'all';
  let noteTimer = null;

  const loadState = () => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return JSON.parse(raw);
    } catch (_) {}

    // Starter sample data for today
    return {
      [days[0].key]: {
        tasks: [
          { id: crypto.randomUUID(), text: 'Watch 2 lectures of DSA with Python', priority: 'high', done: false },
          { id: crypto.randomUUID(), text: 'Watch 2 lectures of Digital Marketing', priority: 'high', done: false }
        ],
        notes: ''
      }
    };
  };

  let state = loadState();

  const ensureDay = (key) => {
    if (!state[key]) state[key] = { tasks: [], notes: '' };
    return state[key];
  };

  const saveState = () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  };

  const renderDayStrip = () => {
    dayStripEl.innerHTML = '';
    days.forEach((day) => {
      const data = ensureDay(day.key);
      const total = data.tasks.length;
      const done = data.tasks.filter((t) => t.done).length;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `day-card${day.key === activeDayKey ? ' active' : ''}`;
      btn.innerHTML = `
        <span class="day-name">${day.shortName}</span>
        <span class="day-num">${day.dayNum}</span>
        <span class="day-ratio${total > 0 ? ' has-tasks' : ''}">${total > 0 ? `${done}/${total}` : '—'}</span>
      `;
      btn.addEventListener('click', () => {
        activeDayKey = day.key;
        render();
      });
      dayStripEl.appendChild(btn);
    });
  };

  const renderStats = () => {
    const dayObj = days.find((d) => d.key === activeDayKey);
    const data = ensureDay(activeDayKey);
    const total = data.tasks.length;
    const done = data.tasks.filter((t) => t.done).length;
    const pct = total === 0 ? 0 : Math.round((done / total) * 100);

    selectedDayLabel.textContent = dayObj ? dayObj.label : 'Today';
    completedCountEl.textContent = `${done} / ${total}`;
    progressFillEl.style.width = `${pct}%`;
    progressPercentEl.textContent = `${pct}%`;
    progressTrackEl.setAttribute('aria-valuenow', String(pct));
  };

  const renderTasks = () => {
    const data = ensureDay(activeDayKey);
    const filtered = data.tasks.filter((t) => {
      if (activeFilter === 'active') return !t.done;
      if (activeFilter === 'done') return t.done;
      return true;
    });

    taskListEl.innerHTML = '';
    emptyStateEl.hidden = filtered.length > 0;

    filtered.forEach((task) => {
      const li = document.createElement('li');
      li.className = `task-item${task.done ? ' done' : ''}`;

      const check = document.createElement('input');
      check.type = 'checkbox';
      check.className = 'task-check';
      check.checked = task.done;
      check.addEventListener('change', () => {
        task.done = check.checked;
        saveState();
        render();
      });

      const span = document.createElement('span');
      span.className = 'task-text';
      span.textContent = task.text;

      const badge = document.createElement('span');
      badge.className = `priority-badge priority-${task.priority}`;
      badge.textContent = task.priority;

      const editBtn = document.createElement('button');
      editBtn.type = 'button';
      editBtn.className = 'task-action';
      editBtn.textContent = 'Edit';
      editBtn.addEventListener('click', () => {
        const updated = prompt('Edit task:', task.text);
        if (updated !== null && updated.trim()) {
          task.text = updated.trim();
          saveState();
          renderTasks();
        }
      });

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'task-action delete';
      delBtn.textContent = '×';
      delBtn.setAttribute('aria-label', 'Delete task');
      delBtn.addEventListener('click', () => {
        data.tasks = data.tasks.filter((t) => t.id !== task.id);
        saveState();
        render();
      });

      li.append(check, span, badge, editBtn, delBtn);
      taskListEl.appendChild(li);
    });
  };

  const renderNotes = () => {
    const data = ensureDay(activeDayKey);
    dayNotesEl.value = data.notes || '';
  };

  const render = () => {
    renderDayStrip();
    renderStats();
    renderTasks();
    renderNotes();
  };

  // Add Task
  taskForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const text = taskInput.value.trim();
    if (!text) return;

    ensureDay(activeDayKey).tasks.unshift({
      id: crypto.randomUUID(),
      text,
      priority: prioritySelect.value,
      done: false
    });
    taskInput.value = '';
    saveState();
    render();
  });

  // Filters
  filterBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      filterBtns.forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      activeFilter = btn.dataset.filter;
      renderTasks();
    });
  });

  // Debounced Notes Autosave
  dayNotesEl.addEventListener('input', () => {
    saveStatusEl.textContent = 'SAVING...';
    saveStatusEl.classList.add('saving');
    clearTimeout(noteTimer);
    noteTimer = setTimeout(() => {
      ensureDay(activeDayKey).notes = dayNotesEl.value;
      saveState();
      saveStatusEl.textContent = 'SAVED';
      saveStatusEl.classList.remove('saving');
    }, 350);
  });

  // Export JSON
  exportBtn.addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `grid-os-backup-${days[0].key}.json`;
    a.click();
    URL.revokeObjectURL(url);
  });

  // Import JSON
  importInput.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(reader.result);
        if (typeof parsed === 'object' && parsed !== null) {
          state = parsed;
          saveState();
          render();
        }
      } catch {
        alert('Invalid JSON backup file.');
      }
    };
    reader.readAsText(file);
    importInput.value = '';
  });

  // Clear All
  clearAllBtn.addEventListener('click', () => {
    if (confirm('Clear all tasks and notes across every day?')) {
      state = {};
      saveState();
      render();
    }
  });

  // Mouse spotlight glow on cards
  document.addEventListener('pointermove', (e) => {
    document.querySelectorAll('.spotlight').forEach((card) => {
      const rect = card.getBoundingClientRect();
      card.style.setProperty('--mx', `${e.clientX - rect.left}px`);
      card.style.setProperty('--my', `${e.clientY - rect.top}px`);
    });
  });

  // Register Service Worker for offline PWA use
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    });
  }

  render();
})();