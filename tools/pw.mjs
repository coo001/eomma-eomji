// 로컬 점검·녹화용 Playwright 불러오기. 이 저장소는 Playwright를 의존성으로 두지 않는다.
// PLAYWRIGHT_CORE(모듈 위치), CHROME_PATH(브라우저 실행 파일)로 바꿀 수 있다.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
const CANDIDATES = [process.env.PLAYWRIGHT_CORE, 'playwright-core'].filter(Boolean);
export async function loadPw() {
  for (const c of CANDIDATES) { try { const m = await import(c); return m.chromium ? m : m.default; } catch { /* 다음 */ } }
  throw new Error('playwright-core를 찾지 못했습니다. PLAYWRIGHT_CORE=/path/to/playwright-core/index.mjs');
}
function findChrome() {
  if (process.env.CHROME_PATH) return process.env.CHROME_PATH;
  const cache = path.join(os.homedir(), 'Library/Caches/ms-playwright');
  try {
    for (const d of fs.readdirSync(cache).filter(n => /^chromium-\d+$/.test(n)).sort().reverse()) {
      const app = path.join(cache, d, 'chrome-mac-arm64', 'Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing');
      if (fs.existsSync(app)) return app;
    }
  } catch { /* 없음 */ }
  return undefined;
}
export async function launch(opts = {}) {
  const { chromium } = await loadPw();
  const executablePath = findChrome();
  return chromium.launch({ ...(executablePath ? { executablePath } : {}), ...opts });
}
