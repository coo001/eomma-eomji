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
  ['home', 'gap', '설 앞두고 부모님 폰을 고를 때 여는 사이트입니다. AI에 효도폰을 물으면 거의 늘 ‘큰 화면’을 권합니다.'],
  ['gap', 'list', 'GenRank.com이 9주 동안 모은 AI 6종의 효도폰 답 63개 가운데 58개가 큰 화면을 장점으로 꼽았고, 한 손 조작 모드를 알려 준 답은 0개였습니다.'],
  ['list', 'cal', 'AI가 이름을 꼽은 폰들입니다. 실루엣은 제조사 공식 치수 비율이고, 숫자는 GenRank.com 페이지로 이어집니다.'],
  ['cal', 'who', '엄지 재기. 500원 동전을 화면에 대고 원 크기를 맞추면 이 화면의 1mm가 몇 픽셀인지 정해집니다.'],
  ['who', 'go', '누구 엄지인지 고릅니다. 자녀가 대신 재면 사이즈코리아 손 길이 비율로 늘이거나 줄인 ‘추정’이 됩니다.'],
  ['go', 'result', '한 손으로 쥐고 엄지로 닿는 데까지 세 번 쓸면 끝납니다. 이 시연의 쓸기는 사람 손이 아니라 스크립트가 그린 부채꼴입니다.'],
  ['result', 'result2', '이 자세에서 엄지가 닿은 범위를 AI가 가장 자주 꼽은 갤럭시 A37 화면에 겹쳤습니다.'],
  ['result2', 'rows', '화면 높이 중 엄지가 올라간 높이와 맨 위 알림창 띠에 닿은 비율이 나옵니다. ‘못 쓴다’가 아니라 ‘이 자세에서 여기까지 닿았다’는 기록입니다.'],
  ['rows', 'life', 'AI가 꼽은 다른 폰에도 같은 범위를 겹쳐 봅니다. 숫자 옆마다 GenRank.com 링크가 있습니다.'],
  ['life', 'todo', '‘실제 크기로 대 보기’를 누르면 그 폰 화면을 실제 mm 크기로 그려 엄지를 대 볼 수 있습니다.'],
  ['todo', 'finding', '결과 아래에는 매장에서 해 볼 일이 있습니다. 쥔 채로 알림창 내리기, 한 손 조작 모드 켜 보기.'],
  ['finding', 'tools', '사이즈코리아 조사에서 60~64세 여성 손 길이는 하위 5% 159mm, 상위 5% 183mm로 차이가 큽니다. 그래서 엄마 손으로 직접 재는 게 가장 정확합니다.'],
  ['tools', 'phone', '갤럭시 한 손 조작 모드, 아이폰 화면 상단 간편 접근. 폰에 이미 있지만 AI 효도폰 답에서는 나오지 않은 기능입니다.'],
  ['phone', 'end', '폰마다 따로 열리는 주소에서 공식 치수와 AI 답 속 이야기를 함께 봅니다.'],
  ['end', 'stop', '측정값은 서버로 보내지 않고 이 기기와 링크에만 남습니다. 설 전에 엄마께 링크를 보내 한 번 재 보세요.'],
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
Style: Cap,Pretendard,50,&H00D9ECF3,&H00D9ECF3,&H00000000,&H00000000,-1,0,0,0,100,100,-1,0,1,0,0,7,0,0,0,1
Style: Head,Pretendard,40,&H001A7AFF,&H001A7AFF,&H00000000,&H00000000,-1,0,0,0,100,100,0,0,1,0,0,7,0,0,0,1
Style: Foot,Pretendard,26,&H00ADC2C9,&H00ADC2C9,&H00000000,&H00000000,0,0,0,0,100,100,0,0,1,0,0,7,0,0,0,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text`];
ass.push(`Dialogue: 0,${ts(0, '.')},${ts(total, '.')},Head,,0,0,0,,{\\pos(820,110)}엄마 엄지`);
ass.push(`Dialogue: 0,${ts(0, '.')},${ts(total, '.')},Foot,,0,0,0,,{\\pos(820,960)}출처: GenRank.com · AI 답 측정 2026년 12월 27일 시작 주까지\\N실제 사이트를 브라우저 자동 조작으로 녹화했습니다`);
const srt = [];
CAP.forEach(([a, b, text], i) => {
  const s = at(a), e = at(b) - 0.05;
  const lines = wrap(text, 20);
  ass.push(`Dialogue: 0,${ts(s, '.')},${ts(e, '.')},Cap,,0,0,0,,{\\pos(820,${Math.round(540 - lines.length * 33)})}${lines.join('\\N')}`);
  srt.push(`${i + 1}\n${ts(s)} --> ${ts(e)}\n${wrap(text, 28).join('\n')}\n`);
});
const tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'ee-'));
const assPath = path.join(tmp, 'cap.ass');
await fs.writeFile(assPath, ass.join('\n') + '\n');
await fs.writeFile('video/eomma-eomji-demo.srt', srt.join('\n'));
const fontsDir = path.join(os.homedir(), 'Library/Fonts');
const phoneH = 1000, phoneW = Math.round((780 / 1688) * phoneH / 2) * 2;
const filter = [
  `color=c=0x1d3a2c:s=1920x1080:r=30:d=${total.toFixed(2)},drawgrid=w=40:h=40:t=1:c=0xf3ecd9@0.07[bg]`,
  `[0:v]fps=60,trim=start=${(t0 - firstFrame).toFixed(2)},setpts=(PTS-STARTPTS)/${SPEED},fps=30,scale=${phoneW}:${phoneH}:flags=lanczos,format=yuv420p,pad=${phoneW + 8}:${phoneH + 8}:4:4:color=0xf3ecd9[ph]`,
  `[bg][ph]overlay=x=230:y=36:shortest=1,ass=${assPath}:fontsdir=${fontsDir}[v]`,
].join(';');
execFileSync(FF, ['-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', 'video/work/frames.ffconcat', '-filter_complex', filter, '-map', '[v]', '-t', total.toFixed(2), '-c:v', 'libx264', '-preset', 'medium', '-crf', '20', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an', 'video/eomma-eomji-demo.mp4'], { stdio: 'inherit' });
console.log(`video/eomma-eomji-demo.mp4 ${total.toFixed(1)}초, 자막 ${CAP.length}개`);
