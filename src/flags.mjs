// AI 답 원문에서 '무엇을 이유로 들었는지' 세는 규칙. 원문은 저장소에 두지 않고 이 표시만 남긴다.
// 화면 크기를 장점으로 든 말과, 한 손으로 쥐기·크기 부담을 따진 말을 나눠 센다.
export const FLAG_RULES = {
  // 화면이 크다는 것을 좋게 말함 (글씨 크기 설정은 따로 센다)
  screen: /(대화면|큰\s?화면|화면이\s?(크|넓|시원)|넓은\s?화면|시원한\s?화면|화면\s?크기가\s?(크|넉넉)|화면이\s?[\d.~]+\s?인치로\s?커)/,
  // 화면 크기 숫자만 적음 (칭찬 말 없이)
  screenspec: /([5-7]\.\d\s?(인치|형|"))/,
  // 한 손으로 쥐기, 손 크기, 크기 부담, 작은 폰
  onehand: /(한\s?손으로|한손으로|한\s?손에|한손에|손에\s?(쥐|잡|들어)|그립(감)?|손이\s?작|손\s?크기|컴팩트|작은\s?(폰|크기|사이즈|스마트폰)|크기가\s?(부담|커서|크면)|너무\s?크)/,
  // 무게
  weight: /(가볍|가벼운|무게|\d{3}\s?g\b|\d{3}\s?그램)/,
  // 폴더폰·물리 버튼
  folder: /(폴더폰|폴더형|물리\s?버튼|물리\s?키|키패드)/,
  // 글씨·아이콘 크게 (간편모드 등 설정)
  bigtext: /(간편\s?모드|쉬운\s?모드|이지\s?모드|글씨\s?(크기|를\s?크게|가\s?크)|글자\s?(크기|를\s?크게|가\s?크)|큰\s?글씨|아이콘이\s?커)/,
  // 한 손 모드·간편 접근 같은 기능 안내
  onehandmode: /(한\s?손\s?모드|한손\s?모드|한\s?손\s?조작\s?모드|원\s?핸드\s?모드|간편\s?접근|reachability|one[\s-]?hand(ed)?\s?mode)/i,
};

export function flagsOf(text) {
  const t = String(text || '');
  const out = {};
  for (const [k, re] of Object.entries(FLAG_RULES)) out[k] = re.test(t);
  return out;
}

// 화면 크기를 칭찬한 짧은 구절 하나 (최대 60자, 문장 단위). 원문 전체는 남기지 않는다.
export function screenPhrase(text, max = 60) {
  const sentences = String(text || '').replace(/\s+/g, ' ').split(/(?<=[.!?。])\s|\n|·|•/);
  for (const s of sentences) {
    const m = s.match(FLAG_RULES.screen);
    if (!m) continue;
    const i = s.indexOf(m[0]);
    let a = Math.max(0, i - 24), b = Math.min(s.length, i + m[0].length + 24);
    let frag = s.slice(a, b).trim().replace(/^[^가-힣A-Za-z0-9]+/, '');
    if (frag.length > max) frag = frag.slice(0, max);
    return (a > 0 ? '…' : '') + frag + (b < s.length ? '…' : '');
  }
  return null;
}

// AI가 '이 폰으로 이런 걸 하시라'고 든 일. 화면 위 단추 자리와 엮는다(src/targets.json).
export const TASK_RULES = {
  kakao: /(카카오톡|카톡)/,
  youtube: /(유튜브|YouTube)/i,
  camera: /(사진|카메라)/,
  videocall: /(영상\s?통화)/,
  // 화면 위쪽·뒤로 단추·알림창 내리기처럼 '위쪽에 손이 가야 하는 일'을 말함
  top: /(화면\s?(상단|위쪽|맨\s?위)|상단\s?(메뉴|바)|알림\s?(창|바|센터)|뒤로\s?(가기|버튼)|상태\s?표시줄)/,
};

export function tasksOf(text) {
  const t = String(text || '');
  return Object.keys(TASK_RULES).filter(k => TASK_RULES[k].test(t));
}

// 정해진 낱말이 든 짧은 구절 하나 (최대 60자). 원문 전체는 남기지 않는다.
export function phraseFor(text, re, max = 60) {
  const sentences = String(text || '').replace(/[*#>`_]/g, '').replace(/\s+/g, ' ').split(/(?<=[.!?。])\s|·|•|\|/);
  for (const s of sentences) {
    const m = s.match(re);
    if (!m) continue;
    const i = s.indexOf(m[0]);
    const a = Math.max(0, i - 22), b = Math.min(s.length, i + m[0].length + 26);
    let frag = s.slice(a, b).trim().replace(/^[^가-힣A-Za-z0-9]+/, '');
    if (frag.length > max) frag = frag.slice(0, max);
    if (frag.length < 8) continue;
    return (a > 0 ? '…' : '') + frag + (b < s.length ? '…' : '');
  }
  return null;
}

// 정해진 낱말이 든 완결 문장(60자 안쪽, '요.'·'다.'로 끝남). 자르지 않은 문장이 있으면 구절보다 먼저 쓴다.
export function sentenceFor(text, re, max = 60) {
  const all = String(text || '').replace(/[*#>`_]/g, '').split(/\n+/)
    .flatMap(l => l.trim().replace(/^[-•\d.)\s]+(?=[가-힣A-Za-z])/, '').split(/(?<=[.!?。])\s+/))
    .map(s => s.replace(/\s*\[\d+\]\s*$/, '').trim())
    .filter(s => s.length >= 16 && s.length <= max && re.test(s) && /^[가-힣A-Za-z0-9]/.test(s) && /(요|다)\.$/.test(s));
  return all.sort((a, b) => /부모님|어르신|큰 화면/.test(b) - /부모님|어르신|큰 화면/.test(a))[0] || null;
}
