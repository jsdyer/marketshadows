import {limit, story} from './config.mjs';

const day = 86_400_000;
export function validDate(d) {
  return typeof d === 'string' && /^\d{4}-\d\d-\d\d$/.test(d) &&
    Number.isFinite(Date.parse(d)) && new Date(d).toISOString().slice(0,10) === d;
}

export function checkIndex(index) {
  const {dates, symbols} = index || {};
  if (!Array.isArray(dates) || !dates.length || !dates.every((d,i) => validDate(d) && (!i || d > dates[i-1])) ||
      !symbols || !Object.keys(symbols).length || !Object.entries(symbols).every(([k,v]) =>
        /^[a-z0-9][a-z0-9._^+$~-]*$/i.test(k) && /^[a-z0-9_-]+$/i.test(v))) {
    throw new Error('Archive index unavailable.');
  }
  return index;
}

export function checkValues(values, size) {
  if (!Array.isArray(values) || values.length !== size ||
      !values.every(v => v === null || (Number.isSafeInteger(v) && v >= 0))) {
    throw new Error('A series is incomplete or invalid. Try again.');
  }
  return values;
}

export function starterArchive(rows) {
  const dates = rows.map(r => r.date);
  const keys = Object.keys(rows[0]).filter(k => k !== 'date');
  const symbols = Object.fromEntries(keys.map(k => [k,'starter']));
  const data = Object.fromEntries(keys.map(k => [k,checkValues(rows.map(r => r[k]), dates.length)]));
  return {index: checkIndex({dates, symbols}), data};
}

export const tickerList = input => [...new Set(input.trim().toUpperCase().split(/[\s,]+/).filter(Boolean))];

export function selection({symbols, from, to, date}, index) {
  if (!symbols.length || symbols.length > limit) throw new Error('Enter 1 to ' + limit + ' ticker symbols.');
  const missing = symbols.filter(k => !Object.hasOwn(index.symbols, k));
  if (missing.length) throw new Error('No archived ticker for ' + missing.join(', ') + '. Try a suggestion below.');
  const {dates} = index;
  if (!validDate(from) || !validDate(to) || from > to) throw new Error('Choose a valid start date on or before the end date.');
  if (from < dates[0] || to > dates.at(-1)) throw new Error('Choose dates from ' + dates[0] + ' through ' + dates.at(-1) + '.');
  if (date != null && (!validDate(date) || date < from || date > to)) throw new Error('The replay day is outside the selected period.');
  return {symbols, from, to, date:date ?? to};
}

export function fromQuery(search, index) {
  const params = new URLSearchParams(search);
  return selection({
    symbols: tickerList(params.get('symbols') ?? story.symbols.join(',')),
    from: params.get('from') ?? story.from, to: params.get('to') ?? story.to, date: params.get('date')
  }, index);
}

export function queryFor({symbols, from, to}, date) {
  return '?' + new URLSearchParams({symbols:symbols.join(','), from, to, date}).toString().replaceAll('%2C',',');
}

// Preserve gaps in both the date spine and a particular series. Never carry a count forward.
export function viewRows({symbols, from, to}, dates, series) {
  const byDate = new Map(dates.map((d,i) => [d,i]));
  const rows = [];
  for (let ms = Date.parse(from); ms <= Date.parse(to); ms += day) {
    const date = new Date(ms).toISOString().slice(0,10);
    const i = byDate.get(date);
    const row = {date};
    for (const key of symbols) row[key] = i == null ? null : series[key][i];
    rows.push(row);
  }
  return rows;
}

export function ranked(symbols, row) {
  return [...symbols].sort((a,b) => (row[b] ?? -1) - (row[a] ?? -1));
}

export function summary(rows, key) {
  const values = rows.filter(r => r[key] != null);
  const start = rows[0][key], end = rows.at(-1)[key];
  return {
    seen:values.length, first:values[0]?.date, last:values.at(-1)?.date,
    change:start == null || end == null ? null : end - start,
    peak:values.reduce((peak,r) => !peak || r[key] > peak[key] ? r : peak,null)
  };
}

export function plotPath(rows, key, x, y) {
  let path = '', connect = false;
  for (const [i,row] of rows.entries()) {
    const n = row[key];
    if (n === null) { connect = false; continue; }
    path += (connect ? 'L' : 'M') + x(i) + ',' + y(n);
    if (!connect && (i === rows.length - 1 || rows[i+1][key] === null)) path += 'h0.1';
    connect = true;
  }
  return path;
}

export function dailyCsv(rows, symbols) {
  const header = ['date_utc',...symbols.map(s => s + '_users_holding')];
  return [header.join(','),...rows.map(r => [r.date, ...symbols.map(k => r[k])].join(','))].join('\r\n') + '\r\n';
}
