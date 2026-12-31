// 정적 사이트 만들기: data/derived/genrank.json + src/specs.json + src/hand.json -> site/
// 사용: node tools/build.mjs            (실제 파생 자료)
//       node tools/build.mjs --sample   (fixtures/sample-raw 예시 자료, 키 없이)
// 환경변수 SITE_ORIGIN(기본 https://coo001.github.io), SITE_BASE(기본 /eomma-eomji/)
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { deriveDir } from '../src/derive.mjs';
import { screenSize, coverage, envelopePath } from '../src/reach.mjs';
import { TARGETS, reachTargets, marksSvg, taskListHtml, UI_SOURCE } from '../src/targets.mjs';
import { ORDER, BTN_MM, TAP_MS, MAX_MS } from '../src/taptest.mjs';
import { weeklyDiff, touchSizeSummary, modelStats, isFolderName } from '../src/insights.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ORIGIN = process.env.SITE_ORIGIN || 'https://coo001.github.io';
const BASE = process.env.SITE_BASE || '/eomma-eomji/';
const OUT = path.join(ROOT, process.env.SITE_OUT || 'site');
const HYODO = 'electronics-phones-best-general-4';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const norm = n => String(n).toLowerCase().replace(/[\s\-()_.]/g, '');
const pct = (a, b) => (b ? Math.round((100 * a) / b) : 0);
const kDate = w => { if (!w) return ''; const [y, m, d] = w.split('-').map(Number); const day = '일월화수목금토'[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]; return `${y}년 ${m}월 ${d}일(${day})`; };
const short = w => { if (!w) return ''; const [, m, d] = w.split('-').map(Number); return `${m}/${d}`; };
const cleanQuote = t => String(t).replace(/\*\*|__|`|\[\d+\]/g, '').replace(/\s*\|\s*/g, ' · ').replace(/\s+/g, ' ').replace(/^…[^\s…]{1,3}\s/, '…').replace(/(\s·)+\s*…?$/, '…').replace(/^…\s*·\s*/, '…').trim();
const MODEL_NAMES = { 'anthropic/claude-haiku-5.5': 'Claude Haiku 5.5', 'serpapi/bing-copilot': 'Bing Copilot', 'serpapi/google-ai-mode': 'Google AI Mode' };

export async function loadAll({ sample = false } = {}) {
  let data;
  if (sample) data = await deriveDir(path.join(ROOT, 'fixtures/sample-raw'), { sample: true });
  else data = JSON.parse(await fs.readFile(path.join(ROOT, 'data/derived/genrank.json'), 'utf8'));
  const specs = JSON.parse(await fs.readFile(path.join(ROOT, 'src/specs.json'), 'utf8'));
  const hand = JSON.parse(await fs.readFile(path.join(ROOT, 'src/hand.json'), 'utf8'));
  return { data, specs, hand };
}

// GenRank 엔티티 -> 공식 치수가 있는 폰
export function matchPhones(specs) {
  const res = specs.phones.map(p => ({ ...p, re: new RegExp(p.match), screen: screenSize(p.display.diag, ...p.display.res) }));
  return name => res.find(p => p.re.test(norm(name))) || null;
}

// 질문 하나에서 최근 4주 이름이 나온 폰 (같은 폰이 여러 이름이면 큰 값)
export function phonesFor(q, data, match) {
  const out = new Map();
  const others = [];
  for (const [id, c] of Object.entries(q.cells || {})) {
    if (!c.mentions) continue;
    const ent = data.entities[id]; if (!ent) continue;
    const ph = match(ent.name);
    if (!ph) { others.push({ name: ent.name, url: ent.url, mentions: c.mentions, trials: c.trials }); continue; }
    const cur = out.get(ph.id);
    if (!cur || c.mentions > cur.mentions) out.set(ph.id, { ...ph, re: undefined, mentions: c.mentions, trials: c.trials, entUrl: ent.url, entName: ent.name });
  }
  const list = [...out.values()].sort((a, b) => b.mentions - a.mentions || a.name.localeCompare(b.name, 'ko'));
  others.sort((a, b) => b.mentions - a.mentions);
  return { list, others };
}

function siteDataFor(phones, q, data, hand) {
  const g = id => hand.groups.find(x => x.id === id).p50;
  const mom = (g('f60') + g('f65')) / 2, dad = (g('m60') + g('m65')) / 2;
  const daughter = (168 + 168 + 170) / 3; // 20~34세 여성 가운데값 (보고서 No.115)
  const son = (183 + 185 + 184) / 3; // 20~34세 남성 가운데값 (보고서 No.115)
  const r = (a, b) => (a / b).toFixed(3);
  return {
    base: BASE,
    window: q?.cells_window ? `${short(q.cells_window.from)}~${short(q.cells_window.to)} 시작 주, 4주` : '',
    qUrl: q?.url || 'https://www.genrank.com/ko-kr', qText: q?.text || '',
    proxyRatio: { dm: r(mom, daughter), sm: r(mom, son), df: r(dad, daughter), sf: r(dad, son) },
    phones: phones.map(p => ({ id: p.id, name: p.name, kind: p.kind, screen: p.screen, mentions: p.mentions, trials: p.trials, entUrl: p.entUrl })),
  };
}

const LOGO = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="1.5" width="14" height="21" rx="3" fill="none" stroke="currentColor" stroke-width="2"/><path d="M19 22.5 A13 13 0 0 1 6 9.5" fill="none" stroke="#ff7a1a" stroke-width="2.4"/></svg>';

function layout({ title, desc, route, og, page, body, data, sample, latest, nav, jsonld }) {
  const url = ORIGIN + BASE + route;
  const ogUrl = ORIGIN + BASE + 'og/' + (og || 'home') + '.png';
  const navItem = (href, label, key) => `<a href="${BASE}${href}"${nav === key ? ' aria-current="page"' : ''}>${label}</a>`;
  return `<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${url}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="엄마 엄지">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${ogUrl}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:locale" content="ko_KR">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#1d3a2c">
<link rel="icon" href="${BASE}favicon.svg" type="image/svg+xml">
<link rel="preconnect" href="https://cdn.jsdelivr.net" crossorigin>
<link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css">
<link rel="stylesheet" href="${BASE}assets/style.css">
${jsonld ? `<script type="application/ld+json">${JSON.stringify(jsonld)}</script>` : ''}
</head>
<body data-page="${page}" data-latest="${esc(latest || '')}">
${sample ? '<div class="sample-band">예시 자료로 만든 화면입니다. 숫자는 실제 측정이 아닙니다.</div>' : ''}
<div class="wrap">
<header class="top"><a class="brand" href="${BASE}">${LOGO}엄마 엄지</a><nav aria-label="주 메뉴">${navItem('measure/', '재기', 'measure')}${navItem('finding/', '발견', 'finding')}${navItem('method/', '방법', 'method')}</nav></header>
<main>
${body}
</main>
<footer>
<p>출처: <a href="https://www.genrank.com/ko-kr">GenRank.com</a> · AI 답 측정 ${esc(kDate(latest))} 시작 주까지 · 방법론 v${esc(data.methodology_version || '')}</p>
<p>AI 답 속 문장은 AI가 쓴 글이라 사실과 다를 수 있습니다. 폰 치수는 제조사 공식 사양, 손 길이는 사이즈코리아 제8차 한국인 인체치수조사, 설 날짜는 우주항공청 2027년 월력요항에서 가져왔습니다. <a href="${BASE}method/">출처와 방법</a></p>
<p>엄지 측정값은 서버로 보내지 않고 이 기기와 결과 링크 안에만 남습니다. GenRank.com 개발·영상 공모전 2027 출품작.</p>
</footer>
</div>
<script type="application/json" id="ee-data">${JSON.stringify(data.client || {}).replace(/</g, '\\u003c')}</script>
<script type="module" src="${BASE}assets/app.js"></script>
</body>
</html>
`;
}

const srcLine = (q, latestNote = true) => `<p class="src"><span>출처</span> <a href="${esc(q.url)}">GenRank.com</a> <span>‘${esc(q.text)}’</span>${latestNote ? ` <span>${esc(short(q.first_week))}~${esc(short(q.latest_week))} 시작 주, ${q.weeks_count}주 측정</span>` : ''}</p>`;

function silhouette(p, maxH = 60) {
  const s = maxH / 170; // 170mm 기준
  return `<span style="width:${(p.body.w * s).toFixed(1)}px;height:${(p.body.h * s).toFixed(1)}px" aria-hidden="true"></span>`;
}

function phoneRows(list, { counts = true } = {}) {
  return `<ul class="phones">${list.map(p => `<li><a class="row-main" href="${BASE}phones/${p.id}/"><span class="sil">${silhouette(p)}</span><span><span class="nm">${esc(p.name)}</span><span class="meta">화면 ${p.screen.w}×${p.screen.h}mm · ${p.weight}g${p.kind === 'folder' ? ' · 버튼 폴더폰' : ''}${p.note ? ` · ${esc(p.note)}` : ''}</span></span></a>${counts ? `<a class="cnt" href="${esc(p.entUrl)}" title="GenRank.com ‘${esc(p.entName)}’ 페이지"><b>${p.mentions}</b>/${p.trials}<span class="gr">출처 GenRank.com</span></a>` : ''}</li>`).join('')}</ul>`;
}

function weekStrip(q) {
  const weeks = Object.entries(q.weeks).sort(([a], [b]) => a.localeCompare(b));
  const max = Math.max(1, ...weeks.map(([, w]) => w.ok));
  return `<div class="week-strip" role="img" aria-label="주마다 답 수 중 큰 화면을 칭찬한 답(검정)과 한 손 얘기를 한 답(주황)">${weeks.map(([, w]) => `<div><i class="o" style="height:${(70 * w.onehand / max).toFixed(1)}px"></i><i style="height:${(70 * w.screen / max).toFixed(1)}px"></i></div>`).join('')}</div><div class="week-labels">${weeks.map(([k]) => `<span>${short(k)}</span>`).join('')}</div><p class="legend"><span><i></i>큰 화면 칭찬</span><span><i class="o"></i>한 손으로 쥐는 얘기</span><span class="dim">주마다 답 ${weeks.map(([, w]) => w.ok).join('·')}개</span></p>`;
}

function quoteBlock(quotes, n = 3) {
  if (!quotes.length) return '<p class="dim small">이 범위에서 따로 옮길 만한 구절이 없었습니다.</p>';
  return quotes.slice(0, n).map(x => `<div class="quote"><q>${esc(cleanQuote(x.text))}</q><span class="who">${esc(short(x.week))} 시작 주 · ${esc(x.modelName || x.model_id)} 답 일부 (AI가 쓴 글)</span></div>`).join('');
}

// 바깥 근거: 원문이나 공식 초록에서 확인한 내용만 옮긴다. 수치는 원문에 있는 것만.
const EVID = {
  bergstrom: { href: 'https://doi.org/10.1145/2556288.2557354', cite: 'Bergstrom-Lehtovirta·Oulasvirta, CHI 2014', say: '폰을 쥔 손 엄지가 닿는 영역은 화면 크기·손 크기·뒤쪽 검지 위치로 정해지고, 화면이 크고 손이 작을수록 화면에서 차지하는 비율이 작아진다(참가자 20명, 모델).' },
  xiong: { href: 'https://doi.org/10.1016/j.ergon.2015.11.004', cite: 'Xiong·Muraki, International Journal of Industrial Ergonomics 53권, 2016 (초록)', say: '오른손으로 쥔 48명을 견준 결과, 고령 사용자와 엄지가 긴 사람은 화면 오른쪽·아래쪽에 닿지 않는 자리를 더 남겼고, 화면을 키워도 엄지가 닿는 넓이는 화면이 커진 비율만큼 늘지 않았다.' },
  kobayashi: { href: 'http://dl.ifip.org/db/conf/interact/interact2011-1/KobayashiHMAHI11.pdf', cite: 'Kobayashi 외, INTERACT 2011', say: '고령자 20명이 작은 기기에서 30픽셀 표적을 누를 때 한 번 이상 빗나간 비율이 39%, 50·70픽셀 표적은 6.5%·5.6%였다.' },
  wcag: { href: 'https://www.w3.org/TR/WCAG22/#target-size-minimum', cite: 'W3C WCAG 2.2 성공 기준 2.5.8·2.5.5', say: '누르는 대상은 최소 24×24 CSS 픽셀(AA), 더 엄격하게는 44×44 CSS 픽셀(AAA).' },
  kwcag: { href: 'https://nia-a11y.github.io/kwcag22tech/2/1/3', cite: '한국지능정보사회진흥원 KWCAG 2.2 2.1.3 조작 가능', say: '컨트롤은 대각선 6mm 이상, 모바일 24×24px 이상, 붙어 있으면 1px 이상 띄운다.' },
  kiosk: { href: 'https://clik.nanet.go.kr/clikr-collection/policyinfo/207/1037/2022/CLIKC6337614063940252_attach_1.pdf', cite: '한국소비자원 「키오스크(무인정보단말기) 이용 실태조사」 2022, KS X 9211:2022 6.6.3 인용', say: '키오스크의 모든 사용자 컨트롤은 사용자의 손이 닿는 범위 안에 두어야 하고 터치스크린 높이는 1,220mm를 넘을 수 없다. 조사한 20대 중 17대가 이보다 높았다.' },
};
const evLi = k => `<li>${EVID[k].say} <a href="${EVID[k].href}">${EVID[k].cite}</a></li>`;
const EVIDENCE_SHORT = `
<section class="slip evidence" aria-labelledby="h-ev">
<h2 id="h-ev">왜 직접 눌러 보나</h2>
<p class="small">단추 <b>크기</b>에는 기준이 있습니다. 시험 단추 48dp(${BTN_MM.toFixed(1)}mm)는 아래 두 기준을 넘습니다. 그런데 확인한 두 지침 어디에도 폰을 한 손으로 쥐었을 때 엄지가 <b>어디까지</b> 닿아야 하는지는 없습니다. 키오스크 지침에는 ‘손이 닿는 범위’가 있습니다.</p>
<ul class="small ev">${['wcag', 'kwcag', 'kiosk'].map(evLi).join('')}</ul>
<p class="small">닿는 범위는 사람과 폰마다 다르다는 연구가 있어, 어림 대신 엄마 손으로 눌러 봅니다.</p>
<ul class="small ev">${['bergstrom', 'xiong'].map(evLi).join('')}</ul>
</section>`;
const EVIDENCE_FULL = `
<section class="slip evidence"><h2>바깥 근거 (원문·공식 초록에서 확인한 것만)</h2>
<ul class="small ev">${['bergstrom', 'xiong', 'kobayashi', 'wcag', 'kwcag', 'kiosk'].map(evLi).join('')}</ul>
<p class="small dim">Xiong·Muraki 2016은 출판사 페이지가 열리지 않아 공식 초록과 저자 소속 대학의 요약만 확인했습니다. 이 연구들의 숫자를 이 사이트 결과에 대입하지 않습니다.</p>
</section>`;

export async function build({ sample = process.argv.includes('--sample') } = {}) {
  let weekJson = null;
  const { data, specs, hand } = await loadAll({ sample });
  const match = matchPhones(specs);
  const latest = data.latest_week;
  const modelName = id => (data.questions.flatMap(q => q.models || []).find(m => m.id === id)?.name) || MODEL_NAMES[id] || id.split('/').pop();
  const phoneQs = data.questions.filter(q => !q.tablet && !q.missing);
  const hyodo = phoneQs.find(q => q.slug === HYODO || /효도폰/.test(q.text)) || phoneQs[0];
  const pages = []; // {route, html}
  const add = (route, html) => pages.push({ route, html });
  const quotesOf = slug => data.quotes.filter(x => x.q === slug).map(x => ({ ...x, modelName: modelName(x.model_id) })).sort((a, b) => b.week.localeCompare(a.week));

  const hy = hyodo ? phonesFor(hyodo, data, match) : { list: [], others: [] };
  const client = siteDataFor(hy.list, hyodo, data, hand);
  // 대표 폰과 나란히 보여 줄 AI 화면 칭찬 한 구절: 그 폰 이름이 든 가장 최근 구절, 없으면 효도폰 질문의 최근 구절
  {
    const feat = hy.list.find(p => p.kind !== 'folder');
    const tok = feat ? feat.name.replace(/^(갤럭시|아이폰)\s*/, '').replace(/\s*5G$/, '') : null;
    const hq = data.quotes.filter(x => x.q === hyodo?.slug).sort((a, b) => b.week.localeCompare(a.week));
    const named = tok && (hq.find(x => x.text.includes(tok) && !x.text.includes('|')) || hq.find(x => x.text.includes(tok)));
    const pick = named || hq.find(x => /인치/.test(x.text) && !x.text.includes('|')) || hq[0];
    if (pick) client.featureQuote = { text: cleanQuote(pick.text), who: `${short(pick.week)} 시작 주 ${modelName(pick.model_id)} 효도폰 답 일부${named ? '' : ' (이 폰만 두고 한 말은 아님)'}` };
  }
  const T = hyodo?.totals || { answers: 0, screen: 0, onehand: 0, onehandmode: 0, screenspec: 0 };
  // AI가 하시라던 일: 일마다 답 수와 AI가 쓴 짧은 말 하나 (최신 주부터)
  const TASK_NAMES = { kakao: '카카오톡', youtube: '유튜브', videocall: '영상통화', top: '화면 맨 위' };
  const TT = hyodo?.task_totals || {};
  // 자르지 않은 문장, 시험하는 폰을 말한 문장을 먼저. 되묻는 문장이나 다른 폰만 말한 문장은 뒤로 보낸다.
  const quoteScore = x => (x.whole ? 6 : 0) + (/A37/.test(x.text) ? 4 : /A\d{2}/.test(x.text) ? -3 : 0) - (/(달라집|좁히|좁혀|알려|한 자료|불편|아니라|버튼|키패드|성능이고)/.test(x.text) ? 8 : 0) + (/(쓰시|하시|보시|즐기|편하|편리|이용|사용|자주)/.test(x.text) ? 3 : 0) - (/폴더|아이폰/.test(x.text) ? 4 : 0) - (x.text.startsWith('…') ? 1 : 0) + (x.text.length >= 24 ? 1 : 0);
  const quotesFor = k => (data.task_quotes || []).filter(x => x.q === hyodo?.slug && x.task === k).map(x => ({ ...x, text: x.text.replace(/\\([()[\]])/g, '$1').replace(/\s*\[\d+\]/g, '').replace(/\s*\[\d*…?$/, '…').trim() })).sort((a, b) => quoteScore(b) - quoteScore(a) || b.week.localeCompare(a.week));
  const quoteOf = pick => pick ? { text: pick.text, who: `${modelName(pick.model_id)} 효도폰 답 일부`, week: `${short(pick.week)} 시작 주` } : null;
  client.tasks = Object.fromEntries(Object.keys(TASK_NAMES).map(k => [k, { name: TASK_NAMES[k], n: TT[k] || 0, total: T.answers, quote: quoteOf(quotesFor(k)[0]) }]));
  client.targets = TARGETS;
  // 손 시험: 단추마다 AI가 실제로 쓴 말 하나. 단추마다 서로 다른 문장을 고른다.
  const usedQ = new Set();
  client.tapQuotes = Object.fromEntries(ORDER.map(id => {
    const t = TARGETS.find(x => x.id === id), list = quotesFor(t.task);
    const pick = list.find(x => !usedQ.has(x.text)) || list[0];
    if (pick) usedQ.add(pick.text);
    return [id, quoteOf(pick)];
  }));
  const otherKakao = phoneQs.filter(q => q !== hyodo && q.task_totals).map(q => ({ text: q.text, slug: q.slug, n: q.task_totals.kakao, total: q.totals.answers }));
  const common = { data: { ...data, client }, sample: data.sample, latest };

  // ----- 첫 화면: 바로 쓰는 놀이판 -----
  const touchList = hy.list.filter(p => p.kind !== 'folder');
  const ex = touchList[0] || null;
  const R0 = 70; // 어림 시작 반지름(mm). 잰 값이 아니라 끌기 시작점으로 둔 값
  const resEx = ex ? reachTargets(Array(19).fill(R0), 'right', ex.screen) : [];
  const topD = resEx.filter(t => t.y < 20).map(t => t.dist);
  const wd = hyodo ? weeklyDiff(hyodo, data, match) : { added: [], dropped: [], latest: null, prev: null, answers: {} };
  const ts = hyodo ? touchSizeSummary(hyodo, data, match) : { named: 0, under65: 0 };
  const folderAns = hyodo ? Object.values(hyodo.weeks).reduce((n, wk) => n + wk.answers.filter(a => a.entity_ids.some(id => isFolderName(data.entities[id]?.name))).length, 0) : 0;
  client.play = ex ? { phoneId: ex.id, r: R0 } : null;
  client.weekly = { latest: wd.latest, prev: wd.prev, added: wd.added.map(x => ({ name: x.name, phoneId: x.phoneId })) };
  weekJson = { latest_week: data.latest_week, methodology_version: data.methodology_version, weekly: client.weekly, tasks: client.tasks };
  let playStatic = '';
  if (ex) {
    const env0 = Array(19).fill(R0), c0 = coverage(env0, ex.screen.w, ex.screen.h, 1);
    const res0 = reachTargets(env0, 'right', ex.screen), ok0 = res0.filter(t => t.ok).length;
    const a = 55 * Math.PI / 180;
    playStatic = `
<section class="play" id="play" aria-labelledby="play-h">
<h2 id="play-h">보조: 끌어서 어림해 보기</h2>
<p class="small dim">손 시험을 할 수 없을 때(PC, 엄마가 곁에 없을 때) 쓰는 어림판입니다. 반지름을 끌어 맞춘 값이라 측정이 아닙니다.</p>
<div class="play-who" id="play-who" role="group" aria-label="누구 엄지"><button type="button" data-person="guess" aria-pressed="true">어림</button></div>
<div class="play-grid">
<div class="play-fig">
<svg id="play-svg" viewBox="-4 -4 ${ex.screen.w + 8} ${ex.screen.h + 8}" role="img" aria-label="폰 화면 그림. 손가락으로 끌면 엄지 범위가 바뀝니다">
<defs><clipPath id="play-clip"><rect x="0" y="0" width="${ex.screen.w}" height="${ex.screen.h}" rx="3"/></clipPath></defs>
<rect id="play-screen" x="0" y="0" width="${ex.screen.w}" height="${ex.screen.h}" rx="3" fill="rgba(243,236,217,.06)" stroke="#f3ecd9" stroke-width="1"/>
<rect id="play-top" x="0" y="0" width="${ex.screen.w}" height="12" fill="none" stroke="#c9c2ad" stroke-width=".5" stroke-dasharray="1.5 1.5"/>
<path id="play-reach" d="${envelopePath(env0, { scale: 1, w: ex.screen.w, h: ex.screen.h, hand: 'right' })}" fill="rgba(255,122,26,.45)" stroke="#ff7a1a" stroke-width="1" clip-path="url(#play-clip)"/>
<g id="play-marks">${marksSvg(res0)}</g>
<circle id="play-handle" cx="${(ex.screen.w - R0 * Math.cos(a)).toFixed(1)}" cy="${(ex.screen.h - R0 * Math.sin(a)).toFixed(1)}" r="5" fill="#ff7a1a" stroke="#1d3a2c" stroke-width="1.5"/>
</svg>
<p class="play-hint small">그림 위를 손가락으로 끌어 보세요</p>
</div>
<div class="play-read" aria-live="polite">
<p class="tag-guess" id="play-tag">어림 · 손가락으로 끌어 맞춘 반지름 ${R0}mm (잰 값 아님)</p>
<p class="play-name" id="play-name">${esc(ex.name)}</p>
<div class="pct num"><span id="play-ok">${ok0}</span><span class="of">/${res0.length}</span><small>AI가 하시라던 일의 단추에 닿음</small></div>
<p class="small" id="play-say">화면 넓이 <b class="num" id="play-pct">${c0.percent}%</b> 닿음 · 위로 <b class="num">${c0.topReachMm}mm</b> / 화면 높이 ${ex.screen.h}mm </p>
<label class="small" for="play-r">엄지 반지름</label>
<input id="play-r" type="range" min="30" max="170" step="1" value="${R0}">
<div class="seg" role="group" aria-label="쥐는 손"><button type="button" data-hand="left" aria-pressed="false">왼손</button><button type="button" data-hand="right" aria-pressed="true">오른손</button></div>
</div>
</div>
<div class="play-phones" role="group" aria-label="AI가 효도폰으로 꼽은 폰 고르기">${touchList.slice(0, 7).map((p, i) => `<a href="${BASE}phones/${p.id}/" data-phone="${p.id}" aria-pressed="${i === 0}">${esc(p.name.replace(/^갤럭시 /, ''))}<span class="num">${p.mentions}/${p.trials}</span></a>`).join('')}</div>
<p class="src"><span>폰과 숫자: AI 효도폰 답 ${esc(client.window)} ${ex.trials}번 중 이름이 나온 횟수</span> <span>출처</span> <a href="${esc(hyodo.url)}">GenRank.com ‘${esc(hyodo.text)}’</a> <span>치수: 제조사 공식 사양</span></p>
<div class="btn-row"><a class="btn" href="${BASE}measure/">정밀하게 재기 · 동전 1개, 1분</a><a class="btn ghost" href="${BASE}measure/?who=%EC%97%84%EB%A7%88" data-send="measure">엄마께 재기 링크 보내기</a></div>
<div class="tasks" id="play-tasks">${taskListHtml(res0, client.tasks)}</div>
<p class="src"><span>일과 AI가 쓴 말: AI 효도폰 답 ${T.answers}개(9주)에서 셈</span> <span>출처</span> <a href="${esc(hyodo.url)}">GenRank.com</a> <span>단추 자리: 안드로이드 기본 배치(<a href="${UI_SOURCE.url}">${UI_SOURCE.name}</a>) 어림, 앱마다 조금씩 다름</span></p>
</section>`;
  }
  const chip = x => `${x.phoneId ? `<a href="${BASE}phones/${x.phoneId}/">${esc(x.name)}</a>` : `<a href="${esc(x.url)}">${esc(x.name)}</a>`}${x.folder ? ' <span class="dim">폴더</span>' : ''}`;
  // 데이터 바로 옆에 붙이는 GenRank.com 원본 링크(정적 HTML)
  const gr = (q, when) => q ? `<a class="gr-src" href="${esc(q.url)}">출처: GenRank.com ‘${esc(q.text)}’, ${esc(when)}</a>` : '';
  const grAll = q => gr(q, `${short(q.first_week)}~${short(q.latest_week)} 시작 주 ${q.weeks_count}주`);
  const tapQ = id => {
    const q = client.tapQuotes[id], t = TARGETS.find(x => x.id === id);
    if (t.task === 'top') return `<span class="tq0">AI 효도폰 답 ${T.answers}개 중 알림창·화면 위쪽을 말한 답은 <b class="num">${client.tasks.top.n}</b>개. 그래도 카톡이 오면 여기를 내립니다.</span> <span class="qw">${grAll(hyodo)}</span>`;
    return q ? `<q>${esc(q.text)}</q> <span class="qw">${esc(q.who)} · ${gr(hyodo, q.week)}</span>` : '';
  };
  // 다시 찾을 이유: 이번 주 새로 꼽힌 폰 + 이 기기에 남은 가족 시험 기록
  const againStatic = `
<section class="again" aria-labelledby="h-again">
<h2 id="h-again">이번 주 AI가 새로 꼽은 폰</h2>
<p>${wd.added.length ? wd.added.slice(0, 8).map(chip).join(', ') : '새로 꼽힌 폰 없음'}${wd.dropped.length ? ` <span class="dim small">· 빠진 폰: ${wd.dropped.slice(0, 3).map(chip).join(', ')}</span>` : ''} <span class="qw">${esc(short(wd.latest))} 시작 주 답 ${wd.answers.latest || 0}개를 ${esc(short(wd.prev))} 시작 주와 견줌 · ${gr(hyodo, `${short(wd.latest)} 시작 주`)}</span></p>
<p class="week-status" id="week-status" role="status" aria-live="polite">이 화면은 ${esc(kDate(wd.latest))} 시작 주 측정으로 만들었습니다. 매주 화요일 새 측정이 나오면 바뀝니다.</p>
<template id="t-week-slow">최신 측정 주를 확인하는 데 오래 걸리고 있습니다. 아래 숫자는 {week} 시작 주 기준입니다.</template>
<template id="t-week-fail">최신 측정 주를 확인하지 못했습니다{why}. 아래 숫자는 {week} 시작 주 기준입니다. <button type="button" id="week-retry">다시 확인</button></template>
<template id="t-week-newer">새 측정 주({week} 시작)가 나왔습니다. <button type="button" id="week-reload">새로 고침</button></template>
<template id="t-week-ok">{week} 시작 주가 지금 나온 가장 최근 측정입니다.</template>
<h3>우리 가족 손 시험 기록</h3>
<div id="family"><p class="small dim">시험을 하면 이름·폰·누른 단추 수가 여기에 남습니다(이 기기에만). AI가 새로 꼽은 폰이 나오면 그 폰으로 다시 시험해 보세요.</p></div>
</section>`;
  const tapStatic = ex ? `
<section class="tap" id="tap" aria-labelledby="tap-h">
<h2 id="tap-h" class="visually-hidden">엄마 손 시험</h2>
<p class="lead tap-lead">AI가 권한 폰 단추를 실제 크기로 띄웁니다. 한 손으로 쥐고 눌러 보세요.</p>
<div class="btn-row tap-go"><button class="btn" type="button" id="tap-start">한 손으로 쥐고 시작</button><a class="btn ghost" href="${BASE}?who=%EC%97%84%EB%A7%88#tap" data-send="tap">엄마께 시험 링크 보내기</a></div>
<p id="tap-fit" class="tap-fit small" role="status" aria-live="polite">단추 ${ORDER.length}개, 한 개에 ${TAP_MS / 1000}초, 다 해도 ${Math.ceil(MAX_MS / 1000)}초. 4초 안에 못 누르면 ‘못 닿음’으로 남습니다.</p>
${againStatic}
<div class="tap-form">
<label class="small">누구 손인가요 <input id="tap-who" type="text" maxlength="12" placeholder="엄마"></label>
<label class="small">어느 폰 화면으로 <select id="tap-phone">${touchList.slice(0, 7).map((p, i) => `<option value="${p.id}"${i === 0 ? ' selected' : ''}>${esc(p.name.replace(/^갤럭시 /, ''))} (${p.mentions}/${p.trials})</option>`).join('')}</select></label>
<div class="seg" role="group" aria-label="쥐는 손"><button type="button" data-tap-hand="left" aria-pressed="false">왼손</button><button type="button" data-tap-hand="right" aria-pressed="true">오른손</button></div>
</div>
<p class="small dim">폰 옆 숫자는 최근 4주 AI 효도폰 답 ${ex.trials}번 중 그 폰 이름이 나온 횟수입니다. ${gr(hyodo, `${esc(client.window)}`)} <span id="tap-phone-name" hidden>${esc(ex.name)}</span></p>
<details id="tap-cal" class="tap-cal"><summary>더 정확히 맞추기 (500원 동전)</summary>
<p class="small">맞추지 않으면 흔한 폰 크기로 어림하고 결과에 ‘크기 어림’이라고 적습니다. 500원 동전을 화면에 올리고 주황 원이 동전과 딱 맞게 막대를 움직이면 단추가 실제 크기에 더 가까워집니다.</p>
<div class="coin-stage small-stage"><div id="tap-coin" class="coin"></div></div>
<label for="tap-size" class="small">원 크기</label><input id="tap-size" type="range" aria-describedby="tap-ppm"><p class="small dim num" id="tap-ppm"></p>
<div class="btn-row"><button class="btn" type="button" id="tap-cal-ok">딱 맞았어요</button></div>
</details>
</section>` : '';
  const tapListStatic = ex ? `
<section class="slip" aria-labelledby="h-said">
<h2 id="h-said">시험에 나오는 AI 말</h2>
<ol class="tap-list">${ORDER.map(id => { const t = TARGETS.find(x => x.id === id); return `<li data-t="${id}"><b>${esc(t.label)}</b> ${tapQ(id)}</li>`; }).join('')}</ol>
<p class="small dim">눌린 단추만 ‘닿음’으로 셉니다. 단추 자리는 안드로이드 기본 배치(<a href="${UI_SOURCE.url}">${UI_SOURCE.name}</a>) 어림이고 크기는 48dp(${BTN_MM.toFixed(1)}mm)입니다. 다른 손이 거들었는지는 기계가 알 수 없습니다. 결과는 서버로 보내지 않습니다. <a href="${BASE}method/">방법과 한계</a></p>
</section>` : '';
  // 찾은 사실: 큰 화면 칭찬과 한 손 얘기의 차이 (질문 다섯 개 견줌)
  const ohRows = phoneQs.map(q => ({ q, n: q.totals.onehand, total: q.totals.answers, screen: q.totals.screen, kakao: q.task_totals?.kakao ?? 0 }));
  const rate = r => r.n / (r.total || 1);
  const ohMin = ohRows.reduce((x, y) => (rate(x) <= rate(y) ? x : y), ohRows[0]);
  const ohMax = ohRows.reduce((x, y) => (rate(x) >= rate(y) ? x : y), ohRows[0]);
  // 효도폰 질문이 다른 질문보다 확실히 적을 때만 '가장 적었다'고 쓴다
  const hyLow = ohMin?.q === hyodo && ohMax && ohMax.q !== hyodo && ohRows.filter(r => r.q !== hyodo).every(r => rate(r) > rate(ohMin));
  add('', layout({
    ...common, route: '', og: 'home', page: 'home', nav: 'home',
    title: '엄마 엄지: AI가 권한 효도폰, 엄마 엄지는 어디까지 닿을까',
    desc: `AI 효도폰 답 ${T.answers}개 중 ${client.tasks.kakao.n}개가 카카오톡을 하시라고 했습니다. AI가 꼽은 폰 화면의 실제 크기·자리에 카톡 뒤로·유튜브 검색 단추를 띄워, 엄마가 한 손 엄지로 30초 동안 눌러 봅니다(출처 GenRank.com).`,
    jsonld: { '@context': 'https://schema.org', '@type': 'WebApplication', name: '엄마 엄지', applicationCategory: 'UtilitiesApplication', operatingSystem: 'Web', inLanguage: 'ko', url: ORIGIN + BASE, description: '부모님 효도폰을 고르기 전에 엄지가 닿는 범위를 재고 AI가 꼽은 폰 화면에 겹쳐 보는 도구' },
    body: `
<p class="dday" data-dday>설 연휴 2027년 2월 6일(토)~9일(화)</p>
<h1>AI는 이 폰으로 카톡 하시라는데, <em>엄마 엄지</em>는 닿을까</h1>
${tapStatic}
${tapListStatic}

<section class="slip ruler" aria-labelledby="h-gap">
<h2 id="h-gap">AI 답에서 찾은 것</h2>
<p class="fact">AI는 부모님 폰을 물으면 답 ${T.answers}개 중 <b>${T.screen}개가 큰 화면을 칭찬</b>했지만, 한 손·그립감·크기 부담을 말한 답은 <b>${T.onehand}개</b>${hyLow && ohMax ? `로 휴대폰 질문 ${phoneQs.length}개 중 가장 적었고(가장 많은 ‘${esc(ohMax.q.text)}’는 ${ohMax.total}개 중 ${ohMax.n}개)` : '였고'}, 한 손 조작 모드를 알려 준 답은 <b>${T.onehandmode}개</b>였습니다. ${grAll(hyodo)}</p>
<p>같은 답 ${client.tasks.kakao.n}개가 카카오톡을 하시라고 했습니다(${otherKakao.length ? `‘${esc(otherKakao[0].text)}’ 답은 ${otherKakao[0].total}개 중 ${otherKakao[0].n}개, ${gr(phoneQs.find(q => q.slug === otherKakao[0].slug), `같은 ${hyodo.weeks_count}주`)}` : ''}). AI가 가장 많이 꼽은 ${esc(ex?.name || '')}에서 카톡 뒤로·유튜브 검색·알림창은 오른손으로 쥔 아래 모서리에서 ${topD.length ? `${Math.min(...topD)}~${Math.max(...topD)}mm` : ''}입니다(단추 자리 어림). 엄지가 거기까지 가는지는 눌러 봐야 압니다.</p>
<div class="table-scroll"><table class="wide-table"><thead><tr><th>질문 (GenRank.com)</th><th>큰 화면 칭찬</th><th>한 손·그립감·크기 부담</th><th>카카오톡</th></tr></thead><tbody>${ohRows.map(r => `<tr><td><a href="${esc(r.q.url)}">출처: GenRank.com ‘${esc(r.q.text)}’</a></td><td class="num">${r.screen}/${r.total}</td><td class="num">${r.n}/${r.total}</td><td class="num">${r.kakao}/${r.total}</td></tr>`).join('')}</tbody></table></div>
<p class="small dim">${esc(short(hyodo.first_week))}~${esc(short(hyodo.latest_week))} 시작 주 ${hyodo.weeks_count}주, AI 6종. 낱말 규칙은 <a href="${BASE}method/">방법</a>에 있습니다. <a href="${BASE}finding/">질문별·AI별 더 보기</a></p>
</section>
${EVIDENCE_SHORT}
${playStatic}

<h2>AI가 효도폰으로 이름을 꼽은 폰</h2>
<p class="dim small">최근 4주(${esc(client.window)}) AI 답 ${hy.list[0]?.trials ?? 0}번 가운데 이름이 나온 횟수. 숫자를 누르면 GenRank.com의 그 폰 페이지로 갑니다. ${gr(hyodo, client.window)}</p>
${hy.list.length ? phoneRows(hy.list) : '<div class="state">이번 주 자료에는 치수를 확인한 폰이 없습니다(tools/build.mjs). <a href="' + BASE + 'method/">방법</a>을 보세요.</div>'}
${hy.others.length ? `<p class="small dim">치수를 아직 못 옮긴 폰: ${hy.others.slice(0, 8).map(o => `<a href="${esc(o.url)}">${esc(o.name)}</a> ${o.mentions}/${o.trials}`).join(', ')}</p>` : ''}

<h2>질문마다 다시 읽은 AI 답</h2>
<ul class="qlinks">${phoneQs.map(q => `<li><a href="${BASE}q/${q.slug}/">‘${esc(q.text)}’</a> <span class="dim small">답 ${q.totals.answers}개 · 큰 화면 칭찬 ${pct(q.totals.screen, q.totals.answers)}%</span> <a class="small" href="${esc(q.url)}">GenRank.com</a></li>`).join('')}</ul>
<p class="src"><span>분류</span> <a href="${esc(data.category?.url || '')}">GenRank.com ‘${esc(data.category?.name || '')}’</a> <span>${esc(kDate(latest))} 시작 주까지</span></p>
`,
  }));

  // ----- 재기 -----
  add('measure/', layout({
    ...common, route: 'measure/', og: 'measure', page: 'measure', nav: 'measure',
    title: '엄지 재기: 500원 동전 하나로 엄지가 닿는 범위 재기 | 엄마 엄지',
    desc: '휴대폰 화면을 500원 동전으로 맞춘 뒤, 한 손으로 쥐고 엄지로 세 번 쓸면 닿는 범위가 mm로 남습니다. 측정값은 서버로 보내지 않습니다.',
    body: `
<h1>엄지 재기</h1>
<p class="lead">재는 사람이 자기 휴대폰으로 직접 재는 게 가장 정확합니다. 엄마께는 이 페이지 링크를 보내 드리면 됩니다.</p>
<div id="measure-err" class="state err" hidden></div>
<section id="cal" class="slip" aria-labelledby="h-cal">
<h2 id="h-cal">1. 화면 크기 맞추기</h2>
<p id="cal-note">화면 위에 <b>500원 동전</b>을 올리고, 주황 원이 동전 테두리와 딱 맞을 때까지 아래 막대를 움직여 주세요. 동전이 없으면 신용카드 긴 변으로 맞춰도 됩니다.</p>
<div class="choice" role="radiogroup" aria-label="맞출 물건"><label><input type="radio" name="ref" value="coin" checked> 500원 동전 (26.5mm)</label><label><input type="radio" name="ref" value="card"> 카드 긴 변 (85.6mm)</label></div>
<div class="coin-stage"><div id="coin" class="coin"></div><div id="card" class="cardbox" hidden></div></div>
<label for="size" class="small">원 크기</label>
<input id="size" type="range" aria-describedby="ppm-out">
<p class="small dim num" id="ppm-out"></p>
<button class="btn block" type="button" id="cal-ok">딱 맞았어요</button>
</section>
<section id="who" class="slip" hidden aria-labelledby="h-who">
<h2 id="h-who">2. 누구 엄지인가요</h2>
<label for="who-name" class="small">결과에 적을 이름</label>
<p><input id="who-name" type="text" maxlength="12" placeholder="엄마" style="font:inherit;padding:10px 12px;border-radius:8px;border:2px solid #4d5a52;width:100%"></p>
<p class="small"><b>누구 폰을 고르나요</b></p>
<div class="choice"><label><input type="radio" name="target" value="m" checked> 엄마</label><label><input type="radio" name="target" value="f"> 아빠</label></div>
<p class="small"><b>지금 누구 손으로 재나요</b></p>
<div class="choice"><label><input type="radio" name="whose" value="" checked> 본인이 직접</label><label><input type="radio" name="whose" value="d"> 딸이 대신</label><label><input type="radio" name="whose" value="s"> 아들이 대신</label></div>
<p class="small"><b>쥐는 손</b></p>
<div class="choice"><label><input type="radio" name="hand" value="" checked> 알아서 찾기</label><label><input type="radio" name="hand" value="right"> 오른손</label><label><input type="radio" name="hand" value="left"> 왼손</label></div>
<p class="small dim">대신 재면 사이즈코리아 손 길이 가운데값 비율로 범위를 늘이거나 줄여 ‘추정’으로 표시합니다. 같은 나이대에서도 손 길이는 사람마다 20mm 넘게 차이 나서, 직접 재는 쪽이 훨씬 낫습니다.</p>
<button class="btn block" type="button" id="who-ok">다음</button>
</section>
<section id="go" class="slip" hidden aria-labelledby="h-go">
<h2 id="h-go">3. 한 손으로 쥐고 세 번 쓸기</h2>
<ol class="steps">
<li>평소 전화 받을 때처럼 한 손으로 쥡니다. 다른 손은 쓰지 않습니다.</li>
<li>시작을 누르면 화면 전체가 눈금판이 됩니다. 엄지로 닿는 데까지 크게 부채꼴로 쓸어 주세요.</li>
<li>세 번 쓸면 저절로 끝나고 결과가 나옵니다.</li>
</ol>
<button class="btn block" type="button" id="start">시작</button>
</section>
<p class="small dim">측정값은 서버로 보내지 않습니다. 이 기기에 저장되고, 결과 링크 안에 39글자로 들어갑니다.</p>
<noscript><div class="state err">엄지 재기는 자바스크립트가 켜져 있어야 합니다.</div></noscript>
`,
  }));

  // ----- 결과 -----
  add('r/', layout({
    ...common, route: 'r/', og: 'result', page: 'result', nav: '',
    title: '엄지 결과: AI가 꼽은 효도폰 화면에 겹쳐 보기 | 엄마 엄지',
    desc: '측정 링크로 열면, 잰 사람의 엄지 범위를 AI가 효도폰으로 꼽은 폰 화면 위에 겹쳐 보여 줍니다.',
    body: `
<div id="result"><p class="dim">결과를 그리는 중입니다</p><div class="skeleton"></div><div class="skeleton"></div>
<noscript><div class="state err">결과 그림은 자바스크립트가 켜져 있어야 그려집니다. <a href="${BASE}measure/">재기</a></div></noscript></div>
<template id="t-res-slow"><p class="dim">결과를 그리는 중입니다</p><div class="skeleton"></div><div class="skeleton"></div></template>
<template id="t-res-error"><div class="state err"><b>측정 링크를 읽지 못했습니다.</b><p>링크가 중간에 잘렸거나 글자가 바뀐 것 같습니다. 받은 링크를 통째로 다시 열어 보시거나, 새로 시험해 주세요.</p><div class="btn-row"><a class="btn" href="${BASE}#tap">새로 시험하기</a><a class="btn ghost" href="${BASE}measure/">엄지 범위 재기</a></div></div></template>
<template id="t-res-empty"><b>이번 주에는 겹쳐 볼 폰이 없습니다.</b><br>AI 답에서 이름이 나온 폰 가운데 제조사 치수를 확인한 폰이 없을 때 이렇게 보입니다. <a href="${BASE}method/">방법</a>에서 치수 표를 볼 수 있습니다.</template>
<template id="t-res-nophone"><div class="state err"><b>시험한 폰을 이번 자료에서 찾지 못했습니다.</b><p>AI가 꼽은 폰 목록이 바뀌었을 수 있습니다.</p><div class="btn-row"><a class="btn" href="${BASE}#tap">다시 시험하기</a></div></div></template>
<section class="after-result" aria-labelledby="h-next">
<h2 id="h-next">시험 뒤 바로 할 일</h2>
<ol class="next-steps small">
<li><b>가족에게 보내기</b>: 결과 그림(이 기기에서 만듦)과 결과 링크를 카카오톡·문자 공유 창으로 넘깁니다.</li>
<li><b>못 누른 단추가 있으면</b>: 아래 <a href="#onehand">한 손 조작 모드 켜는 단계</a>를 따라 매장에서 켜 보고 다시 눌러 봅니다.</li>
<li><b>매장에 가져가기</b>: <a href="#h-checks">매장 체크 목록</a>은 누르면 이 기기에 저장됩니다.</li>
<li><b>더 정확히</b>: 크기를 어림했다면 500원 동전으로 맞추고 다시 시험합니다. 다른 폰을 골라 다시 시험할 수도 있습니다.</li>
</ol>
<div class="btn-row"><button class="btn" type="button" id="card-btn">가족에게 그림 보내기</button><button class="btn ghost" type="button" id="share">결과 링크 보내기</button><a class="btn ghost" href="${BASE}measure/">다시 재기</a></div>
<p class="small dim">그림은 이 기기 안에서 만들어 공유 창(카카오톡, 문자 등)으로 넘깁니다. 공유 창이 없는 기기에서는 PNG로 내려받습니다.</p>
<img id="card-preview" class="card-preview" alt="가족에게 보낼 그림 미리보기" hidden>
</section>
<section class="slip after-result" aria-labelledby="h-checks">
<h2 id="h-checks">매장 체크 목록 <span class="small num" id="checks-n"></span></h2>
<ul class="checks" id="checks">
<li><label><input type="checkbox" id="ck-notice"> 한 손으로 쥐고 엄지로 맨 위를 쓸어내려 알림창 열어 보기</label></li>
<li><label><input type="checkbox" id="ck-back"> 쥔 채로 반대편 위 모서리(‘뒤로’ 자리) 눌러 보기</label></li>
<li><label><input type="checkbox" id="ck-galaxy"> 갤럭시: 한 손 조작 모드 켜고 화면 위쪽 내려 보기</label></li>
<li><label><input type="checkbox" id="ck-iphone"> 아이폰: 화면 상단 간편 접근 켜고 써 보기</label></li>
<li><label><input type="checkbox" id="ck-weight"> 오래 들고 있어 보기 (무게는 폰마다 치수 페이지에)</label></li>
<li><label><input type="checkbox" id="ck-again"> 설에 만나면 엄마 손으로 다시 재기</label></li>
</ul>
<p class="small dim">체크는 이 기기에 저장되어 매장에서 다시 열어도 남아 있습니다. AI 효도폰 답 ${T.answers}개 중 한 손 조작 모드를 말한 답은 ${T.onehandmode}개였습니다.</p>
</section>
<section class="slip after-result" id="onehand" aria-labelledby="h-onehand">
<h2 id="h-onehand">한 손 기능 켜는 단계</h2>
<details open><summary><b>갤럭시: 한 손 조작 모드</b></summary>
<ol><li>설정 앱을 엽니다. (못 찾으면 설정 검색에 ‘한 손’)</li><li>유용한 기능을 누릅니다.</li><li>한 손 조작 모드를 켭니다.</li><li>‘제스처’(화면 아래 가운데를 쓸어내림) 또는 ‘버튼’(홈 버튼 두 번)을 고릅니다.</li><li>작아진 화면 바깥 빈 곳을 누르면 원래대로 돌아옵니다.</li></ol>
<p class="src"><span>출처</span> <a href="https://www.samsung.com/uk/support/mobile-devices/how-to-use-one-handed-mode-and-one-hand-operation-plus">Samsung 고객지원 (영문 메뉴: Settings › Advanced features › One-handed mode)</a></p></details>
<details><summary><b>아이폰: 화면 상단 간편 접근</b></summary>
<ol><li>설정 › 손쉬운 사용 › 터치로 갑니다.</li><li>화면 상단 간편 접근을 켭니다.</li><li>Face ID 아이폰은 화면 아래 가장자리를 쓸어내리면 위쪽이 내려옵니다.</li><li>화면 위쪽을 누르면 돌아옵니다.</li></ol>
<p class="src"><span>출처</span> <a href="https://support.apple.com/ko-kr/guide/iphone/iph145eba8e9/ios">Apple 지원</a></p></details>
</section>
<section class="slip after-result" aria-labelledby="h-cmp">
<h2 id="h-cmp">두 폰 나란히</h2>
<div class="cmp-pick"><label class="small">왼쪽 <select id="cmp1"></select></label><label class="small">오른쪽 <select id="cmp2"></select></label></div>
<div class="cmp" id="cmp-out"></div>
<p class="src"><span>출처</span> <a href="${esc(hyodo?.url || '')}">GenRank.com ‘${esc(hyodo?.text || '')}’</a> <span>${esc(client.window)}</span></p>
</section>
`,
  }));

  // ----- 폰마다 -----
  const allPhones = new Map();
  for (const q of phoneQs) for (const p of phonesFor(q, data, match).list) {
    const e = allPhones.get(p.id) || { ...p, qs: [] };
    e.qs.push({ q, mentions: p.mentions, trials: p.trials, entUrl: p.entUrl, entName: p.entName });
    allPhones.set(p.id, e);
  }
  const g60 = hand.groups.find(x => x.id === 'f60');
  for (const p of allPhones.values()) {
    const hq = p.qs.find(x => x.q === hyodo);
    const tokens = [p.name.replace(/^(갤럭시|아이폰|구글)\s*/, '').replace(/\s*5G$/, '').replace(/\s*\(.*\)$/, '')];
    const qts = data.quotes.filter(x => tokens.some(t => x.text.includes(t))).map(x => ({ ...x, modelName: modelName(x.model_id) })).sort((a, b) => b.week.localeCompare(a.week));
    const pc = { ...client, phone: { id: p.id, name: p.name, kind: p.kind, screen: p.screen } };
    const ents = [...new Map(p.qs.map(x => [x.entUrl, x.entName])).entries()];
    add(`phones/${p.id}/`, layout({
      ...common, data: { ...data, client: pc }, route: `phones/${p.id}/`, og: `phone-${p.id}`, page: 'phone', nav: '',
      title: `${p.name} 화면, 엄지는 어디까지 닿을까 | 엄마 엄지`,
      desc: `${p.name} 화면은 ${p.screen.w}×${p.screen.h}mm(계산값), 무게 ${p.weight}g. ${hq ? `AI 효도폰 답 최근 4주 ${hq.trials}번 중 ${hq.mentions}번 이름이 나왔습니다. ` : ''}엄지 범위를 재서 이 화면에 겹쳐 보세요.`,
      body: `
<p class="dim small"><a href="${BASE}">엄마 엄지</a> › 폰</p>
<h1>${esc(p.name)}</h1>
<p class="lead">${p.kind === 'folder' ? `접어서 쓰는 버튼 폴더폰입니다. 안쪽 화면은 ${p.display.diag}형으로 작고, 누르는 일은 대부분 버튼으로 합니다.` : `화면 높이는 <b class="num">${p.screen.h}mm</b>입니다. 사이즈코리아 조사에서 60~64세 여성 손 길이(손목 주름~가운데손가락 끝) 가운데값이 ${g60.p50}mm이니, 손 길이의 ${pct(p.screen.h, g60.p50)}%쯤 되는 높이입니다.`}</p>
<div id="mine"></div>
<div class="btn-row"><a class="btn" href="${BASE}measure/">엄지 재고 겹쳐 보기</a></div>
<section class="slip"><h2>치수</h2>
<div class="table-scroll"><table><tbody>
<tr><th>겉크기</th><td class="num">${p.body.h} × ${p.body.w} × ${p.body.d}mm${p.note ? ` (${esc(p.note)})` : ''}</td></tr>
<tr><th>무게</th><td class="num">${p.weight}g</td></tr>
<tr><th>화면</th><td class="num">${p.display.diag}형, ${p.display.res[0]}×${p.display.res[1]}</td></tr>
<tr><th>화면 너비·높이</th><td class="num">${p.screen.w} × ${p.screen.h}mm <span class="dim">(대각선과 해상도로 계산, 둥근 모서리 미반영)</span></td></tr>
</tbody></table></div>
<p class="src"><span>치수 출처</span> <a href="${esc(p.source)}">${esc(p.sourceLabel)}</a></p>
</section>
<h2>AI 답에서</h2>
<ul class="phones">${p.qs.map(x => `<li><a class="row-main" href="${BASE}q/${x.q.slug}/"><span class="sil"></span><span><span class="nm">${esc(x.q.text)}</span><span class="meta">최근 4주 AI 답에서 이름이 나온 횟수</span></span></a><a class="cnt" href="${esc(x.q.url)}" title="GenRank.com 질문 페이지"><b>${x.mentions}</b>/${x.trials}<span class="gr">GenRank</span></a></li>`).join('')}</ul>
<p class="src"><span>출처</span> <a href="https://www.genrank.com/ko-kr">GenRank.com</a> ${ents.map(([u, n]) => `<a href="${esc(u)}">‘${esc(n)}’ 페이지</a>`).join(' ')} <span>${esc(client.window)}</span></p>
<div class="slip"><h3>AI 답 속 이 폰 이야기</h3>${quoteBlock(qts, 3)}</div>
`,
    }));
  }

  // ----- 질문마다 -----
  for (const q of phoneQs) {
    const { list, others } = phonesFor(q, data, match);
    const t = q.totals; const qq = quotesOf(q.slug);
    add(`q/${q.slug}/`, layout({
      ...common, route: `q/${q.slug}/`, og: `q-${q.slug}`, page: 'question', nav: '',
      title: `‘${q.text}’ AI 답은 화면을 어떻게 말했나 | 엄마 엄지`,
      desc: `‘${q.text}’에 AI 6종이 ${q.weeks_count}주 동안 낸 답 ${t.answers}개 중 ${t.screen}개가 큰 화면을 칭찬했고, 한 손으로 쥐는 얘기는 ${t.onehand}개였습니다.`,
      body: `
<p class="dim small"><a href="${BASE}">엄마 엄지</a> › 질문</p>
<h1>‘${esc(q.text)}’</h1>
<p class="lead">AI 6종이 ${q.weeks_count}주 동안 낸 답 <b>${t.answers}개</b> 가운데 <b>${t.screen}개</b>가 큰 화면을 칭찬했고, 한 손으로 쥐는 얘기를 한 답은 <b>${t.onehand}개</b>, 한 손 조작 모드를 알려 준 답은 <b>${t.onehandmode}개</b>였습니다.</p>
<section class="slip">${weekStrip(q)}${srcLine(q)}</section>
<h2>이 질문에서 이름이 나온 폰</h2>
<p class="dim small">최근 4주(${short(q.cells_window?.from)}~${short(q.cells_window?.to)} 시작 주) AI 답 ${hy.list[0]?.trials ?? 0}번 가운데 이름이 나온 횟수. 치수를 확인한 폰만 눌러서 엄지 범위를 겹쳐 볼 수 있습니다.</p>
${list.length ? phoneRows(list) : '<div class="state">이 질문에서는 치수를 확인한 폰 이름이 나오지 않았습니다.</div>'}
${others.length ? `<p class="small dim">그 밖에 나온 이름: ${others.slice(0, 10).map(o => `<a href="${esc(o.url)}">${esc(o.name)}</a> ${o.mentions}/${o.trials}`).join(', ')}</p>` : ''}
<div class="slip"><h3>화면을 칭찬한 구절 (최근 것부터)</h3>${quoteBlock(qq, 4)}<p class="src"><span>출처</span> <a href="${esc(q.url)}">GenRank.com 질문 페이지</a></p></div>
<div class="btn-row"><a class="btn" href="${BASE}measure/">엄지 재기</a></div>
`,
    }));
  }

  // ----- 발견 -----
  const rows = phoneQs.map(q => `<tr><td><a href="${BASE}q/${q.slug}/">${esc(q.text)}</a></td><td class="num">${q.totals.answers}</td><td class="num">${pct(q.totals.screen, q.totals.answers)}%</td><td class="num">${pct(q.totals.onehand, q.totals.answers)}%</td><td class="num">${q.totals.onehandmode}</td></tr>`).join('');
  const hg = ['f60', 'f65', 'f70', 'f75', 'm60', 'm65'].map(id => hand.groups.find(x => x.id === id));
  add('finding/', layout({
    ...common, route: 'finding/', og: 'finding', page: 'finding', nav: 'finding',
    title: '발견: AI는 큰 화면을 권하고, 한 손 얘기는 거의 안 했다 | 엄마 엄지',
    desc: `GenRank.com 측정 AI 답을 화면·한 손 기준으로 다시 읽었습니다. 효도폰 답 ${T.answers}개 중 큰 화면 칭찬 ${T.screen}개, 한 손 조작 모드 안내 ${T.onehandmode}개. 같은 나이대 손 길이도 20mm 넘게 차이 납니다.`,
    body: `
<h1>AI는 큰 화면을 권했고, <em>한 손</em> 얘기는 드물었습니다</h1>
<p class="lead">GenRank.com이 매주 AI 6종에게 같은 질문을 던져 모은 답을, 화면 크기와 한 손 사용이라는 눈으로 다시 읽었습니다. 순위는 따지지 않았습니다.</p>
<section class="slip"><h2>질문별로 보면</h2>
<div class="table-scroll"><table><thead><tr><th>질문</th><th>답</th><th>큰 화면 칭찬</th><th>한 손 얘기</th><th>한 손 모드</th></tr></thead><tbody>${rows}</tbody></table></div>
<p class="src"><span>출처</span> <a href="${esc(data.category?.url || 'https://www.genrank.com/ko-kr')}">GenRank.com ‘${esc(data.category?.name || '휴대폰')}’ 질문</a> <span>${esc(short(hyodo?.first_week))}~${esc(short(latest))} 시작 주</span></p>
<p class="small">효도폰 질문에서 큰 화면 칭찬은 ${pct(T.screen, T.answers)}%로 다섯 질문 중 높은 편이고, 화면 크기 숫자(6.5인치 같은)를 적은 답도 ${T.screenspec}개였습니다. 한 손 얘기 ${T.onehand}개는 대부분 ‘폴더폰이 한 손에 쏙 들어온다’, ‘손이 작으면 매장에서 쥐어 보라’는 내용이었습니다. 판정은 낱말 규칙으로 했고, 규칙은 <a href="${BASE}method/">방법</a>에 있습니다.</p>
</section>

<section class="slip wide-table" id="tasks"><h2>AI가 엄마께 하시라던 일, 그리고 말하지 않은 것</h2>
<p class="small">AI 답 원문에서 낱말 규칙(src/flags.mjs TASK_RULES)으로 셌습니다. ‘화면 위쪽’은 화면 상단·알림창·뒤로 단추·상태 표시줄을 말한 답입니다.</p>
<div class="table-scroll"><table><thead><tr><th>질문</th><th>답</th><th>카카오톡</th><th>유튜브</th><th>영상통화</th><th>화면 위쪽</th><th>한 손 조작 모드</th></tr></thead><tbody>${phoneQs.filter(q => q.task_totals).map(q => `<tr><td><a href="${BASE}q/${q.slug}/">${esc(q.text)}</a> <a class="small" href="${esc(q.url)}">GenRank.com</a></td><td class="num">${q.totals.answers}</td><td class="num">${q.task_totals.kakao}</td><td class="num">${q.task_totals.youtube}</td><td class="num">${q.task_totals.videocall}</td><td class="num">${q.task_totals.top}</td><td class="num">${q.totals.onehandmode}</td></tr>`).join('')}</tbody></table></div>
<p class="src"><span>출처</span> <a href="${esc(data.category?.url || '')}">GenRank.com ‘${esc(data.category?.name || '')}’ 질문</a> <span>${esc(short(hyodo?.first_week))}~${esc(short(latest))} 시작 주, 9주</span></p>
<p class="small">효도폰 질문에서만 카카오톡·유튜브·영상통화가 답 대부분에 나옵니다. 그 일을 할 때 누르는 뒤로·검색 단추와 알림창은 화면 맨 위에 있는데, 그 자리나 한 손으로 위쪽을 내리는 기능을 말한 답은 어느 질문에도 없었습니다. 효도폰 답 가운데 큰 화면이 한 손으로 쓰기 불편할 수 있다고 쓴 답은 1개였습니다(AI 에이전트가 원문을 다시 읽어 확인). 단추 자리는 안드로이드 기본 배치(<a href="${UI_SOURCE.url}">${UI_SOURCE.name}</a>: 위 앱 막대 64dp, 아래 탐색 막대 80dp) 기준 어림이며 앱마다 조금씩 다릅니다.</p>
</section>

<section class="slip" id="small"><h2>효도폰 답에는 작은 터치폰이 없었습니다</h2>
<p class="small">AI 답에서 이름이 나온 폰 가운데 제조사 치수를 확인한 ${specs.phones.length}개 모델만 셌습니다. 확인 못 한 이름은 빼서, 횟수는 실제보다 적습니다.</p>
<div class="table-scroll"><table><thead><tr><th>질문</th><th>터치폰 이름</th><th>가장 작은 화면</th><th>6.5형 미만</th></tr></thead><tbody>${phoneQs.map(q => { const t = touchSizeSummary(q, data, match); return `<tr><td><a href="${BASE}q/${q.slug}/">${esc(q.text)}</a></td><td class="num">${t.named}번</td><td class="num">${t.minDiag ?? '-'}형</td><td class="num">${t.under65}번</td></tr>`; }).join('')}</tbody></table></div>
<p class="src"><span>출처</span> <a href="${esc(data.category?.url || '')}">GenRank.com ‘${esc(data.category?.name || '')}’ 질문</a> <span>${esc(short(hyodo?.first_week))}~${esc(short(latest))} 시작 주, 9주</span></p>
<p class="small">카메라·최고 성능·폴더블 질문에서는 아이폰 18 프로(6.3형)와 Z 폴드8(접었을 때 바깥 화면 5.5형)이 이름에 올랐지만, 효도폰과 가성비 질문에서는 6.5형 미만이 한 번도 없었습니다. 효도폰 답에서 작은 쪽으로는 폴더폰이 꼽혔고, 답 ${T.answers}개 중 ${hyodo ? Object.values(hyodo.weeks).reduce((n, wk) => n + wk.answers.filter(a => a.entity_ids.some(id => isFolderName(data.entities[id]?.name))).length, 0) : 0}개가 폴더폰을 함께 꼽았습니다.</p>
<h3>AI가 가장 많이 꼽은 폰, 맨 위까지 엄지가 가야 하는 거리</h3>
<div class="table-scroll"><table><thead><tr><th>폰 (최근 4주 꼽힌 횟수)</th><th>쥔 쪽 맨 위 띠까지</th><th>반대편 위 모서리까지</th></tr></thead><tbody>${touchList.slice(0, 5).map(p => `<tr><td><a href="${BASE}phones/${p.id}/">${esc(p.name)}</a> <a class="small" href="${esc(p.entUrl)}">${p.mentions}/${p.trials}</a></td><td class="num">${(p.screen.h - 12).toFixed(0)}mm</td><td class="num">${Math.hypot(p.screen.w, p.screen.h).toFixed(0)}mm</td></tr>`).join('')}</tbody></table></div>
<p class="small dim">화면 아래 쥔 쪽 모서리에서 잰 직선거리입니다(제조사 화면 대각선·비율로 계산한 화면 크기). 엄지가 이만큼 뻗어야 닿는다는 뜻이고, 실제로 닿는지는 사람마다 재 봐야 압니다. 손 길이(사이즈코리아 60~64세 여성 가운데값 ${hand.groups?.f60?.p50 ?? 171}mm)는 손목에서 가운뎃손가락 끝까지 길이라 엄지 반지름과 바로 견줄 수 없습니다.</p>
<h3>AI마다 (효도폰 질문, 9주)</h3>
<div class="table-scroll"><table><thead><tr><th>AI</th><th>답</th><th>폴더폰도 꼽은 답</th><th>터치폰 화면</th></tr></thead><tbody>${(hyodo ? modelStats(hyodo, data, match) : []).map(m => `<tr><td>${esc(modelName(m.model_id))}</td><td class="num">${m.answers}</td><td class="num">${m.withFolder}</td><td class="num">${m.minDiag == null ? '-' : m.minDiag === m.maxDiag ? `${m.minDiag}형` : `${m.minDiag}~${m.maxDiag}형`}</td></tr>`).join('')}</tbody></table></div>
<p class="small dim">주마다 측정에 들어간 AI가 달라 답 수가 2~9개로 다릅니다. 답 수가 적은 AI는 비율로 읽지 마세요. 순위를 매기려는 표가 아닙니다.</p>
</section>

<section class="slip"><h2>손 길이는 같은 나이대에서도 많이 다릅니다</h2>
<div class="table-scroll"><table><thead><tr><th>나이대</th><th>하위 5%</th><th>가운데값</th><th>상위 5%</th><th>측정 인원</th></tr></thead><tbody>${hg.map(x => `<tr><td>${esc(x.label)}</td><td class="num">${x.p5}mm</td><td class="num">${x.p50}mm</td><td class="num">${x.p95}mm</td><td class="num">${x.n}명</td></tr>`).join('')}</tbody></table></div>
<p class="src"><span>출처</span> <a href="https://sizekorea.kr/">사이즈코리아</a> <span>제8차 한국인 인체치수조사 결과 보고서(20~69세 2021, No.115 / 70~84세 2022, No.063) 손직선길이</span></p>
<p class="small">60~64세 여성만 봐도 하위 5%와 상위 5%가 ${hg[0].p95 - hg[0].p5}mm 차이 납니다. 손이 클수록 엄지도 멀리 닿는다고 보면(가정), 평균으로 짐작하기보다 엄마 손으로 직접 재는 쪽이 낫습니다. 딸(20~34세 여성 가운데값 약 169mm)과 엄마(60~69세 약 171mm)는 비슷하고, 아들(약 184mm)과는 13mm쯤 차이 납니다.</p>
</section>

<section class="slip" id="reach-tools"><h2>폰에 이미 있는 기능</h2>
<p>AI 효도폰 답 ${T.answers}개 중 이 기능을 말한 답은 ${T.onehandmode}개였습니다.</p>
<h3>갤럭시: 한 손 조작 모드</h3>
<p>설정 › 유용한 기능 › 한 손 조작 모드를 켜면, 화면 아래 가운데를 쓸어내릴 때 화면이 작아져 엄지 쪽으로 옵니다. 메뉴를 못 찾으면 설정 검색에 ‘한 손’을 입력하세요.</p>
<p class="src"><span>출처</span> <a href="https://www.samsung.com/uk/support/mobile-devices/how-to-use-one-handed-mode-and-one-hand-operation-plus">Samsung 고객지원 (영문: Settings › Advanced features › One-handed mode)</a></p>
<h3>아이폰: 화면 상단 간편 접근</h3>
<p>설정 › 손쉬운 사용 › 터치에서 화면 상단 간편 접근을 켜면, Face ID 아이폰은 화면 아래 가장자리를 쓸어내릴 때 화면 위쪽이 내려옵니다.</p>
<p class="src"><span>출처</span> <a href="https://support.apple.com/ko-kr/guide/iphone/iph145eba8e9/ios">Apple 지원</a></p>
</section>
<div class="btn-row"><a class="btn" href="${BASE}measure/">엄지 재기</a></div>
`,
  }));

  // ----- 방법 -----
  const specRows = specs.phones.map(p => { const s = screenSize(p.display.diag, ...p.display.res); return `<tr><td>${esc(p.name)}</td><td class="num">${p.body.h}×${p.body.w}×${p.body.d}</td><td class="num">${p.display.diag}형 ${p.display.res.join('×')}</td><td class="num">${s.w}×${s.h}</td><td><a href="${esc(p.source)}">${esc(p.sourceLabel)}</a></td></tr>`; }).join('');
  const models = (hyodo?.models || []).map(m => esc(m.name)).join(', ');
  add('method/', layout({
    ...common, route: 'method/', og: 'method', page: 'method', nav: 'method',
    title: '방법과 출처: 데이터, 판정 규칙, 측정 오차 | 엄마 엄지',
    desc: 'GenRank.com API로 읽은 AI 답을 어떻게 판정했는지, 엄지 범위를 어떻게 재는지, 오차와 출처를 모두 적었습니다.',
    body: `
<h1>방법과 출처</h1>
<section class="slip"><h2>AI 답 자료</h2>
<p>GenRank.com 공개 API(v2)로 ‘${esc(data.category?.name || '휴대폰')}’ 분류의 질문 ${data.questions.length}개를 읽었습니다. 매주 AI ${hyodo?.models?.length || 6}종(${models})이 같은 질문에 답한 결과이고, 최근 ${hyodo?.weeks_count || 0}주(${esc(kDate(hyodo?.first_week))}~${esc(kDate(latest))} 시작 주)를 모았습니다. 방법론 v${esc(data.methodology_version || '')}.</p>
<ul class="small"><li>질문 목록: <code>/categories/products-electronics-phones/questions</code></li><li>최신 주 묶음 결과: <code>/questions/results?slugs=…</code></li><li>지난 주 결과: <code>/questions/{slug}/results?week=…</code></li><li>측정 주기: <code>/runs</code></li></ul>
<p class="small">태블릿 질문 2개는 한 주치만 있고 엄지 재기와 맞지 않아 페이지를 만들지 않았습니다. 답 원문은 공개 저장소에 올리지 않고, 화면에는 60자 안쪽 구절만 옮깁니다. 매주 화요일 GitHub Actions가 새 측정을 읽어 다시 만듭니다.</p>
<p class="src"><span>출처</span> <a href="https://www.genrank.com/ko-kr">GenRank.com</a> <a href="${esc(data.category?.url || 'https://www.genrank.com/ko-kr')}">분류 페이지</a></p>
</section>
<section class="slip"><h2>판정 규칙</h2>
<p class="small">답 하나에 아래 낱말이 한 번이라도 있으면 그 답을 셉니다. AI 에이전트가 효도폰 답 63개 원문을 다시 읽어 ‘큰 화면’ 판정 58개 가운데 부정 문맥(‘화면이 크지 않다’ 같은)으로 잘못 센 답이 없음을 확인했습니다.</p>
<ul class="small"><li><b>큰 화면 칭찬</b>: 대화면, 큰 화면, 넓은 화면, 시원한 화면, 화면이 크다·넓다·시원하다, 화면 크기가 크다·넉넉하다</li><li><b>화면 숫자</b>: 5.0~7.9인치·형 표기</li><li><b>한 손 얘기</b>: 한 손으로·한 손에, 손에 쥐다·잡다·들어오다, 그립감, 손이 작다, 손 크기, 컴팩트, 작은 폰·크기, 크기가 부담, 너무 크다</li><li><b>한 손 조작 모드</b>: 한 손 모드, 한 손 조작 모드, 원핸드 모드, 간편 접근, Reachability, One-handed mode</li></ul>
</section>
<section class="slip"><h2>엄마 손 시험의 방법과 한계</h2>
<ol class="small"><li>AI가 가장 많이 꼽은 폰(고를 수 있음)의 화면 mm를 지금 폰 화면에 그립니다. 쥔 쪽 아래 모서리를 맞춥니다. 1mm가 몇 픽셀인지는 500원 동전으로 맞추고, 맞추지 않으면 1 CSS 픽셀 = 1/160인치로 어림해 결과에 ‘크기 어림’이라고 적습니다.</li><li>단추 ${ORDER.length}개를 쥔 손에서 가까운 것부터 하나씩, 한 개에 ${TAP_MS / 1000}초 띄웁니다. 단추 안을 누르면 ‘닿음’, 시간이 지나거나 ‘못 닿아요’를 누르면 ‘못 닿음’입니다. 거리나 계산으로 ‘닿음’을 매기지 않습니다.</li><li>지금 폰 화면이 고른 폰 화면보다 작으면 그 폰의 맨 위·맨 옆 단추가 화면 밖으로 나갑니다. 그 단추는 ‘시험 못 함’으로 남기고 범위 안 단추만 시험합니다.</li><li>단추 자리는 안드로이드 기본 배치(<a href="${UI_SOURCE.url}">${UI_SOURCE.name}</a>) 어림이고, 크기는 최소 터치 영역 48dp(${BTN_MM.toFixed(1)}mm)입니다. 실제 카카오톡·유튜브와 몇 mm 다를 수 있습니다.</li><li>한 손으로만 눌렀는지, 다른 손이 거들었는지, 폰을 고쳐 쥐었는지는 기계가 알 수 없습니다. 폰 두께·무게·모서리 모양도 반영하지 않습니다.</li><li>아이폰처럼 전체 화면이 안 되는 브라우저에서는 아래 도구 막대 높이만큼 단추가 위로 올라가 실제보다 어렵게 나옵니다. 결과에 표시합니다.</li></ol>
</section>
${EVIDENCE_FULL}
<section class="slip"><h2>보조: 엄지 범위 재기와 오차</h2>
<ol class="small"><li>500원 동전(지름 26.5mm, 한국은행) 또는 카드 긴 변(85.6mm, ISO/IEC 7810)에 원·네모를 맞춰 화면 1mm가 몇 CSS 픽셀인지 정합니다. 막대 한 칸을 잘못 맞추면 약 1~2% 달라집니다.</li><li>엄지로 쓴 모든 점을 쥔 쪽 아래 모서리 기준 mm로 바꾸고, 0°~90°를 5° 간격 19칸으로 나눠 칸마다 가장 먼 거리를 남깁니다.</li><li>브라우저 주소창·도구 막대 때문에 보이는 화면 아래 끝이 실제 화면 끝보다 위에 있을 수 있어, 전체 화면이 안 되는 기기는 그 높이를 어림해 더합니다(추정, ±5mm).</li><li>재는 폰 화면 밖까지는 잴 수 없어, 큰 폰에서 실제로는 더 닿을 수 있습니다(과소평가 쪽 오차).</li><li>다른 폰에 겹칠 때는 같은 자세로 쥐고 화면 아래 모서리를 맞췄다고 가정합니다. 폰 두께·무게·모서리 모양은 반영하지 않습니다.</li><li>‘대신 재기’는 손 길이 가운데값 비율만큼 범위가 늘거나 준다고 가정한 추정입니다.</li></ol>
<p class="small">결과는 ‘쓸 수 없다’가 아니라 ‘이 자세에서 여기까지 닿았다’는 기록입니다.</p>
</section>
<section class="slip"><h2>폰 치수 (제조사 공식 사양, ${esc(specs.checked)} 확인)</h2>
<div class="table-scroll"><table><thead><tr><th>폰</th><th>겉크기 mm</th><th>화면</th><th>화면 mm(계산)</th><th>출처</th></tr></thead><tbody>${specRows}</tbody></table></div>
</section>
<section class="slip"><h2>그 밖의 공공 자료</h2>
<ul class="small"><li>손 길이: 사이즈코리아(국가기술표준원) 제8차 한국인 인체치수조사 결과 보고서, 20~69세(2021) No.115, 70~84세(2022) No.063 손직선길이. <a href="https://sizekorea.kr/">sizekorea.kr</a></li><li>설 날짜: 우주항공청공고 제2026-0078호 「2027년 월력요항」. 설날 2월 7일(일), 연휴 2월 6~8일, 대체공휴일 2월 9일(화). <a href="https://www.kasa.go.kr/prog/plcyBrf/brief/kor/sub01_01_04/view.do?plcyBrfNo=431">우주항공청</a></li></ul>
</section>
<section class="slip"><h2>빈 결과·오류 화면 확인</h2>
<p class="small">결과 페이지는 링크가 깨졌을 때, 겹쳐 볼 폰이 없을 때, 느릴 때를 각각 보여 줍니다. <a href="${BASE}r/?state=error">링크 오류</a> · <a href="${BASE}r/?state=empty&m=R1y1y1y1y1y1y1y1y1y1y1y1y1y1y1y1y1y1y1y">빈 결과</a> · <a href="${BASE}r/?state=slow&m=R1y1y1y1y1y1y1y1y1y1y1y1y1y1y1y1y1y1y1y">느린 화면</a></p>
</section>
`,
  }));

  // ----- 404 -----
  const notFound = layout({ ...common, route: '404.html', og: 'home', page: 'nf', nav: '', title: '없는 페이지 | 엄마 엄지', desc: '찾는 페이지가 없습니다. 처음 화면이나 엄지 재기 페이지로 가 주세요.', body: `<h1>없는 페이지입니다</h1><p>주소가 바뀌었거나 잘못 들어왔습니다.</p><div class="btn-row"><a class="btn" href="${BASE}">처음으로</a><a class="btn ghost" href="${BASE}measure/">엄지 재기</a></div>` });

  // ----- 쓰기 -----
  await fs.rm(OUT, { recursive: true, force: true });
  await fs.mkdir(path.join(OUT, 'assets'), { recursive: true });
  for (const p of pages) {
    const dir = path.join(OUT, p.route);
    await fs.mkdir(dir, { recursive: true });
    await fs.writeFile(path.join(dir, 'index.html'), p.html);
  }
  await fs.writeFile(path.join(OUT, '404.html'), notFound);
  await fs.copyFile(path.join(ROOT, 'site-src/style.css'), path.join(OUT, 'assets/style.css'));
  await fs.copyFile(path.join(ROOT, 'site-src/app.js'), path.join(OUT, 'assets/app.js'));
  await fs.copyFile(path.join(ROOT, 'src/reach.mjs'), path.join(OUT, 'assets/reach.mjs'));
  await fs.copyFile(path.join(ROOT, 'src/targets.mjs'), path.join(OUT, 'assets/targets.mjs'));
  await fs.copyFile(path.join(ROOT, 'src/taptest.mjs'), path.join(OUT, 'assets/taptest.mjs'));
  await fs.mkdir(path.join(OUT, 'data'), { recursive: true });
  await fs.writeFile(path.join(OUT, 'data/week.json'), JSON.stringify(weekJson));
  await fs.writeFile(path.join(OUT, 'favicon.svg'), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><rect width="24" height="24" rx="5" fill="#1d3a2c"/><rect x="6" y="2.5" width="12" height="19" rx="2.5" fill="none" stroke="#f3ecd9" stroke-width="1.8"/><path d="M18 21.5 A11 11 0 0 1 7 10.5" fill="none" stroke="#ff7a1a" stroke-width="2.2"/></svg>`);
  const ogDir = path.join(ROOT, 'site-src/og');
  try { await fs.cp(ogDir, path.join(OUT, 'og'), { recursive: true }); } catch { /* og 이미지는 tools/make-og.mjs */ }
  const lastmod = (data.run_completed_at || data.generated_at || '').slice(0, 10);
  await fs.writeFile(path.join(OUT, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${pages.filter(p => p.route !== 'r/').map(p => `<url><loc>${ORIGIN}${BASE}${p.route}</loc>${lastmod ? `<lastmod>${lastmod}</lastmod>` : ''}</url>`).join('\n')}\n</urlset>\n`);
  await fs.writeFile(path.join(OUT, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${ORIGIN}${BASE}sitemap.xml\n`);
  await fs.writeFile(path.join(OUT, '.nojekyll'), '');
  return { pages: pages.map(p => p.route), phones: [...allPhones.keys()], questions: phoneQs.map(q => q.slug), sample: !!data.sample, latest };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  build().then(r => console.log(`site/ ${r.pages.length}쪽 + 404 (폰 ${r.phones.length}, 질문 ${r.questions.length}, 측정 주 ${r.latest}${r.sample ? ', 예시 자료' : ''})`)).catch(e => { console.error('빌드 실패:', e.message); process.exit(1); });
}
