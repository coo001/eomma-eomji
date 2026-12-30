// 키 없이 돌려 보기 위한 '예시(가짜) 자료'를 fixtures/sample-raw 에 만든다.
// API 응답과 같은 모양이지만 숫자와 답 글은 지어낸 것이다. 이 자료로 만든 화면에는 '예시 자료' 띠가 붙는다.
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { safeName } from './collect.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'fixtures', 'sample-raw');
const CAT = 'products-electronics-phones';
const weeks = ['2026-12-27', '2026-12-20', '2026-12-13'];
const models = [
  { model_id: 'sample/model-a', name: '예시 AI 가', provider: 'sample', weight: 0.5, web_search: true, collection: 'api' },
  { model_id: 'sample/model-b', name: '예시 AI 나', provider: 'sample', weight: 0.5, web_search: false, collection: 'serp' },
];
const ent = {
  a37: { id: 'e-a37', slug: '삼성-갤럭시-a37', name: '삼성 갤럭시 A37' },
  a17: { id: 'e-a17', slug: '삼성-갤럭시-a17', name: '삼성 갤럭시 A17' },
  f2: { id: 'e-f2', slug: 'samsung-galaxy-folder2', name: 'Samsung Galaxy Folder2' },
  s26u: { id: 'e-s26u', slug: '삼성-갤럭시-s26-울트라', name: '삼성 갤럭시 S26 울트라' },
  ip18pm: { id: 'e-ip18pm', slug: '애플-아이폰-18-프로-맥스', name: '애플 아이폰 18 프로 맥스' },
};
const qs = [
  { slug: 'sample-hyodo', text: '부모님 쓰시기 좋은 효도폰 추천해 줘', intent: 'best', status: 'active', picks: ['a37', 'a17', 'f2'] },
  { slug: 'sample-best', text: '현재 가장 좋은 스마트폰은?', intent: 'best', status: 'active', picks: ['s26u', 'ip18pm', 'a37'] },
  { slug: 'sample-tablet', text: '가성비 좋은 태블릿 추천해 줘', intent: 'best', status: 'active', picks: [] },
];
const texts = [
  '[예시 답변] 부모님께는 6.7인치 대화면 모델이 글씨가 잘 보여 좋습니다. 간편모드를 켜 주세요.',
  '[예시 답변] 전화 위주라면 물리 버튼이 있는 폴더폰도 괜찮습니다.',
  '[예시 답변] 화면이 넓고 배터리가 큰 모델을 고르세요. 무게는 196g 정도입니다.',
];
const result = (q, w, wi) => ({
  question: { id: 'id-' + q.slug, slug: q.slug, text: q.text, status: 'active', intent: q.intent, categories: [CAT] },
  week_start: w, methodology_version: 'sample-1', models,
  responses: models.map((m, mi) => ({
    model_id: m.model_id, measured_at: w + 'T03:00:00Z', week_start: w, route: 'direct',
    response_text: texts[(wi + mi) % texts.length],
    entities: q.picks.slice(0, 2 + ((wi + mi) % 2)).map((k, i) => ({ ...ent[k], rank: i + 1, role: 'answer' })),
    citations: [], status: wi === 2 && mi === 1 ? 'failed' : 'ok',
  })),
  cells_4w: { from_week: weeks.at(-1), to_week: weeks[0], cells: q.picks.flatMap(k => models.map(m => ({ model_id: m.model_id, entity_id: ent[k].id, trials: 3, mentions: 2, mean_rank: 1.5 }))) },
  entities: q.picks.map(k => ent[k]),
});
const files = [];
const add = (route, body) => files.push({ route, body });
add('/runs?language=ko&weeks=12', { runs: weeks.map(w => ({ week_start: w, scope: 'national', status: 'completed', completed_at: w + 'T20:00:00Z' })) });
add(`/categories/${CAT}/questions?language=ko&limit=100`, { category: { key: CAT, name_ko: '스마트폰 및 태블릿' }, questions: qs.map(({ picks, ...q }) => q), total: qs.length });
add(`/categories/${CAT}/rankings?language=ko&limit=50`, { week_start: weeks[0], methodology_version: 'sample-1', rankings: Object.values(ent).map((e, i) => ({ ...e, rank: i + 1, score: 100 - i * 10, previous_rank: i + 1 })) });
add(`/questions/results?language=ko&slugs=${encodeURIComponent(qs.map(q => q.slug).join(','))}`, { results: qs.map(q => result(q, weeks[0], 0)), missing: [] });
for (const [wi, w] of weeks.slice(1).entries()) for (const q of qs.slice(0, 2)) add(`/questions/${q.slug}/results?language=ko&week=${w}`, result(q, w, wi + 1));
await fs.rm(OUT, { recursive: true, force: true });
await fs.mkdir(OUT, { recursive: true });
for (const f of files) await fs.writeFile(path.join(OUT, safeName(f.route)), JSON.stringify({ route: f.route, saved_at: '2026-12-30T00:00:00Z', sample: true, body: f.body }, null, 1));
console.log(`예시 자료 ${files.length}개 -> fixtures/sample-raw`);
