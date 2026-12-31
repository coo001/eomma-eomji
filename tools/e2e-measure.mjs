// 흐름 시험(보조 흐름): 첫 화면 어림판 끌기 -> 엄마 재기 -> 결과 -> 나도 재서 겹치기 -> 그림 카드·체크 목록·두 폰 비교 -> 첫 화면 가족 표
// node tools/e2e-measure.mjs   (미리보기 서버: node tools/serve.mjs 8797)
import { launch } from './pw.mjs';
const ORIGIN = process.env.CHECK_ORIGIN || 'http://127.0.0.1:8797/eomma-eomji/';
const b = await launch();
const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
const p = await ctx.newPage();
const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
const ok = (name, cond) => { console.log(`${cond ? '통과' : '실패'} ${name}`); if (!cond) process.exitCode = 1; };
const W = 390, H = 844, ppm = 6;
async function sweep(radii) {
  await p.waitForSelector('.pad');
  for (const R of radii) {
    const pts = []; for (let a = 2; a <= 90; a += 6) pts.push([Math.min(W - 3, W - R * ppm * Math.cos(a * Math.PI / 180)), Math.min(H - 3, H - R * ppm * Math.sin(a * Math.PI / 180))]);
    await p.mouse.move(pts[0][0], pts[0][1]); await p.mouse.down();
    for (const [x, y] of pts.slice(1)) await p.mouse.move(x, y, { steps: 2 });
    await p.mouse.up();
  }
  await p.waitForURL(/\/r\/\?m=/, { timeout: 8000 });
  await p.waitForSelector('.fit li');
}
// 1. 첫 화면 아래 보조 어림판 끌기 (손 시험은 tools/e2e-tap.mjs)
await p.goto(ORIGIN);
const before = await p.textContent('#play-pct');
const okBefore = Number(await p.textContent('#play-ok'));
await p.locator('#play-svg').scrollIntoViewIfNeeded();
const bx = await p.locator('#play-svg').boundingBox();
await p.mouse.move(bx.x + bx.width - 4, bx.y + bx.height - 4); await p.mouse.down();
await p.mouse.move(bx.x + 10, bx.y + bx.height * 0.03, { steps: 6 }); await p.mouse.up();
ok('첫 화면 끌면 비율이 바뀜', before !== await p.textContent('#play-pct'));
ok('끌면 닿는 단추 수가 바뀜', Number(await p.textContent('#play-ok')) > okBefore);
ok('단추 목록에 AI 답 수와 AI 말', (await p.locator('#play-tasks .task').count()) >= 3 && /AI 답 \d+\/\d+/.test(await p.textContent('#play-tasks')));
await p.waitForFunction(() => document.querySelector('#week-status')?.dataset.state === 'ok', null, { timeout: 8000 });
ok('최신 측정 주 확인', true);
ok('어림 표시', /어림/.test(await p.textContent('#play-tag')));
await p.click('[data-phone]:nth-child(2)');
ok('폰 바꾸기', (await p.getAttribute('[data-phone]:nth-child(2)', 'aria-pressed')) === 'true');
// 2. 엄마 재기
await p.goto(ORIGIN + 'measure/?who=%EC%97%84%EB%A7%88');
await p.locator('#size').fill('6'); await p.click('#cal-ok'); await p.click('#who-ok'); await p.click('#start');
await sweep([55, 61, 58]);
ok('결과 첫 줄: 엄마 엄지가 닿은 단추 수', /엄마/.test(await p.textContent('h1')) && /단추 \d\/\d/.test(await p.textContent('h1')));
ok('측정값 표시', /측정값/.test(await p.textContent('.tag-measured')));
// 3. 나도 재서 겹치기
await p.click('a[href*="with="]');
await p.locator('#size').fill('6'); await p.click('#cal-ok').catch(() => {});
await p.click('#who-ok'); await p.click('#start');
await sweep([48, 52, 50]);
ok('두 사람 겹침', (await p.locator('.who-pcts > div').count()) === 2 && /m2=/.test(p.url()));
// 4. 이어서 할 일
await p.click('#card-btn');
await p.waitForSelector('#card-preview:not([hidden])', { timeout: 8000 });
ok('그림 카드 만들어짐', await p.isVisible('#card-preview'));
await p.check('#ck-notice');
await p.reload(); await p.waitForSelector('.fit li');
ok('체크 목록 저장', await p.isChecked('#ck-notice'));
ok('두 폰 비교', (await p.locator('#cmp-out .cmp-col').count()) === 2);
await p.click('.fit li.feature [data-life]');
ok('실제 크기 보기', await p.isVisible('.life'));
await p.click('.life-close');
// 5. 다시 오면: 첫 화면 가족 표, 저장된 사람 고르기
await p.goto(ORIGIN);
ok('가족 표', (await p.locator('#family table td').count()) > 0);
await p.click('[data-person="0"]');
ok('저장된 측정값으로 보기', /측정값/.test(await p.textContent('#play-tag')));
await p.goto(ORIGIN + 'phones/galaxy-a37/');
ok('폰 페이지 겹쳐 보기', await p.isVisible('#mine .pct'));
ok('콘솔 오류 0', errs.length === 0);
// 느린 응답·요청 실패 화면 (실패는 일부러 없는 주소를 읽어 404가 콘솔에 남으므로 위 콘솔 점검 뒤에 따로 본다)
const p2 = await ctx.newPage();
await p2.goto(ORIGIN + '?week=slow');
await p2.waitForFunction(() => document.querySelector('#week-status')?.dataset.state === 'slow', null, { timeout: 6000 });
ok('느린 응답 알림', /오래 걸리고/.test(await p2.textContent('#week-status')));
await p2.waitForFunction(() => document.querySelector('#week-status')?.dataset.state === 'ok', null, { timeout: 8000 });
await p2.goto(ORIGIN + '?week=fail');
await p2.waitForFunction(() => document.querySelector('#week-status')?.dataset.state === 'error', null, { timeout: 8000 });
ok('요청 실패 알림과 다시 확인', await p2.isVisible('#week-retry'));
await p2.click('#week-retry');
await p2.waitForFunction(() => document.querySelector('#week-status')?.dataset.state === 'ok', null, { timeout: 8000 });
ok('다시 확인하면 회복', true);
if (errs.length) console.log(errs);
await b.close();
