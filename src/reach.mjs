// 엄지 범위 계산 (브라우저와 Node 공용, 바깥 의존 없음)
// 좌표: 화면 아래 모서리(쥔 손 쪽)를 원점으로 한 mm. x는 화면 안쪽(반대편 가장자리)으로, y는 위로 커진다.
// 엄지 범위 = 원점에서 본 각도(0도: 아래 가장자리를 따라 안쪽, 90도: 옆 가장자리를 따라 위)마다 닿은 가장 먼 거리.

export const COIN_500_MM = 26.5; // 한국은행 오백원 주화 지름
export const CARD_MM = 85.6;     // 신용카드 긴 변(ISO/IEC 7810 ID-1)
export const BIN_DEG = 5;
export const BINS = 90 / BIN_DEG + 1; // 0,5,...,90 -> 19칸

// 터치 점(뷰포트 CSS px) -> 원점 기준 mm
export function toMm(points, { pxPerMm, viewportW, viewportH, bottomOffsetMm = 0, hand = 'right' }) {
  return points.map(p => {
    const xPx = hand === 'right' ? viewportW - p.x : p.x;
    const yPx = viewportH - p.y;
    return { x: xPx / pxPerMm, y: yPx / pxPerMm + bottomOffsetMm };
  });
}

// 쥔 손 짐작: 엄지는 쥔 쪽 아래 모서리 근처를 중심으로 부채꼴을 그린다.
// 두 아래 모서리에서 잰 거리의 흩어짐(변동계수)이 작은 쪽을 중심으로 본다. 높이를 모르면 점 평균 위치로.
export function guessHand(points, viewportW, viewportH) {
  if (!points.length) return 'right';
  if (!viewportH) {
    const mean = points.reduce((s, p) => s + p.x, 0) / points.length;
    return mean >= viewportW / 2 ? 'right' : 'left';
  }
  const cv = cx => {
    const d = points.map(p => Math.hypot(p.x - cx, p.y - viewportH));
    const m = d.reduce((a, b) => a + b, 0) / d.length;
    const sd = Math.sqrt(d.reduce((a, b) => a + (b - m) ** 2, 0) / d.length);
    return m ? sd / m : Infinity;
  };
  return cv(viewportW) <= cv(0) ? 'right' : 'left';
}

// mm 점들 -> 각도별 최대 거리(19칸). 빈 칸은 이웃 칸으로 메운다. 닿은 점이 너무 적으면 null.
export function envelope(mmPoints) {
  const r = new Array(BINS).fill(0);
  let n = 0;
  for (const p of mmPoints) {
    if (p.x < -2 || p.y < -2) continue;
    const d = Math.hypot(p.x, p.y);
    if (d < 8) continue; // 손바닥 쪽 잡음
    const a = Math.atan2(Math.max(p.y, 0), Math.max(p.x, 0)) * 180 / Math.PI;
    const i = Math.min(BINS - 1, Math.max(0, Math.round(a / BIN_DEG)));
    if (d > r[i]) r[i] = d;
    n++;
  }
  const filled = r.filter(v => v > 0).length;
  if (n < 6 || filled < 4) return null;
  // 빈 칸 메우기: 양쪽 가장 가까운 값의 선형 보간, 끝은 가장 가까운 값
  for (let i = 0; i < BINS; i++) {
    if (r[i] > 0) continue;
    let lo = i - 1; while (lo >= 0 && r[lo] === 0) lo--;
    let hi = i + 1; while (hi < BINS && r[hi] === 0) hi++;
    if (lo >= 0 && hi < BINS) r[i] = r[lo] + (r[hi] - r[lo]) * (i - lo) / (hi - lo);
    else r[i] = lo >= 0 ? r[lo] : r[hi];
  }
  return r.map(v => Math.round(v * 10) / 10);
}

// 각도 a(도)에서 범위 반지름 (칸 사이 선형 보간)
export function radiusAt(env, a) {
  const t = Math.min(90, Math.max(0, a)) / BIN_DEG;
  const i = Math.floor(t), f = t - i;
  if (i >= BINS - 1) return env[BINS - 1];
  return env[i] * (1 - f) + env[i + 1] * f;
}

export function reachable(env, x, y) {
  if (x < 0 || y < 0) return true;
  const a = Math.atan2(y, x) * 180 / Math.PI;
  return Math.hypot(x, y) <= radiusAt(env, a);
}

// 화면 대각선(인치)과 해상도로 화면 너비·높이(mm)
export function screenSize(diagIn, resLong, resShort) {
  const ratio = resLong / resShort;
  const w = diagIn * 25.4 / Math.sqrt(1 + ratio * ratio);
  return { w: Math.round(w * 10) / 10, h: Math.round(w * ratio * 10) / 10 };
}

// 범위가 화면(w x h mm)의 몇 %를 덮는지, 닿지 않는 곳이 어디인지
export function coverage(env, w, h, step = 1) {
  let tot = 0, ok = 0;
  const zone = { topStrip: [0, 0], farTop: [0, 0], farMid: [0, 0] };
  for (let y = step / 2; y < h; y += step) {
    for (let x = step / 2; x < w; x += step) {
      const r = reachable(env, x, y);
      tot++; if (r) ok++;
      if (y > h - 12) { zone.topStrip[0]++; if (r) zone.topStrip[1]++; }          // 맨 위 12mm: 알림창·상태 막대
      if (y > h - 25 && x > w * 0.66) { zone.farTop[0]++; if (r) zone.farTop[1]++; } // 반대편 위 모서리: 앱의 '뒤로' 단추 자리
      if (y > h * 0.4 && y < h * 0.6 && x > w * 0.66) { zone.farMid[0]++; if (r) zone.farMid[1]++; }
    }
  }
  const pct = ([a, b]) => (a ? Math.round(100 * b / a) : 0);
  // 엄지가 닿는 가장 높은 곳(mm)
  let topReach = 0;
  for (let a = 0; a <= 90; a += 1) { const rr = radiusAt(env, a); const yy = rr * Math.sin(a * Math.PI / 180); const xx = rr * Math.cos(a * Math.PI / 180); if (xx <= w && yy > topReach) topReach = yy; }
  return { percent: Math.round(100 * ok / tot), topStrip: pct(zone.topStrip), farTop: pct(zone.farTop), farMid: pct(zone.farMid), topReachMm: Math.round(Math.min(topReach, h)), screenH: h };
}

// 손 길이 비율로 범위를 늘이거나 줄인다 (사이즈코리아 중앙값 비율로 다른 사람의 범위를 어림할 때)
export function scaleEnvelope(env, ratio) {
  return env.map(v => Math.round(v * ratio * 10) / 10);
}

// 링크로 보내기: 19칸을 0.5mm 단위 정수로 바꿔 36진수 두 글자씩
export function encodeEnvelope(env, hand = 'right') {
  const body = env.map(v => Math.max(0, Math.min(1295, Math.round(v * 2))).toString(36).padStart(2, '0')).join('');
  return (hand === 'left' ? 'L' : 'R') + body;
}
export function decodeEnvelope(code) {
  if (typeof code !== 'string' || !/^[LR][0-9a-z]{38}$/.test(code)) return null;
  const env = [];
  for (let i = 1; i < code.length; i += 2) env.push(parseInt(code.slice(i, i + 2), 36) / 2);
  if (env.some(v => !(v >= 0 && v <= 647.5))) return null;
  return { hand: code[0] === 'L' ? 'left' : 'right', env };
}

// SVG 경로: 범위 영역 (원점=화면 아래 모서리, scale px/mm, 화면 높이 h mm). 오른손이면 오른쪽 아래가 원점.
export function envelopePath(env, { scale, w, h, hand = 'right', ox = 0, oy = 0 }) {
  const pts = [];
  for (let a = 0; a <= 90; a += 2.5) {
    const rr = radiusAt(env, a);
    const x = rr * Math.cos(a * Math.PI / 180), y = rr * Math.sin(a * Math.PI / 180);
    pts.push([x, y]);
  }
  const map = ([x, y]) => {
    const sx = hand === 'right' ? ox + (w - x) * scale : ox + x * scale;
    const sy = oy + (h - y) * scale;
    return `${sx.toFixed(1)},${sy.toFixed(1)}`;
  };
  return 'M' + map([0, 0]) + ' L' + pts.map(map).join(' L') + ' Z';
}
