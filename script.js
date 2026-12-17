const STORAGE_KEY = 'grid_tracker_data_v1';

const state = {
  data: loadData(),
  selectedDate: getDateKey(0),
  filter: 'all'
};

function getDateKey(offsetDays = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function getDayMeta(offsetDays) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return {
    key: getDateKey(offsetDays),
    weekday: offsetDays === 0 ? 'TODAY' : d.toLocaleDateString('en-US', { weekday: 'short' }).toUpperCase(),
    dayNum: d.getDate(),
    fullLabel: offsetDays === 0 ? 'Today' : d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })
  };
}

function loadData() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || {};
  } catch {
    return {};
  }
}

function ensureDay(key) {
  if (!state.data[key]) {
    state.data[key] = { tasks: [], notes: '' };
  }
  return state.data[key];
}

function saveData(msg) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state.data));
  const status = document.getElementById('saveStatus');
  if (status) status.textContent = 'SAVED';
  if (msg) showToast(msg);
}

let toastTimer;
function showToast(message) {
  const toast = document.getElementById('toast');
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 2200);
}

function renderDaysStrip() {
  const strip = document.getElementById('daysStrip');
  strip.innerHTML = '';

  for (let i = 0; i < 7; i++) {
    const meta = getDayMeta(i);
    const dayData = ensureDay(meta.key);
    const done = dayData.tasks.filter(t => t.done).length;
    const total = dayData.tasks.length;

    const btn = document.createElement('button');
    btn.className = `day-pill ${meta.key === state.selectedDate ? 'active' : ''}`;
    btn.innerHTML = `
      <span class="day-name">${meta.weekday}</span>
      <span class="day-num">${meta.dayNum}</span>
      <span class="day-count">${total ? `${done}/${total}` : '—'}</span>
    `;
    btn.addEventListener('click', () => {
      state.selectedDate = meta.key;
      renderAll();
    });
    strip.appendChild(btn);
  }
}

function renderTasks() {
  const list = document.getElementById('taskList');
  const empty = document.getElementById('emptyState');
  const dayData = ensureDay(state.selectedDate);

  const filtered = dayData.tasks.filter(t => {
    if (state.filter === 'active') return !t.done;
    if (state.filter === 'done') return t.done;
    return true;
  });

  list.innerHTML = '';
  empty.style.display = filtered.length ? 'none' : 'block';

  filtered.forEach(task => {
    const li = document.createElement('li');
    li.className = `task-item ${task.done ? 'done' : ''}`;

    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.className = 'task-check';
    checkbox.checked = task.done;
    checkbox.addEventListener('change', () => {
      task.done = checkbox.checked;
      saveData();
      renderAll();
    });

    const textSpan = document.createElement('span');
    textSpan.className = 'task-text';
    textSpan.textContent = task.text;

    const badge = document.createElement('span');
    badge.className = `priority-badge prio-${task.priority}`;
    badge.textContent = task.priority;

    const editBtn = document.createElement('button');
    editBtn.className = 'icon-btn';
    editBtn.textContent = 'Edit';
    editBtn.addEventListener('click', () => {
      const updated = prompt('Edit task:', task.text);
      if (updated !== null && updated.trim() !== '') {
        task.text = updated.trim();
        saveData('Task updated');
        renderTasks();
      }
    });

    const delBtn = document.createElement('button');
    delBtn.className = 'icon-btn del';
    delBtn.textContent = '✕';
    delBtn.addEventListener('click', () => {
      dayData.tasks = dayData.tasks.filter(t => t.id !== task.id);
      saveData('Task deleted');
      renderAll();
    });

    li.append(checkbox, textSpan, badge, editBtn, delBtn);
    list.appendChild(li);
  });
}

function renderStatsAndNotes() {
  const dayData = ensureDay(state.selectedDate);
  const done = dayData.tasks.filter(t => t.done).length;
  const total = dayData.tasks.length;
  const pct = total ? Math.round((done / total) * 100) : 0;

  let label = state.selectedDate;
  for (let i = 0; i < 7; i++) {
    const meta = getDayMeta(i);
    if (meta.key === state.selectedDate) label = meta.fullLabel;
  }

  document.getElementById('selectedDayLabel').textContent = label;
  document.getElementById('progressText').textContent = `${done} / ${total}`;
  document.getElementById('progressFill').style.width = `${pct}%`;

  const notesEl = document.getElementById('dayNotes');
  if (notesEl.value !== dayData.notes) {
    notesEl.value = dayData.notes || '';
  }
}

function renderAll() {
  renderDaysStrip();
  renderTasks();
  renderStatsAndNotes();
}

document.getElementById('taskForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const input = document.getElementById('taskInput');
  const priority = document.getElementById('prioritySelect').value;
  const text = input.value.trim();
  if (!text) return;

  ensureDay(state.selectedDate).tasks.unshift({
    id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    text,
    priority,
    done: false
  });
  input.value = '';
  saveData('Task added');
  renderAll();
});

document.getElementById('dayNotes').addEventListener('input', (e) => {
  ensureDay(state.selectedDate).notes = e.target.value;
  saveData();
});

document.getElementById('filterPills').addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-filter]');
  if (!btn) return;
  state.filter = btn.dataset.filter;
  document.querySelectorAll('#filterPills .pill').forEach(p => p.classList.remove('active'));
  btn.classList.add('active');
  renderTasks();
});

document.getElementById('exportBtn').addEventListener('click', () => {
  const blob = new Blob([JSON.stringify(state.data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `grid-tracker-backup-${getDateKey(0)}.json`;
  a.click();
  URL.revokeObjectURL(url);
  showToast('Backup downloaded');
});

document.getElementById('importInput').addEventListener('change', (e) => {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = JSON.parse(reader.result);
      if (typeof parsed === 'object' && parsed !== null) {
        state.data = parsed;
        saveData('Backup restored');
        renderAll();
      }
    } catch {
      showToast('Invalid JSON file');
    }
  };
  reader.readAsText(file);
  e.target.value = '';
});

const modal = document.getElementById('confirmModal');
document.getElementById('resetBtn').addEventListener('click', () => modal.classList.remove('hidden'));
document.getElementById('modalCancel').addEventListener('click', () => modal.classList.add('hidden'));
document.getElementById('modalConfirm').addEventListener('click', () => {
  state.data = {};
  saveData('All data cleared');
  modal.classList.add('hidden');
  renderAll();
});

renderAll();

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}