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

await p.goto(ORIGIN);
await wait(300);
mark('home'); await wait(6500);
mark('gap'); await smooth(await yOf('.slip.ruler') - 70); await wait(8000);
mark('list'); await smooth(await yOf('.phones') - 150); await wait(5500);

await smooth(0, 1000); await wait(600);
await tapEl('a.btn[href$="measure/"]');
await p.waitForURL(/measure/);
mark('cal'); await wait(1500);
await smooth(await yOf('#cal') - 10, 600);
for (const v of [5.0, 5.3, 5.6, 5.8, 5.95, 6.0]) { await p.locator('#size').fill(String(v)); await wait(450); }
await wait(2500);
await tapEl('#cal-ok'); await wait(800);
mark('who'); await wait(4500);
await tapEl('#who-ok'); await wait(600);
mark('go'); await wait(3500);
await tapEl('#start');
await p.waitForSelector('.pad');
mark('pad'); await wait(1500);
const ppm = 6;
for (const R of [52, 60, 57]) {
  const pts = []; for (let a = 2; a <= 90; a += 3) pts.push([Math.min(W - 3, W - R * ppm * Math.cos(a * Math.PI / 180)), Math.min(H - 3, H - R * ppm * Math.sin(a * Math.PI / 180))]);
  await p.mouse.move(pts[0][0], pts[0][1]); await p.mouse.down();
  for (const [x, y] of pts.slice(1)) { await p.mouse.move(x, y, { steps: 3 }); await wait(18); }
  await p.mouse.up(); await wait(900);
}
await p.waitForURL(/\/r\/\?m=/, { timeout: 8000 });
await p.waitForSelector('.fit li');
mark('result'); await wait(7000);
mark('result2'); await smooth(await yOf('.fit li.feature .pct') - 120, 1400); await wait(7000);
mark('rows'); await smooth(await yOf('.fit li.row') - 60, 1400); await wait(6000);
await smooth(await yOf('.fit li.feature') - 60, 900);
await tapEl('.fit li.feature [data-life]');
mark('life'); await wait(7500);
await tapEl('.life-close'); await wait(500);
mark('todo'); await smooth(await yOf('#share') - 60, 1400); await wait(7500);
await p.goto(ORIGIN + 'finding/');
mark('finding'); await wait(1200); await smooth(await yOf('.slip:nth-of-type(2)') - 60, 1200); await wait(8500);
mark('tools'); await smooth(await yOf('#reach-tools') - 60, 1200); await wait(6500);
await p.goto(ORIGIN + 'phones/galaxy-a37/');
mark('phone'); await wait(5500);
await p.goto(ORIGIN);
mark('end'); await wait(2500); await smooth(await yOf('#saved') - 200, 800); await wait(4000);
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
