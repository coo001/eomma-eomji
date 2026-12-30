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
  const list = savedMeasures().filter(x => x.code !== m.code || x.who !== m.who);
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
function phoneSvg(ph, env, hand, { scale = 1.4, label = true } = {}) {
  const w = ph.screen.w, h = ph.screen.h, pad = 4;
  const W = w * scale + pad * 2, H = h * scale + pad * 2;
  const clip = `c${Math.random().toString(36).slice(2, 8)}`;
  let reach = '';
  if (env && ph.kind !== 'folder') {
    const d = envelopePath(env, { scale, w, h, hand, ox: pad, oy: pad });
    reach = `<clipPath id="${clip}"><rect x="${pad}" y="${pad}" width="${w * scale}" height="${h * scale}" rx="${3 * scale}"/></clipPath><path d="${d}" fill="var(--reach)" stroke="var(--orange)" stroke-width="1.5" clip-path="url(#${clip})"/>`;
  }
  const top = `<rect x="${pad}" y="${pad}" width="${w * scale}" height="${12 * scale}" fill="none" stroke="var(--cream-dim)" stroke-dasharray="2 3" stroke-width="1"/>`;
  return `<svg viewBox="0 0 ${W.toFixed(1)} ${H.toFixed(1)}" role="img" aria-label="${esc(ph.name)} 화면(${w}×${h}mm)${env ? '에 엄지 범위를 겹친 그림' : ''}"><rect x="${pad}" y="${pad}" width="${w * scale}" height="${h * scale}" rx="${3 * scale}" fill="rgba(243,236,217,.06)" stroke="var(--cream)" stroke-width="2"/>${ph.kind !== 'folder' ? top : ''}${reach}${label ? '' : ''}</svg>`;
}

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

// ---------- 결과 목록 그리기 ----------
// 대표 폰 하나는 크게(AI가 쓴 화면 칭찬과 나란히), 나머지는 한 줄씩.
function featureSvg(ph, env, hand) {
  const scale = 2.2, pad = 6, w = ph.screen.w, h = ph.screen.h;
  const c = coverage(env, w, h, 1);
  const base = phoneSvg(ph, env, hand, { scale });
  const yTop = pad + (h - c.topReachMm) * scale;
  const xL = pad - 2, xR = pad + w * scale + 2;
  const mark = `<line x1="${xL}" x2="${xR}" y1="${yTop}" y2="${yTop}" stroke="var(--cream)" stroke-width="1.5" stroke-dasharray="5 4"/>`;
  return base.replace('</svg>', `${mark}</svg>`).replace(/viewBox="0 0 ([\d.]+) ([\d.]+)"/, (m, a, b) => `viewBox="0 0 ${(+a + 4).toFixed(1)} ${(+b + 4).toFixed(1)}"`);
}
function renderFit(listEl, phones, env, hand) {
  if (!phones.length) {
    listEl.innerHTML = `<li class="state"><b>이번 주에는 겹쳐 볼 폰이 없습니다.</b><br>AI 답에서 이름이 나온 폰 가운데 제조사 치수를 확인한 폰이 없을 때 이렇게 보입니다. <a href="${BASE}method/">방법</a>에서 치수 표를 볼 수 있습니다.</li>`;
    return;
  }
  const feat = phones.find(p => p.kind !== 'folder');
  const rest = phones.filter(p => p !== feat);
  let html = '';
  if (feat) {
    const r = describe(feat, env);
    const q = DATA.featureQuote;
    html += `<li class="feature" data-id="${feat.id}"><div class="feature-fig">${featureSvg(feat, env, hand)}</div><div><p class="small dim">AI 답에서 가장 자주 이름이 나온 폰 (${feat.mentions}/${feat.trials})</p><h3>${esc(feat.name)}</h3>${q ? `<p class="ai-said"><span class="small dim">AI가 쓴 말</span><q>${esc(q.text)}</q><span class="small dim">${esc(q.who)}</span></p>` : ''}<p class="small dim">${esc(DATA.whoLabel || '')} 엄지가 닿은 넓이</p><div class="pct num">${r.pct}%</div><p class="say">${r.say}</p><div class="acts"><button type="button" data-life="${feat.id}">실제 크기로 대 보기</button><a href="${BASE}phones/${feat.id}/">치수·AI 답</a>${feat.entUrl ? `<a href="${feat.entUrl}">GenRank.com</a>` : ''}</div></div></li>`;
  }
  html += rest.map(ph => {
    const r = describe(ph, env);
    return `<li class="row" data-id="${ph.id}">${phoneSvg(ph, env, hand, { scale: 0.9 })}<div><h3>${esc(ph.name)} <span class="small dim num">${ph.mentions}/${ph.trials}</span></h3>${r.pct == null ? '' : `<div class="pct num">${r.pct}%</div>`}<p class="say small">${r.pct == null ? r.say : `위로 <b class="num">${r.c.topReachMm}mm</b> / 화면 높이 <span class="num">${ph.screen.h}mm</span> · 맨 위 띠 <b class="num">${r.c.topStrip}%</b>`}</p><div class="acts">${ph.kind !== 'folder' ? `<button type="button" data-life="${ph.id}">실제 크기</button>` : ''}<a href="${BASE}phones/${ph.id}/">치수·AI 답</a>${ph.entUrl ? `<a href="${ph.entUrl}">GenRank.com</a>` : ''}</div></div></li>`;
  }).join('');
  listEl.innerHTML = html;
  listEl.querySelectorAll('[data-life]').forEach(b => b.addEventListener('click', () => lifeSize(phones.find(p => p.id === b.dataset.life), env, hand)));
}

// ---------- 결과 페이지 ----------
async function pageResult() {
  const box = $('#result');
  const state = params.get('state');
  if (state === 'slow') { box.innerHTML = '<p class="dim">결과를 그리는 중입니다</p><div class="skeleton"></div><div class="skeleton"></div>'; await new Promise(r => setTimeout(r, 2500)); }
  const dec = state === 'error' ? null : decodeEnvelope(params.get('m') || '');
  if (!dec) {
    box.innerHTML = `<div class="state err"><b>측정 링크를 읽지 못했습니다.</b><p>링크가 중간에 잘렸거나 글자가 바뀐 것 같습니다. 받은 링크를 통째로 다시 열어 보시거나, 새로 재 주세요.</p><div class="btn-row"><a class="btn" href="${BASE}measure/">새로 재기</a></div></div>`;
    return;
  }
  const who = (params.get('w') || '').slice(0, 12) || '이 분';
  const proxy = params.get('x');
  const { env, hand } = dec;
  rememberMeasure({ code: params.get('m'), who, proxy, at: Date.now() });
  const phones = state === 'empty' ? [] : DATA.phones;
  DATA.whoLabel = who;
  const maxR = Math.round(Math.max(...env));
  const side = hand === 'right' ? '오른손' : '왼손';
  const proxyNote = proxy ? `<p class="small">직접 잰 값이 아니라, ${proxy[0] === 's' ? '아들' : '딸'} 손으로 잰 범위를 사이즈코리아 손 길이 가운데값 비율(${DATA.proxyRatio[proxy]})로 늘이거나 줄인 <b>추정</b>입니다. 손 길이 비율만큼 범위가 달라진다고 가정했습니다.</p>` : '';
  box.innerHTML = `
    <h1><em>${esc(who)}</em> 엄지는 ${side}으로 쥐었을 때 화면 아래 모서리에서 <span class="num">${maxR}mm</span>까지 닿았습니다</h1>
    <p class="lead">아래는 AI가 효도폰으로 이름을 꼽은 폰의 화면에, 같은 자세로 쥐었다고 보고 이 범위를 겹친 그림입니다. 쥐는 자세와 측정 오차에 따라 ±5mm 정도 달라질 수 있습니다.</p>
    ${proxyNote}
    <ul class="fit" id="fit"></ul>
    <p class="src">출처 <a href="${DATA.qUrl}">GenRank.com</a> <span>‘${esc(DATA.qText)}’ ${esc(DATA.window)} 측정</span> <span>치수: 제조사 공식 사양</span></p>`;
  renderFit($('#fit'), phones, env, hand);
  const share = $('#share');
  if (share) share.addEventListener('click', async () => {
    const url = location.href.replace(/&?state=[^&]*/, '');
    try { if (navigator.share) await navigator.share({ title: `${who} 엄지 범위`, url }); else { await navigator.clipboard.writeText(url); share.textContent = '링크를 복사했습니다'; } } catch { /* 취소 */ }
  });
}

// ---------- 폰 페이지: 저장한 측정이 있으면 겹쳐 보기 ----------
function pagePhone() {
  const slot = $('#mine'); if (!slot) return;
  const ph = DATA.phone; if (!ph) return;
  const ms = savedMeasures();
  if (!ms.length) { return; }
  const m = ms[0]; const dec = decodeEnvelope(m.code);
  const r = describe(ph, dec.env);
  slot.innerHTML = `<h2>${esc(m.who)} 엄지를 얹어 보면</h2><div class="fit"><li style="list-style:none">${phoneSvg(ph, dec.env, dec.hand, { scale: 1.6 })}<div>${r.pct == null ? '' : `<div class="pct num">${r.pct}%</div>`}<p class="say">${r.say}</p><div class="acts">${ph.kind !== 'folder' ? '<button type="button" id="life1">실제 크기로 대 보기</button>' : ''}<a href="${resultUrl(m)}">다른 폰과 같이 보기</a></div></div></li></div>`;
  $('#life1')?.addEventListener('click', () => lifeSize(ph, dec.env, dec.hand));
}

// ---------- 첫 화면: 저장한 측정 바로가기 ----------
function pageHome() {
  const slot = $('#saved'); if (!slot) return;
  const ms = savedMeasures(); if (!ms.length) return;
  slot.innerHTML = `<p class="small dim">이 기기에 저장된 측정</p><div class="btn-row">${ms.map(m => `<a class="btn ghost" href="${resultUrl(m)}">${esc(m.who)} 엄지 결과</a>`).join('')}</div>`;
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
