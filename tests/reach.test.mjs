import test from 'node:test';
import assert from 'node:assert/strict';
import { toMm, guessHand, envelope, coverage, screenSize, encodeEnvelope, decodeEnvelope, scaleEnvelope, reachable, envelopePath } from '../src/reach.mjs';

const arc = (r, n = 40) => Array.from({ length: n }, (_, i) => { const a = (i / (n - 1)) * Math.PI / 2; return { x: r * Math.cos(a), y: r * Math.sin(a) }; });

test('화면 크기: 6.7형 2340x1080', () => {
  const s = screenSize(6.7, 2340, 1080);
  assert.ok(Math.abs(s.w - 71.3) < 0.3, s.w);
  assert.ok(Math.abs(s.h - 154.5) < 0.5, s.h);
});

test('원 모양 범위는 반지름을 그대로 돌려준다', () => {
  const env = envelope(arc(80));
  assert.equal(env.length, 19);
  for (const v of env) assert.ok(Math.abs(v - 80) < 0.2, v);
});

test('점이 너무 적으면 null (빈 결과)', () => {
  assert.equal(envelope([{ x: 30, y: 30 }]), null);
  assert.equal(envelope([]), null);
});

test('빈 각도는 이웃 값으로 메운다', () => {
  const pts = [...arc(70).filter(p => Math.atan2(p.y, p.x) < 0.5), ...arc(90).filter(p => Math.atan2(p.y, p.x) > 1.1)];
  const env = envelope(pts);
  assert.ok(env[9] > 70 && env[9] < 90, env[9]);
});

test('뷰포트 px -> mm, 오른손은 오른쪽 아래가 원점', () => {
  const [p] = toMm([{ x: 390 - 58, y: 800 - 116 }], { pxPerMm: 5.8, viewportW: 390, viewportH: 800, bottomOffsetMm: 3 });
  assert.ok(Math.abs(p.x - 10) < 1e-9 && Math.abs(p.y - 23) < 1e-9);
  const [q] = toMm([{ x: 58, y: 800 }], { pxPerMm: 5.8, viewportW: 390, viewportH: 800, hand: 'left' });
  assert.ok(Math.abs(q.x - 10) < 1e-9 && q.y === 0);
});

test('쥔 손 짐작', () => {
  assert.equal(guessHand([{ x: 300 }, { x: 350 }], 390), 'right');
  assert.equal(guessHand([{ x: 30 }, { x: 150 }], 390), 'left');
});

test('덮는 비율: 큰 범위는 100%, 작은 범위는 낮다', () => {
  const big = envelope(arc(400));
  assert.equal(coverage(big, 70, 150).percent, 100);
  const small = envelope(arc(60));
  const c = coverage(small, 70, 150);
  assert.ok(c.percent > 20 && c.percent < 40, c.percent);
  assert.equal(c.topStrip, 0);
  assert.ok(c.topReachMm <= 60);
});

test('큰 화면일수록 덮는 비율이 줄어든다', () => {
  const env = envelope(arc(95));
  const a = coverage(env, ...Object.values(screenSize(6.3, 2622, 1206))).percent;
  const b = coverage(env, ...Object.values(screenSize(6.9, 3120, 1440))).percent;
  assert.ok(a > b, `${a} > ${b}`);
});

test('링크 부호화는 되돌릴 수 있고 이상한 값은 거절한다', () => {
  const env = envelope(arc(83.4));
  const code = encodeEnvelope(env, 'left');
  const back = decodeEnvelope(code);
  assert.equal(back.hand, 'left');
  back.env.forEach((v, i) => assert.ok(Math.abs(v - env[i]) <= 0.25));
  assert.equal(decodeEnvelope('R123'), null);
  assert.equal(decodeEnvelope('<script>'), null);
  assert.equal(decodeEnvelope(null), null);
});

test('손 길이 비율로 줄이기', () => {
  const env = envelope(arc(90));
  const s = scaleEnvelope(env, 171 / 184);
  assert.ok(Math.abs(s[5] - 90 * 171 / 184) < 0.2);
  assert.equal(reachable(s, 80, 10), true);
  assert.equal(reachable(s, 80, 40), false);
});

test('SVG 경로가 만들어진다', () => {
  const d = envelopePath(envelope(arc(80)), { scale: 2, w: 70, h: 150 });
  assert.match(d, /^M140\.0,300\.0 L/);
  assert.match(d, /Z$/);
});

test('쥔 손 짐작: 오른쪽 아래 모서리 중심 부채꼴은 오른손', () => {
  const W = 390, H = 844, arc = (cx, R) => Array.from({ length: 16 }, (_, i) => { const a = i * 6 * Math.PI / 180; return { x: cx === W ? W - R * Math.cos(a) : R * Math.cos(a), y: H - R * Math.sin(a) }; });
  assert.equal(guessHand(arc(W, 330), W, H), 'right');
  assert.equal(guessHand(arc(0, 330), W, H), 'left');
  assert.equal(guessHand(arc(W, 360).concat(arc(W, 300)), W, H), 'right');
});
