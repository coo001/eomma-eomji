// 엄마 엄지: 화면에서 엄지 범위를 재고, AI가 꼽은 폰 화면 위에 겹쳐 본다.
// 첫 HTML에 내용이 다 있고, 이 스크립트는 측정·겹쳐 보기만 맡는다. 바깥 요청 없음.
import { toMm, guessHand, envelope, coverage, scaleEnvelope, encodeEnvelope, decodeEnvelope, envelopePath, radiusAt, COIN_500_MM, CARD_MM } from './reach.mjs';

const $ = (s, el = document) => el.querySelector(s);
const DATA = JSON.parse($('#ee-data')?.textContent || '{}');
const BASE = DATA.base || '/';
const page = document.body.dataset.page;
const params = new URLSearchParams(location.search);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ---------- 저장 (이 기기 안에서만) ----------
const deviceKey = () => `${screen.width}x${screen.height}@${devicePixelRatio}`;
const store = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* 사생활 보호 모드 */ } },
};
function savedPpm() {
  const s = store.get('ee.ppm');
  return s && s.key === deviceKey() && s.ppm > 2 && s.ppm < 20 ? s : null;
}
function savedMeasures() { return (store.get('ee.m') || []).filter(m => decodeEnvelope(m.code)); }
function rememberMeasure(m) {
  const list = savedMeasures().filter(x => x.who !== m.who);
  list.unshift(m); store.set('ee.m', list.slice(0, 4));
}
const resultUrl = m => `${BASE}r/?m=${m.code}&w=${encodeURIComponent(m.who || '')}${m.proxy ? `&x=${m.proxy}` : ''}`;

// ---------- 설까지 며칠 ----------
function dday() {
  const el = $('[data-dday]'); if (!el) return;
  const start = new Date('2027-02-06T00:00:00+09:00');
  const days = Math.ceil((start - Date.now()) / 86400000);
  if (days > 1) el.textContent = `설 연휴(2월 6일 토~9일 화)까지 ${days}일`;
  else if (days > -4) el.textContent = '지금 설 연휴입니다. 엄마 손이 바로 옆에 있을 때입니다.';
}

// ---------- 측정이 오래됐으면 알림 (주간 갱신이 멈췄을 때) ----------
function staleCheck() {
  const w = document.body.dataset.latest; if (!w) return;
  const age = (Date.now() - new Date(`${w}T00:00:00+09:00`)) / 86400000;
  if (age > 16) {
    const b = document.createElement('div'); b.className = 'stale-band'; b.setAttribute('role', 'status');
    b.textContent = `AI 답 측정이 ${w} 시작 주에서 멈춰 있습니다. GenRank.com 새 측정을 읽어 오지 못해 지난 자료로 보여 드립니다.`;
    document.body.prepend(b);
  }
}

// ---------- 엄마께 보낼 재기 링크 ----------
function sendLink() {
  document.querySelectorAll('[data-send]').forEach(a => a.addEventListener('click', async e => {
    const url = new URL(a.getAttribute('href'), location.href).href;
    if (navigator.share) { e.preventDefault(); try { await navigator.share({ title: '엄마 엄지 재기', text: '엄마, 폰 고르기 전에 엄지 한 번만 재 주세요. 500원 동전 하나면 1분이면 돼요.', url }); } catch { /* 취소 */ } return; }
    if (navigator.clipboard) { e.preventDefault(); try { await navigator.clipboard.writeText(url); a.textContent = '링크를 복사했습니다'; } catch { location.href = url; } }
  }));
}

// ---------- 그림: 폰 화면 + 엄지 범위 ----------
function describe(ph, env) {
  if (ph.kind === 'folder') return { pct: null, say: '버튼을 눌러 쓰는 폴더폰이라 엄지 범위로 재지 않았습니다.' };
  const c = coverage(env, ph.screen.w, ph.screen.h, 1);
  const say = `이 자세에서 화면 ${ph.screen.h}mm 높이 중 <b class="num">${c.topReachMm}mm</b>까지 엄지가 올라갔습니다. 맨 위 알림창 띠는 <b class="num">${c.topStrip}%</b>, 반대편 위 모서리는 <b class="num">${c.farTop}%</b> 닿았습니다.`;
  return { pct: c.percent, say, c };
}

// ---------- 1:1 실제 크기로 대 보기 ----------
function lifeSize(ph, env, hand) {
  const cal = savedPpm();
  if (!cal) { location.href = `${BASE}measure/?only=cal&back=${encodeURIComponent(location.pathname + location.search)}`; return; }
  const ppm = cal.ppm, vw = innerWidth, vh = innerHeight;
  const w = ph.screen.w * ppm, h = ph.screen.h * ppm;
  const x0 = hand === 'right' ? vw - w : 0, y0 = vh - h;
  const ov = document.createElement('div');
  ov.className = 'life'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-label', `${ph.name} 실제 크기`);
  const d = env ? envelopePath(env, { scale: ppm, w: ph.screen.w, h: ph.screen.h, hand, ox: x0, oy: y0 }) : '';
  const cut = [];
  if (h > vh) cut.push(`위쪽 ${Math.round((h - vh) / ppm)}mm`);
  if (w > vw) cut.push(`옆쪽 ${Math.round((w - vw) / ppm)}mm`);
  ov.innerHTML = `<svg viewBox="0 0 ${vw} ${vh}" aria-hidden="true"><rect x="${x0}" y="${y0}" width="${w}" height="${h}" rx="${3 * ppm}" fill="rgba(243,236,217,.07)" stroke="var(--cream)" stroke-width="3"/>${d ? `<path d="${d}" fill="var(--reach)" stroke="var(--orange)" stroke-width="2"/>` : ''}</svg>
  <div class="life-head"><b>${esc(ph.name)}</b> 화면을 실제 크기로 그렸습니다. 엄지를 대 보세요.${cut.length ? ` 이 폰 화면보다 커서 ${cut.join(', ')}가 잘렸습니다.` : ''}</div>
  <button class="btn life-close" type="button">닫기</button>`;
  document.body.appendChild(ov);
  const close = () => ov.remove();
  $('.life-close', ov).addEventListener('click', close);
  addEventListener('keydown', e => { if (e.key === 'Escape') close(); }, { once: true });
}

// ---------- 그림 여러 겹 (엄마 vs 나) ----------
const LAYER = [
  { fill: 'var(--reach)', stroke: 'var(--orange)', dash: '' },
  { fill: 'rgba(243,236,217,.16)', stroke: 'var(--cream)', dash: '6 4' },
];
function figSvg(ph, layers, { scale = 2.2, mark = true } = {}) {
  const w = ph.screen.w, h = ph.screen.h, pad = 6;
  const W = w * scale + pad * 2, H = h * scale + pad * 2;
  const clip = `c${Math.random().toString(36).slice(2, 8)}`;
  let body = `<clipPath id="${clip}"><rect x="${pad}" y="${pad}" width="${w * scale}" height="${h * scale}" rx="${3 * scale}"/></clipPath>`;
  if (ph.kind !== 'folder') layers.forEach((l, i) => {
    if (!l?.env) return;
    const st = LAYER[i] || LAYER[1];
    body += `<path d="${envelopePath(l.env, { scale, w, h, hand: l.hand, ox: pad, oy: pad })}" fill="${st.fill}" stroke="${st.stroke}" stroke-width="2" ${st.dash ? `stroke-dasharray="${st.dash}"` : ''} clip-path="url(#${clip})"/>`;
    if (mark && i === 0) { const c = coverage(l.env, w, h, 1); const y = pad + (h - c.topReachMm) * scale; body += `<line x1="${pad - 2}" x2="${pad + w * scale + 2}" y1="${y}" y2="${y}" stroke="var(--cream)" stroke-width="1.5" stroke-dasharray="5 4"/>`; }
  });
  return `<svg viewBox="0 0 ${W.toFixed(1)} ${H.toFixed(1)}" role="img" aria-label="${esc(ph.name)} 화면(${w}×${h}mm)에 엄지 범위를 겹친 그림"><rect x="${pad}" y="${pad}" width="${w * scale}" height="${h * scale}" rx="${3 * scale}" fill="rgba(243,236,217,.06)" stroke="var(--cream)" stroke-width="2"/>${ph.kind !== 'folder' ? `<rect x="${pad}" y="${pad}" width="${w * scale}" height="${12 * scale}" fill="none" stroke="var(--cream-dim)" stroke-dasharray="2 3"/>` : ''}${body}</svg>`;
}

// ---------- 결과 목록 그리기 ----------
// 대표 폰 하나는 크게(AI가 쓴 화면 칭찬과 나란히, 두 번째 사람도 겹침), 나머지는 한 줄씩.
function renderFit(listEl, phones, people) {
  if (!phones.length) {
    listEl.innerHTML = `<li class="state"><b>이번 주에는 겹쳐 볼 폰이 없습니다.</b><br>AI 답에서 이름이 나온 폰 가운데 제조사 치수를 확인한 폰이 없을 때 이렇게 보입니다(site-src/app.js renderFit). <a href="${BASE}method/">방법</a>에서 치수 표를 볼 수 있습니다.</li>`;
    return;
  }
  const [a, b] = people;
  const feat = phones.find(p => p.kind !== 'folder');
  const rest = phones.filter(p => p !== feat);
  let html = '';
  if (feat) {
    const ra = describe(feat, a.env), rb = b ? describe(feat, b.env) : null;
    const q = DATA.featureQuote;
    html += `<li class="feature" data-id="${feat.id}"><div class="feature-fig">${figSvg(feat, people)}</div><div><p class="small dim">AI 효도폰 답 ${esc(DATA.window)} ${feat.trials}번 중 <a href="${feat.entUrl}">${feat.mentions}번 꼽힌 폰</a></p><h3>${esc(feat.name)}</h3>${q ? `<p class="ai-said"><span class="small dim">AI가 쓴 말</span><q>${esc(q.text)}</q><span class="small dim">${esc(q.who)}</span></p>` : ''}
      <div class="who-pcts"><div><span class="sw sw-a"></span>${esc(a.who)}<div class="pct num">${ra.pct}%</div></div>${rb ? `<div><span class="sw sw-b"></span>${esc(b.who)}<div class="pct num pct-b">${rb.pct}%</div></div>` : ''}</div>
      <p class="say">${ra.say}</p><div class="acts"><button type="button" data-life="${feat.id}">실제 크기로 대 보기</button><a href="${BASE}phones/${feat.id}/">치수·AI 답</a><a href="${feat.entUrl}">GenRank.com</a></div></div></li>`;
  }
  html += rest.map(ph => {
    const r = describe(ph, a.env), r2 = b && ph.kind !== 'folder' ? describe(ph, b.env) : null;
    return `<li class="row" data-id="${ph.id}">${figSvg(ph, people, { scale: 0.9, mark: false })}<div><h3>${esc(ph.name)} <a class="small dim num" href="${ph.entUrl}">${ph.mentions}/${ph.trials} GenRank</a></h3>${r.pct == null ? '' : `<div class="pct num">${r.pct}%${r2 ? ` <span class="pct-b">/ ${r2.pct}%</span>` : ''}</div>`}<p class="say small">${r.pct == null ? r.say : `위로 <b class="num">${r.c.topReachMm}mm</b> / 화면 높이 <span class="num">${ph.screen.h}mm</span> · 맨 위 띠 <b class="num">${r.c.topStrip}%</b>`}</p><div class="acts">${ph.kind !== 'folder' ? `<button type="button" data-life="${ph.id}">실제 크기</button>` : ''}<a href="${BASE}phones/${ph.id}/">치수·AI 답</a></div></div></li>`;
  }).join('');
  listEl.innerHTML = html;
  listEl.querySelectorAll('[data-life]').forEach(btn => btn.addEventListener('click', () => lifeSize(phones.find(p => p.id === btn.dataset.life), a.env, a.hand)));
}

// ---------- 가족에게 보낼 그림 카드 (PNG, 기기 안에서 그림) ----------
async function makeCard(ph, people) {
  await document.fonts?.ready;
  const W = 1080, H = 1350, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const g = cv.getContext('2d');
  const F = (s, wt = 700) => `${wt} ${s}px "Pretendard Variable", Pretendard, "Apple SD Gothic Neo", sans-serif`;
  g.fillStyle = '#1d3a2c'; g.fillRect(0, 0, W, H);
  g.strokeStyle = 'rgba(243,236,217,.08)'; g.lineWidth = 1;
  for (let x = 0; x < W; x += 36) { g.beginPath(); g.moveTo(x + .5, 0); g.lineTo(x + .5, H); g.stroke(); }
  for (let y = 0; y < H; y += 36) { g.beginPath(); g.moveTo(0, y + .5); g.lineTo(W, y + .5); g.stroke(); }
  g.fillStyle = '#ff7a1a'; g.font = F(34, 800); g.fillText('엄마 엄지', 72, 100);
  g.fillStyle = '#f3ecd9'; g.font = F(56, 850);
  g.fillText(people.length > 1 ? `${people[0].who} vs ${people[1].who}` : `${people[0].who} 엄지`, 72, 178);
  g.font = F(36, 600); g.fillStyle = '#c9c2ad'; g.fillText(`${ph.name} 화면에 겹쳐 보면`, 72, 232);
  const scale = Math.min(700 / ph.screen.h, 380 / ph.screen.w), ox = 100, oy = 300;
  const w = ph.screen.w * scale, h = ph.screen.h * scale;
  g.save(); g.beginPath(); g.roundRect(ox, oy, w, h, 14); g.fillStyle = 'rgba(243,236,217,.06)'; g.fill(); g.clip();
  people.forEach((p, i) => {
    const path = new Path2D(envelopePath(p.env, { scale, w: ph.screen.w, h: ph.screen.h, hand: p.hand, ox, oy }));
    if (i === 0) { g.fillStyle = 'rgba(255,122,26,.5)'; g.fill(path); g.strokeStyle = '#ff7a1a'; g.lineWidth = 4; g.setLineDash([]); g.stroke(path); }
    else { g.fillStyle = 'rgba(243,236,217,.16)'; g.fill(path); g.strokeStyle = '#f3ecd9'; g.lineWidth = 4; g.setLineDash([14, 10]); g.stroke(path); g.setLineDash([]); }
  });
  g.restore();
  g.strokeStyle = '#f3ecd9'; g.lineWidth = 4; g.beginPath(); g.roundRect(ox, oy, w, h, 14); g.stroke();
  let y = 360;
  people.forEach((p, i) => {
    const r = describe(ph, p.env);
    g.fillStyle = i === 0 ? '#ff7a1a' : '#f3ecd9'; g.fillRect(560, y - 30, 28, 28);
    g.font = F(38, 700); g.fillStyle = '#f3ecd9'; g.fillText(p.who, 604, y - 4);
    g.font = F(110, 850); g.fillStyle = i === 0 ? '#ff7a1a' : '#f3ecd9'; g.fillText(`${r.pct}%`, 560, y + 104);
    g.font = F(30, 500); g.fillStyle = '#c9c2ad'; g.fillText(`위로 ${r.c.topReachMm}mm / ${ph.screen.h}mm`, 560, y + 152);
    g.fillText(`맨 위 알림창 띠 ${r.c.topStrip}%`, 560, y + 192);
    y += 290;
  });
  g.font = F(28, 500); g.fillStyle = '#c9c2ad';
  const lines = ['이 자세에서 여기까지 닿았다는 기록입니다 (측정 오차 ±5mm).', `AI 효도폰 답 ${DATA.window} ${ph.trials}번 중 ${ph.mentions}번 꼽힌 폰`, `출처: GenRank.com · 폰 치수: 제조사 공식 사양`, 'coo001.github.io/eomma-eomji'];
  lines.forEach((t, i) => g.fillText(t, 72, 1090 + i * 44));
  return new Promise(r => cv.toBlob(r, 'image/png'));
}

// ---------- 매장 체크 목록 (이 기기에 저장) ----------
function checklist() {
  const box = $('#checks'); if (!box) return;
  const saved = store.get('ee.check') || {};
  box.querySelectorAll('input[type=checkbox]').forEach(c => {
    c.checked = !!saved[c.id];
    c.addEventListener('change', () => { const s = store.get('ee.check') || {}; s[c.id] = c.checked; store.set('ee.check', s); $('#checks-n').textContent = `${box.querySelectorAll('input:checked').length} / ${box.querySelectorAll('input').length}`; });
  });
  $('#checks-n').textContent = `${box.querySelectorAll('input:checked').length} / ${box.querySelectorAll('input').length}`;
}

// ---------- 두 폰 나란히 ----------
function comparePhones(people) {
  const s1 = $('#cmp1'), s2 = $('#cmp2'), out = $('#cmp-out'); if (!s1) return;
  const touch = DATA.phones.filter(p => p.kind !== 'folder');
  const opts = touch.map(p => `<option value="${p.id}">${esc(p.name)}</option>`).join('');
  s1.innerHTML = opts; s2.innerHTML = opts;
  s1.value = touch[0]?.id; s2.value = (touch.find(p => p.screen.h < (touch[0]?.screen.h || 0) - 2) || touch[1] || touch[0])?.id;
  const draw = () => {
    out.innerHTML = [s1.value, s2.value].map(id => { const ph = touch.find(p => p.id === id); const r = describe(ph, people[0].env); return `<div class="cmp-col">${figSvg(ph, people, { scale: 1.3 })}<b>${esc(ph.name)}</b><div class="pct num">${r.pct}%</div><p class="small">위로 ${r.c.topReachMm}mm / ${ph.screen.h}mm<br>맨 위 띠 ${r.c.topStrip}% · ${ph.screen.w}mm 폭</p></div>`; }).join('');
  };
  s1.addEventListener('change', draw); s2.addEventListener('change', draw); draw();
}

// ---------- 결과 페이지 ----------
async function pageResult() {
  const box = $('#result');
  const state = params.get('state');
  if (state === 'slow') { box.innerHTML = '<p class="dim">결과를 그리는 중입니다</p><div class="skeleton"></div><div class="skeleton"></div>'; await new Promise(r => setTimeout(r, 2500)); }
  const dec = state === 'error' ? null : decodeEnvelope(params.get('m') || '');
  if (!dec) {
    box.innerHTML = `<div class="state err"><b>측정 링크를 읽지 못했습니다.</b><p>링크가 중간에 잘렸거나 글자가 바뀐 것 같습니다. 받은 링크를 통째로 다시 열어 보시거나, 새로 재 주세요.</p><div class="btn-row"><a class="btn" href="${BASE}measure/">새로 재기</a></div></div>`;
    document.querySelectorAll('.after-result').forEach(e => { e.hidden = true; });
    return;
  }
  const who = (params.get('w') || '').slice(0, 12) || '이 분';
  const proxy = params.get('x');
  const people = [{ ...dec, who }];
  rememberMeasure({ code: params.get('m'), who, proxy, at: Date.now() });
  const dec2 = decodeEnvelope(params.get('m2') || '');
  if (dec2) { const w2 = (params.get('w2') || '').slice(0, 12) || '나'; people.push({ ...dec2, who: w2 }); rememberMeasure({ code: params.get('m2'), who: w2, at: Date.now() }); }
  const phones = state === 'empty' ? [] : DATA.phones;
  const maxR = Math.round(Math.max(...dec.env));
  const side = dec.hand === 'right' ? '오른손' : '왼손';
  const proxyNote = proxy ? `<p class="small">직접 잰 값이 아니라, ${proxy[0] === 's' ? '아들' : '딸'} 손으로 잰 범위를 사이즈코리아 손 길이 가운데값 비율(${DATA.proxyRatio[proxy]})로 늘이거나 줄인 <b>추정</b>입니다.</p>` : '';
  box.innerHTML = `
    <p class="tag-measured">측정값 · ${esc(who)} · ${side}${dec2 ? ` · ${esc(people[1].who)}와 겹쳐 보기` : ''}</p>
    <h1><em>${esc(who)}</em> 엄지는 화면 아래 모서리에서 <span class="num">${maxR}mm</span>까지 닿았습니다</h1>
    <p class="lead">AI가 효도폰으로 꼽은 폰 화면에 같은 자세로 쥐었다고 보고 겹쳤습니다. 오차 ±5mm.</p>
    ${proxyNote}
    ${dec2 ? '' : `<p><a class="btn ghost" href="${BASE}measure/?who=%EB%82%98&with=${params.get('m')}&wn=${encodeURIComponent(who)}">나도 재서 ${esc(who)} 엄지와 겹쳐 보기</a></p>`}
    <ul class="fit" id="fit"></ul>
    <p class="src">출처 <a href="${DATA.qUrl}">GenRank.com ‘${esc(DATA.qText)}’</a> <span>${esc(DATA.window)} 측정</span> <span>치수: 제조사 공식 사양</span></p>`;
  renderFit($('#fit'), phones, people);
  if (!phones.length) { document.querySelectorAll('.after-result').forEach(e => { e.hidden = true; }); return; }
  const feat = phones.find(p => p.kind !== 'folder') || phones[0];
  const cardBtn = $('#card-btn');
  cardBtn?.addEventListener('click', async () => {
    cardBtn.textContent = '그림을 만드는 중입니다';
    const blob = await makeCard(feat, people);
    const file = new File([blob], 'eomma-eomji.png', { type: 'image/png' });
    const img = $('#card-preview'); if (img) { img.src = URL.createObjectURL(blob); img.hidden = false; }
    cardBtn.textContent = '가족에게 그림 보내기';
    try {
      if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], title: '엄마 엄지', text: `${people.map(p => p.who).join(', ')} 엄지를 ${feat.name} 화면에 겹쳐 봤어요` }); }
      else { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'eomma-eomji.png'; a.click(); }
    } catch { /* 취소 */ }
  });
  $('#share')?.addEventListener('click', async () => {
    const url = location.href.replace(/&?state=[^&]*/, '');
    const btn = $('#share');
    try { if (navigator.share) await navigator.share({ title: `${who} 엄지 범위`, url }); else { await navigator.clipboard.writeText(url); btn.textContent = '링크를 복사했습니다'; } } catch { /* 취소 */ }
  });
  checklist();
  comparePhones(people);
}

// ---------- 폰 페이지: 저장한 측정이 있으면 겹쳐 보기 ----------
function pagePhone() {
  const slot = $('#mine'); if (!slot) return;
  const ph = DATA.phone; if (!ph) return;
  const ms = savedMeasures();
  if (!ms.length) { return; }
  const m = ms[0]; const dec = decodeEnvelope(m.code);
  const r = describe(ph, dec.env);
  slot.innerHTML = `<h2>${esc(m.who)} 엄지(측정값)를 얹어 보면</h2><div class="fit"><li style="list-style:none">${figSvg(ph, [dec], { scale: 1.6 })}<div>${r.pct == null ? '' : `<div class="pct num">${r.pct}%</div>`}<p class="say">${r.say}</p><div class="acts">${ph.kind !== 'folder' ? '<button type="button" id="life1">실제 크기로 대 보기</button>' : ''}<a href="${resultUrl(m)}">다른 폰과 같이 보기</a></div></div></li></div>`;
  $('#life1')?.addEventListener('click', () => lifeSize(ph, dec.env, dec.hand));
}

// ---------- 첫 화면: 손가락으로 끌어 어림 + 가족 엄지 ----------
function pageHome() {
  const P = DATA.play; const svg = $('#play-svg'); if (!P || !svg) return;
  const all = DATA.phones.filter(p => p.kind !== 'folder');
  const st = { id: P.phoneId, hand: 'right', r: P.r, person: null };
  const ms = savedMeasures();
  const who = $('#play-who');
  if (ms.length && who) {
    who.insertAdjacentHTML('beforeend', ms.map((m, i) => `<button type="button" data-person="${i}" aria-pressed="false">${esc(m.who)} 측정값</button>`).join(''));
  }
  const ph = () => all.find(p => p.id === st.id) || all[0];
  const envNow = () => st.person != null ? decodeEnvelope(ms[st.person].code).env : Array(19).fill(st.r);
  const handNow = () => st.person != null ? decodeEnvelope(ms[st.person].code).hand : st.hand;
  function draw() {
    const p = ph(), env = envNow(), hand = handNow(), w = p.screen.w, h = p.screen.h;
    svg.setAttribute('viewBox', `-4 -4 ${w + 8} ${h + 8}`);
    $('#play-screen').setAttribute('width', w); $('#play-screen').setAttribute('height', h);
    $('#play-top').setAttribute('width', w);
    $('#play-clip rect').setAttribute('width', w); $('#play-clip rect').setAttribute('height', h);
    $('#play-reach').setAttribute('d', envelopePath(env, { scale: 1, w, h, hand }));
    const a = 55 * Math.PI / 180, rr = radiusAt(env, 55);
    const hx = hand === 'right' ? w - rr * Math.cos(a) : rr * Math.cos(a), hy = h - rr * Math.sin(a);
    const hd = $('#play-handle'); hd.setAttribute('cx', hx.toFixed(1)); hd.setAttribute('cy', hy.toFixed(1)); hd.style.display = st.person != null ? 'none' : '';
    const c = coverage(env, w, h, 1);
    $('#play-pct').textContent = c.percent;
    $('#play-name').textContent = p.name;
    $('#play-say').innerHTML = `위로 <b class="num">${c.topReachMm}mm</b> / 화면 높이 ${h}mm · 맨 위 알림창 띠 <b class="num">${c.topStrip}%</b> · 반대편 위 모서리 <b class="num">${c.farTop}%</b>`;
    const tag = $('#play-tag');
    if (st.person != null) { tag.textContent = `${ms[st.person].who} 측정값 · ${new Date(ms[st.person].at).toLocaleDateString('ko-KR')} 잼`; tag.classList.add('measured'); }
    else { tag.textContent = `어림 · 손가락으로 끌어 맞춘 반지름 ${Math.round(st.r)}mm (잰 값 아님)`; tag.classList.remove('measured'); }
    $('#play-r').value = Math.round(st.r);
    document.querySelectorAll('[data-phone]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.phone === st.id)));
    document.querySelectorAll('[data-hand]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.hand === hand)));
    document.querySelectorAll('[data-person]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.person === String(st.person ?? 'guess'))));
  }
  // 끌기: 화면 아래 쥔 쪽 모서리에서 손가락까지 거리 = 반지름
  let drag = false;
  const toMmPt = e => { const pt = svg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY; return pt.matrixTransform(svg.getScreenCTM().inverse()); };
  const move = e => {
    const p = ph(), q = toMmPt(e);
    const x = st.hand === 'right' ? p.screen.w - q.x : q.x, y = p.screen.h - q.y;
    st.r = Math.max(30, Math.min(140, Math.hypot(x, y))); st.person = null; draw();
  };
  svg.addEventListener('pointerdown', e => { drag = true; svg.setPointerCapture?.(e.pointerId); move(e); e.preventDefault(); });
  svg.addEventListener('pointermove', e => { if (drag) move(e); });
  svg.addEventListener('pointerup', () => { drag = false; }); svg.addEventListener('pointercancel', () => { drag = false; });
  $('#play-r').addEventListener('input', e => { st.r = Number(e.target.value); st.person = null; draw(); });
  document.querySelectorAll('[data-phone]').forEach(b => b.addEventListener('click', e => { e.preventDefault(); st.id = b.dataset.phone; draw(); }));
  document.querySelectorAll('[data-hand]').forEach(b => b.addEventListener('click', () => { st.hand = b.dataset.hand; st.person = null; draw(); }));
  who?.addEventListener('click', e => { const b = e.target.closest('[data-person]'); if (!b) return; st.person = b.dataset.person === 'guess' ? null : Number(b.dataset.person); draw(); });
  draw();
  family(ms);
}

// 저장한 가족 엄지로 이번 주 새로 꼽힌 폰과 AI가 꼽은 폰을 바로 계산
function family(ms) {
  const box = $('#family'); if (!box || !ms.length) return;
  const touch = DATA.phones.filter(p => p.kind !== 'folder');
  const newIds = new Set((DATA.weekly?.added || []).map(x => x.phoneId).filter(Boolean));
  const list = [...touch.filter(p => newIds.has(p.id)), ...touch.filter(p => !newIds.has(p.id))].slice(0, 6);
  const people = ms.slice(0, 3).map(m => ({ ...decodeEnvelope(m.code), who: m.who, code: m.code }));
  box.innerHTML = `<div class="table-scroll"><table><thead><tr><th>폰</th>${people.map(p => `<th>${esc(p.who)}</th>`).join('')}</tr></thead><tbody>${list.map(ph => `<tr><td><a href="${BASE}phones/${ph.id}/">${esc(ph.name)}</a>${newIds.has(ph.id) ? ' <span class="new">이번 주 새로</span>' : ''}</td>${people.map(p => `<td class="num">${describe(ph, p.env).pct}%</td>`).join('')}</tr>`).join('')}</tbody></table></div><p class="small dim">이 기기에 저장된 측정값으로 계산한 닿은 넓이입니다. 매주 AI 답이 바뀌면 이 표도 바뀝니다.</p>`;
}

// ---------- 측정 페이지 ----------
function pageMeasure() {
  const cal = $('#cal'), who = $('#who'), go = $('#go');
  const slider = $('#size'), coin = $('#coin'), card = $('#card');
  let mode = 'coin';
  const prev = savedPpm();
  let ppm = prev?.ppm || 5.9;
  const draw = () => {
    const px = Math.round(ppm * (mode === 'coin' ? COIN_500_MM : CARD_MM));
    coin.hidden = mode !== 'coin'; card.hidden = mode !== 'card';
    if (mode === 'coin') { coin.style.width = coin.style.height = `${px}px`; }
    else { card.style.width = `${px}px`; card.style.height = `${Math.round(ppm * 53.98)}px`; }
    $('#ppm-out').textContent = `1mm = ${ppm.toFixed(2)}px`;
  };
  const maxPpm = () => Math.min(14, (innerWidth - 24) / (mode === 'coin' ? COIN_500_MM : CARD_MM));
  slider.min = 3; slider.max = 14; slider.step = 0.01; slider.value = ppm;
  slider.addEventListener('input', () => { ppm = Math.min(Number(slider.value), maxPpm()); draw(); });
  document.querySelectorAll('input[name=ref]').forEach(r => r.addEventListener('change', () => { mode = r.value; ppm = Math.min(ppm, maxPpm()); draw(); }));
  draw();
  if (prev) $('#cal-note').innerHTML = `이 기기는 이미 맞춰 두었습니다 (1mm = ${prev.ppm.toFixed(2)}px). 그대로 두셔도 됩니다.`;
  const only = params.get('only') === 'cal';
  $('#cal-ok').addEventListener('click', () => {
    store.set('ee.ppm', { ppm, key: deviceKey(), method: mode, at: Date.now() });
    if (only) { location.href = params.get('back') || BASE; return; }
    cal.hidden = true; who.hidden = false; who.scrollIntoView({ block: 'start' });
  });
  const preset = params.get('who');
  if (preset) { const i = $('#who-name'); i.value = preset.slice(0, 12); }
  $('#who-ok').addEventListener('click', () => { who.hidden = true; go.hidden = false; go.scrollIntoView({ block: 'start' }); });
  $('#start').addEventListener('click', () => startPad(ppm));
}

function startPad(ppm) {
  const name = ($('#who-name').value || '').trim().slice(0, 12) || '엄마';
  const whose = $('input[name=whose]:checked')?.value || '';
  const target = $('input[name=target]:checked')?.value || 'm';
  const proxy = whose ? whose + target : '';
  const pad = document.createElement('div'); pad.className = 'pad';
  pad.innerHTML = `<canvas></canvas><div class="pad-head"><p id="pad-msg">평소처럼 한 손으로 쥐고, 엄지로 닿는 데까지 크게 쓸어 주세요</p><p class="small dim" id="pad-count">0 / 3번</p></div>`;
  document.body.appendChild(pad);
  const fsP = document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }).catch(() => {});
  const cv = $('canvas', pad), ctx = cv.getContext('2d');
  const strokes = []; let cur = null;
  const size = () => {
    cv.width = innerWidth * devicePixelRatio; cv.height = innerHeight * devicePixelRatio; ctx.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
    paint();
  };
  function paint() {
    const W = innerWidth, H = innerHeight;
    ctx.clearRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(243,236,217,.16)'; ctx.lineWidth = 1;
    for (let x = W; x >= 0; x -= ppm * 10) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
    for (let y = H; y >= 0; y -= ppm * 10) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
    ctx.strokeStyle = '#ff7a1a'; ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (const s of strokes.concat(cur ? [cur] : [])) { ctx.beginPath(); s.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)); ctx.stroke(); }
  }
  addEventListener('resize', size); size();
  pad.addEventListener('pointerdown', e => { e.preventDefault(); cur = [{ x: e.clientX, y: e.clientY }]; pad.setPointerCapture?.(e.pointerId); });
  pad.addEventListener('pointermove', e => { if (!cur) return; const ev = e.getCoalescedEvents ? e.getCoalescedEvents() : [e]; for (const c of ev) cur.push({ x: c.clientX, y: c.clientY }); paint(); });
  const up = () => {
    if (!cur) return;
    if (cur.length > 3) strokes.push(cur);
    cur = null; paint();
    $('#pad-count', pad).textContent = `${strokes.length} / 3번`;
    if (strokes.length >= 3) setTimeout(finish, 500);
  };
  pad.addEventListener('pointerup', up); pad.addEventListener('pointercancel', up);
  async function finish() {
    await fsP;
    const pts = strokes.flat();
    const vw = innerWidth, vh = innerHeight;
    const pick = $('input[name=hand]:checked')?.value || '';
    const hand = pick || guessHand(pts, vw, vh);
    const isFs = !!document.fullscreenElement;
    const iOS = /iP(hone|od)/.test(navigator.userAgent);
    // 보이는 화면 아래 끝과 실제 화면 아래 끝 사이(주소창·도구 막대)를 어림한다. 전체 화면이면 0.
    const gapPx = isFs ? 0 : Math.max(0, Math.min(120, (screen.height - vh) - (iOS ? 100 : 80)));
    const mm = toMm(pts, { pxPerMm: ppm, viewportW: vw, viewportH: vh, bottomOffsetMm: gapPx / ppm, hand });
    let env = envelope(mm);
    if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
    removeEventListener('resize', size);
    if (!env) {
      pad.remove();
      const st = $('#measure-err'); st.hidden = false;
      st.innerHTML = '<b>닿은 자리가 너무 적게 잡혔습니다.</b><br>엄지를 화면에 댄 채로 아래 모서리에서 위쪽까지 크게 부채꼴로 쓸어 주세요. 세 번 쓸면 끝납니다.';
      return;
    }
    if (proxy) env = scaleEnvelope(env, Number(DATA.proxyRatio[proxy]));
    const code = encodeEnvelope(env, hand);
    rememberMeasure({ code, who: name, proxy, at: Date.now() });
    const withCode = params.get('with');
    if (decodeEnvelope(withCode || '')) { const wn = (params.get('wn') || '엄마').slice(0, 12); rememberMeasure({ code: withCode, who: wn, at: Date.now() }); location.href = `${resultUrl({ code: withCode, who: wn })}&m2=${code}&w2=${encodeURIComponent(name)}`; return; }
    location.href = resultUrl({ code, who: name, proxy });
  }
}

dday();
staleCheck();
sendLink();
if (page === 'home') pageHome();
if (page === 'measure') pageMeasure();
if (page === 'result') pageResult();
if (page === 'phone') pagePhone();
export { radiusAt };
