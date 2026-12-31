// AI가 효도폰 답에서 '이 폰으로 하시라'고 든 일(카카오톡·유튜브·영상통화·사진)을, 그 일을 할 때 누르는 단추 자리에 놓는다.
// 단추 자리는 안드로이드 기본 배치(머티리얼 디자인 3: 상태 표시줄 24dp, 위 앱 막대 64dp, 아래 탐색 막대 80dp, 제스처 막대 24dp)로 잡은 어림이다.
// 앱마다, 버전마다 조금씩 다르다. 1dp = 1/160인치(0.159mm)로 바꾼다.
import { reachable } from './reach.mjs';

export const DP_MM = 25.4 / 160;
export const UI_SOURCE = { name: 'Material Design 3', url: 'https://m3.material.io/components/top-app-bar/specs' };

// task: src/flags.mjs TASK_RULES 이름. x/y: 화면 가장자리에서 단추 가운데까지(dp).
export const TARGETS = [
  { id: 'notif', task: 'top', label: '알림창 내리기', short: '알림창', x: { from: 'center', dp: 0 }, y: { from: 'top', dp: 12 } },
  { id: 'kakao-back', task: 'kakao', label: '카카오톡 채팅방에서 뒤로', short: '카톡 뒤로', x: { from: 'left', dp: 28 }, y: { from: 'top', dp: 56 } },
  { id: 'yt-search', task: 'youtube', label: '유튜브 검색', short: '유튜브 검색', x: { from: 'right', dp: 28 }, y: { from: 'top', dp: 56 } },
  { id: 'yt-home', task: 'youtube', label: '유튜브 홈 탭', short: '유튜브 홈', x: { from: 'left', dp: 44 }, y: { from: 'bottom', dp: 64 } },
  { id: 'videocall-end', task: 'videocall', label: '영상통화 끊기', short: '통화 끊기', x: { from: 'center', dp: 0 }, y: { from: 'bottom', dp: 110 } },
  { id: 'kakao-send', task: 'kakao', label: '카카오톡 보내기', short: '카톡 보내기', x: { from: 'right', dp: 28 }, y: { from: 'bottom', dp: 52 } },
];

// 화면(mm) 위 단추 가운데 좌표. 왼쪽 위가 (0,0).
export function targetPoint(t, screen) {
  const mm = d => d * DP_MM;
  const x = t.x.from === 'center' ? screen.w / 2 + mm(t.x.dp) : t.x.from === 'left' ? mm(t.x.dp) : screen.w - mm(t.x.dp);
  const y = t.y.from === 'top' ? mm(t.y.dp) : screen.h - mm(t.y.dp);
  return { x, y };
}

// 쥔 쪽 아래 모서리에서 단추까지 거리와 닿는지
export function reachTargets(env, hand, screen, targets = TARGETS) {
  return targets.map(t => {
    const p = targetPoint(t, screen);
    const gx = hand === 'right' ? screen.w - p.x : p.x, gy = screen.h - p.y;
    return { ...t, ...p, dist: Math.round(Math.hypot(gx, gy)), ok: reachable(env, gx, gy) };
  });
}

const escH = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// 폰 그림 위 번호 표시 (mm 좌표, scale 배). 닿으면 주황, 안 닿으면 빈 원.
export function marksSvg(results, { scale = 1, ox = 0, oy = 0, r = 4.2 } = {}) {
  return results.map((t, i) => {
    const cx = ox + t.x * scale, cy = oy + Math.max(t.y, r) * scale, rr = r * scale;
    return `<g class="mk ${t.ok ? 'mk-ok' : 'mk-no'}" data-t="${t.id}"><circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${rr.toFixed(1)}"/><text x="${cx.toFixed(1)}" y="${(cy + rr * 0.42).toFixed(1)}" text-anchor="middle" font-size="${(rr * 1.2).toFixed(1)}">${i + 1}</text></g>`;
  }).join('');
}

// AI가 하시라던 일 목록: 일마다 AI 답 수와 AI가 쓴 말, 그 일의 단추가 닿는지.
// tasks: { key: { n, total, quote: { text, who, week } } }
export function taskListHtml(results, tasks) {
  const order = [...new Set(results.map(t => t.task))];
  return order.map(k => {
    const rows = results.map((t, i) => ({ t, i })).filter(x => x.t.task === k);
    const tk = tasks[k] || { n: 0, total: 0 };
    const allNo = rows.every(x => !x.t.ok), allOk = rows.every(x => x.t.ok);
    const head = k === 'top'
      ? `<b>화면 맨 위</b> <span class="tn">화면 위쪽·알림창·뒤로 단추를 말한 AI 답 <b class="num">${tk.n}</b>/${tk.total}</span>`
      : `<b>${escH(tk.name || k)}</b> <span class="tn">AI 답 <b class="num">${tk.n}</b>/${tk.total}이 하시라고 함</span>`;
    const q = tk.quote ? `<q>${escH(tk.quote.text)}</q><span class="qw">${escH(tk.quote.who)} · ${escH(tk.quote.week)}</span>` : '';
    const btns = rows.map(({ t, i }) => `<li class="${t.ok ? 'ok' : 'no'}" data-t="${t.id}"><span class="n">${i + 1}</span>${escH(t.label)} <b>${t.ok ? '닿음' : '안 닿음'}</b> <span class="d num">${t.dist}mm</span></li>`).join('');
    return `<div class="task ${allNo ? 'task-no' : allOk ? 'task-ok' : 'task-half'}"><p class="th">${head}</p>${q ? `<p class="tq">${q}</p>` : ''}<ul class="tb">${btns}</ul></div>`;
  }).join('');
}
