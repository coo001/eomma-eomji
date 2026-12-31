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
  ['home', 'quotes', 'AI에 효도폰을 물으면 답 63개 중 56개가 카카오톡을 하시라고 합니다. 첫 화면에서 바로 엄마 손 시험을 합니다.'],
  ['quotes', 'cal', '단추마다 AI가 실제로 쓴 말이 붙어 있습니다. 알림창을 말한 답은 63개 중 0개였습니다.'],
  ['cal', 'run', '처음 한 번만 500원 동전으로 화면 크기를 맞춥니다. 단추를 실제 크기로 띄우기 위해서입니다.'],
  ['run', 'runtop', 'AI가 한 말이 뜨고, 그 일의 단추가 갤럭시 A37 5G 화면의 실제 크기·자리에 하나씩 뜹니다. 4초 안에 누르면 ‘닿음’입니다.'],
  ['runtop', 'result', '이 시연의 누르기는 사람 손이 아니라 스크립트가 보낸 터치입니다. 위쪽 단추 둘은 일부러 누르지 않아 ‘못 닿음’이 됐습니다.'],
  ['result', 'list', '결과 첫 줄은 실제로 누른 단추 수입니다. 거리 계산으로 ‘닿음’을 매기지 않습니다.'],
  ['list', 'limits', '단추마다 AI가 한 말과 눌렀음·못 누름이 남습니다.'],
  ['limits', 'card', '단추 자리는 안드로이드 기본 배치 어림이고, 다른 손이 거들었는지는 기계가 알 수 없다고 적어 둡니다.'],
  ['card', 'onehand', '자녀에게 보낼 그림과 링크도 이 시험 결과로 만듭니다. 결과는 서버로 보내지 않습니다.'],
  ['onehand', 'small', '못 누른 단추가 있으면 매장에서 켜 볼 한 손 조작 모드 단계가 이어집니다.'],
  ['small', 'evidence', '쥔 폰이 추천 폰보다 작으면 그렇다고 알리고, 화면 안에 들어오는 단추만 시험합니다. 나머지는 ‘시험 못 함’입니다.'],
  ['evidence', 'family', '단추 크기 기준(W3C, NIA)은 있어도 한 손 엄지가 닿는 자리 기준은 없습니다. 그래서 엄마 손으로 눌러 봅니다.'],
  ['family', 'finding', '다시 열면 가족의 손 시험 기록이 첫 화면에 남아 있습니다.'],
  ['finding', 'stop', '질문 다섯 개를 견주면, 카카오톡·유튜브를 하시라는 말은 효도폰 답에만 몰려 있습니다. 출처는 모두 GenRank.com입니다.'],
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
