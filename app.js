'use strict';

/* ---------- 상태 ---------- */
const S = { settings: null, plan: null, details: null, vocab: null, byId: {} };
const CAT_NAME = { run: '러닝', gym: '헬스', study: '공부', race: '대회·시험', life: '약속', rest: '휴식' };
const DOW = ['월', '화', '수', '목', '금', '토', '일'];
const CHECK_KEY = id => 'planing:check:' + id;
const VOCAB_KEY = id => 'planing:vocab:' + id;
const $app = document.getElementById('app');

/* ---------- 날짜 (KST 기준, 문자열 YYYY-MM-DD) ---------- */
const kstFmt = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit' });
const today = () => kstFmt.format(new Date());
const toD = s => { const [y, m, d] = s.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)); };
const toS = d => d.toISOString().slice(0, 10);
const addDays = (s, n) => { const d = toD(s); d.setUTCDate(d.getUTCDate() + n); return toS(d); };
const dowIdx = s => (toD(s).getUTCDay() + 6) % 7; // 월=0
const monday = s => addDays(s, -dowIdx(s));
const diffDays = (a, b) => Math.round((toD(b) - toD(a)) / 864e5);
const md = s => { const d = toD(s); return (d.getUTCMonth() + 1) + '/' + d.getUTCDate(); };
const longDate = s => { const d = toD(s); return `${d.getUTCFullYear()}년 ${d.getUTCMonth() + 1}월 ${d.getUTCDate()}일 (${DOW[dowIdx(s)]})`; };
const toMin = t => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };

/* ---------- 유틸 ---------- */
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const color = cat => (S.settings.colors || {})[cat] || '#999';
const won = n => Number(n).toLocaleString('ko-KR') + '원';
const pick = (arr, d) => (arr || []).find(x => x.from <= d && d <= x.to);
const itemsOf = d => (S.plan.days[d] || []).slice().sort((a, b) => (a.time ? toMin(a.time) : -1) - (b.time ? toMin(b.time) : -1));

function getCheck(id) { return localStorage.getItem(CHECK_KEY(id)) || ''; }
function cycleCheck(id) {
  const next = { '': 'done', done: 'miss', miss: '' }[getCheck(id)];
  if (next) localStorage.setItem(CHECK_KEY(id), next); else localStorage.removeItem(CHECK_KEY(id));
  return next;
}
function weekStats(mon) {
  let must = 0, done = 0;
  for (let i = 0; i < 7; i++) for (const it of S.plan.days[addDays(mon, i)] || []) {
    if (!it.must) continue; must++; if (getCheck(it.id) === 'done') done++;
  }
  return { must, done, pct: must ? Math.round(done / must * 100) : 0 };
}
function progressHTML(st, label) {
  return `<div class="section"><h2>${label}</h2><div class="progress"><div class="bar"><i style="width:${st.pct}%"></i></div>
    <span class="num">${st.done} / ${st.must} · ${st.pct}%</span></div></div>`;
}

/* ---------- 항목 렌더 ---------- */
function checkMark(state) { return state === 'done' ? '✓' : state === 'miss' ? '✗' : ''; }
function timeText(it) { return it.time ? it.time + (it.end ? '–' + it.end : '') : '종일'; }
function itemHTML(it, opts = {}) {
  const st = getCheck(it.id);
  const cls = ['item', it.tentative ? 'tentative' : '', it.must && st === 'done' ? 'done' : ''].join(' ');
  const check = it.must
    ? `<button type="button" class="check" data-check="${esc(it.id)}" data-state="${st}" aria-label="체크: ${esc(it.title)} (${st === 'done' ? '성공' : st === 'miss' ? '못함' : '안 함'})"><span>${checkMark(st)}</span></button>`
    : '<span class="nocheck"></span>';
  return `<div class="${cls}" data-item="${esc(it.id)}">
    <span class="stripe" style="background:${color(it.cat)}"></span>${check}
    <button type="button" class="body" data-open="${esc(it.id)}">
      <span class="time">${opts.date ? md(opts.date) + ' ' : ''}${timeText(it)}</span>
      <span class="title">${esc(it.title)}${it.tentative ? '<span class="tag">(미정)</span>' : ''}</span>
      <span class="chev" aria-hidden="true">›</span>
    </button></div>`;
}
function listHTML(items) {
  return items.length ? `<div class="list">${items.map(it => itemHTML(it)).join('')}</div>` : '<div class="empty">잡힌 일정 없음</div>';
}

/* ---------- 헤더 디데이 ---------- */
function renderDday() {
  const t = today();
  const up = (S.settings.dday || []).filter(d => d.date >= t).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 3);
  document.getElementById('dday').innerHTML = up.map(d => {
    const n = diffDays(t, d.date);
    return `<div class="d"><span class="n">${esc(d.name)}</span><span class="v">${n === 0 ? 'D-DAY' : 'D-' + n}</span>${d.tentative ? '<span class="t">(예정)</span>' : ''}</div>`;
  }).join('') || '<div class="d"><span class="n">남은 디데이 없음</span></div>';
}

/* ---------- 화면: 오늘 ---------- */
function viewToday() {
  const t = today();
  const sl = pick(S.settings.sleep, t);
  const bd = pick(S.settings.budget, t);
  const facts = [];
  if (sl) facts.push(`<div class="fact"><div class="k">기상 목표</div><div class="v">${esc(sl.wake)}</div></div>
    <div class="fact"><div class="k">취침(눕기) 목표</div><div class="v">${esc(sl.bed)}</div><div class="s">${esc(sl.note || '')}</div></div>`);
  if (bd) facts.push(`<div class="fact"><div class="k">오늘 지출 한도</div><div class="v">${won(bd.daily)}</div></div>
    <div class="fact"><div class="k">이번 주 지출 한도</div><div class="v">${won(bd.weekly)}</div><div class="s">${md(bd.from)}~${md(bd.to)} 기준</div></div>`);
  const tom = itemsOf(addDays(t, 1));
  return `<h1 class="page-title">${longDate(t)}</h1>
    <p class="page-sub">오늘 꼭 할 것 ${itemsOf(t).filter(i => i.must).length}개</p>
    <div class="section"><h2>오늘 할 일</h2>${listHTML(itemsOf(t))}</div>
    ${facts.length ? `<div class="facts">${facts.join('')}</div>` : ''}
    ${progressHTML(weekStats(monday(t)), '이번 주 달성률 (꼭 할 것 기준)')}
    <div class="section"><h2>내일 · ${longDate(addDays(t, 1))}</h2>${listHTML(tom)}</div>`;
}

/* ---------- 화면: 주간 ---------- */
const H0 = 6, H1 = 24;
function layoutDay(items) {
  const ev = items.filter(i => i.time).map(i => {
    let s = Math.max(toMin(i.time), H0 * 60), e = i.end ? toMin(i.end) : s + 60;
    if (e <= s) e = s + 60; e = Math.min(e, H1 * 60);
    return { it: i, s, e: Math.max(e, s + 30) };
  }).sort((a, b) => a.s - b.s || b.e - a.e);
  // 겹치는 묶음별로 칸 나누기
  let group = [], gEnd = -1;
  const flush = () => { const n = Math.max(...group.map(g => g.lane)) + 1; group.forEach(g => g.n = n); group = []; };
  for (const x of ev) {
    if (group.length && x.s >= gEnd) { flush(); gEnd = -1; }
    const used = new Set(group.filter(g => g.e > x.s).map(g => g.lane));
    let l = 0; while (used.has(l)) l++;
    x.lane = l; group.push(x); gEnd = Math.max(gEnd, x.e);
  }
  if (group.length) flush();
  return ev;
}
function viewWeek(mon) {
  const t = today();
  mon = monday(mon || t);
  const days = [...Array(7)].map((_, i) => addDays(mon, i));
  const hourPx = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--hour')) || 52;
  let head = '<div class="hd"></div>', all = '<div class="lbl">종일</div>', cols = '';
  let hours = '<div class="hours">';
  for (let h = H0 + 1; h < H1; h++) hours += `<span style="top:${(h - H0) * hourPx}px">${h}</span>`;
  hours += '</div>';
  for (const d of days) {
    const items = itemsOf(d), isT = d === t;
    head += `<div class="hd${isT ? ' today' : ''}">${DOW[dowIdx(d)]}<b>${toD(d).getUTCDate()}</b></div>`;
    all += `<div class="allday">${items.filter(i => !i.time).map(i => chipHTML(i)).join('')}</div>`;
    cols += `<div class="col${isT ? ' today' : ''}">` + layoutDay(items).map(x => {
      const st = x.it.must ? getCheck(x.it.id) : '';
      const top = (x.s - H0 * 60) / 60 * hourPx, h = Math.max((x.e - x.s) / 60 * hourPx - 2, 22);
      return `<button type="button" class="blk${x.it.tentative ? ' tentative' : ''}${st === 'done' ? ' done' : ''}" data-open="${esc(x.it.id)}"
        style="--c:${color(x.it.cat)};top:${top}px;height:${h}px;left:calc(${x.lane / x.n * 100}% + 2px);width:calc(${100 / x.n}% - 4px)">
        <div class="bn">${x.it.must ? `<span class="mark">${checkMark(st) || '□'}</span>` : ''}${esc(x.it.title)}${x.it.tentative ? ' (미정)' : ''}</div>
        <div class="bt">${timeText(x.it)}</div></button>`;
    }).join('') + '</div>';
  }
  const range = `${longDate(days[0]).replace(/ \(.\)/, '')} – ${md(days[6])}`;
  const fixed = (S.settings.weekly_fixed || []).map(f => `${esc(f.title)} ${({ mon: '월', tue: '화', wed: '수', thu: '목', fri: '금', sat: '토', sun: '일' })[f.dow] || ''} ${esc(f.time || '')}`).join(' · ');
  return `<div class="toolbar"><h1>${range}</h1>
      <button type="button" class="btn" data-go="#/week/${addDays(mon, -7)}" aria-label="이전 주">‹</button>
      <button type="button" class="btn" data-go="#/week/${monday(t)}">이번 주</button>
      <button type="button" class="btn" data-go="#/week/${addDays(mon, 7)}" aria-label="다음 주">›</button></div>
    ${progressHTML(weekStats(mon), '이 주 달성률 (꼭 할 것 기준)')}
    <div class="week-wrap"><div class="week">${head}${all}${hours}${cols}</div></div>
    <div class="legend">${legendHTML()}<span>□ 꼭 할 것</span></div>
    ${fixed ? `<p class="muted" style="font-size:13px;margin-top:8px">매주 고정: ${fixed}</p>` : ''}`;
}
function chipHTML(it) {
  const st = it.must ? getCheck(it.id) : '';
  return `<button type="button" class="chip${it.tentative ? ' tentative' : ''}" style="--c:${color(it.cat)}" data-open="${esc(it.id)}">${it.must ? `<span class="mark">${checkMark(st) || '□'}</span>` : ''}${esc(it.title)}${it.tentative ? ' (미정)' : ''}</button>`;
}
function legendHTML() {
  return Object.keys(S.settings.colors || {}).map(c => `<span><i style="background:${color(c)}"></i>${CAT_NAME[c] || c}</span>`).join('');
}

/* ---------- 화면: 월 ---------- */
function viewMonth(ym, sel) {
  const t = today();
  ym = ym || t.slice(0, 7);
  const first = ym + '-01';
  const start = monday(first);
  const [y, m] = ym.split('-').map(Number);
  const prev = m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`;
  const next = m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, '0')}`;
  sel = sel || (t.startsWith(ym) ? t : first);
  let cells = DOW.map(d => `<div class="dow">${d}</div>`).join('');
  const weeks = Math.ceil((diffDays(start, first) + new Date(Date.UTC(y, m, 0)).getUTCDate()) / 7);
  for (let i = 0; i < weeks * 7; i++) {
    const d = addDays(start, i), items = itemsOf(d);
    const cats = [...new Set(items.map(x => x.cat))];
    const tops = items.filter(x => x.must).concat(items.filter(x => !x.must)).slice(0, 2);
    cells += `<button type="button" class="cell${d.startsWith(ym) ? '' : ' out'}${d === t ? ' today' : ''}${d === sel ? ' sel' : ''}" data-go="#/month/${ym}/${d}" aria-label="${longDate(d)} 일정 ${items.length}개">
      <span class="num">${toD(d).getUTCDate()}</span>
      <span class="dots">${cats.map(c => `<i style="background:${color(c)}"></i>`).join('')}</span>
      ${tops.map(x => `<span class="mt">${esc(x.title)}</span>`).join('')}</button>`;
  }
  return `<div class="toolbar"><h1>${y}년 ${m}월</h1>
      <button type="button" class="btn" data-go="#/month/${prev}" aria-label="이전 달">‹</button>
      <button type="button" class="btn" data-go="#/month/${t.slice(0, 7)}">이번 달</button>
      <button type="button" class="btn" data-go="#/month/${next}" aria-label="다음 달">›</button></div>
    <div class="month">${cells}</div>
    <div class="legend">${legendHTML()}</div>
    <div class="section" style="margin-top:28px" id="daylist"><h2>${longDate(sel)}</h2>${listHTML(itemsOf(sel))}</div>`;
}

/* ---------- 화면: 로드맵 ---------- */
function viewRoadmap() {
  const t = today();
  const r = S.settings.range;
  const from = r.from.slice(0, 7) + '-01';
  const endD = toD(r.to); const to = toS(new Date(Date.UTC(endD.getUTCFullYear(), endD.getUTCMonth() + 1, 1)));
  const total = diffDays(from, to);
  const pos = d => (Math.min(Math.max(diffDays(from, d), 0), total) / total * 100);
  let months = '';
  for (let d = from; d < to; ) {
    const n = toD(d); months += `<span style="left:${pos(d)}%">${n.getUTCMonth() + 1}월</span>`;
    d = toS(new Date(Date.UTC(n.getUTCFullYear(), n.getUTCMonth() + 1, 1)));
  }
  const blocks = (S.settings.blocks || []).map(b => `<div class="bk" style="--c:${color(b.cat)};left:calc(${pos(b.from)}% + 1px);width:calc(${pos(addDays(b.to, 1)) - pos(b.from)}% - 2px)" title="${esc(b.summary || '')}">
      <b>${esc(b.name)}</b><span>${esc(b.summary || '')}</span></div>`).join('');
  // 대회·시험: dday + plan의 race 항목 (이름 기준 중복 제거)
  const evs = []; const seen = new Set();
  for (const d of S.settings.dday || []) { evs.push({ date: d.date, name: d.name, cat: d.cat || 'race', tentative: d.tentative }); seen.add(d.date); }
  for (const [d, items] of Object.entries(S.plan.days)) for (const it of items)
    if (it.cat === 'race' && !seen.has(d)) { evs.push({ date: d, name: it.title, cat: 'race', tentative: it.tentative }); seen.add(d); }
  evs.sort((a, b) => a.date.localeCompare(b.date));
  // 겹치지 않게 줄 나누기 (이름 길이로 폭 대략 계산, 타임라인 760px 기준)
  const laneEnd = [];
  const evHTML = evs.map(e => {
    const x = pos(e.date), w = (e.name.length + (e.tentative ? 4 : 0)) * 12 / 7.6 + 3;
    let lane = laneEnd.findIndex(end => end < x);
    if (lane < 0) { lane = laneEnd.length; laneEnd.push(0); }
    laneEnd[lane] = x + w;
    return `<div class="ev${e.tentative ? ' tentative' : ''}" style="--c:${color(e.cat)};left:${x}%;top:${14 + lane * 38}px"><i></i>${esc(e.name)}${e.tentative ? ' (예정)' : ''}<small>${md(e.date)}</small></div>`;
  }).join('');
  const evLaneH = 24 + Math.max(laneEnd.length, 1) * 38;
  const now = (t >= from && t < to) ? `<div class="now" style="left:${pos(t)}%"><span>오늘</span></div>` : '';

  // 주간 달성률 막대
  const weeks = [];
  for (let m = monday(r.from); m <= monday(t) && m <= r.to; m = addDays(m, 7)) weeks.push(m);
  const bars = weeks.map(w => { const s = weekStats(w); return `<div class="b${w === monday(t) ? ' cur' : ''}" title="${md(w)} 주: ${s.done}/${s.must}"><em>${s.must ? s.pct + '%' : '-'}</em><i style="height:${s.pct}%"></i></div>`; }).join('');
  const xs = weeks.map(w => `<span>${md(w)}</span>`).join('');

  return `<h1 class="page-title">로드맵</h1><p class="page-sub">${md(r.from)} ~ ${md(r.to)} · 훈련 블록과 대회·시험</p>
    <div class="road-wrap"><div class="road"><div class="months">${months}</div>
      <div class="lane"><span class="lane-label">훈련 블록</span>${blocks}</div>
      <div class="lane" style="height:${evLaneH}px"><span class="lane-label">대회·시험</span>${evHTML}</div>${now}</div></div>
    <div class="blocks-list">${(S.settings.blocks || []).map(b => `<div><b>${esc(b.name)}</b><span class="r">${md(b.from)}~${md(b.to)}</span>${esc(b.summary || '')}</div>`).join('')}</div>
    <div class="section" style="margin-top:36px"><h2>주간 달성률 (꼭 할 것 기준, 회색 = 이번 주 진행 중)</h2>
      <div class="bars">${bars}</div><div class="bars-x">${xs}</div></div>`;
}

/* ---------- 화면: 단어장 ---------- */
const V = { subject: '', q: '', hideKnown: false, order: null, flipped: new Set() };
function viewVocab() {
  const subjects = [...new Set(S.vocab.map(v => v.subject))].sort();
  let list = V.order ? V.order.map(i => S.vocab[i]) : S.vocab;
  const q = V.q.trim().toLowerCase();
  list = list.filter(v => (!V.subject || v.subject === V.subject)
    && (!q || (v.term + ' ' + v.meaning).toLowerCase().includes(q))
    && (!V.hideKnown || !localStorage.getItem(VOCAB_KEY(v.id))));
  const knownN = S.vocab.filter(v => localStorage.getItem(VOCAB_KEY(v.id))).length;
  const chips = [['', '전체']].concat(subjects.map(s => [s, s])).map(([k, n]) =>
    `<button type="button" class="btn${V.subject === k ? ' on' : ''}" data-subject="${esc(k)}" aria-pressed="${V.subject === k}">${esc(n)}</button>`).join('');
  const cards = list.map(v => {
    const known = !!localStorage.getItem(VOCAB_KEY(v.id)), f = V.flipped.has(v.id);
    return `<div class="card${known ? ' known' : ''}">
      <button type="button" class="face" data-flip="${esc(v.id)}" aria-label="${esc(v.term)} ${f ? '용어 보기' : '뜻 보기'}">
        <span class="sub">${esc(v.subject)}${v.tag && v.tag.length ? ' · ' + v.tag.map(esc).join(', ') : ''}</span>
        ${f ? `<span class="mean">${esc(v.meaning)}</span><span class="hint">눌러서 용어 보기</span>` : `<span class="term">${esc(v.term)}</span><span class="hint">눌러서 뜻 보기</span>`}
      </button>
      <div class="foot"><button type="button" data-known="${esc(v.id)}" aria-pressed="${known}">${known ? '✓ 외움' : '외움 표시'}</button></div></div>`;
  }).join('');
  return `<div class="toolbar"><h1>단어장</h1><span class="muted">외움 ${knownN} / ${S.vocab.length}</span></div>
    <div class="chips">${chips}</div>
    <div class="toolbar">
      <input class="search" type="search" id="vq" placeholder="용어·뜻 검색" value="${esc(V.q)}" aria-label="단어 검색">
      <button type="button" class="btn" data-vact="shuffle">섞기</button>
      <button type="button" class="btn${V.hideKnown ? ' on' : ''}" data-vact="hide" aria-pressed="${V.hideKnown}">외운 것 숨기기</button>
      <button type="button" class="btn" data-vact="flipall">전부 뒤집기</button></div>
    <p class="muted" style="font-size:13px">${list.length}개</p>
    <div class="cards" id="cards">${cards || '<div class="empty">맞는 단어 없음</div>'}</div>`;
}

/* ---------- 화면: 상세 ---------- */
function viewItem(id) {
  const rec = S.byId[id];
  if (!rec) return `<button type="button" class="btn back" data-back>‹ 뒤로</button><div class="empty">항목을 못 찾음</div>`;
  const { it, date } = rec;
  const det = it.detail ? S.details[it.detail] : null;
  const st = getCheck(it.id);
  let html = `<button type="button" class="btn back" data-back>‹ 뒤로</button>
    <div class="detail-head"><span class="stripe" style="background:${color(it.cat)}"></span><div>
      <h1>${esc(it.title)}${it.tentative ? ' <span class="muted" style="font-size:16px">(미정)</span>' : ''}</h1>
      <div class="meta">${longDate(date)} · ${timeText(it)} · ${CAT_NAME[it.cat] || it.cat}${it.must ? ' · 꼭 할 것' : ''}</div></div></div>`;
  if (it.must) html += `<button type="button" class="check-big" data-check="${esc(it.id)}" data-state="${st}"><span>${checkMark(st)}</span>${st === 'done' ? '성공' : st === 'miss' ? '못함' : '체크하기'}</button>`;
  if (det) {
    html += `<div class="section"><h2>${esc(det.title)}${det.minutes ? ` · ${det.minutes}분` : ''}</h2>`;
    if (det.items && det.items.length) html += `<table><thead><tr><th>항목</th><th>세트·분량</th><th>메모</th></tr></thead><tbody>${det.items.map(x => `<tr><td>${esc(x.name)}</td><td class="sets">${esc(x.sets || '')}</td><td>${esc(x.note || '')}</td></tr>`).join('')}</tbody></table>`;
    if (det.pace) html += `<div class="note-box"><b>페이스</b>${esc(det.pace)}</div>`;
    if (det.notes) html += `<div class="note-box"><b>메모</b>${esc(det.notes)}</div>`;
    html += '</div>';
  } else html += '<p class="muted">상세 없음</p>';
  return html;
}

/* ---------- 화면: 설정 ---------- */
function viewSettings() {
  const n = Object.keys(localStorage).filter(k => k.startsWith('planing:')).length;
  return `<div class="settings"><h1 class="page-title">설정</h1><p class="page-sub">체크·외움 기록은 이 브라우저에만 저장돼 (${n}개). 기기 바꿀 땐 내보내기 → 새 기기에서 불러오기.</p>
    <div class="row"><button type="button" class="btn" id="exportBtn">내보내기 (JSON)</button>
      <button type="button" class="btn" id="importBtn">불러오기</button>
      <input type="file" id="importFile" accept="application/json,.json" hidden></div>
    <p class="muted" style="font-size:13px">데이터 업데이트: ${esc(S.plan.updated || '')}</p></div>`;
}
function exportData() {
  const out = {};
  for (const k of Object.keys(localStorage)) if (k.startsWith('planing:')) out[k] = localStorage.getItem(k);
  const blob = new Blob([JSON.stringify({ app: 'planing', exported: new Date().toISOString(), data: out }, null, 1)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = `planing-backup-${today()}.json`;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function importData(file) {
  const r = new FileReader();
  r.onload = () => {
    try {
      const j = JSON.parse(r.result); const data = j.data || j; let n = 0;
      for (const [k, v] of Object.entries(data)) if (k.startsWith('planing:') && typeof v === 'string') { localStorage.setItem(k, v); n++; }
      alert(`${n}개 불러옴`); render();
    } catch (e) { alert('파일을 못 읽었어: ' + e.message); }
  };
  r.readAsText(file);
}

/* ---------- 라우터 ---------- */
let lastTab = 'today';
function render() {
  const parts = (location.hash.replace(/^#\/?/, '') || 'today').split('/');
  const [tab, a, b] = parts;
  let html, cur = tab;
  switch (tab) {
    case 'week': html = viewWeek(a); break;
    case 'month': html = viewMonth(a, b); break;
    case 'roadmap': html = viewRoadmap(); break;
    case 'vocab': html = viewVocab(); break;
    case 'item': html = viewItem(decodeURIComponent(a || '')); cur = lastTab; break;
    case 'settings': html = viewSettings(); cur = 'settings'; break;
    default: html = viewToday(); cur = 'today';
  }
  if (tab !== 'item') lastTab = cur;
  $app.innerHTML = html;
  document.querySelectorAll('.tabs button').forEach(bt => bt.setAttribute('aria-current', bt.dataset.tab === cur ? 'page' : 'false'));
  document.getElementById('settingsBtn').setAttribute('aria-current', cur === 'settings' ? 'page' : 'false');
  renderDday();
  // 좁은 화면 주간표: 오늘 칸이 보이게 가로 스크롤
  const ww = document.querySelector('.week-wrap'), tc = document.querySelector('.week .col.today');
  if (ww && tc && ww.scrollWidth > ww.clientWidth) ww.scrollLeft = Math.max(0, tc.offsetLeft - 44 - tc.offsetWidth);
}
let prevHash = location.hash;
window.addEventListener('hashchange', () => {
  const wasItem = prevHash.startsWith('#/item/'), isItem = location.hash.startsWith('#/item/');
  const keepScroll = location.hash.startsWith('#/month/') && prevHash.startsWith('#/month/') && location.hash.split('/')[2] === prevHash.split('/')[2];
  const y = window.scrollY;
  render();
  if (keepScroll) { window.scrollTo(0, y); document.getElementById('daylist')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
  else if (isItem || !wasItem) window.scrollTo(0, 0);
  prevHash = location.hash;
});

/* ---------- 이벤트 ---------- */
document.addEventListener('click', e => {
  const el = e.target.closest('button');
  if (!el) return;
  if (el.dataset.tab) { location.hash = '#/' + el.dataset.tab; return; }
  if (el.id === 'settingsBtn') { location.hash = '#/settings'; return; }
  if (el.dataset.check) { cycleCheck(el.dataset.check); const y = scrollY; render(); scrollTo(0, y); return; }
  if (el.dataset.open) { location.hash = '#/item/' + encodeURIComponent(el.dataset.open); return; }
  if (el.dataset.go) { location.hash = el.dataset.go; return; }
  if ('back' in el.dataset) { if (history.length > 1) history.back(); else location.hash = '#/today'; return; }
  if (el.dataset.subject !== undefined) { V.subject = el.dataset.subject; render(); return; }
  if (el.dataset.flip) { V.flipped.has(el.dataset.flip) ? V.flipped.delete(el.dataset.flip) : V.flipped.add(el.dataset.flip); rerenderKeepScroll(); return; }
  if (el.dataset.known) { const k = VOCAB_KEY(el.dataset.known); localStorage.getItem(k) ? localStorage.removeItem(k) : localStorage.setItem(k, '1'); rerenderKeepScroll(); return; }
  if (el.dataset.vact === 'shuffle') { const idx = S.vocab.map((_, i) => i); for (let i = idx.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [idx[i], idx[j]] = [idx[j], idx[i]]; } V.order = idx; V.flipped.clear(); render(); return; }
  if (el.dataset.vact === 'hide') { V.hideKnown = !V.hideKnown; render(); return; }
  if (el.dataset.vact === 'flipall') { const all = S.vocab.every(v => V.flipped.has(v.id)); V.flipped = all ? new Set() : new Set(S.vocab.map(v => v.id)); rerenderKeepScroll(); return; }
  if (el.id === 'exportBtn') { exportData(); return; }
  if (el.id === 'importBtn') { document.getElementById('importFile').click(); return; }
});
document.addEventListener('change', e => { if (e.target.id === 'importFile' && e.target.files[0]) importData(e.target.files[0]); });
document.addEventListener('input', e => {
  if (e.target.id !== 'vq') return;
  V.q = e.target.value; const pos = e.target.selectionStart;
  rerenderKeepScroll();
  const inp = document.getElementById('vq'); inp.focus(); inp.setSelectionRange(pos, pos);
});
function rerenderKeepScroll() { const y = scrollY; render(); scrollTo(0, y); }

/* ---------- 시작 ---------- */
(async function init() {
  try {
    const get = f => fetch('data/' + f, { cache: 'no-cache' }).then(r => { if (!r.ok) throw new Error(f + ' ' + r.status); return r.json(); });
    [S.settings, S.plan, S.details, S.vocab] = await Promise.all(['settings.json', 'plan.json', 'details.json', 'vocab.json'].map(get));
    for (const [d, items] of Object.entries(S.plan.days)) for (const it of items) S.byId[it.id] = { it, date: d };
    render();
  } catch (e) {
    $app.innerHTML = `<div class="empty">데이터를 못 불러왔어: ${esc(e.message)}<br>로컬이면 <code>python -m http.server 8000</code>으로 열어줘.</div>`;
  }
  // 자정 넘으면 오늘 갱신
  let day = today();
  setInterval(() => { if (today() !== day) { day = today(); render(); } }, 60000);
})();
