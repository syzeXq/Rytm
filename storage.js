'use strict';

const RhythmStore = (() => {
  const key = 'healthplan-school-v1';
  const themeKey = 'healthplan-theme';
  const allDays = [1, 2, 3, 4, 5, 6, 0];
  const legacy = [
    { id: 'legacy-0', name: 'Повноцінний сон', icon: 'moon' },
    { id: 'legacy-1', name: 'Фізична активність', icon: 'activity' },
    { id: 'legacy-2', name: 'Раціональне харчування', icon: 'leaf' },
    { id: 'legacy-3', name: 'Перерви під час навчання', icon: 'book' },
    { id: 'legacy-4', name: 'Відпочинок і спілкування', icon: 'heart' },
    { id: 'legacy-5', name: 'Особиста гігієна', icon: 'drop' },
  ];
  const fields = ['sleep', 'move', 'mood', 'note'];
  const fieldLabels = ['Сон (год)', 'Активність (хв)', 'Самопочуття (1–5)', 'Спостереження'];
  let problem = '';

  function dateKey(date = new Date()) {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  }

  function dateObject(key) {
    return new Date(`${key}T12:00:00`);
  }

  function dayOffset(key, offset) {
    const date = dateObject(key);
    date.setDate(date.getDate() + offset);
    return dateKey(date);
  }

  function validDate(key) {
    return /^\d{4}-\d{2}-\d{2}$/.test(key) && dateKey(dateObject(key)) === key;
  }

  function object(value) {
    return value !== null && typeof value === 'object' && !Array.isArray(value);
  }

  function plan(from, days = allDays) {
    return { from, to: null, days: [...days] };
  }

  function normalize(value, hasLegacyStorage) {
    if (!object(value) || (value.tracker != null && !Array.isArray(value.tracker.habits))) throw new Error('Невідомий формат даних');
    const records = object(value.records) ? value.records : {};
    const days = Object.keys(records).filter(validDate).sort();
    const habits = hasLegacyStorage ? legacy.map(item => ({ ...item, plans: [plan(days[0] ?? dateKey())], archivedOn: null })) : [];
    return { ...value, records, tracker: value.tracker ?? { habits } };
  }

  let state = normalize({}, false);

  function load() {
    try {
      const raw = localStorage.getItem(key);
      state = raw === null ? normalize({}, false) : normalize(JSON.parse(raw), true);
      problem = '';
    } catch {
      problem = 'Не вдалося прочитати збережені дані. Зміни доступні лише в цій вкладці.';
    }
    return state;
  }

  function update(change) {
    // Read the most recent copy so changes to unrelated records and fields survive across tabs.
    if (!problem) load();
    change(state);
    if (problem) return false;
    try {
      localStorage.setItem(key, JSON.stringify(state));
      return true;
    } catch {
      problem = 'Браузер не зберіг зміни. Ви можете експортувати записи в CSV.';
      return false;
    }
  }

  function currentDays(habit) {
    return habit.plans.at(-1)?.days ?? allDays;
  }

  function currentlyPlanned(habit, date) {
    const day = dateObject(date).getDay();
    return habit.plans.some(period => date >= period.from && (!period.to || date <= period.to) && period.days.includes(day));
  }

  function replacePlan(habit, date, days) {
    const tail = habit.plans.at(-1);
    if (tail && (!tail.to || tail.to >= date)) {
      if (tail.from === date) habit.plans.pop();
      else tail.to = dayOffset(date, -1);
    }
    habit.plans.push(plan(date, days));
  }

  function archiveHabit(habit, date) {
    habit.archivedOn = date;
    habit.plans.at(-1).to = date;
  }

  function restoreHabit(habit, date) {
    replacePlan(habit, date, currentDays(habit));
    habit.archivedOn = null;
  }

  function checked(record, id) {
    const oldIndex = legacy.findIndex(item => item.id === id);
    return oldIndex >= 0 ? Boolean(record?.habits?.[oldIndex]) : Boolean(record?.completed?.includes(id));
  }

  function ensureRecord(records, date) {
    if (!object(records[date])) records[date] = {};
    return records[date];
  }

  function setChecked(record, id, completed) {
    const oldIndex = legacy.findIndex(item => item.id === id);
    if (oldIndex >= 0) {
      if (!Array.isArray(record.habits)) record.habits = Array(legacy.length).fill(false);
      record.habits[oldIndex] = completed;
    } else {
      const marks = new Set(record.completed ?? []);
      if (completed) marks.add(id);
      else marks.delete(id);
      record.completed = [...marks];
    }
  }

  function habitsForDate(data, date, activeOnly = false) {
    const record = data.records[date];
    return data.tracker.habits.filter(habit => {
      if (activeOnly && habit.archivedOn) return false;
      return currentlyPlanned(habit, date) || checked(record, habit.id);
    });
  }

  function dayTotals(data, date) {
    const planned = habitsForDate(data, date);
    return { date, planned: planned.length, completed: planned.filter(habit => checked(data.records[date], habit.id)).length };
  }

  function newId() {
    return globalThis.crypto?.randomUUID?.() ?? `habit-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  }

  function makeHabit(name, icon, date, days) {
    return { id: newId(), name, icon, plans: [plan(date, days)], archivedOn: null };
  }

  function escapeCsv(value) {
    return `"${String(value ?? '').replace(/^[=+@-]/, "'$&").replaceAll('"', '""')}"`;
  }

  function exportCsv(data) {
    const habits = data.tracker.habits;
    const rows = [['Дата', ...habits.map(habit => habit.name), ...fieldLabels]];
    for (const date of Object.keys(data.records).filter(validDate).sort()) {
      const record = data.records[date];
      rows.push([date, ...habits.map(habit => checked(record, habit.id) ? 'Так' : 'Ні'), ...fields.map(field => record?.[field])]);
    }
    return '\ufeff' + rows.map(row => row.map(escapeCsv).join(';')).join('\r\n');
  }

  function readCsv(source) {
    const rows = [];
    let row = [];
    let cell = '';
    let quoted = false;
    const text = source.replace(/^\ufeff/, '');
    for (let index = 0; index < text.length; index++) {
      const char = text[index];
      if (char === '"') {
        if (quoted && text[index + 1] === '"') { cell += char; index++; }
        else quoted = !quoted;
      } else if (!quoted && (char === ';' || char === '\n' || char === '\r')) {
        row.push(cell);
        cell = '';
        if (char === ';') continue;
        if (char === '\r' && text[index + 1] === '\n') index++;
        rows.push(row);
        row = [];
      } else cell += char;
    }
    if (quoted) throw new Error('Не вдалося прочитати CSV. Перевірте формат файлу.');
    if (row.length || cell) rows.push([...row, cell]);
    const [header, ...entries] = rows;
    const fieldStart = (header?.length ?? 0) - fieldLabels.length;
    if (header?.[0] !== 'Дата' || fieldStart < 1 || !fieldLabels.every((label, index) => label === header[fieldStart + index])) {
      throw new Error('Виберіть CSV, експортований із HealthPlan або Ритму.');
    }
    const names = header.slice(1, fieldStart).map(name => name.replace(/^'(?=[=+@-])/, '').trim());
    if (names.some(name => !name || name.length > 80) || entries.some(entry => entry.length !== header.length || !validDate(entry[0]) || entry[0] > dateKey())) {
      throw new Error('CSV містить некоректну дату, назву звички або запис.');
    }
    return { names, entries, fieldStart };
  }

  function mergeCsv(data, csv) {
    if (!csv.entries.length) return;
    const first = csv.entries.map(row => row[0]).sort()[0];
    const isLegacyCsv = csv.names.length === legacy.length && legacy.every((item, index) => item.name === csv.names[index]);
    const used = new Set();
    const columns = csv.names.map((name, index) => {
      const oldHabit = isLegacyCsv ? legacy[index] : null;
      let habit = data.tracker.habits.find(item => oldHabit ? item.id === oldHabit.id : item.name === name && !used.has(item.id));
      if (!habit) {
        habit = oldHabit ? { ...oldHabit, plans: [plan(first)], archivedOn: null } : makeHabit(name, 'target', first, allDays);
        data.tracker.habits.push(habit);
      } else if (oldHabit && first < habit.plans[0].from) habit.plans[0].from = first;
      used.add(habit.id);
      return habit;
    });
    for (const [date, ...values] of csv.entries) {
      const record = ensureRecord(data.records, date);
      columns.forEach((habit, index) => {
        if (values[index] === 'Так') setChecked(record, habit.id, true);
      });
      fields.forEach((field, index) => {
        const value = values[csv.fieldStart - 1 + index];
        if ((record[field] === undefined || record[field] === '') && value) record[field] = value.replace(/^'(?=[=+@-])/, '');
      });
    }
  }

  load();
  return {
    key, themeKey, allDays, fields, dateKey, dateObject, dayOffset, validDate,
    load, update, currentDays, replacePlan, archiveHabit, restoreHabit,
    checked, ensureRecord, setChecked, habitsForDate, dayTotals, makeHabit,
    exportCsv, readCsv, mergeCsv,
    get state() { return state; },
    get problem() { return problem; },
  };
})();
