// 흐름 시험: 엄마 손 시험. 폰 화면(390×844, 터치)에서 첫 화면 -> 단추 누르기 -> 결과 -> 그림 카드 -> 가족 기록.
// 누르기는 사람 손이 아니라 이 스크립트가 터치 이벤트로 합니다.
// node tools/e2e-tap.mjs   (미리보기 서버: node tools/serve.mjs 8797)
import { launch } from './pw.mjs';
const ORIGIN = process.env.CHECK_ORIGIN || 'http://127.0.0.1:8797/eomma-eomji/';
const b = await launch();
const ok = (name, cond, extra = '') => { console.log(`${cond ? '통과' : '실패'} ${name}${extra ? ` (${extra})` : ''}`); if (!cond) process.exitCode = 1; };
const errs = [];
async function phone(ppm) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  await ctx.addInitScript(v => { try { if (!localStorage.getItem('ee.ppm')) localStorage.setItem('ee.ppm', JSON.stringify({ ppm: v, key: `${screen.width}x${screen.height}@${devicePixelRatio}`, method: 'coin', at: 1 })); } catch {} }, ppm);
  const p = await ctx.newPage();
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/404/.test(m.text())) errs.push(m.text()); });
  return { ctx, p };
}
async function tapCenter(p, sel) { const bx = await p.locator(sel).boundingBox(); await p.touchscreen.tap(bx.x + bx.width / 2, bx.y + bx.height / 2); }

// 1. 추천 폰과 같거나 큰 화면 (1mm = 5.4px -> 72.2×156.3mm)
{
  const { ctx, p } = await phone(5.4);
  await p.goto(ORIGIN + '?who=%EC%97%84%EB%A7%88');
  ok('첫 화면에 손 시험', await p.isVisible('#tap-start') && (await p.locator('.tap-list li').count()) === 6);
  ok('시험 전 AI 말 미리보기', /효도폰 답 일부/.test(await p.textContent('.tap-list')));
  const sb = await p.locator('#tap-start').boundingBox();
  ok('시작 단추가 첫 화면(844px) 안', sb && sb.y + sb.height <= 844, `${Math.round(sb?.y)}px`);
  ok('동전 맞추기는 접혀 있음', !(await p.getAttribute('#tap-cal', 'open')));
  ok('이번 주 새로 꼽은 폰이 첫 화면 안', (await p.locator('#h-again').boundingBox()).y < 844);
  ok('AI 말 옆 GenRank.com 링크', (await p.locator('.tap-list .gr-src').count()) === 6);
  ok('크기 맞음 안내', /모두 시험/.test(await p.textContent('#tap-fit')));
  const t0 = Date.now();
  await p.click('#tap-start');
  const want = { 'kakao-send': 'tap', 'videocall-end': 'tap', 'yt-home': 'miss-then-tap', 'yt-search': 'tap', 'kakao-back': 'skip', notif: 'wait' };
  let missSeen = false;
  for (let i = 0; i < 6; i++) {
    await p.waitForSelector('.tap-btn.on');
    const id = await p.getAttribute('.tap-btn.on', 'data-t');
    const how = want[id];
    if (how === 'miss-then-tap') { await p.touchscreen.tap(20, 420); missSeen = /단추 밖/.test(await p.textContent('#tap-miss')); await tapCenter(p, '.tap-btn.on'); }
    else if (how === 'tap') await tapCenter(p, '.tap-btn.on');
    else if (how === 'skip') await p.click('#tap-skip');
    await p.waitForSelector(`.tap-btn:not(.on)`, { timeout: 6000 });
  }
  await p.waitForURL(/\/r\/\?t=/, { timeout: 8000 });
  const secs = (Date.now() - t0) / 1000;
  ok('30초 안에 끝남', secs < 30, `${secs.toFixed(1)}초`);
  ok('빗나가면 알림', missSeen);
  const t = new URL(p.url()).searchParams.get('t');
  // TARGETS 순서: notif, kakao-back, yt-search, yt-home, videocall-end, kakao-send
  ok('눌린 것만 1', t === '001111', t);
  const h1 = await p.textContent('h1');
  ok('결과 첫 줄: 실제로 누른 단추 수', /엄마/.test(h1) && /6개 중 4개를/.test(h1) && /실제로 눌렀/.test(h1), h1.trim());
  ok('못 누름 2개 표시', (await p.locator('.tap-list.res li.no').count()) === 2);
  ok('두 손 한계 문구', /다른 손이 거들었는지는 기계가 알 수 없습니다/.test(await p.textContent('#result')));
  ok('범위 재기 비교 칸 숨김', await p.locator('#cmp1').isHidden());
  await p.click('#card-btn'); await p.waitForSelector('#card-preview:not([hidden])', { timeout: 8000 });
  ok('그림 카드 만들어짐', await p.isVisible('#card-preview'));
  await p.locator('#card-preview').screenshot({ path: process.env.CARD_OUT || '/tmp/ee-tap-card.png' }).catch(() => {});
  await p.goto(ORIGIN);
  ok('첫 화면 가족 기록에 손 시험', /손 시험/.test(await p.textContent('#family')) && /4\/6/.test(await p.textContent('#family')));
  await ctx.close();
}

// 2. 추천 폰보다 작은 화면 (1mm = 6.3px -> 61.9×134.0mm)
{
  const { ctx, p } = await phone(6.3);
  await p.goto(ORIGIN);
  const fitTxt = await p.textContent('#tap-fit');
  const n = Number(await p.getAttribute('#tap-fit', 'data-testable'));
  ok('작은 폰 솔직히 알림', /작습니다/.test(fitTxt) && /시험할 수 없어/.test(fitTxt));
  ok('범위 안만 시험 버튼', new RegExp(`범위 안 ${n}개만`).test(await p.textContent('#tap-start')), `${n}개`);
  await p.click('#tap-start');
  for (let i = 0; i < n; i++) { await p.waitForSelector('.tap-btn.on'); await tapCenter(p, '.tap-btn.on'); await p.waitForSelector('.tap-btn:not(.on)'); }
  await p.waitForURL(/\/r\/\?t=/, { timeout: 8000 });
  const t = new URL(p.url()).searchParams.get('t');
  ok('화면 밖 단추는 x', (t.match(/x/g) || []).length === 6 - n, t);
  ok('결과에 시험 못 함 표시', (await p.locator('.tap-list.res li.out').count()) === 6 - n && /시험하지 못했습니다/.test(await p.textContent('.lead')));
  ok('시험 못 함은 분모에서 뺌', new RegExp(`${n}개 중 ${n}개를`).test(await p.textContent('h1')));
  await ctx.close();
}

// 2-1. 크기 어림 결과는 동전 맞추기를 권하고, 누르면 첫 화면에서 동전 칸이 열림
{
  const { ctx, p } = await phone(5.4);
  await p.goto(ORIGIN + 'r/?t=001111&p=galaxy-a37&h=r&w=%EC%97%84%EB%A7%88&c=0&f=1');
  ok('크기 어림이면 동전으로 다시 시험 권함', await p.isVisible('#cal-again'));
  ok('결과 뒤 바로 할 일 목록', await p.isVisible('#h-next'));
  ok('결과 AI 말 옆 GenRank.com 링크', (await p.locator('.tap-list.res .gr-src').count()) === 6);
  await p.click('#cal-again');
  await p.waitForURL(/cal=1/);
  ok('동전 칸이 열림', (await p.getAttribute('#tap-cal', 'open')) !== null);
  await ctx.close();
}

// 3. 예전 엄지 범위 링크도 그대로 열림, 깨진 시험 코드는 오류 화면
{
  const { ctx, p } = await phone(5.4);
  await p.goto(ORIGIN + 'r/?m=R1y1y1y1y1y1y1y1y1y1y1y1y1y1y1y1y1y1y1y&w=%EC%97%84%EB%A7%88');
  ok('예전 링크(m=) 호환', /단추 \d\/\d/.test(await p.textContent('h1')));
  await p.goto(ORIGIN + 'r/?t=xxxxxx');
  ok('깨진 시험 코드는 오류 안내', /읽지 못했습니다/.test(await p.textContent('#result')));
  await ctx.close();
}
ok('콘솔 오류 0', errs.length === 0, errs.slice(0, 3).join(' | '));
await b.close();
