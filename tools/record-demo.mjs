// 시연 녹화: 실제 사이트(로컬 미리보기)를 휴대폰 화면 크기로 조작하며 녹화한다.
// 엄지 쓸기는 사람 손이 아니라 스크립트가 그린 부채꼴이다(자막에도 밝힌다).
// node tools/record-demo.mjs  -> video/work/frames/*.jpg, frames.ffconcat, timeline.json
import fs from 'node:fs/promises';
import path from 'node:path';
import { launch } from './pw.mjs';

const ORIGIN = process.env.CHECK_ORIGIN || 'http://127.0.0.1:8797/eomma-eomji/';
const WORK = 'video/work';
await fs.rm(WORK, { recursive: true, force: true });
await fs.mkdir(WORK, { recursive: true });
const W = 390, H = 844;
const b = await launch();
const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2 });
await fs.mkdir(path.join(WORK, 'frames'), { recursive: true });
// 녹화용 터치 표시(주황 점). 사이트 코드는 바꾸지 않는다.
await ctx.addInitScript(() => {
  addEventListener('DOMContentLoaded', () => {
    const d = document.createElement('div');
    d.style.cssText = 'position:fixed;z-index:99999;width:34px;height:34px;margin:-17px 0 0 -17px;border-radius:50%;background:rgba(255,255,255,.55);border:2px solid #fff;pointer-events:none;display:none;left:0;top:0';
    document.documentElement.appendChild(d);
    const show = e => { d.style.display = 'block'; d.style.left = e.clientX + 'px'; d.style.top = e.clientY + 'px'; };
    addEventListener('pointerdown', show, true); addEventListener('pointermove', e => { if (e.buttons) show(e); }, true);
    addEventListener('pointerup', () => setTimeout(() => { d.style.display = 'none'; }, 250), true);
  });
});
const p = await ctx.newPage();
const t0 = Date.now();
// 화면 캡처(CDP screencast): 기기 픽셀(780x1688) 그대로 받는다.
const cdp = await ctx.newCDPSession(p);
const frames = [];
let fi = 0;
cdp.on('Page.screencastFrame', async f => {
  const file = `frames/${String(fi++).padStart(5, '0')}.jpg`;
  frames.push({ file, t: (Date.now() - t0) / 1000 });
  fs.writeFile(path.join(WORK, file), Buffer.from(f.data, 'base64'));
  cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {});
});
await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 88, maxWidth: W * 2, maxHeight: H * 2, everyNthFrame: 1 });
const marks = [];
const mark = id => marks.push({ id, t: (Date.now() - t0) / 1000 });
const wait = ms => p.waitForTimeout(ms);
const smooth = async (y, ms = 1200) => { await p.evaluate(([y, ms]) => new Promise(r => { const s = scrollY, t = performance.now(); const f = n => { const k = Math.min(1, (n - t) / ms); scrollTo(0, s + (y - s) * (1 - Math.cos(k * Math.PI)) / 2); k < 1 ? requestAnimationFrame(f) : r(); }; requestAnimationFrame(f); }), [y, ms]); };
const tapEl = async sel => { await p.locator(sel).first().scrollIntoViewIfNeeded(); await wait(250); const bx = await p.locator(sel).first().boundingBox(); await p.mouse.move(bx.x + bx.width / 2, bx.y + bx.height / 2); await p.mouse.down(); await wait(120); await p.mouse.up(); };
const yOf = async sel => p.evaluate(s => document.querySelector(s).getBoundingClientRect().top + scrollY, sel);

const sweep = async (radii) => {
  await p.waitForSelector('.pad');
  const ppm = 6;
  for (const R of radii) {
    const pts = []; for (let a = 2; a <= 90; a += 3) pts.push([Math.min(W - 3, W - R * ppm * Math.cos(a * Math.PI / 180)), Math.min(H - 3, H - R * ppm * Math.sin(a * Math.PI / 180))]);
    await p.mouse.move(pts[0][0], pts[0][1]); await p.mouse.down();
    for (const [x, y] of pts.slice(1)) { await p.mouse.move(x, y, { steps: 3 }); await wait(14); }
    await p.mouse.up(); await wait(700);
  }
  await p.waitForURL(/\/r\/\?m=/, { timeout: 8000 });
  await p.waitForSelector('.fit li');
};
const calib = async (fast) => {
  if (await p.locator('#size').isVisible().catch(() => false)) {
    await smooth(await yOf('#cal') - 10, 500);
    for (const v of (fast ? [5.6, 6.0] : [5.0, 5.4, 5.8, 6.0])) { await p.locator('#size').fill(String(v)); await wait(350); }
    await wait(fast ? 500 : 1200);
    await tapEl('#cal-ok'); await wait(500);
  }
  await tapEl('#who-ok'); await wait(500);
  await tapEl('#start');
};

await p.goto(ORIGIN);
await wait(300);
mark('home'); await wait(3500);
// 첫 화면에서 바로 끌기
mark('drag');
{ const bx = await p.locator('#play-svg').boundingBox();
  const hx = await p.locator('#play-handle').boundingBox();
  await p.mouse.move(hx.x + hx.width / 2, hx.y + hx.height / 2); await p.mouse.down();
  for (let k = 1; k <= 30; k++) { await p.mouse.move(hx.x + hx.width / 2 - (hx.x - bx.x - 8) * k / 30, hx.y + hx.height / 2 - (hx.y - bx.y - bx.height * 0.18) * k / 30); await wait(45); }
  await wait(900);
  for (let k = 1; k <= 20; k++) { await p.mouse.move(bx.x + 8 + (bx.width * 0.35) * k / 20, bx.y + bx.height * 0.18 + (bx.height * 0.22) * k / 20); await wait(45); }
  await p.mouse.up(); }
await wait(2500);
mark('phones'); await tapEl('[data-phone]:nth-child(6)'); await wait(2200); await tapEl('[data-phone]:nth-child(1)'); await wait(1800);
mark('week'); await smooth(await yOf('#h-week') - 40, 1200); await wait(6000);
mark('gap'); await smooth(await yOf('#h-gap') - 40, 1000); await wait(6000);
await smooth(0, 900);
await tapEl('a.btn[href$="measure/"]');
await p.waitForURL(/measure/);
mark('cal'); await calib(false);
mark('pad'); await sweep([52, 60, 57]);
mark('result'); await wait(5500);
await tapEl('a[href*="with="]');
await p.waitForURL(/measure/);
mark('me'); await calib(true);
await sweep([44, 49, 47]);
mark('vs'); await smooth(await yOf('.fit li.feature') - 30, 900); await wait(6500);
await smooth(await yOf('#card-btn') - 200, 900);
await tapEl('#card-btn');
await p.waitForSelector('#card-preview:not([hidden])', { timeout: 8000 });
mark('card'); await wait(400); await smooth(await yOf('#card-preview') - 120, 1000); await wait(5500);
mark('checks'); await smooth(await yOf('#h-checks') - 40, 1000); await wait(800);
await tapEl('#ck-notice'); await wait(700); await tapEl('#ck-galaxy'); await wait(2500);
mark('onehand'); await smooth(await yOf('#h-onehand') - 40, 1000); await wait(5500);
mark('cmp'); await smooth(await yOf('#h-cmp') - 40, 1000); await wait(1500);
await p.selectOption('#cmp2', 'galaxy-s25-fe').catch(() => {}); await wait(4000);
await p.goto(ORIGIN);
mark('family'); await wait(800); await smooth(await yOf('#h-week') - 40, 1000); await wait(3500);
await smooth(0, 800); await tapEl('[data-person="0"]'); await wait(3000);
await p.goto(ORIGIN + 'finding/#small');
mark('finding'); await wait(800); await smooth(await yOf('#small') - 20, 800); await wait(6500);
mark('stop');
await cdp.send('Page.stopScreencast').catch(() => {});
await wait(300);
await ctx.close();
await b.close();
// ffmpeg concat 목록 (프레임마다 다음 프레임까지 머무는 시간)
const lines = ['ffconcat version 1.0'];
const endT = marks.at(-1).t;
frames.forEach((f, i) => { const next = i + 1 < frames.length ? frames[i + 1].t : endT; lines.push(`file '${f.file}'`, `duration ${Math.max(0.001, next - f.t).toFixed(3)}`); });
lines.push(`file '${frames.at(-1).file}'`);
await fs.writeFile(path.join(WORK, 'frames.ffconcat'), lines.join('\n') + '\n');
await fs.writeFile(path.join(WORK, 'frames-start.json'), JSON.stringify({ first: frames[0]?.t || 0, count: frames.length }));
await fs.writeFile(path.join(WORK, 'timeline.json'), JSON.stringify(marks, null, 1));
console.log(marks.map(m => `${m.id} ${m.t.toFixed(1)}`).join('\n'));
