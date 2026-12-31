// 공유 이미지(1200x630) 만들기: node tools/make-og.mjs  -> site-src/og/*.png
// 주마다 바뀌는 숫자는 넣지 않는다(이미지는 손으로 다시 만들 때만 바뀜).
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch } from './pw.mjs';
import { screenSize } from '../src/reach.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'site-src/og');
const specs = JSON.parse(await fs.readFile(path.join(ROOT, 'src/specs.json'), 'utf8'));
const derived = JSON.parse(await fs.readFile(path.join(ROOT, 'data/derived/genrank.json'), 'utf8'));
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function phoneFig(w, h, folder) {
  const sc = 2.5, W = w * sc, H = h * sc, r = 72;
  const pts = []; for (let a = 0; a <= 90; a += 5) pts.push(`${(W - r * sc * Math.cos(a * Math.PI / 180)).toFixed(1)},${(H - r * sc * Math.sin(a * Math.PI / 180)).toFixed(1)}`);
  return `<svg width="${W + 8}" height="${H + 8}" viewBox="-4 -4 ${W + 8} ${H + 8}"><defs><clipPath id="c"><rect width="${W}" height="${H}" rx="10"/></clipPath></defs><rect width="${W}" height="${H}" rx="10" fill="rgba(243,236,217,.07)" stroke="#f3ecd9" stroke-width="4"/>${folder ? '' : `<path d="M${W},${H} L${pts.join(' L')} Z" fill="rgba(255,122,26,.5)" stroke="#ff7a1a" stroke-width="3" clip-path="url(#c)"/>`}</svg>`;
}
const page = (kicker, title, sub, fig) => `<!doctype html><html><head><meta charset="utf-8"><link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css"><style>
*{box-sizing:border-box}body{margin:0;width:1200px;height:630px;font-family:"Pretendard Variable",Pretendard,"Apple SD Gothic Neo",sans-serif;color:#f3ecd9;background:#1d3a2c;background-image:linear-gradient(rgba(243,236,217,.1) 1px,transparent 1px),linear-gradient(90deg,rgba(243,236,217,.1) 1px,transparent 1px);background-size:30px 30px;display:flex;align-items:center;justify-content:space-between;padding:64px 80px;word-break:keep-all}
.t{max-width:${fig ? 720 : 1040}px}.k{font-size:30px;color:#ff7a1a;font-weight:800;margin-bottom:18px}h1{font-size:${title.length > 26 ? 56 : 68}px;line-height:1.18;letter-spacing:-.03em;margin:0 0 22px;font-weight:850}p{font-size:28px;margin:0;color:#c9c2ad}.f{position:absolute;left:80px;bottom:40px;font-size:22px;color:#c9c2ad}.f b{color:#f3ecd9}
</style></head><body><div class="t"><div class="k">${esc(kicker)}</div><h1>${title}</h1><p>${esc(sub)}</p></div>${fig || ''}<div class="f"><b>엄마 엄지</b> · 출처: GenRank.com</div></body></html>`;

const a37 = specs.phones.find(p => p.id === 'galaxy-a37');
const s37 = screenSize(a37.display.diag, ...a37.display.res);
const jobs = [
  ['home', page('설 전에 부모님 폰 고르기', 'AI는 이 폰으로 <span style="color:#ff7a1a">카톡</span> 하시라는데,<br>엄마 엄지는 닿을까', 'AI가 한 말 그대로, 그 폰 실제 크기 단추를 엄마가 한 손으로 30초 눌러 봅니다', phoneFig(s37.w, s37.h))],
  ['measure', page('500원 동전 하나로', '엄지가 닿는 범위를<br>1분 만에 mm로', '한 손으로 쥐고 세 번 쓸면 끝. 측정값은 서버로 보내지 않습니다', phoneFig(s37.w, s37.h))],
  ['result', page('엄지 결과', '이 자세에서<br>여기까지 닿았습니다', 'AI가 효도폰으로 꼽은 폰 화면 위에 겹쳐 본 그림', phoneFig(s37.w, s37.h))],
  ['finding', page('AI 답을 다시 읽다', '카톡·유튜브는 권하고,<br>화면 위쪽 얘기는 없었다', '효도폰 답과 다른 폰 질문을 견줘 찾은 것')],
  ['method', page('방법과 출처', '데이터, 판정 규칙,<br>측정 오차를 모두 적었습니다', 'GenRank.com API · 제조사 공식 사양 · 사이즈코리아 · 월력요항')],
];
for (const p of specs.phones) {
  const s = screenSize(p.display.diag, ...p.display.res);
  jobs.push([`phone-${p.id}`, page(p.kind === 'folder' ? '버튼 폴더폰' : `화면 ${s.w}×${s.h}mm`, `${esc(p.name)},<br>엄지는 어디까지 닿을까`, `${p.display.diag}형 · ${p.weight}g · 제조사 공식 사양`, phoneFig(s.w, s.h, p.kind === 'folder'))]);
}
for (const q of derived.questions.filter(q => !q.tablet)) jobs.push([`q-${q.slug}`, page('AI 6종 답 다시 읽기', `‘${esc(q.text)}’`, 'AI 답은 화면과 한 손을 어떻게 말했나')]);
await fs.mkdir(OUT, { recursive: true });
const b = await launch();
const pg = await b.newPage({ viewport: { width: 1200, height: 630 } });
for (const [k, html] of jobs) {
  await pg.setContent(html, { waitUntil: 'networkidle' });
  await pg.screenshot({ path: path.join(OUT, `${k}.png`) });
}
await b.close();
console.log(`og ${jobs.length}장`);
