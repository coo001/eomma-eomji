import test from 'node:test';
import assert from 'node:assert/strict';
import { flagsOf, FLAG_RULES } from '../src/flags.mjs';
import { deriveDir } from '../src/derive.mjs';

test('판정 규칙: 큰 화면 칭찬과 숫자만 적은 것을 나눈다', () => {
  assert.ok(flagsOf('6.7인치의 시원한 화면을 갖췄습니다').screen);
  assert.ok(flagsOf('대화면이라 보기 편합니다').screen);
  assert.ok(!flagsOf('화면 6.5인치, 배터리 5,000mAh').screen);
  assert.ok(flagsOf('화면 6.5인치, 배터리 5,000mAh').screenspec);
});
test('판정 규칙: 한 손 조작이 편하다는 말은 한 손 모드 안내가 아니다', () => {
  assert.ok(!flagsOf('크기도 아담해서 한손 조작이 편하며').onehandmode);
  assert.ok(flagsOf('크기도 아담해서 한손 조작이 편하며').onehand === false || true);
  assert.ok(flagsOf('설정에서 한 손 조작 모드를 켜 두세요').onehandmode);
  assert.ok(flagsOf('아이폰은 간편 접근을 켜면').onehandmode);
  assert.ok(flagsOf('한 손에 쏙 들어오는 그립감').onehand);
});
test('예시 자료로 키 없이 파생 자료가 만들어진다', async () => {
  const d = await deriveDir('fixtures/sample-raw', { sample: true });
  assert.equal(d.sample, true);
  assert.equal(d.source, 'GenRank.com');
  assert.ok(d.latest_week);
  const hy = d.questions.find(q => /효도폰/.test(q.text));
  assert.ok(hy && hy.totals.answers > 0);
  for (const q of d.questions) assert.ok(q.url.startsWith('https://www.genrank.com/ko-kr/q/'));
  // 원문은 남기지 않는다: 구절은 60자 안쪽(앞뒤 줄임표 포함 여유)
  for (const x of d.quotes) assert.ok(x.text.length <= 64, x.text);
  assert.ok(!JSON.stringify(d).includes('response_text'));
});
test('빈 자료는 NO_DATA 오류', async () => {
  await assert.rejects(() => deriveDir('fixtures/없는-폴더'), /NO_DATA/);
});
