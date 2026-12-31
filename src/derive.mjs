// data/raw (API 응답 그대로) -> data/derived/genrank.json (화면에 쓰는 수치와 짧은 구절만)
import fs from 'node:fs/promises';
import path from 'node:path';
import { flagsOf, screenPhrase, tasksOf, phraseFor, sentenceFor, TASK_RULES } from './flags.mjs';

const SITE = 'https://www.genrank.com/ko-kr';
export const grUrl = {
  q: s => `${SITE}/q/${encodeURIComponent(s)}`,
  e: s => `${SITE}/e/${encodeURIComponent(s)}`,
  c: k => `${SITE}/c/${encodeURIComponent(k)}`,
};

export async function readRaw(dir) {
  const files = (await fs.readdir(dir).catch(() => [])).filter(f => f.endsWith('.json') && f !== 'etags.json');
  const out = [];
  for (const f of files) {
    try { const j = JSON.parse(await fs.readFile(path.join(dir, f), 'utf8')); if (j && j.route && j.body) out.push(j); } catch { /* 깨진 파일은 건너뜀 */ }
  }
  return out;
}

const FLAG_KEYS = ['screen', 'screenspec', 'onehand', 'weight', 'folder', 'bigtext', 'onehandmode'];
const zero = () => Object.fromEntries(FLAG_KEYS.map(k => [k, 0]));

export function derive(raws, { sample = false } = {}) {
  const byRoute = r => raws.filter(x => x.route.startsWith(r));
  const runs = byRoute('/runs')[0]?.body?.runs || [];
  const qList = raws.find(x => /^\/categories\/[^/]+\/questions/.test(x.route));
  const rankRaw = raws.find(x => /^\/categories\/[^/]+\/rankings/.test(x.route));
  const bulk = raws.find(x => x.route.startsWith('/questions/results'));
  const singles = raws.filter(x => /^\/questions\/[^/]+\/results/.test(x.route));
  const histories = raws.filter(x => /^\/questions\/[^/]+\/history/.test(x.route));
  if (!qList || !bulk) throw new Error('NO_DATA');
  const catKey = qList.route.split('/')[2];
  const category = { key: catKey, name: qList.body.category?.name_ko || catKey, url: grUrl.c(catKey) };

  // 질문별 주별 결과 모으기 (최신은 묶음 결과, 과거는 단건)
  const results = new Map(); // slug -> Map(week -> result)
  const put = r => {
    if (!r?.question?.slug || !r.week_start) return;
    if (!results.has(r.question.slug)) results.set(r.question.slug, new Map());
    results.get(r.question.slug).set(r.week_start, r);
  };
  for (const r of bulk.body.results || []) put(r);
  for (const s of singles) put(s.body);

  const entities = {};
  const addEnt = e => { if (e?.id && !entities[e.id]) entities[e.id] = { id: e.id, slug: e.slug, name: e.name, url: grUrl.e(e.slug || e.id) }; };
  const quotes = [];
  const taskQuotes = [];
  const questions = [];
  let methodology = null;
  for (const q of qList.body.questions.filter(q => q.status === 'active' && !q.region_id)) {
    const weeks = results.get(q.slug);
    if (!weeks) { questions.push({ slug: q.slug, text: q.text, url: grUrl.q(q.slug), tablet: /태블릿/.test(q.text), missing: true }); continue; }
    const sorted = [...weeks.keys()].sort();
    const latest = weeks.get(sorted.at(-1));
    methodology = methodology || latest.methodology_version;
    const models = (latest.models || []).map(m => ({ id: m.model_id, name: m.name, provider: m.provider, weight: m.weight }));
    (latest.entities || []).forEach(addEnt);
    const perWeek = {};
    const totals = { answers: 0, empty: 0, failed: 0, ...zero() };
    const taskTotals = Object.fromEntries(Object.keys(TASK_RULES).map(k => [k, 0]));
    const mentionAll = {};
    for (const w of sorted) {
      const r = weeks.get(w);
      (r.entities || []).forEach(addEnt);
      const wk = { ok: 0, empty: 0, failed: 0, ...zero(), answers: [] };
      for (const a of r.responses || []) {
        if (a.status !== 'ok') { wk[a.status === 'empty' ? 'empty' : 'failed']++; continue; }
        wk.ok++;
        const f = flagsOf(a.response_text);
        for (const k of FLAG_KEYS) if (f[k]) wk[k]++;
        const ids = [...new Set((a.entities || []).filter(e => e.role !== 'excluded').map(e => { addEnt(e); return e.id; }))];
        ids.forEach(id => { mentionAll[id] = (mentionAll[id] || 0) + 1; });
        const tasks = tasksOf(a.response_text);
        tasks.forEach(k => { taskTotals[k]++; });
        wk.answers.push({ model_id: a.model_id, measured_at: a.measured_at, entity_ids: ids, flags: Object.keys(f).filter(k => f[k]), tasks });
        for (const k of tasks) {
          if (k === 'top') continue;
          const whole = sentenceFor(a.response_text, TASK_RULES[k]);
          const ph = whole || phraseFor(a.response_text, TASK_RULES[k]);
          if (ph) taskQuotes.push({ q: q.slug, week: w, model_id: a.model_id, task: k, text: ph, ...(whole ? { whole: true } : {}) });
        }
        if (f.screen) {
          const phrase = screenPhrase(a.response_text);
          if (phrase) quotes.push({ q: q.slug, week: w, model_id: a.model_id, text: phrase });
        }
      }
      totals.answers += wk.ok; totals.empty += wk.empty; totals.failed += wk.failed;
      for (const k of FLAG_KEYS) totals[k] += wk[k];
      perWeek[w] = wk;
    }
    // 4주 셀: 엔티티별 시도·언급 합 (모델 합산)
    const cells = {};
    for (const c of latest.cells_4w?.cells || []) {
      const e = (cells[c.entity_id] ||= { trials: 0, mentions: 0 });
      e.trials += c.trials || 0; e.mentions += c.mentions || 0;
    }
    questions.push({
      slug: q.slug, text: q.text, url: grUrl.q(q.slug), intent: q.intent, tablet: /태블릿/.test(q.text),
      latest_week: sorted.at(-1), first_week: sorted[0], weeks_count: sorted.length,
      methodology_version: latest.methodology_version, models,
      cells_window: latest.cells_4w ? { from: latest.cells_4w.from_week, to: latest.cells_4w.to_week } : null,
      cells, totals, task_totals: taskTotals, mention_all: mentionAll, weeks: perWeek,
    });
  }

  const rankings = (rankRaw?.body?.rankings || []).map(r => { addEnt(r); return { id: r.id, rank: r.rank, score: r.score, previous_rank: r.previous_rank }; });
  const history = {};
  for (const h of histories) {
    const slug = decodeURIComponent(h.route.split('/')[2]);
    history[slug] = (h.body.points || []).filter(p => !p.model_id).map(p => ({ week: p.week_start, id: p.entity_id, rank: p.rank, mentioned: p.mentioned }));
    (h.body.entities || []).forEach(addEnt);
  }
  const latestWeek = questions.map(q => q.latest_week).filter(Boolean).sort().at(-1) || null;
  const run = runs.find(r => r.week_start === latestWeek);
  return {
    source: 'GenRank.com', sample, generated_at: new Date().toISOString(),
    latest_week: latestWeek, run_completed_at: run?.completed_at || null, methodology_version: methodology,
    category: { ...category, rankings_week: rankRaw?.body?.week_start || null },
    questions, entities, rankings, history, quotes, task_quotes: taskQuotes,
  };
}

export async function deriveDir(rawDir, opts) {
  return derive(await readRaw(rawDir), opts);
}
