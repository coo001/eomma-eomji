#!/usr/bin/env node
// GenRank.com API 수집기 (엄마 엄지)
// - 키는 환경변수 GENRANK_API_KEY 에서만 읽는다. 키와 답변 원문은 화면에 출력하지 않는다.
// - 응답은 data/raw/ 에 그대로 저장한다 (저장소에는 올리지 않음, .gitignore).
// - 분당 30건 한도 아래로 요청 사이 간격을 둔다. 429면 Retry-After 만큼 한 번 기다렸다가 다시, 401/403/한도 초과면 멈춘다.
// 사용: node tools/collect.mjs --mode=backfill   (처음 한 번: 최근 9주)
//       node tools/collect.mjs --mode=weekly     (매주: 새 측정이 있을 때만 최신 결과)
//       node tools/collect.mjs --mode=plan       (요청 없이 계획만 출력)
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const RAW = path.join(ROOT, 'data', 'raw');
const BASE = process.env.GENRANK_BASE || 'https://www.genrank.com/api/v2';
const CATEGORY = 'products-electronics-phones';
const GAP_MS = Number(process.env.GENRANK_GAP_MS || 2300); // 26건/분
const BACKFILL_WEEKS = Number(process.env.GENRANK_WEEKS || 9); // 최신 포함
const args = Object.fromEntries(process.argv.slice(2).map(a => a.replace(/^--/, '').split('=')));
const MODE = args.mode || 'weekly';

export function isPhoneQuestion(q) {
  // 태블릿 질문은 한 손 엄지 측정 대상이 아니므로 과거 주 수집에서 뺀다 (최신 주는 함께 받는다).
  return !/태블릿/.test(q.text || '');
}
export function weeksBack(latest, n) {
  const out = [];
  const d = new Date(latest + 'T00:00:00Z');
  for (let i = 0; i < n; i++) { const x = new Date(d); x.setUTCDate(d.getUTCDate() - 7 * i); out.push(x.toISOString().slice(0, 10)); }
  return out;
}
export function safeName(route) {
  return route.replace(/^\//, '').replace(/[?&=,]/g, '_').replace(/[^\w.-]/g, '-').slice(0, 180) + '.json';
}

class Stop extends Error { constructor(code, msg) { super(msg); this.code = code; } }

let last = 0, count = 0;
async function get(route, { key, etags }) {
  const wait = last + GAP_MS - Date.now();
  if (wait > 0) await new Promise(r => setTimeout(r, wait));
  for (let attempt = 0; attempt < 2; attempt++) {
    last = Date.now(); count++;
    const headers = { Authorization: 'Bearer ' + key, Accept: 'application/json' };
    if (etags[route]) headers['If-None-Match'] = etags[route];
    let res;
    try { res = await fetch(BASE + route, { headers, signal: AbortSignal.timeout(20000), redirect: 'manual' }); }
    catch (e) { throw new Stop('NETWORK', `네트워크 실패: ${route}`); }
    const q = res.headers.get('x-quota-remaining'), m = res.headers.get('x-ratelimit-remaining');
    const stale = res.headers.get('x-genrank-stale');
    console.log(`${String(count).padStart(3)} ${res.status} ${route.split('?')[0]}${route.includes('week=') ? ' ' + route.match(/week=([\d-]+)/)[1] : ''}  남은 분당 ${m ?? '-'} / 오늘 ${q ?? '-'}${stale ? '  (stale ' + stale + ')' : ''}`);
    if (res.status === 304) return { status: 304 };
    if (res.status === 429) {
      const body = await res.json().catch(() => ({}));
      if (body.code === 'QUOTA_EXCEEDED') throw new Stop('QUOTA_EXCEEDED', '하루 또는 한 달 한도 초과. 중단.');
      const ra = Number(res.headers.get('retry-after') || body.retry_after_seconds || 60);
      console.log(`  분당 한도: ${ra}초 기다림`);
      await new Promise(r => setTimeout(r, (ra + 1) * 1000));
      continue;
    }
    if (res.status === 401 || res.status === 403) throw new Stop('AUTH', `키 거절 (${res.status}). 중단.`);
    if (res.status === 404) { const b = await res.json().catch(() => ({})); return { status: 404, code: b.code }; }
    if (res.status === 503 && attempt === 0) { await new Promise(r => setTimeout(r, 15000)); continue; }
    if (!res.ok) throw new Stop('HTTP', `응답 ${res.status}: ${route.split('?')[0]}`);
    const json = await res.json();
    const et = res.headers.get('etag'); if (et) etags[route] = et;
    return { status: 200, json, stale };
  }
  throw new Stop('RETRY', `재시도 실패: ${route.split('?')[0]}`);
}

async function save(route, json) {
  await fs.mkdir(RAW, { recursive: true });
  await fs.writeFile(path.join(RAW, safeName(route)), JSON.stringify({ route, saved_at: new Date().toISOString(), body: json }));
}

async function main() {
  if (MODE === 'plan') {
    console.log(`backfill 예상: runs 1 + 카테고리 질문 1 + 순위 1 + 최신 묶음 1(질문 수만큼 일일 한도 차감, 7) + 과거 주 (휴대폰 질문 5 x ${BACKFILL_WEEKS - 1}주 = ${5 * (BACKFILL_WEEKS - 1)}) + 질문 기록 5`);
    console.log(`= 요청 약 ${4 + 5 * (BACKFILL_WEEKS - 1) + 5}건, 일일 한도 약 ${3 + 7 + 5 * (BACKFILL_WEEKS - 1) + 5}건, 간격 ${GAP_MS}ms 로 약 ${Math.ceil((4 + 5 * (BACKFILL_WEEKS - 1) + 5) * GAP_MS / 60000)}분`);
    console.log('weekly 예상: runs 1 (+ 새 주가 있으면 카테고리 질문 1 + 최신 묶음 1(7) + 순위 1) = 최대 4건, 일일 한도 최대 10건');
    return;
  }
  const key = process.env.GENRANK_API_KEY;
  if (!key) { console.error('GENRANK_API_KEY 환경변수가 없습니다. 키 없이 보려면 npm run build:sample'); process.exit(2); }
  const etagFile = path.join(RAW, 'etags.json');
  const etags = JSON.parse(await fs.readFile(etagFile, 'utf8').catch(() => '{}'));
  const stateFile = path.join(ROOT, 'data', 'collect-state.json');
  const state = JSON.parse(await fs.readFile(stateFile, 'utf8').catch(() => '{}'));
  const ctx = { key, etags };
  const report = { mode: MODE, started_at: new Date().toISOString(), requests: 0, saved: [], skipped: [] };
  try {
    // 1. 측정 회차
    const runsRoute = '/runs?language=ko&weeks=12';
    const runs = await get(runsRoute, { key, etags: {} });
    await save(runsRoute, runs.json);
    const done = runs.json.runs.filter(r => r.status === 'completed' && (r.scope || 'national') === 'national').map(r => r.week_start).sort();
    const latest = done.at(-1);
    if (!latest) throw new Stop('NO_RUN', '완료된 측정 주가 없습니다.');
    console.log(`최신 완료 주: ${latest}`);
    if (MODE === 'weekly' && state.latest_week === latest) { console.log('새 측정 없음. 받지 않습니다.'); report.unchanged = true; return; }

    // 2. 카테고리 질문
    const qRoute = `/categories/${CATEGORY}/questions?language=ko&limit=100`;
    const qs = await get(qRoute, ctx); if (qs.status === 200) await save(qRoute, qs.json);
    const qsBody = qs.json || JSON.parse(await fs.readFile(path.join(RAW, safeName(qRoute)), 'utf8')).body;
    const questions = qsBody.questions.filter(q => q.status === 'active' && !q.region_id);
    const slugs = questions.map(q => q.slug).slice(0, 50);
    if (!slugs.length) throw new Stop('NO_QUESTIONS', '활성 질문이 없습니다.');

    // 3. 카테고리 순위 (링크와 맥락용)
    const rRoute = `/categories/${CATEGORY}/rankings?language=ko&limit=50`;
    const rk = await get(rRoute, ctx); if (rk.status === 200) await save(rRoute, rk.json);

    // 4. 최신 주 묶음 결과
    const bRoute = `/questions/results?language=ko&slugs=${encodeURIComponent(slugs.join(','))}`;
    const bulk = await get(bRoute, { key, etags: {} });
    if (bulk.status === 200) await save(bRoute, bulk.json);

    if (MODE === 'backfill') {
      // 5. 과거 주 (휴대폰 질문만)
      const phone = questions.filter(isPhoneQuestion).map(q => q.slug);
      for (const w of weeksBack(latest, BACKFILL_WEEKS).slice(1)) {
        for (const s of phone) {
          const route = `/questions/${encodeURIComponent(s)}/results?language=ko&week=${w}`;
          const r = await get(route, ctx);
          if (r.status === 200) await save(route, r.json); else report.skipped.push({ route, status: r.status, code: r.code });
        }
      }
      // 6. 질문별 주간 기록 (상위 10 브랜드)
      for (const s of phone) {
        const route = `/questions/${encodeURIComponent(s)}/history?language=ko&weeks=12`;
        const r = await get(route, ctx); if (r.status === 200) await save(route, r.json);
      }
    }
    state.latest_week = latest; state.collected_at = new Date().toISOString(); state.mode = MODE;
    await fs.writeFile(stateFile, JSON.stringify(state, null, 1));
  } catch (e) {
    report.error = e.code || 'ERROR';
    console.error(`중단: ${e.message}`);
    process.exitCode = 1;
  } finally {
    report.requests = count; report.finished_at = new Date().toISOString();
    await fs.mkdir(RAW, { recursive: true });
    await fs.writeFile(etagFile, JSON.stringify(etags));
    await fs.writeFile(path.join(ROOT, 'data', 'collect-report.json'), JSON.stringify(report, null, 1));
    console.log(`요청 ${count}건. 보고: data/collect-report.json (키·원문 없음)`);
  }
}
if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) main();
