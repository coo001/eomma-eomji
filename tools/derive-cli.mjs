// data/raw -> data/derived/genrank.json  (키 없음, 원문은 남기지 않고 수치·60자 구절만)
import fs from 'node:fs/promises';
import { deriveDir } from '../src/derive.mjs';
const d = await deriveDir('data/raw').catch(e => { console.error('파생 실패:', e.message, '(data/raw가 비었으면 npm run collect 또는 npm run build:sample)'); process.exit(1); });
await fs.mkdir('data/derived', { recursive: true });
await fs.writeFile('data/derived/genrank.json', JSON.stringify(d));
console.log(`data/derived/genrank.json 측정 주 ${d.latest_week}, 질문 ${d.questions.length}, 구절 ${d.quotes.length}`);
