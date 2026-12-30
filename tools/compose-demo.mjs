// 녹화(video/work/frames.ffconcat)를 1920x1080 영상으로: 왼쪽 휴대폰 화면, 오른쪽 한국어 자막.
// node tools/compose-demo.mjs  -> video/eomma-eomji-demo.mp4, video/eomma-eomji-demo.srt
// FFMPEG 환경변수로 ffmpeg 위치(libass, libx264 필요)
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const FF = process.env.FFMPEG || 'ffmpeg';
const SPEED = Number(process.env.DEMO_SPEED || 1.1);
const marks = JSON.parse(await fs.readFile('video/work/timeline.json', 'utf8'));
const T = Object.fromEntries(marks.map(m => [m.id, m.t]));
const CAP = [
  ['home', 'drag', '설 앞두고 부모님 폰을 고를 때 여는 사이트입니다. 첫 화면에 AI가 효도폰으로 가장 많이 꼽은 폰이 바로 있습니다.'],
  ['drag', 'phones', '그림을 끌면 엄지 반지름이 바뀌고 화면에 닿는 비율이 바로 나옵니다. 이 상태는 잰 값이 아닌 ‘어림’으로 표시됩니다.'],
  ['phones', 'week', '폰 이름을 누르면 AI가 꼽은 다른 폰 화면으로 바뀝니다. 옆 숫자는 최근 4주 AI 답 24번 중 이름이 나온 횟수입니다.'],
  ['week', 'gap', 'GenRank.com 측정이 매주 갱신되면, AI 효도폰 답에 새로 나온 폰과 빠진 폰을 지난주와 견줘 보여 줍니다.'],
  ['gap', 'cal', '9주 동안 효도폰 답에서 이름이 나온 터치폰 124번 가운데 6.5형보다 작은 화면은 0번이었습니다.'],
  ['cal', 'pad', '정밀하게 재기. 500원 동전을 화면에 대고 원 크기를 맞춰 이 화면의 1mm를 정합니다.'],
  ['pad', 'result', '한 손으로 쥐고 엄지로 세 번 쓸면 끝납니다. 이 시연의 쓸기는 사람 손이 아니라 스크립트가 그린 부채꼴입니다.'],
  ['result', 'me', '결과는 ‘측정값’으로 따로 표시됩니다. 엄마 엄지가 닿은 범위를 AI가 가장 자주 꼽은 폰 화면에 겹쳤습니다.'],
  ['me', 'vs', '나도 재면 엄마 엄지와 한 화면에 겹쳐 볼 수 있습니다.'],
  ['vs', 'card', '주황 실선이 엄마, 크림색 점선이 나입니다. 같은 폰에서 닿는 넓이가 사람마다 다릅니다.'],
  ['card', 'checks', '가족에게 보낼 그림을 기기 안에서 만들어 공유 창으로 넘깁니다. 측정값은 서버로 보내지 않습니다.'],
  ['checks', 'onehand', '매장 체크 목록은 누르면 이 기기에 저장되어, 매장에서 다시 열어도 남아 있습니다.'],
  ['onehand', 'cmp', '갤럭시 한 손 조작 모드, 아이폰 화면 상단 간편 접근을 켜는 단계입니다. AI 효도폰 답 63개 중 이 기능을 말한 답은 0개였습니다.'],
  ['cmp', 'family', '후보 폰 두 개를 골라 같은 엄지로 나란히 견줍니다.'],
  ['family', 'finding', '다시 열면 저장된 가족 엄지로, AI가 꼽은 폰에 닿는 비율이 첫 화면 표에 계산됩니다.'],
  ['finding', 'stop', '질문마다, AI마다 꼽은 화면 크기를 표본 수와 함께 적었습니다. 출처는 모두 GenRank.com입니다.'],
];
const wrap = (s, n = 20) => { const out = []; let line = ''; for (const w of s.split(' ')) { if ((line + ' ' + w).trim().length > n && line) { out.push(line); line = w; } else line = (line + ' ' + w).trim(); } if (line) out.push(line); return out; };
const ts = (sec, sep) => { const ms = Math.round(sec * 1000); const h = Math.floor(ms / 3600000), m = Math.floor(ms / 60000) % 60, s = Math.floor(ms / 1000) % 60, r = ms % 1000; return sep === '.' ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(Math.floor(r / 10)).padStart(2, '0')}` : `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')},${String(r).padStart(3, '0')}`; };
const firstFrame = JSON.parse(await fs.readFile('video/work/frames-start.json', 'utf8')).first;
const t0 = Math.max(T.home - 0.3, firstFrame);
const at = id => Math.max(0, (T[id] - t0) / SPEED);
const total = at('stop');

const ass = [`[Script Info]
ScriptType: v4.00+
PlayResX: 1920
PlayResY: 1080
WrapStyle: 2

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Cap,Pretendard,46,&H00D9ECF3,&H00D9ECF3,&H00000000,&H00000000,-1,0,0,0,100,100,-1,0,1,0,0,7,0,0,0,1
Style: Head,Pretendard,34,&H001A7AFF,&H001A7AFF,&H00000000,&H00000000,-1,0,0,0,100,100,0,0,1,0,0,7,0,0,0,1
Style: Foot,Pretendard,26,&H00ADC2C9,&H00ADC2C9,&H00000000,&H00000000,0,0,0,0,100,100,0,0,1,0,0,7,0,0,0,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text`];
ass.push(`Dialogue: 0,${ts(0, '.')},${ts(total, '.')},Head,,0,0,0,,{\\pos(900,90)}엄마 엄지`);
ass.push(`Dialogue: 0,${ts(0, '.')},${ts(total, '.')},Foot,,0,0,0,,{\\pos(900,960)}출처: GenRank.com · AI 답 측정 2026년 12월 27일 시작 주까지\\N실제 사이트를 브라우저 자동 조작으로 녹화했습니다`);
const srt = [];
CAP.forEach(([a, b, text], i) => {
  const s = at(a), e = at(b) - 0.05;
  const lines = wrap(text, 20);
  ass.push(`Dialogue: 0,${ts(s, '.')},${ts(e, '.')},Cap,,0,0,0,,{\\pos(900,${Math.round(520 - lines.length * 30)})}${lines.join('\\N')}`);
  srt.push(`${i + 1}\n${ts(s)} --> ${ts(e)}\n${wrap(text, 28).join('\n')}\n`);
});
const tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'ee-'));
const assPath = path.join(tmp, 'cap.ass');
await fs.writeFile(assPath, ass.join('\n') + '\n');
await fs.writeFile('video/eomma-eomji-demo.srt', srt.join('\n'));
const fontsDir = path.join(os.homedir(), 'Library/Fonts');
const phoneH = 1048, phoneW = Math.round((780 / 1688) * phoneH / 2) * 2;
const filter = [
  `color=c=0x1d3a2c:s=1920x1080:r=30:d=${total.toFixed(2)},drawgrid=w=40:h=40:t=1:c=0xf3ecd9@0.07[bg]`,
  `[0:v]fps=60,trim=start=${(t0 - firstFrame).toFixed(2)},setpts=(PTS-STARTPTS)/${SPEED},fps=30,scale=${phoneW}:${phoneH}:flags=lanczos,format=yuv420p,pad=${phoneW + 8}:${phoneH + 8}:4:4:color=0xf3ecd9[ph]`,
  `[bg][ph]overlay=x=250:y=12:shortest=1,ass=${assPath}:fontsdir=${fontsDir}[v]`,
].join(';');
execFileSync(FF, ['-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', 'video/work/frames.ffconcat', '-filter_complex', filter, '-map', '[v]', '-t', total.toFixed(2), '-c:v', 'libx264', '-preset', 'medium', '-crf', '20', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an', 'video/eomma-eomji-demo.mp4'], { stdio: 'inherit' });
console.log(`video/eomma-eomji-demo.mp4 ${total.toFixed(1)}초, 자막 ${CAP.length}개`);
