// 엄마 엄지: 화면에서 엄지 범위를 재고, AI가 꼽은 폰 화면 위에 겹쳐 본다.
// 첫 HTML에 내용이 다 있고, 이 스크립트는 측정·겹쳐 보기만 맡는다. 바깥 요청 없음.
import { TARGETS, targetPoint, reachTargets, marksSvg, taskListHtml } from './targets.mjs';
import { ORDER, TAP_MS, GAP_MS, MAX_MS, BTN_MM, guessPpm, placeTargets, fitCheck, encodeTap, decodeTap, summarizeTap, tapQuery, readTapQuery } from './taptest.mjs';
import { toMm, guessHand, envelope, coverage, scaleEnvelope, encodeEnvelope, decodeEnvelope, envelopePath, radiusAt, COIN_500_MM, CARD_MM } from './reach.mjs';

const $ = (s, el = document) => el.querySelector(s);
const DATA = JSON.parse($('#ee-data')?.textContent || '{}');
const BASE = DATA.base || '/';
const page = document.body.dataset.page;
const params = new URLSearchParams(location.search);
// 정적 HTML의 <template id="t-...">에 적어 둔 안내 문구를 꺼내 {이름} 자리를 채운다
const tpl = (id, v = {}) => { const t = document.getElementById(id); return t ? t.innerHTML.replace(/\{(\w+)\}/g, (_, k) => String(v[k] ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))) : ''; };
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
    const tap = a.dataset.send === 'tap';
    const text = tap ? '엄마, 폰 고르기 전에 이 링크 열고 폰을 한 손으로 쥔 채 단추 몇 개만 눌러 주세요. 30초면 끝나요.' : '엄마, 폰 고르기 전에 엄지 한 번만 재 주세요. 500원 동전 하나면 1분이면 돼요.';
    if (navigator.share) { e.preventDefault(); try { await navigator.share({ title: tap ? '엄마 손 시험' : '엄마 엄지 재기', text, url }); } catch { /* 취소 */ } return; }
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
function figSvg(ph, layers, { scale = 2.2, mark = true, targets = null } = {}) {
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
  if (targets && ph.kind !== 'folder') body += marksSvg(targets, { scale, ox: pad, oy: pad });
  return `<svg viewBox="0 0 ${W.toFixed(1)} ${H.toFixed(1)}" role="img" aria-label="${esc(ph.name)} 화면(${w}×${h}mm)에 엄지 범위를 겹친 그림"><rect x="${pad}" y="${pad}" width="${w * scale}" height="${h * scale}" rx="${3 * scale}" fill="rgba(243,236,217,.06)" stroke="var(--cream)" stroke-width="2"/>${ph.kind !== 'folder' ? `<rect x="${pad}" y="${pad}" width="${w * scale}" height="${12 * scale}" fill="none" stroke="var(--cream-dim)" stroke-dasharray="2 3"/>` : ''}${body}</svg>`;
}

// ---------- 결과 목록 그리기 ----------
// 대표 폰 하나는 크게(AI가 쓴 화면 칭찬과 나란히, 두 번째 사람도 겹침), 나머지는 한 줄씩.
function renderFit(listEl, phones, people) {
  if (!phones.length) {
    listEl.innerHTML = `<li class="state">${tpl('t-res-empty')}</li>`;
    return;
  }
  const [a, b] = people;
  const feat = phones.find(p => p.kind !== 'folder');
  const rest = phones.filter(p => p !== feat);
  let html = '';
  if (feat) {
    const ra = describe(feat, a.env), rb = b ? describe(feat, b.env) : null;
    const ta = reachTargets(a.env, a.hand, feat.screen), tb = b ? reachTargets(b.env, b.hand, feat.screen) : null;
    const okN = r => r.filter(t => t.ok).length;
    const q = DATA.featureQuote;
    html += `<li class="feature" data-id="${feat.id}"><div class="feature-fig">${figSvg(feat, people, { targets: ta })}</div><div><p class="small dim">AI 효도폰 답 ${esc(DATA.window)} ${feat.trials}번 중 <a href="${feat.entUrl}">${feat.mentions}번 꼽힌 폰</a></p><h3>${esc(feat.name)}</h3>${q ? `<p class="ai-said"><span class="small dim">AI가 쓴 말</span><q>${esc(q.text)}</q><span class="small dim">${esc(q.who)}</span></p>` : ''}
      <p class="small dim">AI가 이 폰으로 하시라던 일의 단추에 엄지가 닿음</p>
      <div class="who-pcts"><div><span class="sw sw-a"></span>${esc(a.who)}<div class="pct num">${okN(ta)}<span class="of">/${ta.length}</span></div><span class="small">화면 넓이 ${ra.pct}%</span></div>${rb ? `<div><span class="sw sw-b"></span>${esc(b.who)}<div class="pct num pct-b">${okN(tb)}<span class="of">/${tb.length}</span></div><span class="small">화면 넓이 ${rb.pct}%</span></div>` : ''}</div>
      <div class="tasks">${taskListHtml(ta, DATA.tasks || {})}</div><div class="acts"><button type="button" data-life="${feat.id}">실제 크기로 대 보기</button><a href="${BASE}phones/${feat.id}/">치수·AI 답</a><a href="${feat.entUrl}">GenRank.com</a></div></div></li>`;
  }
  html += rest.map(ph => {
    const r = describe(ph, a.env), r2 = b && ph.kind !== 'folder' ? describe(ph, b.env) : null;
    return `<li class="row" data-id="${ph.id}">${figSvg(ph, people, { scale: 0.9, mark: false })}<div><h3>${esc(ph.name)} <a class="small dim num" href="${ph.entUrl}">${ph.mentions}/${ph.trials} GenRank</a></h3>${r.pct == null ? '' : (() => { const t1 = reachTargets(a.env, a.hand, ph.screen); const t2 = b ? reachTargets(b.env, b.hand, ph.screen) : null; return `<div class="pct num">${t1.filter(t => t.ok).length}<span class="of">/${t1.length}</span>${t2 ? ` <span class="pct-b">· ${t2.filter(t => t.ok).length}/${t2.length}</span>` : ''}</div><p class="small">단추 닿음 · 화면 넓이 ${r.pct}%</p>`; })()}<p class="say small">${r.pct == null ? r.say : `위로 <b class="num">${r.c.topReachMm}mm</b> / 화면 높이 <span class="num">${ph.screen.h}mm</span> · 맨 위 띠 <b class="num">${r.c.topStrip}%</b>`}</p><div class="acts">${ph.kind !== 'folder' ? `<button type="button" data-life="${ph.id}">실제 크기</button>` : ''}<a href="${BASE}phones/${ph.id}/">치수·AI 답</a></div></div></li>`;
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
  g.font = F(34, 600); g.fillStyle = '#c9c2ad'; g.fillText(`AI가 권한 ${ph.name}로 카톡·유튜브 하실 때`, 72, 232);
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
  reachTargets(people[0].env, people[0].hand, ph.screen).forEach((t, i) => {
    const cx = ox + t.x * scale, cy = oy + Math.max(t.y, 4.2) * scale, rr = 4.2 * scale;
    g.beginPath(); g.arc(cx, cy, rr, 0, Math.PI * 2);
    if (t.ok) { g.fillStyle = '#ff7a1a'; g.fill(); } else { g.fillStyle = '#1d3a2c'; g.fill(); g.strokeStyle = '#f3ecd9'; g.lineWidth = 3; g.stroke(); }
    g.fillStyle = t.ok ? '#1b241f' : '#f3ecd9'; g.font = F(Math.round(rr * 1.2), 800); g.textAlign = 'center'; g.fillText(String(i + 1), cx, cy + rr * 0.42); g.textAlign = 'left';
  });
  let y = 360;
  people.forEach((p, i) => {
    const r = describe(ph, p.env);
    g.fillStyle = i === 0 ? '#ff7a1a' : '#f3ecd9'; g.fillRect(560, y - 30, 28, 28);
    g.font = F(38, 700); g.fillStyle = '#f3ecd9'; g.fillText(p.who, 604, y - 4);
    const tr = reachTargets(p.env, p.hand, ph.screen), okN = tr.filter(t => t.ok).length;
    g.font = F(110, 850); g.fillStyle = i === 0 ? '#ff7a1a' : '#f3ecd9'; g.fillText(`${okN}/${tr.length}`, 560, y + 104);
    g.font = F(30, 500); g.fillStyle = '#c9c2ad'; g.fillText('AI가 하시라던 일의 단추에 닿음', 560, y + 152);
    const no = tr.filter(t => !t.ok).map(t => t.short);
    g.fillText(no.length ? `안 닿음: ${no.slice(0, 3).join(', ')}` : '모두 닿음', 560, y + 192);
    y += 290;
  });
  g.font = F(28, 500); g.fillStyle = '#c9c2ad';
  const tk = DATA.tasks || {};
  const lines = [`AI 효도폰 답 ${tk.kakao?.total ?? ''}개 중 카카오톡 ${tk.kakao?.n ?? ''}개, 유튜브 ${tk.youtube?.n ?? ''}개가 하시라고 함`, '이 자세에서 닿은 기록 (측정 오차 ±5mm, 단추 자리는 안드로이드 기본 배치 어림)', `AI 효도폰 답 ${DATA.window} ${ph.trials}번 중 ${ph.mentions}번 꼽힌 폰`, `출처: GenRank.com · 폰 치수: 제조사 공식 사양`, 'coo001.github.io/eomma-eomji'];
  lines.forEach((t, i) => g.fillText(t, 72, 1070 + i * 44));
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
  const tap = readTapQuery(params);
  if (tap && !params.get('state')) { pageTapResult(tap); return; }
  const state = params.get('state');
  if (state === 'slow') { box.innerHTML = tpl('t-res-slow'); await new Promise(r => setTimeout(r, 2500)); }
  const dec = state === 'error' ? null : decodeEnvelope(params.get('m') || '');
  if (!dec) {
    box.innerHTML = tpl('t-res-error');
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
  const featPh = phones.find(p => p.kind !== 'folder');
  const featT = featPh ? reachTargets(dec.env, dec.hand, featPh.screen) : null;
  const proxyNote = proxy ? `<p class="small">직접 잰 값이 아니라, ${proxy[0] === 's' ? '아들' : '딸'} 손으로 잰 범위를 사이즈코리아 손 길이 가운데값 비율(${DATA.proxyRatio[proxy]})로 늘이거나 줄인 <b>추정</b>입니다.</p>` : '';
  box.innerHTML = `
    <p class="tag-measured">측정값 · ${esc(who)} · ${side}${dec2 ? ` · ${esc(people[1].who)}와 겹쳐 보기` : ''}</p>
    ${featT ? `<h1>AI가 이 폰으로 하시라던 일, <em>${esc(who)}</em> 엄지는 단추 <span class="num">${featT.filter(t => t.ok).length}/${featT.length}</span>에 닿았습니다</h1>
    <p class="lead">${esc(featPh.name)} 화면에 같은 자세로 쥐었다고 보고 겹쳤습니다. 엄지는 아래 모서리에서 <span class="num">${maxR}mm</span>까지 닿았고, 안 닿은 단추는 ${esc(featT.filter(t => !t.ok).map(t => t.short).join(', ') || '없음')}입니다. 오차 ±5mm.</p>` : `<h1><em>${esc(who)}</em> 엄지는 화면 아래 모서리에서 <span class="num">${maxR}mm</span>까지 닿았습니다</h1>`}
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


// ---------- 최신 측정 주 확인 (느림·실패를 화면에 알림) ----------
// 첫 HTML은 빌드 때 자료로 만든다. 브라우저나 중간 캐시가 옛 화면을 줄 수 있어, 열 때 data/week.json을 한 번 더 읽는다.
// ?week=slow, ?week=fail 로 느린 응답·실패 화면을 확인할 수 있다.
async function checkWeek() {
  const box = $('#week-status'); if (!box) return;
  const mine = document.body.dataset.latest;
  const test = params.get('week');
  const url = test === 'fail' ? `${BASE}data/no-such-week.json` : `${BASE}data/week.json?t=${Date.now()}`;
  const ctl = new AbortController();
  const slow = setTimeout(() => { box.innerHTML = tpl('t-week-slow', { week: kDay(mine) }); box.dataset.state = 'slow'; }, 3000);
  const stop = setTimeout(() => ctl.abort(), 10000);
  try {
    if (test === 'slow') await new Promise(r => setTimeout(r, 3600));
    const res = await fetch(url, { signal: ctl.signal, cache: 'no-store' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const j = await res.json();
    if (j.latest_week && j.latest_week > mine) {
      box.innerHTML = tpl('t-week-newer', { week: kDay(j.latest_week) });
      box.dataset.state = 'newer';
      $('#week-reload').addEventListener('click', () => location.reload());
    } else { box.innerHTML = tpl('t-week-ok', { week: kDay(mine) }); box.dataset.state = 'ok'; }
  } catch (e) {
    box.innerHTML = tpl('t-week-fail', { week: kDay(mine), why: e.name === 'AbortError' ? '(10초 넘게 응답 없음)' : '' });
    box.dataset.state = 'error';
    $('#week-retry').addEventListener('click', () => { params.delete('week'); box.textContent = '다시 확인하는 중입니다'; checkWeek(); });
  } finally { clearTimeout(slow); clearTimeout(stop); }
}
const kDay = w => { if (!w) return ''; const [y, m, d] = w.split('-').map(Number); return `${y}년 ${m}월 ${d}일`; };

// ---------- 첫 화면: 손가락으로 끌어 어림 + 가족 엄지 ----------
function pageHome() {
  tapHome();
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
    const res = reachTargets(env, hand, p.screen);
    $('#play-marks').innerHTML = marksSvg(res);
    $('#play-ok').textContent = res.filter(t => t.ok).length;
    $('#play-tasks').innerHTML = taskListHtml(res, DATA.tasks || {});
    $('#play-name').textContent = p.name;
    $('#play-say').innerHTML = `화면 넓이 <b class="num" id="play-pct">${c.percent}%</b> 닿음 · 위로 <b class="num">${c.topReachMm}mm</b> / 화면 높이 ${h}mm`;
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
    st.r = Math.max(30, Math.min(170, Math.hypot(x, y))); st.person = null; draw();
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
  checkWeek();
}

// 저장한 가족 엄지로 이번 주 새로 꼽힌 폰과 AI가 꼽은 폰을 바로 계산
function family(ms) {
  const box = $('#family'); if (!box) return;
  const taps = savedTaps();
  const tapHtml = taps.length ? `<ul class="tap-hist">${taps.map(x => { const m = decodeTap(x.t), sm = summarizeTap(m), ph = DATA.phones.find(p => p.id === x.p); return `<li><a href="${tapUrl({ marks: m, phoneId: x.p, hand: x.h, who: x.w, calibrated: !!x.c, fullscreen: true })}">${esc(x.w)} 손 시험</a> · ${esc(ph?.name || '')} 단추 <b class="num">${sm.ok}/${sm.tested}</b> 눌림 · ${new Date(x.at).toLocaleDateString('ko-KR')}</li>`; }).join('')}</ul>` : '';
  if (!ms.length) { if (tapHtml) box.innerHTML = tapHtml; return; }
  const touch = DATA.phones.filter(p => p.kind !== 'folder');
  const newIds = new Set((DATA.weekly?.added || []).map(x => x.phoneId).filter(Boolean));
  const list = [...touch.filter(p => newIds.has(p.id)), ...touch.filter(p => !newIds.has(p.id))].slice(0, 6);
  const people = ms.slice(0, 3).map(m => ({ ...decodeEnvelope(m.code), who: m.who, code: m.code }));
  box.innerHTML = `<div class="table-scroll"><table><thead><tr><th>폰</th>${people.map(p => `<th>${esc(p.who)}</th>`).join('')}</tr></thead><tbody>${list.map(ph => `<tr><td><a href="${BASE}phones/${ph.id}/">${esc(ph.name)}</a>${newIds.has(ph.id) ? ' <span class="new">이번 주 새로</span>' : ''}</td>${people.map(p => `<td class="num">${describe(ph, p.env).pct}%</td>`).join('')}</tr>`).join('')}</tbody></table></div><p class="small dim">이 기기에 저장된 측정값으로 계산한 닿은 넓이입니다. 매주 AI 답이 바뀌면 이 표도 바뀝니다.</p>${tapHtml}`;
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

// ---------- 엄마 손 시험 ----------
// 추천 폰 화면을 실제 크기로 그리고, AI가 하시라던 일의 단추를 하나씩 띄운다. 눌린 것만 '닿음'.
const savedTaps = () => (store.get('ee.t') || []).filter(x => decodeTap(x.t));
function rememberTap(x) { const l = savedTaps().filter(y => y.w !== x.w); l.unshift(x); store.set('ee.t', l.slice(0, 4)); }
const tapUrl = o => `${BASE}r/?${tapQuery(o)}`;
const mmTxt = v => (Math.round(v * 10) / 10).toFixed(1);
const grSrc = when => `<a class="gr-src" href="${esc(DATA.qUrl)}">출처: GenRank.com ‘${esc(DATA.qText)}’, ${esc(when)}</a>`;
function tapQuoteHtml(id, { link = true } = {}) {
  const t = TARGETS.find(x => x.id === id), q = (DATA.tapQuotes || {})[id], tk = DATA.tasks || {};
  if (t.task === 'top') return `<span class="tq0">AI 효도폰 답 ${tk.top?.total ?? ''}개 중 알림창·화면 위쪽을 말한 답은 ${tk.top?.n ?? 0}개였습니다. 그래도 카톡이 오면 여기를 내립니다.</span>${link ? `<span class="qw">${grSrc(DATA.window)}</span>` : ''}`;
  return q ? `<q>${esc(q.text)}</q><span class="qw">${esc(q.who)} · ${link ? grSrc(q.week) : esc(q.week)}</span>` : '';
}

function tapHome() {
  const box = $('#tap'); if (!box) return;
  const all = DATA.phones.filter(p => p.kind !== 'folder');
  const st = { hand: 'right', id: $('#tap-phone').value || all[0]?.id };
  const saved = savedPpm();
  let ppm = saved?.ppm || guessPpm({ ua: navigator.userAgent, w: screen.width, h: screen.height }), calibrated = !!saved;
  const preset = params.get('who'); if (preset) $('#tap-who').value = preset.slice(0, 12);
  const cal = $('#tap-cal'), coin = $('#tap-coin'), sl = $('#tap-size');
  const drawCoin = () => { const px = Math.round(ppm * COIN_500_MM); coin.style.width = coin.style.height = `${px}px`; $('#tap-ppm').textContent = `1mm = ${ppm.toFixed(2)}px`; };
  sl.min = 3; sl.max = 14; sl.step = 0.01; sl.value = ppm;
  sl.addEventListener('input', () => { ppm = Math.min(Number(sl.value), (innerWidth - 24) / COIN_500_MM); drawCoin(); fit(); });
  const coarse = matchMedia('(pointer: coarse)').matches;
  // 동전 맞추기는 접어 둔 '더 정확히 맞추기'. 시작 조건이 아니다. 결과 화면에서 ?cal=1#tap-cal로 열어 올 수 있다.
  const calSum = $('summary', cal);
  const calLabel = () => { calSum.textContent = calibrated ? `더 정확히 맞추기 (500원 동전 · 맞춤 1mm = ${ppm.toFixed(2)}px)` : '더 정확히 맞추기 (500원 동전)'; };
  if (params.get('cal') === '1') { cal.open = true; setTimeout(() => cal.scrollIntoView({ block: 'center' }), 50); }
  calLabel(); drawCoin();
  $('#tap-cal-ok').addEventListener('click', () => { store.set('ee.ppm', { ppm, key: deviceKey(), method: 'coin', at: Date.now() }); calibrated = true; cal.open = false; calLabel(); fit(); $('#tap-start').scrollIntoView({ block: 'center' }); });
  const ph = () => all.find(p => p.id === st.id) || all[0];
  // 시작 전 어림: 기기 화면 전체(CSS px)를 mm로. 시작하면 실제 보이는 화면으로 다시 잰다.
  const viewNow = () => (coarse ? { w: screen.width / ppm, h: screen.height / ppm } : { w: innerWidth / ppm, h: innerHeight / ppm });
  function fit() {
    const p = ph(), v = viewNow(), fc = fitCheck(p.screen, v, st.hand);
    $('#tap-phone-name').textContent = p.name;
    const start = $('#tap-start');
    const mm = v2 => String(Math.round(v2));
    const sizeNote = calibrated || !coarse ? '' : /Android/.test(navigator.userAgent) ? ' 크기는 흔한 6.7형으로 어림했습니다.' : ' 크기는 어림입니다.';
    let msg;
    if (!coarse) { msg = `손에 쥐는 폰이 아닌 것 같아 마우스로 흐름만 봅니다(이 창에 들어오는 단추 ${fc.testable}개). 폰에서 열면 실제 크기로 시험합니다.`; start.textContent = '흐름만 보기'; start.disabled = fc.testable === 0; }
    else if (fc.testable === 0) { msg = `<b>지금 화면에서는 ${esc(p.name)} 단추를 하나도 띄울 수 없습니다.</b> 더 큰 폰으로 열어 주세요.`; start.disabled = true; }
    else if (fc.smaller) {
      const outN = fc.out.map(id => TARGETS.find(t => t.id === id).short);
      msg = `<b>지금 폰(약 ${mm(v.w)}×${mm(v.h)}mm)이 ${esc(p.name)}(${mm(p.screen.w)}×${mm(p.screen.h)}mm)보다 작습니다.</b> ${outN.length ? `${esc(outN.join(', '))} ${outN.length}개는 화면 밖이라 시험할 수 없어 범위 안 ${fc.testable}개만 시험합니다.` : '단추는 모두 화면 안에 들어옵니다.'}`;
      start.textContent = outN.length ? `범위 안 ${fc.testable}개만 시험하기` : '한 손으로 쥐고 시작'; start.disabled = false;
    } else { msg = `지금 폰 약 ${mm(v.w)}×${mm(v.h)}mm, ${esc(p.name)} ${mm(p.screen.w)}×${mm(p.screen.h)}mm. 단추 ${fc.testable}개를 모두 시험합니다.`; start.textContent = '한 손으로 쥐고 시작'; start.disabled = false; }
    $('#tap-fit').innerHTML = msg + sizeNote + ` 4초씩, 길어도 ${Math.ceil(MAX_MS / 1000)}초.`;
    $('#tap-fit').dataset.smaller = String(fc.smaller); $('#tap-fit').dataset.testable = String(fc.testable);
  }
  $('#tap-phone').addEventListener('change', e => { st.id = e.target.value; fit(); });
  box.querySelectorAll('[data-tap-hand]').forEach(b => b.addEventListener('click', () => { st.hand = b.dataset.tapHand; box.querySelectorAll('[data-tap-hand]').forEach(x => x.setAttribute('aria-pressed', String(x === b))); fit(); }));
  addEventListener('resize', fit);
  fit();
  $('#tap-start').addEventListener('click', () => runTap({ ph: ph(), hand: st.hand, ppm, calibrated, who: ($('#tap-who').value || '').trim().slice(0, 12) || '엄마' }));
}

async function runTap(o) {
  const ov = document.createElement('div'); ov.className = 'tap-run'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-label', '엄마 손 시험');
  ov.innerHTML = `<div class="tap-frame"></div><button class="tap-btn" type="button"></button><div class="tap-card"><p class="tap-step small num"><span id="tap-n"></span> <span id="tap-left"></span></p><p class="tap-ai" id="tap-ai"></p><p class="tap-do" id="tap-do"></p><div class="tap-bar"><i id="tap-bar"></i></div><p class="tap-miss small" id="tap-miss" aria-live="polite"></p><div class="tap-ctl"><button type="button" class="btn ghost" id="tap-skip">못 닿아요</button><button type="button" class="tap-quit small" id="tap-quit">그만하기</button></div></div>`;
  document.body.appendChild(ov);
  const fs = await (document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }).then(() => true).catch(() => false)) || false;
  if (fs) await new Promise(r => setTimeout(r, 300));
  const { ph, hand, ppm } = o, W = innerWidth, H = innerHeight;
  const view = { w: W / ppm, h: H / ppm };
  const placed = placeTargets(ph.screen, view, hand);
  const frame = $('.tap-frame', ov), btn = $('.tap-btn', ov), card = $('.tap-card', ov);
  const fx = hand === 'left' ? 0 : W - ph.screen.w * ppm, fy = H - ph.screen.h * ppm;
  Object.assign(frame.style, { left: `${fx}px`, top: `${fy}px`, width: `${ph.screen.w * ppm}px`, height: `${ph.screen.h * ppm}px` });
  // 안내 카드는 위쪽 단추(약 16mm)와 아래쪽 단추(약 24mm) 사이에 둔다
  const top = Math.max(0, fy) + 16 * ppm, bottom = 24 * ppm;
  Object.assign(card.style, { top: `${top}px`, bottom: `${bottom}px`, left: `${Math.max(0, fx) + 10}px`, right: `${Math.max(0, W - (fx + ph.screen.w * ppm)) + 10}px` });
  const d = BTN_MM * ppm; btn.style.width = btn.style.height = `${d}px`;
  const marks = {}, times = {};
  const testable = placed.filter(t => t.inside);
  let quit = false;
  $('#tap-quit', ov).addEventListener('click', () => { quit = true; });
  const t0 = performance.now();
  for (const [i, t] of placed.entries()) {
    if (quit) break;
    if (!t.inside) { marks[t.id] = 'x'; continue; }
    const k = testable.indexOf(t);
    $('#tap-n', ov).textContent = `${k + 1}/${testable.length}`;
    $('#tap-ai', ov).innerHTML = tapQuoteHtml(t.id, { link: false });
    $('#tap-do', ov).innerHTML = `<b>${esc(t.label)}</b> 단추를 엄지로 누르세요`;
    $('#tap-miss', ov).textContent = '';
    btn.style.left = `${t.x * ppm - d / 2}px`; btn.style.top = `${t.y * ppm - d / 2}px`;
    btn.setAttribute('aria-label', t.label); btn.dataset.t = t.id; btn.className = 'tap-btn on'; btn.textContent = String(i + 1);
    const bar = $('#tap-bar', ov); bar.style.transition = 'none'; bar.style.width = '100%'; void bar.offsetWidth; bar.style.transition = `width ${TAP_MS}ms linear`; bar.style.width = '0%';
    const res = await new Promise(resolve => {
      const s = performance.now();
      const done = v => { clearTimeout(timer); clearInterval(tick); btn.onpointerdown = null; ov.onpointerdown = null; $('#tap-skip', ov).onclick = null; resolve({ v, ms: Math.round(performance.now() - s) }); };
      const timer = setTimeout(() => done('0'), TAP_MS);
      const tick = setInterval(() => { if (quit) done(null); $('#tap-left', ov).textContent = `· 남은 시간 ${Math.max(0, Math.ceil((MAX_MS - (performance.now() - t0)) / 1000))}초`; }, 200);
      btn.onpointerdown = e => { e.stopPropagation(); e.preventDefault(); done('1'); };
      ov.onpointerdown = e => { if (e.target.closest('.tap-ctl')) return; $('#tap-miss', ov).textContent = '단추 밖을 눌렀습니다. 남은 시간 안에 다시 눌러 보세요.'; };
      $('#tap-skip', ov).onclick = () => done('0');
    });
    if (res.v == null) break;
    marks[t.id] = res.v; times[t.id] = res.ms;
    btn.className = `tap-btn ${res.v === '1' ? 'hit' : 'miss'}`;
    $('#tap-do', ov).innerHTML = res.v === '1' ? '<b>눌렀습니다</b>' : '<b>못 닿음</b>으로 남깁니다';
    await new Promise(r => setTimeout(r, GAP_MS));
  }
  if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
  if (quit || !Object.values(marks).some(v => v === '1' || v === '0')) { ov.remove(); return; }
  const q = { marks, phoneId: ph.id, hand, who: o.who, calibrated: o.calibrated, fullscreen: fs || !/iP(hone|od)/.test(navigator.userAgent) };
  const code = encodeTap(marks);
  rememberTap({ t: code, p: ph.id, h: hand, w: o.who, c: o.calibrated ? 1 : 0, at: Date.now() });
  ov.dataset.done = '1';
  location.href = tapUrl(q);
}

function tapFigSvg(ph, marks, scale = 2.2) {
  const r = BTN_MM / 2, w = ph.screen.w, h = ph.screen.h;
  const ms = ORDER.map((id, i) => {
    const t = TARGETS.find(x => x.id === id), p = targetPoint(t, ph.screen);
    const cx = Math.min(Math.max(p.x, r), w - r), cy = Math.min(Math.max(p.y, r), h - r), v = marks[id];
    return `<g class="mk ${v === '1' ? 'mk-ok' : v === '0' ? 'mk-no' : 'mk-out'}" data-t="${id}"><circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${r.toFixed(1)}"/><text x="${cx.toFixed(1)}" y="${(cy + r * 0.42).toFixed(1)}" text-anchor="middle" font-size="${(r * 1.1).toFixed(1)}">${i + 1}</text></g>`;
  }).join('');
  return `<svg class="tap-fig" viewBox="-2 -2 ${w + 4} ${h + 4}" width="${Math.round(w * scale)}" role="img" aria-label="${esc(ph.name)} 화면 위 단추 ${ORDER.length}개의 시험 결과"><rect x="0" y="0" width="${w}" height="${h}" rx="3" fill="rgba(243,236,217,.06)" stroke="#f3ecd9" stroke-width=".8"/>${ms}</svg>`;
}

async function makeTapCard(ph, tap, sum) {
  await document.fonts?.ready;
  const W = 1080, H = 1350, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const g = cv.getContext('2d');
  const F = (s, wt = 700) => `${wt} ${s}px "Pretendard Variable", Pretendard, "Apple SD Gothic Neo", sans-serif`;
  g.fillStyle = '#1d3a2c'; g.fillRect(0, 0, W, H);
  g.strokeStyle = 'rgba(243,236,217,.08)'; g.lineWidth = 1;
  for (let x = 0; x < W; x += 36) { g.beginPath(); g.moveTo(x + .5, 0); g.lineTo(x + .5, H); g.stroke(); }
  for (let y = 0; y < H; y += 36) { g.beginPath(); g.moveTo(0, y + .5); g.lineTo(W, y + .5); g.stroke(); }
  g.fillStyle = '#ff7a1a'; g.font = F(34, 800); g.fillText('엄마 엄지 · 손 시험', 72, 100);
  g.fillStyle = '#f3ecd9'; g.font = F(56, 850); g.fillText(`${tap.who || '엄마'} 손으로 눌러 본 결과`, 72, 178);
  g.font = F(34, 600); g.fillStyle = '#c9c2ad'; g.fillText(`AI가 권한 ${ph.name} 화면, 실제 크기·자리 단추`, 72, 232);
  const scale = Math.min(700 / ph.screen.h, 380 / ph.screen.w), ox = 100, oy = 300, r = BTN_MM / 2;
  g.beginPath(); g.roundRect(ox, oy, ph.screen.w * scale, ph.screen.h * scale, 14); g.fillStyle = 'rgba(243,236,217,.06)'; g.fill(); g.strokeStyle = '#f3ecd9'; g.lineWidth = 4; g.stroke();
  ORDER.forEach((id, i) => {
    const t = TARGETS.find(x => x.id === id), p = targetPoint(t, ph.screen), v = tap.marks[id];
    const cx = ox + Math.min(Math.max(p.x, r), ph.screen.w - r) * scale, cy = oy + Math.min(Math.max(p.y, r), ph.screen.h - r) * scale, rr = r * scale;
    g.beginPath(); g.arc(cx, cy, rr, 0, Math.PI * 2);
    if (v === '1') { g.fillStyle = '#ff7a1a'; g.fill(); }
    else if (v === '0') { g.fillStyle = '#1d3a2c'; g.fill(); g.strokeStyle = '#f3ecd9'; g.lineWidth = 3; g.stroke(); }
    else { g.setLineDash([8, 8]); g.strokeStyle = '#8f8a78'; g.lineWidth = 3; g.stroke(); g.setLineDash([]); }
    g.fillStyle = v === '1' ? '#1b241f' : '#f3ecd9'; g.font = F(Math.round(rr * 1.1), 800); g.textAlign = 'center'; g.fillText(String(i + 1), cx, cy + rr * 0.42); g.textAlign = 'left';
  });
  g.font = F(130, 850); g.fillStyle = '#ff7a1a'; g.fillText(`${sum.ok}/${sum.tested}`, 560, 470);
  g.font = F(32, 600); g.fillStyle = '#f3ecd9'; g.fillText('실제로 누른 단추', 560, 524);
  g.font = F(29, 500); g.fillStyle = '#c9c2ad';
  const nm = v => ORDER.filter(id => tap.marks[id] === v).map(id => TARGETS.find(t => t.id === id).short);
  const lineR = [`못 누름: ${nm('0').join(', ') || '없음'}`, ...(sum.out ? [`시험 못 함(화면 밖): ${nm('x').join(', ')}`] : []), `${tap.hand === 'left' ? '왼손' : '오른손'} · 단추 하나에 ${TAP_MS / 1000}초`, ...(tap.calibrated ? [] : ['화면 크기 어림(동전으로 안 맞춤)'])];
  lineR.forEach((t, i) => g.fillText(t, 560, 590 + i * 46));
  const tk = DATA.tasks || {};
  const lines = [`AI 효도폰 답 ${tk.kakao?.total ?? ''}개 중 카카오톡 ${tk.kakao?.n ?? ''}개, 유튜브 ${tk.youtube?.n ?? ''}개가 하시라고 함`, '눌린 단추만 셈 · 단추 자리는 안드로이드 기본 배치 어림 · 다른 손을 썼는지는 모름', `${ph.name}: AI 효도폰 답 ${DATA.window} ${ph.trials}번 중 ${ph.mentions}번 꼽힘`, '출처: GenRank.com · 폰 치수: 제조사 공식 사양', 'coo001.github.io/eomma-eomji'];
  g.font = F(27, 500); lines.forEach((t, i) => g.fillText(t, 72, 1070 + i * 44));
  return new Promise(res => cv.toBlob(res, 'image/png'));
}

function pageTapResult(tap) {
  const box = $('#result');
  const touch = DATA.phones.filter(p => p.kind !== 'folder');
  const ph = touch.find(p => p.id === tap.phoneId) || touch[0];
  if (!ph) { box.innerHTML = tpl('t-res-nophone'); document.querySelectorAll('.after-result').forEach(e => { e.hidden = true; }); return; }
  const who = tap.who || '이 분', s = summarizeTap(tap.marks);
  const nm = v => ORDER.filter(id => tap.marks[id] === v).map(id => TARGETS.find(t => t.id === id).short);
  const rows = ORDER.map((id, i) => { const t = TARGETS.find(x => x.id === id), v = tap.marks[id]; return `<li class="${v === '1' ? 'ok' : v === '0' ? 'no' : 'out'}" data-t="${id}"><span class="n">${i + 1}</span><b>${esc(t.label)}</b> <b class="res">${v === '1' ? '눌렀음' : v === '0' ? `${TAP_MS / 1000}초 안에 못 누름` : '시험 못 함 · 화면 밖'}</b><br>${tapQuoteHtml(id)}</li>`; }).join('');
  box.innerHTML = `
    <p class="tag-measured">손 시험 · ${esc(who)} · ${tap.hand === 'left' ? '왼손' : '오른손'} · ${esc(ph.name)} 화면${tap.calibrated ? '' : ' · 크기 어림'}</p>
    <h1>AI가 이 폰으로 하시라던 일, <em>${esc(who)}</em> 엄지는 단추 ${s.tested}개 중 <span class="num">${s.ok}개</span>를 실제로 눌렀습니다</h1>
    <p class="lead">${esc(ph.name)} 화면의 실제 크기·자리에 띄운 단추 ${s.tested}개 가운데 ${TAP_MS / 1000}초 안에 누른 것만 셌습니다. 못 누른 단추: ${esc(nm('0').join(', ') || '없음')}.${s.out ? ` ${esc(nm('x').join(', '))} 단추 ${s.out}개는 지금 폰 화면이 ${esc(ph.name)}보다 작아 시험하지 못했습니다(못 닿음으로 세지 않음).` : ''}</p>
    <div class="tap-res">${tapFigSvg(ph, tap.marks)}<ol class="tap-list res">${rows}</ol></div>
    <p class="small">이 결과는 ‘이 자세로 이 단추를 눌렀다·못 눌렀다’는 기록입니다. 단추 자리는 안드로이드 기본 배치(Material Design 3) 어림이라 실제 카카오톡·유튜브와 몇 mm 다를 수 있습니다. 한 손으로만 눌렀는지, 다른 손이 거들었는지는 기계가 알 수 없습니다.${tap.calibrated ? '' : ' 화면 크기를 동전으로 맞추지 않아 단추 크기·자리도 어림입니다.'}${tap.fullscreen ? '' : ' 전체 화면이 되지 않아, 아래 도구 막대 높이만큼 단추가 위로 올라가 실제보다 어렵게 나왔을 수 있습니다.'}</p>
    ${nm('0').length ? `<p class="small"><b>못 누른 단추가 있다면</b> 매장에서 그 폰의 한 손 조작 모드를 켜 보세요(아래 단계). AI 효도폰 답 ${DATA.tasks?.top?.total ?? ''}개 중 한 손 조작 모드를 말한 답은 없었습니다.</p>` : ''}
    ${tap.calibrated ? '' : `<p class="small" id="cal-hint"><b>더 정확히:</b> 이번 시험은 화면 크기를 어림했습니다. 500원 동전으로 크기를 맞추고 다시 하면 단추가 실제 크기에 더 가까워집니다.</p>`}
    <div class="btn-row">${tap.calibrated ? '' : `<a class="btn" id="cal-again" href="${BASE}?who=${encodeURIComponent(who)}&cal=1#tap-cal">동전으로 맞추고 다시 시험</a>`}<a class="btn ghost" href="${BASE}?who=${encodeURIComponent(who)}#tap">다시 시험하기</a><a class="btn ghost" href="${BASE}measure/?who=${encodeURIComponent(who)}">보조: 엄지 범위 재기</a></div>
    <p class="src">출처 <a href="${DATA.qUrl}">GenRank.com ‘${esc(DATA.qText)}’</a> <span>${esc(DATA.window)} 측정</span> <span>치수: 제조사 공식 사양</span></p>`;
  rememberTap({ t: params.get('t'), p: ph.id, h: tap.hand, w: who, c: tap.calibrated ? 1 : 0, at: Date.now() });
  $('#cmp1')?.closest('section')?.setAttribute('hidden', '');
  const cardBtn = $('#card-btn');
  cardBtn?.addEventListener('click', async () => {
    cardBtn.textContent = '그림을 만드는 중입니다';
    const blob = await makeTapCard(ph, tap, s);
    const file = new File([blob], 'eomma-eomji-tap.png', { type: 'image/png' });
    const img = $('#card-preview'); if (img) { img.src = URL.createObjectURL(blob); img.hidden = false; }
    cardBtn.textContent = '가족에게 그림 보내기';
    try {
      if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], title: '엄마 엄지 손 시험', text: `${who} 손으로 ${ph.name} 단추 ${s.ok}/${s.tested}개를 눌렀어요` });
      else { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'eomma-eomji-tap.png'; a.click(); }
    } catch { /* 취소 */ }
  });
  $('#share')?.addEventListener('click', async () => {
    const url = location.href, b2 = $('#share');
    try { if (navigator.share) await navigator.share({ title: `${who} 손 시험`, text: `${who} 손으로 ${ph.name} 단추 ${s.ok}/${s.tested}개를 눌렀어요`, url }); else { await navigator.clipboard.writeText(url); b2.textContent = '링크를 복사했습니다'; } } catch { /* 취소 */ }
  });
  checklist();
}

dday();
staleCheck();
sendLink();
if (page === 'home') pageHome();
if (page === 'measure') pageMeasure();
if (page === 'result') pageResult();
if (page === 'phone') pagePhone();
export { radiusAt };
