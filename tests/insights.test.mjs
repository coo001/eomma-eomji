// 데이터에서 찾은 사실을 계산하는 함수 시험 (작은 가짜 자료로)
import test from 'node:test';
import assert from 'node:assert/strict';
import { isPhoneName, isFolderName, weeklyDiff, modelStats, touchSizeSummary } from '../src/insights.mjs';

const data = { entities: {
  a: { name: '갤럭시 A37 5G', url: 'https://genrank.com/e/a' },
  b: { name: '갤럭시 S26 울트라', url: 'https://genrank.com/e/b' },
  f: { name: '삼성 폴더2', url: 'https://genrank.com/e/f' },
  t: { name: 'SK텔레콤', url: 'https://genrank.com/e/t' },
} };
const specs = { '갤럭시 A37 5G': { id: 'galaxy-a37', display: { diag: 6.7 }, kind: 'bar' }, '갤럭시 S26 울트라': { id: 's26u', display: { diag: 6.9 }, kind: 'bar' }, '삼성 폴더2': { id: 'folder2', display: { diag: 3.8 }, kind: 'folder' } };
const match = name => specs[name] || null;
const q = { weeks: {
  '2026-12-20': { ok: 2, answers: [{ model_id: 'm1', entity_ids: ['a', 'f'] }, { model_id: 'm2', entity_ids: ['a', 't'] }] },
  '2026-12-27': { ok: 2, answers: [{ model_id: 'm1', entity_ids: ['b'] }, { model_id: 'm2', entity_ids: ['a', 'f'] }] },
} };

test('폰 이름 거르기: 통신사는 폰이 아님, 폴더폰 판정', () => {
  assert.equal(isPhoneName('SK텔레콤'), false);
  assert.equal(isPhoneName('갤럭시 A37 5G'), true);
  assert.equal(isFolderName('삼성 폴더2'), true);
  assert.equal(isFolderName('갤럭시 A37 5G'), false);
});

test('이번 주 변화: 새로 나온 폰과 빠진 폰', () => {
  const d = weeklyDiff(q, data, match);
  assert.equal(d.latest, '2026-12-27');
  assert.equal(d.prev, '2026-12-20');
  assert.deepEqual(d.added.map(x => x.name), ['갤럭시 S26 울트라']);
  assert.equal(d.added[0].phoneId, 's26u');
  assert.deepEqual(d.answers, { latest: 2, prev: 2 });
  assert.deepEqual(d.dropped.map(x => x.name), []);
  assert.ok(!d.added.some(x => x.name === 'SK텔레콤'));
});

test('터치폰 화면 크기 요약: 폴더폰 제외, 6.5형 미만 수', () => {
  const t = touchSizeSummary(q, data, match);
  assert.equal(t.named, 4);
  assert.equal(t.under65, 0);
  assert.equal(t.minDiag, 6.7);
  assert.equal(t.maxDiag, 6.9);
});

test('AI마다: 답 수와 폴더폰 동반 답 수', () => {
  const m = Object.fromEntries(modelStats(q, data, match).map(x => [x.model_id, x]));
  assert.equal(m.m1.answers, 2);
  assert.equal(m.m1.withFolder, 1);
  assert.equal(m.m2.withFolder, 1);
});
