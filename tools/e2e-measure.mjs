// 재기 흐름 시험: 동전 맞춤 -> 누구 -> 세 번 쓸기 -> 결과 링크. node tools/e2e-measure.mjs
import { launch } from './pw.mjs';
const ORIGIN = process.env.CHECK_ORIGIN || 'http://127.0.0.1:8797/eomma-eomji/';
const b = await launch();
const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
const p = await ctx.newPage();
const errs = []; p.on('pageerror', e => errs.push(e.message));
await p.goto(ORIGIN + 'measure/?who=%EC%97%84%EB%A7%88');
await p.locator('#size').fill('6');
await p.click('#cal-ok');
await p.click('#who-ok');
await p.click('#start');
await p.waitForSelector('.pad');
const ppm = 6, W = 390, H = 844;
for (const R of [55, 61, 58]) {
  const pts = []; for (let a = 0; a <= 90; a += 6) pts.push([Math.min(W - 3, W - R * ppm * Math.cos(a * Math.PI / 180)), Math.min(H - 3, H - R * ppm * Math.sin(a * Math.PI / 180))]);
  await p.mouse.move(pts[0][0], pts[0][1]); await p.mouse.down();
  for (const [x, y] of pts.slice(1)) await p.mouse.move(x, y, { steps: 2 });
  await p.mouse.up();
}
await p.waitForTimeout(1500); console.log('상태', await p.evaluate(() => ({ url: location.href, pad: !!document.querySelector('.pad'), count: document.querySelector('#pad-count')?.textContent, err: document.querySelector('#measure-err')?.textContent, fs: !!document.fullscreenElement }))); await p.waitForURL(/\/r\/\?m=/, { timeout: 5000 });
const url = p.url();
await p.waitForSelector('.fit li');
const h1 = await p.textContent('h1');
const first = await p.textContent('.fit li .pct');
const saved = await p.evaluate(() => localStorage.getItem('ee.m'));
console.log(JSON.stringify({ url: url.replace(ORIGIN, ''), h1, first, saved: !!saved, errs }, null, 1));
// 실제 크기 보기
await p.click('.fit li [data-life]');
const life = await p.isVisible('.life');
await p.screenshot({ path: 'research/self/390-life.jpg', type: 'jpeg', quality: 70 });
console.log('실제 크기 보기', life);
// 폰 페이지에 저장된 측정이 겹쳐지는지
await p.goto(ORIGIN + 'phones/galaxy-a37/');
console.log('폰 페이지 겹쳐 보기', await p.isVisible('#mine .pct'));
await p.goto(ORIGIN);
console.log('첫 화면 저장 바로가기', await p.isVisible('#saved a'));
await b.close();
