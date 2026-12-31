// 엄마 손 시험: 단추 배치, 작은 폰 대체 흐름, 결과 코드, 첫 화면 HTML
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { TARGETS } from '../src/targets.mjs';
import { ORDER, TAP_MS, MAX_MS, BTN_MM, placeTargets, fitCheck, encodeTap, decodeTap, summarizeTap, tapQuery, readTapQuery } from '../src/taptest.mjs';

const A37 = { w: 71.3, h: 154.5 };

test('단추 순서는 모든 단추를 한 번씩, 다 해도 30초 안', () => {
  assert.deepEqual([...ORDER].sort(), TARGETS.map(t => t.id).sort());
  assert.ok(MAX_MS <= 30000, `${MAX_MS}ms`);
  assert.equal(TAP_MS, 4000);
  assert.ok(BTN_MM >= 6, '시험 단추는 KWCAG 대각선 6mm보다 큼');
});

test('같은 크기 화면이면 단추 6개 모두 화면 안, 쥔 손 쪽 아래 모서리에 맞춤', () => {
  const r = placeTargets(A37, { w: 71.3, h: 154.5 }, 'right');
  assert.equal(r.filter(t => t.inside).length, 6);
  const send = r.find(t => t.id === 'kakao-send');
  assert.ok(send.dist < 15, '카톡 보내기는 오른손 엄지 바로 옆');
  // 지금 화면이 더 크면 추천 폰 화면은 쥔 쪽 아래 모서리에 붙는다
  const big = placeTargets(A37, { w: 80, h: 170 }, 'right');
  const back = big.find(t => t.id === 'kakao-back');
  assert.ok(back.x > 80 - 71.3, '오른손이면 화면 오른쪽에 붙음');
  const left = placeTargets(A37, { w: 80, h: 170 }, 'left').find(t => t.id === 'kakao-back');
  assert.ok(left.x < 10, '왼손이면 왼쪽에 붙음, 단추 자리는 뒤집지 않음');
});

test('작은 폰: 화면 밖 단추를 알려 주고 범위 안만 시험', () => {
  const f = fitCheck(A37, { w: 61.9, h: 134 }, 'right');
  assert.equal(f.smaller, true);
  assert.ok(f.out.includes('notif') && f.out.includes('kakao-back'));
  assert.ok(f.testable >= 1 && f.testable < 6);
  assert.ok(!f.out.includes('kakao-send'), '쥔 손 옆 단추는 작은 폰에서도 시험');
  const same = fitCheck(A37, { w: 71.5, h: 155 }, 'right');
  assert.equal(same.smaller, false); assert.equal(same.testable, 6);
});

test('결과 코드: 눌림 1, 못 누름 0, 시험 못 함 x. 계산으로 1을 만들지 않음', () => {
  const marks = { notif: '0', 'kakao-back': 'x', 'yt-search': '1', 'yt-home': '1', 'videocall-end': '1', 'kakao-send': '1' };
  const code = encodeTap(marks);
  assert.equal(code, '0x1111');
  assert.deepEqual(decodeTap(code), marks);
  assert.equal(encodeTap({ 'kakao-send': '1' }), 'xxxxx1', '기록 없는 단추는 x');
  assert.equal(encodeTap({ notif: 'yes' }), 'xxxxxx', '1·0 말고는 x');
  for (const bad of ['', 'xxxxxx', '11111', '1111111', '11a111', null]) assert.equal(decodeTap(bad), null, String(bad));
  const s = summarizeTap(marks);
  assert.deepEqual(s, { ok: 4, no: 1, out: 1, tested: 5, total: 6 });
});

test('결과 링크 왕복: 폰·손·이름·크기 맞춤·전체 화면', () => {
  const marks = decodeTap('001111');
  const q = new URLSearchParams(tapQuery({ marks, phoneId: 'galaxy-a37', hand: 'left', who: '엄마', calibrated: true, fullscreen: false }));
  const r = readTapQuery(q);
  assert.deepEqual(r.marks, marks);
  assert.equal(r.phoneId, 'galaxy-a37'); assert.equal(r.hand, 'left'); assert.equal(r.who, '엄마');
  assert.equal(r.calibrated, true); assert.equal(r.fullscreen, false);
  assert.equal(readTapQuery(new URLSearchParams('t=abc')), null);
  assert.equal(readTapQuery(new URLSearchParams('t=001111&p=<x>')).phoneId, 'x', '폰 id는 글자 제한');
});

test('첫 화면 HTML: 손 시험이 놀이판보다 먼저, 단추마다 AI 말, 한계 문구, 바깥 근거', async () => {
  process.env.SITE_OUT = 'tmp-test-site-tap';
  const { build } = await import('../tools/build.mjs?tap');
  await build({ sample: true });
  const h = await fs.readFile('tmp-test-site-tap/index.html', 'utf8');
  assert.ok(h.indexOf('id="tap"') > 0 && h.indexOf('id="tap"') < h.indexOf('id="play"'), '손 시험이 먼저');
  assert.equal((h.match(/<li data-t="/g) || []).length, 6);
  assert.match(h, /다른 손이 거들었는지는 기계가 알 수 없습니다/);
  assert.match(h, /눌린 단추만 ‘닿음’으로 셉니다/);
  assert.match(h, /doi\.org\/10\.1145\/2556288\.2557354/);
  assert.match(h, /w3\.org\/TR\/WCAG22\/#target-size-minimum/);
  assert.match(h, /data-send="tap"/);
  const m = await fs.readFile('tmp-test-site-tap/method/index.html', 'utf8');
  assert.match(m, /엄마 손 시험의 방법과 한계/);
  assert.match(m, /doi\.org\/10\.1016\/j\.ergon\.2015\.11\.004/);
  assert.doesNotMatch(m, /사람이 효도폰 답 63개를 다 읽어/);
  await fs.rm('tmp-test-site-tap', { recursive: true, force: true });
});

test('동전 없이 어림: 안드로이드 6.7형은 단추 6개를 모두 띄우고, 폭 설정이 달라도 같다', async () => {
  const { guessPpm, fitCheck: fit, DEFAULT_PPM: D } = await import('../src/taptest.mjs');
  const a37 = { w: 71.3, h: 154.5 };
  for (const [w, h] of [[360, 800], [384, 832], [412, 915]]) {
    const ppm = guessPpm({ ua: 'Mozilla/5.0 (Linux; Android 16; SM-A376N)', w, h });
    assert.equal(fit(a37, { w: w / ppm, h: h / ppm }, 'right').testable, 6);
  }
  assert.ok(Math.abs(guessPpm({ ua: 'iPhone', w: 402, h: 874 }) - 6.04) < 0.01);
  assert.equal(guessPpm({ ua: 'Macintosh', w: 1440, h: 900 }), D);
});
