'use strict';

const store = RhythmStore;
const $ = id => document.getElementById(id);
const $$ = (selector, scope = document) => [...scope.querySelectorAll(selector)];
const icons = {
  rhythm: '<path d="M3 13h4l2.5-6 3.7 11 2.6-6H21"/>',
  today: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18m-12 5 2 2 4-4"/>',
  habits: '<rect x="4" y="4" width="5" height="5" rx="1"/><rect x="15" y="4" width="5" height="5" rx="1"/><rect x="4" y="15" width="5" height="5" rx="1"/><rect x="15" y="15" width="5" height="5" rx="1"/>',
  chart: '<path d="M4 4v15a1 1 0 0 0 1 1h15M8 15v-3m5 3V8m5 7V5"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18m-9 5h.01"/>',
  target: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r=".8" fill="currentColor" stroke="none"/>',
  book: '<path d="M5 19V5a2 2 0 0 1 2-2h11a1 1 0 0 1 1 1v13H7a2 2 0 0 0 0 4h12M9 7h6m-6 4h5"/>',
  moon: '<path d="M20.8 13.3A9 9 0 0 1 10.7 3.2a9 9 0 1 0 10.1 10.1Z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  check: '<path d="m5 12 4.5 4.5L19 7"/>',
  close: '<path d="m6 6 12 12M6 18 18 6"/>',
  edit: '<path d="M12 20h8M5 16l-.8 4 4-.8L19 8.4 15.6 5 5 16Zm9-9 3.4 3.4"/>',
  archive: '<rect x="3" y="4" width="18" height="4" rx="1"/><path d="M5 8v11a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8m-9 4h4"/>',
  restore: '<path d="M5 9a7.5 7.5 0 1 1 .2 6M5 4v5h5"/>',
  chevron: '<path d="m6 9 6 6 6-6"/>',
  activity: '<path d="M3 12h4l3-7 4 14 3-7h4"/>',
  leaf: '<path d="M20 4v4c0 7-3.7 11-8.5 11A5.5 5.5 0 0 1 6 13.5C6 8.7 10 5 20 4ZM4 20l9-9"/>',
  heart: '<path d="M20.8 8.8c0 4.7-8.8 10.2-8.8 10.2S3.2 13.5 3.2 8.8A4.6 4.6 0 0 1 12 7a4.6 4.6 0 0 1 8.8 1.8Z"/>',
  drop: '<path d="M12 3.5C9.8 7 6 10.5 6 14.4a6 6 0 1 0 12 0c0-3.9-3.8-7.4-6-10.9Z"/>',
  download: '<path d="M12 4v10m-4-4 4 4 4-4M5 15v4a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-4"/>',
  upload: '<path d="M12 15V5m-4 4 4-4 4 4M5 15v4a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-4"/>',
};

const iconChoices = { target: 'Ціль', activity: 'Рух', leaf: 'Листок', book: 'Книжка', heart: 'Серце', drop: 'Крапля', moon: 'Місяць' };
const weekdays = ['Нд', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];
const fullWeekdays = ['Неділя', 'Понеділок', 'Вівторок', 'Середа', 'Четвер', 'П’ятниця', 'Субота'];
const dates = {
  full: new Intl.DateTimeFormat('uk-UA', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }),
  short: new Intl.DateTimeFormat('uk-UA', { day: 'numeric', month: 'long' }),
  numeric: new Intl.DateTimeFormat('uk-UA', { day: '2-digit', month: '2-digit' }),
};
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const systemTheme = matchMedia('(prefers-color-scheme: dark)');
const screens = ['today', 'habits', 'stats'];
let currentPage = 'today';
let today = store.dateKey();
let period = 7;
let editing = null;
let habitOpener = null;
let journalOpener = null;
let journalDate = today;
let numberFrame;
let displayedPercent = 0;
let targetPercent = 0;
let toastTimer;
let midnightTimer;

function node(tag, className, content) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (content !== undefined) element.textContent = content;
  return element;
}

function paintIcon(element, name) {
  element.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${icons[name] ?? icons.target}</svg>`;
}

function icon(name, className) {
  const element = node('span', className);
  element.dataset.icon = name;
  paintIcon(element, name);
  return element;
}

function itemCount(count, phrases) {
  const last = count % 10;
  const lastTwo = count % 100;
  return `${count} ${last === 1 && lastTwo !== 11 ? phrases[0] : last >= 2 && last <= 4 && (lastTwo < 12 || lastTwo > 14) ? phrases[1] : phrases[2]}`;
}

function formatDate(key, format = 'short') {
  const text = dates[format].format(store.dateObject(key));
  return text.charAt(0).toLocaleUpperCase('uk-UA') + text.slice(1);
}

function storageMessage() {
  const status = $('storage-warning');
  status.textContent = store.problem;
  status.hidden = !store.problem;
}

function announce(message) {
  const toast = $('toast');
  clearTimeout(toastTimer);
  toast.hidden = false;
  toast.textContent = message;
  toastTimer = setTimeout(() => { toast.hidden = true; }, 3300);
}

function changeState(change) {
  const saved = store.update(change);
  renderScreen();
  storageMessage();
  return saved;
}

function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]').content = theme === 'dark' ? '#141613' : '#f5f6f2';
  for (const button of $$('[data-theme-control]')) {
    const label = theme === 'dark' ? 'Увімкнути світлу тему' : 'Увімкнути темну тему';
    button.setAttribute('aria-label', label);
    button.title = label;
    const text = button.querySelector('.theme-label');
    if (text) text.textContent = theme === 'dark' ? 'Світла тема' : 'Темна тема';
    paintIcon(button.querySelector('[data-theme-icon]'), theme === 'dark' ? 'sun' : 'moon');
  }
  for (const button of $$('[data-choice]')) button.setAttribute('aria-pressed', String(button.dataset.choice === theme));
}

function readTheme() {
  let saved;
  try { saved = localStorage.getItem(store.themeKey); } catch {}
  return saved === 'light' || saved === 'dark' ? saved : systemTheme.matches ? 'dark' : 'light';
}

function chooseTheme(theme) {
  try { localStorage.setItem(store.themeKey, theme); } catch {}
  applyTheme(theme);
}

function navigate(focus = false) {
  const destination = location.hash.slice(1);
  const nextPage = screens.includes(destination) ? destination : 'today';
  if (nextPage !== currentPage) {
    clearTimeout(toastTimer);
    $('toast').hidden = true;
  }
  currentPage = nextPage;
  for (const screen of screens) $(screen).hidden = screen !== currentPage;
  for (const link of $$('[data-page]')) {
    if (link.dataset.page === currentPage) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  renderScreen();
  if (focus) {
    $(`${currentPage}-title`).focus({ preventScroll: true });
    scrollTo(0, 0);
  }
}

function renderScreen() {
  if (currentPage === 'today') renderToday();
  if (currentPage === 'habits') renderHabits();
  if (currentPage === 'stats') renderStats();
}

function progressNumber(percent) {
  if (targetPercent === percent && !reducedMotion.matches) return;
  targetPercent = percent;
  cancelAnimationFrame(numberFrame);
  if (reducedMotion.matches) {
    displayedPercent = percent;
    $('progress-number').textContent = percent;
    return;
  }
  const start = performance.now();
  const base = displayedPercent;
  function frame(now) {
    const portion = Math.min(1, (now - start) / 210);
    displayedPercent = Math.round(base + (percent - base) * (1 - (1 - portion) ** 3));
    $('progress-number').textContent = displayedPercent;
    if (portion < 1) numberFrame = requestAnimationFrame(frame);
  }
  numberFrame = requestAnimationFrame(frame);
}

function renderToday() {
  const date = $('current-date');
  date.dateTime = today;
  date.textContent = formatDate(today, 'full');
  const data = store.state;
  const planned = store.habitsForDate(data, today, true);
  const record = data.records[today];
  const completed = planned.filter(habit => store.checked(record, habit.id)).length;
  const list = $('today-list');
  const existing = [...list.children];
  if (existing.length !== planned.length || planned.some((habit, index) => habit.id !== existing[index].dataset.id)) {
    list.replaceChildren(...planned.map(habit => makeHabitRow(habit, 'today')));
  }
  planned.forEach((habit, index) => {
    const row = list.children[index];
    refreshRow(row, habit);
    row.querySelector('button').setAttribute('aria-pressed', String(store.checked(record, habit.id)));
  });
  $('today-add').classList.toggle('empty-daily', !planned.length);
  $('today-empty').hidden = Boolean(planned.length);
  $('today-total').textContent = itemCount(planned.length, ['звичка', 'звички', 'звичок']);
  const hasHabits = data.tracker.habits.some(habit => !habit.archivedOn);
  $('today-empty-title').textContent = hasHabits ? 'Сьогодні день без планів' : 'Тут будуть ваші звички';
  $('today-empty-text').textContent = hasHabits ? 'На цей день тижня звичок не заплановано.' : 'Додайте звичку, яку хочете зробити частиною свого дня.';
  const percent = planned.length ? Math.round(completed / planned.length * 100) : 0;
  const progress = $('daily-ring');
  progress.setAttribute('aria-valuenow', percent);
  progress.setAttribute('aria-valuetext', planned.length ? `${completed} з ${planned.length} виконано, ${percent}%` : 'На сьогодні нічого не заплановано');
  $('ring-fill').style.strokeDashoffset = 100 - percent;
  $('ring-fill').style.opacity = percent ? 1 : 0;
  progressNumber(percent);
  const complete = completed > 0 && completed === planned.length;
  const status = $('progress-status');
  status.parentElement.classList.toggle('complete', complete);
  const message = complete ? `Усе виконано · ${completed} з ${planned.length}` : planned.length ? `${completed} з ${planned.length} виконано` : 'На сьогодні нічого не заплановано';
  if (status.textContent !== message) status.textContent = message;
  const statusIcon = $('progress-status-icon');
  const statusIconName = complete ? 'check' : 'habits';
  if (statusIcon.dataset.icon !== statusIconName) {
    statusIcon.dataset.icon = statusIconName;
    paintIcon(statusIcon, statusIconName);
  }
}

function actionButton(label, name, action) {
  const button = node('button', 'icon-button');
  button.type = 'button';
  button.dataset.action = action;
  button.setAttribute('aria-label', label);
  button.title = label;
  button.append(icon(name));
  return button;
}

function makeHabitRow(habit, mode) {
  const row = node('li', 'habit-row');
  row.dataset.id = habit.id;
  const copy = node('div', 'habit-copy');
  copy.append(node('span', 'habit-name', habit.name));
  row.append(icon(habit.icon, 'habit-icon'), copy);
  if (mode === 'today') {
    const button = node('button', 'habit-check');
    button.type = 'button';
    button.dataset.action = 'check';
    button.append(icon('check', 'check-icon'));
    row.append(button);
  } else {
    const days = store.currentDays(habit);
    const schedule = days.length === 7 ? 'Щодня' : store.allDays.filter(day => days.includes(day)).map(day => weekdays[day]).join(' · ');
    copy.append(node('span', 'habit-schedule', schedule));
    const actions = node('div', 'row-actions');
    if (mode === 'archive') actions.append(actionButton(`Відновити: ${habit.name}`, 'restore', 'restore'));
    else actions.append(actionButton(`Редагувати: ${habit.name}`, 'edit', 'edit'), actionButton(`Архівувати: ${habit.name}`, 'archive', 'archive'));
    row.append(actions);
  }
  return row;
}

function refreshRow(row, habit) {
  const name = row.querySelector('.habit-name');
  if (name.textContent !== habit.name) name.textContent = habit.name;
  const mark = row.querySelector('.habit-icon');
  if (mark.dataset.icon !== habit.icon) {
    mark.dataset.icon = habit.icon;
    paintIcon(mark, habit.icon);
  }
  row.querySelector('button').setAttribute('aria-label', `Виконання: ${habit.name}`);
}

function renderHabits() {
  const habits = store.state.tracker.habits;
  const active = habits.filter(habit => !habit.archivedOn);
  const archive = habits.filter(habit => habit.archivedOn);
  const selected = document.activeElement;
  const focusedRow = selected?.closest('.habit-row')?.dataset.id;
  $('active-total').textContent = active.length;
  $('archive-total').textContent = archive.length;
  $('habits-empty').hidden = Boolean(active.length);
  $('habits-add').hidden = !active.length;
  $('archive-panel').hidden = !archive.length;
  $('active-habits').replaceChildren(...active.map(habit => makeHabitRow(habit, 'manage')));
  $('archived-habits').replaceChildren(...archive.map(habit => makeHabitRow(habit, 'archive')));
  if (focusedRow) findAction(focusedRow, selected.dataset.action)?.focus({ preventScroll: true });
}

function findAction(id, action) {
  return $$('.habit-row', $('habits')).find(row => row.dataset.id === id)?.querySelector(`[data-action="${action}"]`);
}

function percentOf(day) {
  return day.planned ? Math.round(day.completed / day.planned * 100) : 0;
}

function renderStats() {
  for (const button of $$('[data-period]')) button.setAttribute('aria-pressed', String(Number(button.dataset.period) === period));
  const days = Array.from({ length: period }, (_, index) => store.dayTotals(store.state, store.dayOffset(today, index + 1 - period)));
  const totals = days.reduce((sum, day) => ({ planned: sum.planned + day.planned, completed: sum.completed + day.completed }), { planned: 0, completed: 0 });
  $('stats-empty').hidden = Boolean(totals.planned);
  $('stats-content').hidden = !totals.planned;
  if (!totals.planned) return;
  const best = days.filter(day => day.completed).sort((a, b) => b.completed / b.planned - a.completed / a.planned || b.completed - a.completed || b.date.localeCompare(a.date))[0];
  $('stats-rate').textContent = `${percentOf(totals)}%`;
  $('stats-ratio').textContent = `${totals.completed} з ${totals.planned} виконано`;
  $('stats-best').textContent = best ? formatDate(best.date) : '—';
  $('stats-best-detail').textContent = best ? `${best.completed} з ${best.planned} виконано · ${percentOf(best)}%` : 'Ще немає відміток';
  $('chart-period').textContent = `${formatDate(days[0].date)} — ${formatDate(today)}`;
  const plot = $('chart-plot');
  plot.style.setProperty('--days', period);
  plot.classList.toggle('dense', period > 7);
  const table = node('table');
  const header = table.createTHead().insertRow();
  for (const name of ['Дата', 'Виконано', 'Частка']) {
    const cell = node('th', '', name);
    cell.scope = 'col';
    header.append(cell);
  }
  const tbody = table.createTBody();
  const bars = days.map((day, index) => {
    const value = percentOf(day);
    const description = day.planned ? `${day.completed} з ${day.planned}, ${value}%` : 'Без плану';
    const column = node('div', 'chart-day');
    column.title = `${formatDate(day.date)} · ${description}`;
    const track = node('span', 'chart-track');
    const bar = node('span', `chart-bar${!day.planned ? ' unscheduled' : !day.completed ? ' zero' : ''}`);
    bar.style.setProperty('--value', `${value}%`);
    track.append(bar);
    const label = period === 7 ? formatDate(day.date, 'numeric') : [0, 7, 14, 21, 29].includes(index) ? String(store.dateObject(day.date).getDate()) : '';
    column.append(track, node('small', '', label));
    const row = tbody.insertRow();
    row.insertCell().textContent = formatDate(day.date, 'numeric');
    row.insertCell().textContent = day.planned ? `${day.completed} з ${day.planned}` : 'Без плану';
    row.insertCell().textContent = day.planned ? `${value}%` : '—';
    return column;
  });
  plot.replaceChildren(...bars);
  $('chart-table').replaceChildren(table);
}

function focusAdd(page = currentPage) {
  const button = $$('[data-add]', $(page)).find(item => item.getClientRects().length);
  (button ?? $(`${page}-title`)).focus({ preventScroll: true });
}

function choice(type, name, value, label, iconName) {
  const wrapper = node('label');
  const input = node('input');
  input.type = type;
  input.name = name;
  input.value = value;
  input.setAttribute('aria-label', label);
  wrapper.title = label;
  wrapper.append(input, iconName ? icon(iconName) : node('span', '', weekdays[value]));
  return wrapper;
}

function setFieldError(field, error, message) {
  error.hidden = !message;
  error.textContent = message;
  if (message) field.setAttribute('aria-invalid', 'true');
  else field.removeAttribute('aria-invalid');
}

function openHabit(button, habit) {
  habitOpener = button;
  editing = habit?.id ?? null;
  $('habit-dialog-title').textContent = habit ? 'Редагувати звичку' : 'Нова звичка';
  $('habit-name').value = habit?.name ?? '';
  $$('[name="icon"]').forEach(input => { input.checked = input.value === (habit?.icon ?? 'target'); });
  const days = habit ? store.currentDays(habit) : store.allDays;
  $$('[name="day"]').forEach(input => { input.checked = days.includes(Number(input.value)); });
  setFieldError($('habit-name'), $('habit-name-error'), '');
  setFieldError($('day-choices'), $('habit-days-error'), '');
  $('habit-dialog').showModal();
}

function saveHabit(event) {
  event.preventDefault();
  refreshDate();
  const nameField = $('habit-name');
  const name = nameField.value.trim();
  const days = $$('[name="day"]:checked').map(input => Number(input.value));
  const nameError = !name ? 'Введіть назву звички.' : name.length > 80 ? 'Назва має містити не більше 80 символів.' : '';
  setFieldError(nameField, $('habit-name-error'), nameError);
  const daysError = days.length ? '' : 'Оберіть принаймні один день.';
  setFieldError($('day-choices'), $('habit-days-error'), daysError);
  if (nameError || daysError) {
    (nameError ? nameField : document.querySelector('[name="day"]')).focus();
    return;
  }
  const selectedIcon = document.querySelector('[name="icon"]:checked').value;
  const previous = editing;
  const saved = changeState(data => {
    if (!previous) data.tracker.habits.push(store.makeHabit(name, selectedIcon, today, days));
    else {
      const habit = data.tracker.habits.find(item => item.id === previous && !item.archivedOn);
      if (!habit) return;
      habit.name = name;
      habit.icon = selectedIcon;
      if (String(store.currentDays(habit)) !== String(days)) store.replacePlan(habit, today, days);
    }
  });
  $('habit-dialog').close();
  if (saved) announce(previous ? 'Зміни збережено' : 'Звичку додано');
}

function handleRows(event) {
  const button = event.target.closest('button[data-action]');
  if (!button) return;
  refreshDate();
  const id = button.closest('.habit-row').dataset.id;
  const action = button.dataset.action;
  const habit = store.state.tracker.habits.find(item => item.id === id);
  if (!habit) return;
  if (action === 'edit') { openHabit(button, habit); return; }
  if (action === 'check') {
    const mark = button.getAttribute('aria-pressed') !== 'true';
    changeState(data => {
      if (store.habitsForDate(data, today, true).some(item => item.id === id)) store.setChecked(store.ensureRecord(data.records, today), id, mark);
    });
    return;
  }
  const saved = changeState(data => {
    const item = data.tracker.habits.find(entry => entry.id === id);
    if (action === 'archive' && item && !item.archivedOn) store.archiveHabit(item, today);
    if (action === 'restore' && item?.archivedOn) store.restoreHabit(item, today);
  });
  if (action === 'archive') {
    const next = $('active-habits').querySelector('[data-action="archive"]') ?? $('archive-panel').querySelector('summary');
    next.focus({ preventScroll: true });
  } else findAction(id, 'edit')?.focus({ preventScroll: true });
  if (saved) announce(action === 'archive' ? 'Звичку переміщено в архів' : 'Звичку відновлено');
}

function openJournal(button) {
  refreshDate();
  journalOpener = button;
  journalDate = today;
  $('journal-date').max = today;
  $('journal-status').textContent = '';
  renderJournal();
  $('journal').showModal();
}

function renderJournal() {
  $('journal-date').value = journalDate;
  const record = store.state.records[journalDate];
  for (const field of store.fields) $(`journal-${field}`).value = record?.[field] ?? '';
  const habits = store.habitsForDate(store.state, journalDate);
  $('journal-habits-field').hidden = !habits.length;
  $('journal-habits').replaceChildren(...habits.map(habit => {
    const label = node('label');
    const input = node('input');
    input.type = 'checkbox';
    input.dataset.habit = habit.id;
    input.checked = store.checked(record, habit.id);
    label.append(input, node('span', '', habit.name));
    return label;
  }));
  refreshJournalExtras();
}

function refreshJournalExtras() {
  const records = store.state.records;
  $('journal-clear').disabled = !records[journalDate];
  const week = Array.from({ length: 7 }, (_, index) => records[store.dayOffset(journalDate, -index)]).filter(Boolean);
  const labels = [['sleep', 'Сон', ' год'], ['move', 'Рух', ' хв'], ['mood', 'Самопочуття', ' / 5']];
  $('journal-averages').replaceChildren(...labels.map(([field, label, unit]) => {
    const values = week.map(record => record[field]).filter(value => value != null && value !== '').map(Number).filter(Number.isFinite);
    const average = values.length ? (values.reduce((sum, value) => sum + value, 0) / values.length).toLocaleString('uk-UA', { maximumFractionDigits: 1 }) + unit : '—';
    const item = node('div');
    item.append(node('dt', '', label), node('dd', '', average));
    return item;
  }));
}

function journalStatus(saved, success = 'Запис збережено') {
  refreshJournalExtras();
  $('journal-status').textContent = saved ? success : store.problem;
}

function saveJournal(fields) {
  const values = fields.map(field => [field, $(`journal-${field}`).value]);
  const saved = changeState(data => {
    const record = store.ensureRecord(data.records, journalDate);
    for (const [field, value] of values) record[field] = value;
  });
  journalStatus(saved);
}

function exportJournal() {
  const url = URL.createObjectURL(new Blob([store.exportCsv(store.state)], { type: 'text/csv;charset=utf-8' }));
  const link = node('a');
  link.href = url;
  link.download = 'rytm-journal.csv';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function importJournal(input) {
  const file = input.files[0];
  if (!file) return;
  try {
    const csv = store.readCsv(await file.text());
    if (!csv.entries.length) { $('journal-status').textContent = 'У файлі немає записів.'; return; }
    const saved = changeState(data => store.mergeCsv(data, csv));
    renderJournal();
    journalStatus(saved, `Імпортовано ${itemCount(csv.entries.length, ['запис', 'записи', 'записів'])}.`);
  } catch (error) {
    $('journal-status').textContent = error.message || 'Не вдалося імпортувати CSV.';
  } finally {
    input.value = '';
  }
}

function refreshDate() {
  const next = store.dateKey();
  if (next !== today) {
    today = next;
    $('journal-date').max = today;
    renderScreen();
  }
  const now = new Date();
  const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  clearTimeout(midnightTimer);
  midnightTimer = setTimeout(refreshDate, midnight.getTime() - now.getTime() + 25);
}

$$('[data-icon]').forEach(element => paintIcon(element, element.dataset.icon));
$('icon-choices').append(...Object.entries(iconChoices).map(([name, label]) => choice('radio', 'icon', name, label, name)));
$('day-choices').append(...store.allDays.map(day => choice('checkbox', 'day', day, fullWeekdays[day])));
$$('[data-add]').forEach(button => button.addEventListener('click', () => openHabit(button)));
$$('[data-close]').forEach(button => button.addEventListener('click', () => button.closest('dialog').close()));
$$('[data-open-journal]').forEach(button => button.addEventListener('click', () => openJournal(button)));
$$('[data-period]').forEach(button => button.addEventListener('click', () => { period = Number(button.dataset.period); renderStats(); }));
$$('[data-theme-control]').forEach(button => button.addEventListener('click', () => chooseTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark')));
$$('[data-choice]').forEach(button => button.addEventListener('click', () => chooseTheme(button.dataset.choice)));
['today-list', 'active-habits', 'archived-habits'].forEach(id => $(id).addEventListener('click', handleRows));
document.querySelector('.skip-link').addEventListener('click', event => {
  event.preventDefault();
  $('main').focus();
});

$('habit-form').addEventListener('submit', saveHabit);
$('habit-name').addEventListener('input', () => { if ($('habit-name').value.trim().length <= 80) setFieldError($('habit-name'), $('habit-name-error'), ''); });
$('day-choices').addEventListener('change', () => { if ($$('[name="day"]:checked').length) setFieldError($('day-choices'), $('habit-days-error'), ''); });
$('habit-dialog').addEventListener('close', () => {
  const previous = habitOpener?.getClientRects().length ? habitOpener : editing ? findAction(editing, 'edit') : null;
  if (previous) previous.focus({ preventScroll: true });
  else focusAdd();
  habitOpener = null;
  editing = null;
});

$('journal').addEventListener('close', () => journalOpener?.focus({ preventScroll: true }));
$('journal-date').addEventListener('change', event => {
  const date = event.target.value;
  if (!store.validDate(date) || date > today) { event.target.value = journalDate; return; }
  journalDate = date;
  $('journal-status').textContent = '';
  renderJournal();
});
$('journal-habits').addEventListener('change', event => {
  const { habit } = event.target.dataset;
  const marked = event.target.checked;
  const saved = changeState(data => store.setChecked(store.ensureRecord(data.records, journalDate), habit, marked));
  journalStatus(saved);
});
for (const field of store.fields) {
  const input = $(`journal-${field}`);
  input.addEventListener('change', () => { if (input.reportValidity()) saveJournal([field]); });
}
$('journal-form').addEventListener('submit', event => { event.preventDefault(); saveJournal(store.fields); });
$('journal-clear').addEventListener('click', () => {
  if (!confirm(`Очистити запис за ${formatDate(journalDate)}?`)) return;
  const saved = changeState(data => { delete data.records[journalDate]; });
  renderJournal();
  journalStatus(saved, 'Запис очищено');
});
$('import-trigger').addEventListener('click', () => $('import-file').click());
$('import-file').addEventListener('change', event => importJournal(event.target));
$('export').addEventListener('click', exportJournal);

$('welcome-start').addEventListener('click', () => $('welcome').close());
$('welcome').addEventListener('close', () => {
  $(`${currentPage}-title`).focus({ preventScroll: true });
});
systemTheme.addEventListener('change', () => applyTheme(readTheme()));
reducedMotion.addEventListener('change', () => { if (reducedMotion.matches) progressNumber(targetPercent); });
window.addEventListener('hashchange', () => navigate(true));
window.addEventListener('focus', refreshDate);
document.addEventListener('visibilitychange', () => { if (!document.hidden) refreshDate(); });
window.addEventListener('storage', event => {
  if (event.key === store.themeKey || event.key === null) applyTheme(readTheme());
  if (event.key === store.key || event.key === null) {
    store.load();
    renderScreen();
    storageMessage();
    if ($('journal').open && !$('journal-form').contains(document.activeElement)) renderJournal();
  }
});

applyTheme(readTheme());
navigate();
refreshDate();
storageMessage();
$('welcome').showModal();
