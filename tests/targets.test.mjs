// AI가 하시라던 일의 단추 자리와 엄지 닿음 계산 시험
import test from 'node:test';
import assert from 'node:assert/strict';
import { TARGETS, DP_MM, targetPoint, reachTargets, marksSvg, taskListHtml } from '../src/targets.mjs';
import { tasksOf, phraseFor, sentenceFor, TASK_RULES } from '../src/flags.mjs';

const A37 = { w: 71.3, h: 154.5 };

test('단추 자리: dp를 mm로, 화면 가장자리 기준', () => {
  assert.ok(Math.abs(DP_MM - 0.15875) < 1e-6);
  const back = targetPoint(TARGETS.find(t => t.id === 'kakao-back'), A37);
  assert.ok(Math.abs(back.x - 28 * DP_MM) < 1e-9 && Math.abs(back.y - 56 * DP_MM) < 1e-9);
  const send = targetPoint(TARGETS.find(t => t.id === 'kakao-send'), A37);
  assert.ok(Math.abs(send.x - (A37.w - 28 * DP_MM)) < 1e-9 && Math.abs(send.y - (A37.h - 52 * DP_MM)) < 1e-9);
});

test('오른손 70mm: 아래 단추는 닿고 위쪽 단추는 안 닿음', () => {
  const r = Object.fromEntries(reachTargets(Array(19).fill(70), 'right', A37).map(t => [t.id, t]));
  assert.equal(r['kakao-send'].ok, true);
  assert.equal(r['videocall-end'].ok, true);
  assert.equal(r['kakao-back'].ok, false);
  assert.equal(r['yt-search'].ok, false);
  assert.equal(r.notif.ok, false);
  assert.ok(r['kakao-back'].dist > r['yt-search'].dist, '오른손이면 왼쪽 위가 더 멂');
});

test('왼손이면 거리 순서가 뒤집힘, 엄지가 길면 다 닿음', () => {
  const l = Object.fromEntries(reachTargets(Array(19).fill(70), 'left', A37).map(t => [t.id, t]));
  assert.ok(l['yt-search'].dist > l['kakao-back'].dist);
  assert.ok(reachTargets(Array(19).fill(170), 'right', A37).every(t => t.ok));
});

test('그림 표시와 목록: 닿음/안 닿음 표시, AI 말은 그대로 이스케이프', () => {
  const res = reachTargets(Array(19).fill(70), 'right', A37);
  const svg = marksSvg(res);
  assert.equal((svg.match(/class="mk mk-ok"/g) || []).length, res.filter(t => t.ok).length);
  const html = taskListHtml(res, { kakao: { name: '카카오톡', n: 56, total: 63, quote: { text: '카카오톡 <b>', who: 'AI', week: '12/27 시작 주' } }, top: { n: 0, total: 63 } });
  assert.match(html, /AI 답 <b class="num">56<\/b>\/63/);
  assert.match(html, /카카오톡 &lt;b&gt;/);
  assert.match(html, /화면 위쪽·알림창·뒤로 단추를 말한 AI 답 <b class="num">0<\/b>\/63/);
});

test('AI 답에서 일 세기: 카톡·유튜브·영상통화·화면 위쪽', () => {
  assert.deepEqual(tasksOf('카톡이랑 유튜브 보시기 좋고 영상 통화도 됩니다'), ['kakao', 'youtube', 'videocall']);
  assert.deepEqual(tasksOf('알림창을 내리려면 화면 상단까지 손이 가야 합니다'), ['top']);
  assert.deepEqual(tasksOf('약 복용 알림 앱이 있습니다'), []);
  const ph = phraseFor('가격도 좋습니다. 카카오톡, 유튜브 등 가벼운 용도로 쓰시기에 충분합니다.', TASK_RULES.kakao);
  assert.ok(ph && ph.length <= 62 && ph.includes('카카오톡'));
});

test('AI 말은 자르지 않은 문장을 먼저 고른다', () => {
  const s = sentenceFor('- 카톡·유튜브 필수\n부모님이 카톡·사진도 쓰신다면 A 시리즈를 추천해요. 더 알려 주세요.', TASK_RULES.kakao);
  assert.equal(s, '부모님이 카톡·사진도 쓰신다면 A 시리즈를 추천해요.');
  assert.equal(sentenceFor('카톡 위주', TASK_RULES.kakao), null);
});
