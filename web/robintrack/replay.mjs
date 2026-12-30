import {limit,names,presets,story} from './config.mjs';
import {checkIndex,checkValues,starterArchive,selection,tickerList,fromQuery,queryFor,viewRows,ranked,summary,plotPath,dailyCsv} from './model.mjs';

const $ = id => document.getElementById(id);
const fmt = value => value.toLocaleString('en-US');
const dayFormat = new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'});
const dateLabel = d => dayFormat.format(new Date(d));
const shortDate = d => dateLabel(d).split(',')[0];
const interval = (a,b) => a === b ? dateLabel(a) : (a.slice(0,4) === b.slice(0,4) ? shortDate(a) : dateLabel(a)) + ' – ' + dateLabel(b);
const label = key => names[key] || key;
const node = (tag,txt,cls) => {
  const el = document.createElement(tag);
  if (txt != null) el.textContent = txt;
  if (cls) el.className = cls;
  return el;
};
const link = (txt, href) => {
  const el = node('a',txt);
  el.href = href;
  return el;
};
const action = (txt,fn) => {
  const el = node('button',txt);
  el.type = 'button';
  el.addEventListener('click',fn);
  return el;
};
const show = (id,message) => {
  $(id).hidden = !message;
  $(id).textContent = message;
};

const load = async url => {
  const r = await fetch(url,{credentials:'same-origin',referrerPolicy:'no-referrer'});
  if (!r.ok) throw new Error('The archive could not be loaded. Please retry.');
  return r.json();
};
const chunks = new Map();
async function fetchSeries(index, key) {
  const shard = index.symbols[key];
  if (!chunks.has(shard)) {
    chunks.set(shard, load('./data/' + shard + '.json').catch(e => { chunks.delete(shard); throw e; }));
  }
  return checkValues((await chunks.get(shard))[key], index.dates.length);
}

let library, starter, menu, keys, active, rows, stats, pointer, timer, revision = 0;
let trace, maxCount, inStory, usingStarter, previousOrder, startX, endX;
const bodyRows = new Map(), barNodes = new Map();
const isWithin = (request,index) => index && request.from >= index.dates[0] && request.to <= index.dates.at(-1)
  && request.symbols.every(k => Object.hasOwn(index.symbols,k));
const isSame = (a,b) => a.from === b.from && a.to === b.to && a.symbols.join() === b.symbols.join();
const pageLink = date => queryFor(active, date);
const dateIndex = d => rows.findIndex(row => row.date === d);
const isReduced = window.matchMedia('(prefers-reduced-motion: reduce)');
const csvName = () => 'robintrack-' + active.symbols.join('-') + '-' + active.from + '-' + active.to + '.csv';

function setAddress(push = false) {
  const url = new URL(location.href);
  const params = new URLSearchParams(pageLink(rows[pointer].date));
  for (const [key,value] of params) url.searchParams.set(key,value);
  url.hash = '';
  history[push ? 'pushState' : 'replaceState'](null,'',url);
}

function controls() {
  const {dates} = menu;
  keys = Object.keys(menu.symbols).sort();
  $('coverage').textContent = fmt(keys.length) + ' historical symbols · ' + interval(dates[0], dates.at(-1)) + ' · UTC. Coverage varies by ticker.';
  for (const id of ['start','end']) {
    $(id).min = dates[0];
    $(id).max = dates.at(-1);
  }
  $('limit').textContent = '(up to ' + limit + ')';
  $('presets').replaceChildren();
  for (const example of presets) {
    if (!isWithin(example,menu) && !isWithin(example,starter?.index)) continue;
    const b = action(example.title, () => run(example,true));
    b.setAttribute('aria-pressed', String(isSame(example,active)));
    $('presets').append(b);
  }
  $('robintrack-tickers').hidden = false;
}

function fillEditor() {
  $('symbols').value = active.symbols.join(', ');
  $('start').value = active.from;
  $('end').value = active.to;
  $('matches').replaceChildren();
  show('errors','');
}

function suggestions() {
  const value = $('symbols').value.toUpperCase().trimStart();
  const bits = value.split(/[\s,]+/);
  const prefix = bits.pop();
  const existing = tickerList(bits.join(','));
  const matches = $('matches');
  matches.replaceChildren();
  show('errors','');
  if (existing.length >= limit) return;
  const results = keys.filter(k => !existing.includes(k) && k.startsWith(prefix)).slice(0,8);
  for (const key of results) {
    matches.append(action(key, () => {
      const items = existing.concat(key);
      $('symbols').value = items.join(', ') + (items.length < limit ? ', ' : '');
      $('symbols').focus();
      suggestions();
    }));
  }
}

function buildBars() {
  $('bars').replaceChildren();
  barNodes.clear();
  previousOrder = '';
  for (const [i,k] of active.symbols.entries()) {
    const li = node('li',null,'c' + i);
    const a = link('', '#evidence');
    a.append(node('b',k));
    if (names[k] && names[k] !== k) a.append(node('span',label(k)));
    a.addEventListener('click',openRow);
    const total = node('strong');
    const bar = document.createElementNS('http://www.w3.org/2000/svg','svg');
    bar.setAttribute('aria-hidden','true');
    const fill = document.createElementNS(bar.namespaceURI,'rect');
    fill.setAttribute('height','100%');
    bar.append(fill);
    li.append(a,total,bar);
    barNodes.set(k,{li,total,fill,a});
  }
}

function updateBars(row) {
  const order = ranked(active.symbols,row);
  if (previousOrder !== order.join()) {
    const focused = document.activeElement;
    const inside = $('bars').contains(focused);
    const tops = new Map([...barNodes].map(([k,o]) => [k,o.li.getBoundingClientRect().top]));
    $('bars').replaceChildren(...order.map(k => barNodes.get(k).li));
    if (inside) focused.focus({preventScroll:true});
    if (timer && previousOrder && !isReduced.matches) {
      for (const k of order) {
        const {li} = barNodes.get(k);
        const delta = tops.get(k) - li.getBoundingClientRect().top;
        if (delta) li.animate([{transform:'translateY(' + delta + 'px)'},{transform:'none'}],{duration:145});
      }
    }
    previousOrder = order.join();
  }
  for (const k of order) {
    const {li,total,fill,a} = barNodes.get(k);
    const n = row[k];
    li.classList.toggle('missing',n === null);
    total.textContent = n == null ? 'No data' : fmt(n);
    fill.setAttribute('width', (n == null ? 0 : n / maxCount * 100) + '%');
    a.href = pageLink(row.date) + '#evidence';
    a.title = 'View ' + k + ' on ' + dateLabel(row.date);
  }
  const seen = order.filter(k => row[k] != null);
  const [first,second] = seen;
  let sentence;
  if (inStory) {
    const ahead = ['CCL','NCLH','RCL'].filter(k => row[k] > row.AMZN);
    if (ahead.length === 3) sentence = 'All three are ahead. Royal Caribbean clears Amazon by ' + fmt(row.RCL-row.AMZN) + ' holders.';
    else if (ahead.length) sentence = 'Carnival is ' + fmt(row.CCL-row.AMZN) + ' holders above Amazon. The other two are still behind.';
    else sentence = 'Amazon leads Carnival by ' + fmt(row.AMZN-row.CCL) + ' holders.';
  } else if (!first) sentence = 'No counts reported on this day. Try another date.';
  else if (active.symbols.length === 1) {
    const start = rows[0][first];
    const delta = start == null ? null : row[first] - start;
    if (pointer === 0 || delta == null) sentence = 'Last observation on this UTC date.';
    else sentence = (delta === 0 ? 'No change' : fmt(Math.abs(delta)) + (delta > 0 ? ' more holders' : ' fewer holders')) + ' since ' + dateLabel(rows[0].date) + '.';
  }
  else if (!second) sentence = label(first) + ' is the only ticker with a count on this date.';
  else if (row[first] === row[second]) sentence = label(first) + ' and ' + label(second) + ' share the lead.';
  else sentence = label(first) + ' leads ' + label(second) + ' by ' + fmt(row[first]-row[second]) + ' holders.';
  $('moment').textContent = sentence;
}

function plot() {
  if (!rows) return;
  const svg = $('plot');
  const width = svg.clientWidth, height = svg.clientHeight;
  if (!width || !height) return;
  svg.setAttribute('viewBox','0 0 ' + width + ' ' + height);
  svg.replaceChildren();
  const add = (tag,attrs,txt) => {
    const el = document.createElementNS(svg.namespaceURI,tag);
    for (const [key,value] of Object.entries(attrs)) el.setAttribute(key,value);
    if (txt != null) el.textContent = txt;
    svg.append(el);
    return el;
  };
  const ceiling = Math.max(4,Math.ceil(maxCount/4)*4);
  const x0 = 13 + fmt(ceiling).length * 7.3, x1 = width - 8;
  const y0 = height - 30, y1 = 12;
  startX = x0;
  endX = x1;
  const x = i => rows.length === 1 ? (x0+x1)/2 : +(x0 + i/(rows.length-1)*(x1-x0)).toFixed(2);
  const y = n => +(y0 - (n/ceiling)*(y0-y1)).toFixed(2);
  for (let j=0;j<=4;j++) {
    const n = ceiling*j/4;
    add('line',{x1:x0,x2:x1,y1:y(n),y2:y(n),class:'grid'});
    add('text',{x:x0-8,y:y(n)+4,'text-anchor':'end'},fmt(n));
  }
  const labels = rows.length === 1 ? [0] : width>390 && rows.length>2 ? [0,Math.floor(rows.length/2),rows.length-1] : [0,rows.length-1];
  for (const [j,i] of labels.entries()) {
    add('text',{x:x(i), y:height-7, 'text-anchor':rows.length===1?'middle':j===0?'start':j===labels.length-1?'end':'middle'}, (active.from.slice(0,4) !== active.to.slice(0,4) ? shortDate(rows[i].date) + ' ’' + rows[i].date.slice(2,4) : shortDate(rows[i].date)));
  }
  for (const [i,k] of active.symbols.entries()) {
    const path = add('path',{class:'line c' + i,d:plotPath(rows,k,x,y)});
    if (inStory && k==='AMZN') path.setAttribute('stroke-dasharray','6 4');
  }
  const marker = add('line',{y1:y0,y2:y1,class:'marker'});
  const dots = active.symbols.map((key,i) => add('circle',{r:4.6,class:'c'+i}));
  trace = () => {
    const px = x(pointer);
    marker.setAttribute('x1',px);
    marker.setAttribute('x2',px);
    dots.forEach((el,i) => {
      const value = rows[pointer][active.symbols[i]];
      el.setAttribute('visibility',value == null?'hidden':'visible');
      el.setAttribute('cx',px);
      el.setAttribute('cy',y(value));
    });
    svg.setAttribute('aria-label','Daily holder counts, ' + interval(active.from,active.to) + '. ' +
      dateLabel(rows[pointer].date) + '. ' + active.symbols.map(k => k+' '+(rows[pointer][k] ?? 'missing')).join(', ') +
      '. All dates are in the table below.');
  };
  trace();
}

function milestoneButtons() {
  const box = $('milestones');
  box.replaceChildren();
  const add = (index, title) => {
    if (index < 0) return;
    const b = action(title,() => seek(index));
    b.dataset.index = String(index);
    box.append(b);
  };
  if (inStory) {
    add(rows.findIndex(r => r.CCL > r.AMZN),'Mar 20 · Carnival passes Amazon');
    add(rows.length-2,'Mar 24 · Two still behind');
  } else {
    for (const k of active.symbols.slice(0,2)) {
      if (stats[k].peak) add(dateIndex(stats[k].peak.date),k + ' peak');
    }
  }
}

function renderDay(i) {
  if (pointer != null) bodyRows.get(pointer)?.removeAttribute('aria-current');
  pointer = i;
  const row = rows[i];
  const day = dateLabel(row.date);
  $('day').textContent = day;
  $('day').dateTime = row.date;
  $('selected-day').textContent = day + ' · Robinhood holders · ' + active.symbols.map(k =>
    k + ' ' + (row[k] == null ? 'No data' : fmt(row[k]))).join(' · ');
  $('scrub').value = i;
  $('scrub').setAttribute('aria-valuetext',day);
  $('prev').disabled = i === 0;
  $('next').disabled = i === rows.length-1;
  $('play').textContent = timer ? 'Pause' : i === rows.length-1 ? 'Replay' : 'Play';
  $('play').classList.toggle('paused-button', Boolean(timer));
  $('play').disabled = rows.length === 1;
  $('row-link').textContent = 'See ' + day + ' in the table ↓';
  $('row-link').href = pageLink(row.date) + '#evidence';
  for (const b of $('milestones').children) b.setAttribute('aria-pressed',String(Number(b.dataset.index)===i));
  bodyRows.get(i)?.setAttribute('aria-current','date');
  $('feedback').textContent = '';
  $('copy-url').hidden = true;
  updateBars(row);
  trace?.();
}
function stop() { clearInterval(timer); timer = null; }
function seek(i, save=true) {
  stop();
  renderDay(Math.max(0, Math.min(i, rows.length-1)));
  if (save) setAddress();
}
function toggle() {
  if (timer) { seek(pointer); return; }
  timer = setInterval(() => {
    if (pointer + 1 >= rows.length - 1) seek(rows.length-1);
    else renderDay(pointer+1);
  },Math.max(80,Math.min(330,Math.round(14500/rows.length))));
  renderDay(pointer === rows.length-1 ? 0 : pointer);
}

function evidence() {
  const {symbols,from,to} = active;
  $('evidence-info').textContent = 'Change in holder count from ' + dateLabel(from) + ' to ' + dateLabel(to) + '. Each peak shows the first day at the highest value in this window.';
  $('stats').replaceChildren();
  for (const k of symbols) {
    const {first,last,seen,change,peak} = stats[k];
    const block = node('article');
    block.append(node('h3',k + (change == null ? '' : ' ' + (change > 0 ? '+' : '') + fmt(change))));
    if (!seen) block.append(node('p','No observations in this period.'));
    else {
      if (change === null) block.append(node('p','Missing endpoint. No change calculated.'));
      else block.append(node('p',fmt(rows[0][k])+' → '+fmt(rows.at(-1)[k])));
      block.append(node('p',seen + '/' + rows.length + ' days · ' + interval(first,last)));
      const jump = link('Peak ' + fmt(peak[k]) + ' · ' + dateLabel(peak.date),pageLink(peak.date));
      jump.addEventListener('click',e => {
        if (modifiedClick(e)) return;
        e.preventDefault();
        seek(dateIndex(peak.date));
        toStage();
      });
      block.append(jump);
    }
    const file = usingStarter ? './starter.json' : './data/' + library.symbols[k] + '.json';
    const data = link('Daily JSON',file);
    data.target = '_blank';
    data.rel = 'noopener';
    block.append(node('br'),data);
    $('stats').append(block);
  }
  $('edition').replaceChildren();
  if (usingStarter) {
    $('edition').append('This replay uses the last observation on each UTC date in six Robintrack files captured March 26, 2020. The last full date is March 25. Open the ',link('daily values','./starter.json'),' by date and ticker.');
  } else {
    $('edition').append('This replay uses the Robintrack archive', library.edition ? ' (' + library.edition + ')' : '',
      '. Match each ticker’s JSON values to the dates in the ', link('archive index','./data/index.json'), ' in order.');
  }
  bodyRows.clear();
  $('rows').replaceChildren();
  $('table-details').hidden = false;
  $('caption').textContent = 'Holders by UTC date · select a date to replay it. A dash means the count is missing.';
  const header = node('tr');
  for (const t of ['Date',...symbols]) {
    const th = node('th',t);
    th.scope='col';
    header.append(th);
  }
  $('cols').replaceChildren(header);
  if ($('table-details').open) buildTable();
}
function buildTable() {
  if (!rows || bodyRows.size) return;
  const fragment = document.createDocumentFragment();
  rows.forEach((row,i) => {
    const tr = node('tr'), th = node('th');
    th.scope='row';
    const day = link(row.date, pageLink(row.date));
    day.addEventListener('click',e => {
      if (modifiedClick(e)) return;
      e.preventDefault();
      seek(i);
      toStage();
    });
    th.append(day);
    tr.append(th);
    for (const k of active.symbols) tr.append(node('td',row[k] == null ? '—' : fmt(row[k])));
    if (i === pointer) tr.setAttribute('aria-current','date');
    fragment.append(tr);
    bodyRows.set(i,tr);
  });
  $('rows').append(fragment);
}
function modifiedClick(e) { return e.metaKey || e.ctrlKey || e.shiftKey || e.altKey; }
function openRow(e) {
  if (modifiedClick(e)) return;
  e.preventDefault();
  seek(pointer);
  $('table-details').open = true;
  buildTable();
  bodyRows.get(pointer).querySelector('a').focus({preventScroll:true});
  bodyRows.get(pointer).scrollIntoView({block:'center'});
}
function toStage() {
  $('play').focus({preventScroll:true});
  $('robintrack-race').scrollIntoView({block:'start'});
}

function render() {
  const {symbols,from,to,date} = active;
  inStory = isSame(story,active);
  $('fallback').hidden = true;
  $('interactive').hidden = false;
  $('share').hidden = false;
  $('headline').textContent = inStory ? 'Three cruise lines passed Amazon.'
    : symbols.length < 3 ? symbols.map(label).join(' vs. ') : symbols.length + ' tickers compared';
  $('liner').toggleAttribute('hidden', !inStory);
  $('deck').textContent = inStory ? 'Each had more Robinhood holders on March 25, 2020.' :
    'Historical user counts. Holding sizes are unknown.';
  $('window').textContent = interval(from,to) + ' · UTC';
  $('scrub').max = rows.length-1;
  $('scrub').disabled = rows.length===1;
  $('first').textContent = dateLabel(from);
  $('last').textContent = dateLabel(to);
  stats = Object.fromEntries(symbols.map(k => [k,summary(rows,k)]));
  maxCount = Math.max(1,...symbols.map(k => stats[k].peak?.[k] ?? 0));
  pointer = dateIndex(date);
  trace = null;
  controls();
  fillEditor();
  buildBars();
  milestoneButtons();
  evidence();
  renderDay(pointer);
  plot();
}
async function run(request, push = false) {
  const rev = ++revision;
  const lean = isWithin(request,starter?.index);
  const index = lean ? starter.index : menu;
  stop();
  if (rows) renderDay(pointer);
  $('apply').disabled = true;
  $('compare').setAttribute('aria-busy','true');
  try {
    const next = selection(request,index);
    const records = lean ? starter.data : Object.fromEntries(await Promise.all(next.symbols.map(async k =>
      [k,await fetchSeries(index,k)])));
    if (rev !== revision) return;
    const nextRows = viewRows(next,index.dates,records);
    if (push && !nextRows.some(row => next.symbols.some(k => row[k] != null))) {
      throw new Error('No observations in that window. Try the full archive.');
    }
    usingStarter = lean;
    active = next;
    rows = nextRows;
    if (library) show('notice','');
    render();
    if (push) { setAddress(true); toStage(); }
  } catch (err) {
    if (rev !== revision) return;
    if (!push) throw err;
    show('errors',err.message || 'Unable to load this comparison.');
    $('errors').scrollIntoView({block:'nearest'});
  } finally {
    if (rev === revision) {
      $('apply').disabled = false;
      $('compare').removeAttribute('aria-busy');
    }
  }
}

async function restore() {
  try {
    const request = fromQuery(location.search,menu);
    await run(request);
    if (location.hash==='#evidence') {
      $('table-details').open = true;
      buildTable();
      bodyRows.get(pointer).scrollIntoView({block:'center'});
    } else if (location.hash==='#method') $('method').open = true;
  } catch (err) {
    await run(story);
    show('notice','That comparison is unavailable. Showing the original cruise replay. ' + err.message);
  }
}

$('play').addEventListener('click',toggle);
$('prev').addEventListener('click',() => seek(pointer-1));
$('next').addEventListener('click',() => seek(pointer+1));
$('first').addEventListener('click',() => seek(0));
$('last').addEventListener('click',() => seek(rows.length-1));
$('scrub').addEventListener('input',e => seek(Number(e.target.value),false));
$('scrub').addEventListener('change',() => setAddress());
$('plot').addEventListener('click',e => {
  const x = e.clientX - $('plot').getBoundingClientRect().left;
  seek(Math.round((x - startX)/(endX-startX)*(rows.length-1)));
});
$('row-link').addEventListener('click',openRow);
$('table-details').addEventListener('toggle',() => { if ($('table-details').open) buildTable(); });
$('share').addEventListener('click',async () => {
  seek(pointer);
  const url = new URL(pageLink(rows[pointer].date),location.href).href;
  try {
    await navigator.clipboard.writeText(url);
    $('feedback').textContent = 'Copied this day, date range and tickers.';
  } catch {
    $('copy-url').hidden = false;
    $('copy-url').value = url;
    $('copy-url').select();
    $('feedback').textContent = 'Select and copy the link above.';
  }
});
$('csv').addEventListener('click',() => {
  const url = URL.createObjectURL(new Blob([dailyCsv(rows,active.symbols)],{type:'text/csv;charset=utf-8'}));
  const a = link('Download CSV',url);
  a.download = csvName();
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
});
$('symbols').addEventListener('input',suggestions);
$('reset').addEventListener('click',() => {
  $('symbols').value = '';
  $('symbols').focus();
  suggestions();
});
$('full').addEventListener('click',() => {
  $('start').value = menu.dates[0];
  $('end').value = menu.dates.at(-1);
  show('errors','');
});
$('robintrack-tickers').addEventListener('submit',e => {
  e.preventDefault();
  run({symbols:tickerList($('symbols').value),from:$('start').value,to:$('end').value},true);
});
document.addEventListener('visibilitychange',() => { if (timer && document.hidden) seek(pointer); });
new ResizeObserver(plot).observe($('plot'));
window.addEventListener('popstate',() => { if (menu) restore(); });

async function start() {
  const wider = load('./data/index.json').then(checkIndex).catch(() => null);
  starter = await load('./starter.json').then(starterArchive).catch(() => null);
  const standard = !['symbols','from','to','date'].some(k => new URLSearchParams(location.search).has(k));
  if (starter && standard) {
    menu = starter.index;
    await run(story);
  }
  library = await wider;
  menu = library || starter?.index;
  if (!menu) throw new Error('Missing archive.');
  if (!library) show('notice','The full archive is unavailable. Six historical tickers are still available for this 36-day replay.');
  if (standard && active) controls();
  else await restore();
}
start().catch(() => {
  show('notice','The replay could not load. Reload to try again. The original source and daily data are linked below.');
  $('coverage').textContent = 'No archive loaded.';
});
