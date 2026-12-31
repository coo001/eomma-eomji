// 엄마 손 시험: AI가 하시라던 일의 단추를, 추천 폰의 실제 크기·자리에 하나씩 띄워 한 손 엄지로 누르게 한다.
// 눌린 단추만 '닿음'(1)으로 남긴다. 제한 시간 안에 못 누르면 '못 닿음'(0),
// 지금 쥔 폰 화면이 추천 폰보다 작아 그 자리가 화면 밖이면 '시험 못 함'(x).
// 단추 자리는 targets.mjs의 안드로이드 기본 배치 어림이고, 실제 앱과 몇 mm 다를 수 있다.
// 기계는 다른 손을 거들었는지 알 수 없다. 이 모듈은 브라우저와 Node 양쪽에서 쓴다.
import { TARGETS, targetPoint, DP_MM } from './targets.mjs';

export const TAP_MS = 4000;        // 단추 하나에 주는 시간
export const GAP_MS = 450;         // 단추 사이 쉬는 틈
export const BTN_DP = 48;          // 머티리얼 디자인 최소 터치 영역 48dp
export const BTN_MM = BTN_DP * DP_MM; // 7.62mm
export const DEFAULT_PPM = 160 / 25.4; // 폰인지 모를 때 어림: 1 CSS px ≈ 1dp(1/160인치)
export const COMMON_PHONE_W = 71.3; // 요즘 6.7형 안드로이드 폰(갤럭시 A37 5G) 화면 폭(mm)
// 동전으로 맞추기 전 어림. 안드로이드 폰은 화면 배율 설정에 따라 CSS 폭이 360~412px로 달라 1dp=1/160인치가 맞지 않는다.
// 그래서 흔한 6.7형 폭으로 보고 나눈다(작은 폰이면 실제보다 크게 어림됨). 아이폰은 460ppi 3배 화면 기준.
export function guessPpm({ ua = '', w = 0, h = 0 } = {}) {
  const short = Math.min(w, h);
  if (/iPhone/.test(ua)) return 460 / 3 / 25.4;
  if (/Android/.test(ua) && short >= 320 && short <= 480) return short / COMMON_PHONE_W;
  return DEFAULT_PPM;
}

// 쥔 손 엄지에서 가까운 단추부터 먼 단추 순서. 쉬운 것으로 손을 풀고 위로 올라간다.
export const ORDER = ['kakao-send', 'videocall-end', 'yt-home', 'yt-search', 'kakao-back', 'notif'];
export const MAX_MS = ORDER.length * (TAP_MS + GAP_MS);

const byId = Object.fromEntries(TARGETS.map(t => [t.id, t]));

// 추천 폰 화면(mm)을 지금 보이는 화면(mm)의 쥔 쪽 아래 모서리에 맞춰 놓고, 단추 가운데를 보이는 화면 좌표(mm)로 바꾼다.
// 단추 원이 지금 화면 안에 다 들어오지 않으면 inside=false.
export function placeTargets(screen, view, hand = 'right') {
  const r = BTN_MM / 2;
  const ox = hand === 'left' ? 0 : view.w - screen.w;
  const oy = view.h - screen.h;
  return ORDER.map(id => {
    const t = byId[id];
    const p = targetPoint(t, screen);
    // 화면 가장자리에 붙은 단추(알림창)는 원이 그 폰 화면 안에 들어오도록 민다
    const px = Math.min(Math.max(p.x, r), screen.w - r), py = Math.min(Math.max(p.y, r), screen.h - r);
    const x = ox + px, y = oy + py;
    const T = 1; // 1mm까지는 화면 크기 반올림 차이로 본다(아래 fitCheck의 smaller와 같은 기준)
    const inside = x - r >= -T && x + r <= view.w + T && y - r >= -T && y + r <= view.h + T;
    const gx = hand === 'right' ? screen.w - px : px, gy = screen.h - py;
    return { ...t, x, y, r, inside, dist: Math.round(Math.hypot(gx, gy)) };
  });
}

// 지금 쥔 폰이 추천 폰보다 작은가(1mm 넘게). 작으면 화면 밖 단추가 생긴다.
export function fitCheck(screen, view, hand = 'right') {
  const placed = placeTargets(screen, view, hand);
  const out = placed.filter(t => !t.inside);
  return {
    smaller: view.w < screen.w - 1 || view.h < screen.h - 1,
    dw: Math.round((view.w - screen.w) * 10) / 10,
    dh: Math.round((view.h - screen.h) * 10) / 10,
    testable: placed.length - out.length,
    out: out.map(t => t.id),
    placed,
  };
}

// 결과 코드: TARGETS 순서대로 1(눌림)/0(못 누름)/x(시험 못 함) 6글자
export function encodeTap(marks) {
  return TARGETS.map(t => (marks[t.id] === '1' || marks[t.id] === '0' ? marks[t.id] : 'x')).join('');
}
export function decodeTap(code) {
  if (typeof code !== 'string' || code.length !== TARGETS.length || !/^[01x]+$/.test(code)) return null;
  if (!/[01]/.test(code)) return null; // 하나도 시험하지 않은 코드는 결과가 아니다
  return Object.fromEntries(TARGETS.map((t, i) => [t.id, code[i]]));
}

// 화면에 보일 요약. tested는 실제로 띄운 단추 수(눌렀든 못 눌렀든)
export function summarizeTap(marks) {
  const v = ORDER.map(id => marks[id]);
  const ok = v.filter(x => x === '1').length, no = v.filter(x => x === '0').length, out = v.filter(x => x === 'x').length;
  return { ok, no, out, tested: ok + no, total: ORDER.length };
}

// 결과 링크 매개변수. p: 추천 폰 id, h: 쥔 손, c: 화면 크기를 동전·카드로 맞췄는지, f: 전체 화면이었는지
export function tapQuery({ marks, phoneId, hand, who, calibrated, fullscreen }) {
  const q = new URLSearchParams({ t: encodeTap(marks), p: phoneId, h: hand === 'left' ? 'l' : 'r', w: who || '', c: calibrated ? '1' : '0', f: fullscreen ? '1' : '0' });
  return q.toString();
}
export function readTapQuery(params) {
  const marks = decodeTap(params.get('t') || '');
  if (!marks) return null;
  return {
    marks,
    phoneId: (params.get('p') || '').replace(/[^a-z0-9-]/g, '').slice(0, 40),
    hand: params.get('h') === 'l' ? 'left' : 'right',
    who: (params.get('w') || '').slice(0, 12),
    calibrated: params.get('c') === '1',
    fullscreen: params.get('f') !== '0',
  };
}
