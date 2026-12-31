// 폭별 가로 넘침·콘솔 오류 점검 + 캡처: node tools/check-pages.mjs [출력폴더]

import fs from 'node:fs/promises';
const OUT = process.argv[2] || 'research/self';
const ORIGIN = process.env.CHECK_ORIGIN || 'http://127.0.0.1:8797/eomma-eomji/';
const routes = ['', 'measure/', 'finding/', 'method/', 'phones/galaxy-a37/', 'phones/galaxy-folder2/', 'q/electronics-phones-best-general-4/', 'r/?state=error', 'r/?state=empty&m=R1y1y1y1y1y1y1y1y1y1y1y1y1y1y1y1y1y1y1y', 'r/?t=0x1111&p=galaxy-a37&h=r&w=%EC%97%84%EB%A7%88&c=0&f=0', 'nope/'];
const SAMPLE_M = process.env.SAMPLE_M;
if (SAMPLE_M) routes.push(`r/?m=${SAMPLE_M}&w=%EC%98%88%EC%8B%9C`);
import { launch } from './pw.mjs';
const browser = await launch();
const problems = [];
for (const width of [320, 390, 768, 1280]) {
  const ctx = await browser.newContext({ viewport: { width, height: 800 }, deviceScaleFactor: 1, hasTouch: width < 800 });
  const page = await ctx.newPage();
  page.on('pageerror', e => problems.push(`${width} ${page.url()} JS오류 ${e.message}`));
  page.on('console', m => { if (m.type() === 'error' && !/pretendard|jsdelivr|ERR_/.test(m.text())) problems.push(`${width} ${page.url()} 콘솔 ${m.text()}`); });
  for (const r of routes) {
    await page.goto(ORIGIN + r, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(300);
    const o = await page.evaluate(() => { const d = document.documentElement; const wide = [...document.querySelectorAll('body *')].filter(e => { const b = e.getBoundingClientRect(); return b.right > innerWidth + 1 && getComputedStyle(e).position !== 'fixed' && !e.closest('.table-scroll'); }).slice(0, 3).map(e => e.tagName + '.' + e.className); return { sw: d.scrollWidth, cw: d.clientWidth, wide, title: document.title, h1: document.querySelector('h1')?.textContent?.slice(0, 40) }; });
    if (o.sw > o.cw + 1 || o.wide.length) problems.push(`${width} /${r} 넘침 ${o.sw}>${o.cw} ${o.wide.join(',')}`);
    if (width === 390 || width === 1280) {
      const name = (r.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '') || 'home').slice(0, 40);
      await page.screenshot({ path: `${OUT}/${width}-${name}.jpg`, quality: 70, type: 'jpeg', fullPage: width === 390 && ['', 'r'].some(x => r.startsWith(x) && (r === '' || r.startsWith('r/?m'))) });
    }
  }
  await ctx.close();
}
await browser.close();
console.log(problems.length ? problems.join('\n') : '문제 없음');
