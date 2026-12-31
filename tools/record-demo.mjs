// 시연 녹화: 실제 사이트(로컬 미리보기)를 휴대폰 화면 크기로 조작하며 녹화한다.
// 손 시험의 누르기·못 누르기는 사람 손이 아니라 스크립트가 보낸 터치다(자막에도 밝힌다).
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
const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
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

const tapC = async sel => { const bx = await p.locator(sel).first().boundingBox(); await p.touchscreen.tap(bx.x + bx.width / 2, bx.y + bx.height / 2); };
const nextBtn = async () => { await p.waitForSelector('.tap-btn.on'); return p.getAttribute('.tap-btn.on', 'data-t'); };
const afterBtn = async () => { await p.waitForSelector('.tap-btn:not(.on)', { timeout: 6000 }); };

await p.goto(ORIGIN + '?who=%EC%97%84%EB%A7%88');
await wait(300);
mark('home'); await wait(4500);
mark('quotes'); await smooth(await yOf('#tap .tap-list') - 60, 1400); await wait(5500);
await smooth(await yOf('#tap-cal') - 20, 1000);
mark('cal');
for (const v of [4.6, 5.0, 5.3, 5.4]) { await p.locator('#tap-size').fill(String(v)); await wait(380); }
await wait(800); await tapEl('#tap-cal-ok'); await wait(700);
await smooth(await yOf('#tap-fit') - 120, 700); await wait(2600);
mark('run'); await tapEl('#tap-start');
// 손 시험: 스크립트가 보내는 터치. 아래 단추는 누르고, 위쪽 단추 둘은 일부러 누르지 않는다.
for (let i = 0; i < 6; i++) {
  const id = await nextBtn();
  if (id === 'yt-search') mark('runtop');
  if (id === 'kakao-send') { await wait(1600); await tapC('.tap-btn.on'); }
  else if (id === 'videocall-end') { await wait(1300); await tapC('.tap-btn.on'); }
  else if (id === 'yt-home') { await wait(900); await p.touchscreen.tap(60, 430); await wait(1200); await tapC('.tap-btn.on'); }
  else if (id === 'yt-search') { await wait(2300); await tapC('.tap-btn.on'); }
  else if (id === 'kakao-back') { /* 4초 지나 못 닿음 */ }
  else if (id === 'notif') { await wait(2200); await tapEl('#tap-skip'); }
  await afterBtn();
}
await p.waitForURL(/\/r\/\?t=/, { timeout: 8000 });
mark('result'); await wait(5000);
mark('list'); await smooth(await yOf('.tap-list.res') - 40, 1200); await wait(4500);
mark('limits'); await smooth(await yOf('#result > p.small') - 200, 900); await wait(4500);
await tapEl('#card-btn');
await p.waitForSelector('#card-preview:not([hidden])', { timeout: 8000 });
mark('card'); await wait(300); await smooth(await yOf('#card-preview') - 60, 1000); await wait(6000);
mark('onehand'); await smooth(await yOf('#h-onehand') - 40, 1000); await wait(4500);
// 작은 폰으로 열었다고 치고(1mm = 6.3px, 61.9×134mm) 첫 화면 안내를 본다
await p.evaluate(() => localStorage.setItem('ee.ppm', JSON.stringify({ ppm: 6.3, key: `${screen.width}x${screen.height}@${devicePixelRatio}`, method: 'coin', at: Date.now() })));
await p.goto(ORIGIN);
mark('small'); await wait(300); await smooth(await yOf('#tap-fit') - 200, 900); await wait(6500);
mark('evidence'); await smooth(await yOf('#h-ev') - 30, 1100); await wait(7500);
mark('family'); await smooth(await yOf('#family') - 120, 900); await wait(3500);
await p.goto(ORIGIN + 'finding/#tasks');
mark('finding'); await wait(800); await smooth(await yOf('#tasks') - 20, 800); await wait(6500);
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
