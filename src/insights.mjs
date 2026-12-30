// 파생 자료에서 '이번 주에 바뀐 것'과 'AI마다 다른 것'을 계산한다. 화면과 시험이 함께 쓴다.

// 폰 모델 이름만 남기기 (통신사·쇼핑몰·막연한 이름·요금제 제외)
const NOT_PHONE = /^(kt|sk\s?텔레콤|skt|lg\s?유플러스|쿠팡|갤럭시|아이폰|삼성|애플)$|시리즈|요금제|공기계|통신사|알뜰폰/i;
export const isPhoneName = n => !!n && !NOT_PHONE.test(String(n).trim());
export const isFolderName = n => /폴더|와인폰|folder|wine|키패드/i.test(String(n));

// 주마다 이름이 나온 답 수 (엔티티 id -> 답 수)
export function weeklyMentions(q) {
  const out = {};
  for (const [w, wk] of Object.entries(q.weeks || {})) {
    const c = {};
    for (const a of wk.answers || []) for (const id of a.entity_ids || []) c[id] = (c[id] || 0) + 1;
    out[w] = c;
  }
  return out;
}

// 가장 최근 주와 그 전 주를 견줘 새로 나온 폰과 빠진 폰
export function weeklyDiff(q, data, match) {
  const wm = weeklyMentions(q);
  const weeks = Object.keys(wm).sort();
  if (weeks.length < 2) return { latest: weeks.at(-1) || null, prev: null, added: [], dropped: [], answers: { latest: 0, prev: 0 } };
  const [prev, latest] = weeks.slice(-2);
  const name = id => data.entities[id]?.name || '';
  const pack = (id, c) => { const ph = match(name(id)); return { id, name: name(id), url: data.entities[id]?.url, count: c, phoneId: ph?.id || null, folder: ph ? ph.kind === 'folder' : isFolderName(name(id)) }; };
  const added = Object.entries(wm[latest]).filter(([id]) => !wm[prev][id] && isPhoneName(name(id))).map(([id, c]) => pack(id, c));
  const dropped = Object.entries(wm[prev]).filter(([id]) => !wm[latest][id] && isPhoneName(name(id))).map(([id, c]) => pack(id, c));
  const sort = a => a.sort((x, y) => y.count - x.count || x.name.localeCompare(y.name, 'ko'));
  return { latest, prev, added: sort(added), dropped: sort(dropped), answers: { latest: q.weeks[latest].ok, prev: q.weeks[prev].ok } };
}

// AI마다: 답 수, 폴더폰을 함께 꼽은 답 수, 치수를 확인한 터치폰 화면 크기(형) 범위
export function modelStats(q, data, match) {
  const per = {};
  for (const wk of Object.values(q.weeks || {})) {
    for (const a of wk.answers || []) {
      const p = (per[a.model_id] ||= { model_id: a.model_id, answers: 0, withFolder: 0, touchNamed: 0, diags: [] });
      p.answers++;
      const names = (a.entity_ids || []).map(id => data.entities[id]?.name || '');
      if (names.some(isFolderName)) p.withFolder++;
      for (const n of names) { const ph = match(n); if (ph && ph.kind !== 'folder') { p.touchNamed++; p.diags.push(ph.display.diag); } }
    }
  }
  return Object.values(per).map(p => {
    const d = p.diags.sort((a, b) => a - b);
    return { model_id: p.model_id, answers: p.answers, withFolder: p.withFolder, touchNamed: p.touchNamed, minDiag: d[0] ?? null, maxDiag: d.at(-1) ?? null };
  }).sort((a, b) => b.answers - a.answers || a.model_id.localeCompare(b.model_id));
}

// 치수를 확인한 터치폰 이름이 나온 횟수와 그중 가장 작은 화면
export function touchSizeSummary(q, data, match) {
  let n = 0, min = Infinity, max = 0, small = 0;
  for (const wk of Object.values(q.weeks || {})) for (const a of wk.answers || []) for (const id of a.entity_ids || []) {
    const ph = match(data.entities[id]?.name || '');
    if (!ph || ph.kind === 'folder') continue;
    n++; min = Math.min(min, ph.display.diag); max = Math.max(max, ph.display.diag); if (ph.display.diag < 6.5) small++;
  }
  return { named: n, minDiag: n ? min : null, maxDiag: n ? max : null, under65: small };
}
