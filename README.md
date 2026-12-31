# 엄마 엄지

AI에 효도폰을 물으면 답 대부분이 "카카오톡·유튜브 하시기 좋은 큰 화면"을 권합니다. 엄마 엄지는 그 폰에서 카톡 '뒤로', 유튜브 '검색'을 한 손으로 누를 수 있을까요. AI가 한 말을 한 줄씩 띄우고, 그 일의 단추를 AI가 가장 많이 꼽은 폰 화면의 실제 크기·자리에 놓아 엄마가 한 손 엄지로 30초 동안 눌러 봅니다. 눌린 단추만 '닿음'입니다.

- 주소: https://coo001.github.io/eomma-eomji/
- 시연 영상(92초, 무음): https://youtu.be/awPkxBMBE1M
- 데이터 출처: [GenRank.com](https://www.genrank.com/ko-kr) 공개 API v2 ([휴대폰 분류](https://www.genrank.com/ko-kr/c/products-electronics-phones) 질문 5개, 9주)
- 함께 쓴 자료: 제조사 공식 사양(폰 치수), [Material Design 3](https://m3.material.io/components/top-app-bar/specs)(안드로이드 화면 위·아래 막대 높이), 사이즈코리아 제8차 한국인 인체치수조사(손 길이), 우주항공청 2027년 월력요항(설 날짜)

## 쓰는 흐름

1. **첫 화면이 곧 엄마 손 시험입니다.** AI가 효도폰으로 가장 많이 꼽은 갤럭시 A37 5G(다른 폰 고를 수 있음) 화면을 지금 폰에 실제 크기로 그립니다. 처음 한 번만 500원 동전으로 화면 1mm를 맞춥니다(건너뛰면 결과에 ‘크기 어림’).
2. 시작하면 AI가 한 말(60자 안쪽, 모델·측정 주 표시)이 한 줄씩 뜨고, 그 일을 할 때 누르는 단추가 그 폰의 자리에 48dp(7.6mm) 크기로 하나씩 뜹니다. 카톡 보내기 → 영상통화 끊기 → 유튜브 홈 → 유튜브 검색 → 카톡 뒤로 → 알림창, 쥔 손에서 가까운 것부터입니다.
3. 한 손으로 쥔 채 4초 안에 단추를 누르면 **닿음**, 시간이 지나거나 ‘못 닿아요’를 누르면 **못 닿음**입니다. 단추 밖을 누르면 알려 주고 남은 시간 안에 다시 누를 수 있습니다. 6개를 다 해도 27초 안에 끝납니다.
4. **쥔 폰이 고른 폰보다 작으면** 시작 전에 몇 mm 작은지, 어느 단추가 화면 밖인지 알리고 ‘범위 안 N개만 시험하기’로 바뀝니다. 화면 밖 단추는 결과에 ‘시험 못 함’으로 남고 분모에서 빠집니다.
5. 결과 첫 줄: "AI가 이 폰으로 하시라던 일, 엄마 엄지는 단추 6개 중 4개를 실제로 눌렀습니다". 단추마다 AI 말과 눌렀음·못 누름·시험 못 함, 폰 그림 위 번호가 나옵니다. 이어서 자녀에게 보낼 결과 링크와 그림 카드(기기 안에서 생성), 한 손 조작 모드 켜는 단계, 매장 체크 목록.
6. 자녀는 ‘엄마께 시험 링크 보내기’로 첫 화면 링크를 보내고, 엄마가 시험을 마치면 결과 링크를 돌려받습니다. 다시 열면 첫 화면 ‘우리 가족’ 칸에 시험 기록이 남아 있습니다.

보조: PC나 엄마가 곁에 없을 때를 위해 첫 화면 아래 **끌어서 어림하는 판**과, 엄지로 세 번 쓸어 범위를 mm로 재는 **엄지 재기**(예전 결과 링크 `/r/?m=` 그대로 열림)를 남겼습니다.

결과는 서버로 보내지 않습니다. 이 기기(localStorage)와 결과 링크 안에만 남습니다.

### 결과가 어디서 나오나

| 결과 | 나오는 곳 |
| --- | --- |
| 어떤 폰 (A37 등, 4주 24번 중 13번) | GenRank.com 질문 결과의 4주 셀 (`src/derive.mjs`) |
| 어떤 일 (카카오톡 56/63, 유튜브 53/63, 영상통화 17/63) | GenRank.com 답 원문을 `src/flags.mjs` `TASK_RULES`로 셈 |
| 화면에 놓이는 AI 말 | 같은 답 원문에서 60자 안쪽 구절 (`phraseFor`), 모델 이름·측정 주 함께 |
| 화면 위쪽·한 손 조작을 말한 답 0/63 | 같은 답 원문 |
| 단추 자리 | Material Design 3 막대 높이(dp)를 폰 공식 화면 치수(mm)에 놓음 (`src/targets.mjs`) |
| 닿음/못 닿음 (손 시험) | 엄마가 실제로 누른 기록만. 거리 계산으로 매기지 않음 (`src/taptest.mjs`) |
| 시험 못 함 | 지금 쥔 폰 화면 밖으로 나간 단추 (`placeTargets`, `fitCheck`) |
| 닿음/안 닿음 (보조 어림판·엄지 재기) | 사용자 엄지 범위(어림 또는 측정) |

## 데이터에서 찾은 것

모두 `data/derived/genrank.json`에서 계산합니다(효도폰 질문, AI 6종, 2026-11-01~12-27 시작 주 9주, 답 63개).

- **AI 효도폰 답 63개 중 56개가 카카오톡, 53개가 유튜브, 17개가 영상통화를 하시라고 했습니다.** 같은 기간 가성비 폰 질문(답 64개)에서 카카오톡은 19개, 카메라 폰 질문에서는 0개였습니다.
- **그 일을 할 때 누르는 뒤로·검색 단추와 알림창이 있는 화면 위쪽을 말한 답은 0개, 한 손 조작 모드를 말한 답도 0개**였습니다(다섯 질문 모두 0개). '알림'이 나온 답은 알림 읽어 주기·AOD·약 알림 얘기였고, 큰 화면이 한 손으로 쓰기 불편할 수 있다고 쓴 답은 1개였습니다.
- AI가 가장 많이 꼽은 갤럭시 A37 5G에서 카톡 뒤로·유튜브 검색·알림창은 오른손으로 쥔 아래 모서리에서 146~160mm, 카톡 보내기·유튜브 홈은 9~65mm 떨어져 있습니다(단추 자리는 어림).
- 효도폰 답에서 이름이 나온 터치폰 124번 가운데 6.5형보다 작은 화면은 0번. 답 63개 중 41개가 폴더폰을 함께 꼽았습니다. 제조사 치수를 확인한 14개 모델만 센 값입니다.

## 화면

| 첫 화면 = 손 시험 (390px) | 시험 중 | 결과 | 작은 폰 안내 | 결과 그림 카드 |
| --- | --- | --- | --- | --- |
| ![첫 화면](docs/screens/mobile-home.jpg) | ![시험 중](docs/screens/mobile-tap-run.jpg) | ![결과](docs/screens/mobile-tap-result.jpg) | ![작은 폰](docs/screens/mobile-tap-small.jpg) | ![카드](docs/screens/tap-card.jpg) |

| PC 첫 화면 (1280px) | 보조: 엄지 재기 결과 | 보조: 이어 할 일 |
| --- | --- | --- |
| ![PC 첫 화면](docs/screens/pc-home.jpg) | ![결과](docs/screens/mobile-result.jpg) | ![이어 할 일](docs/screens/mobile-actions.jpg) |

화면 그림은 스크립트가 터치로 조작해 찍은 것입니다(`tools/e2e-tap.mjs`와 같은 방식).

### 디자인 토큰 (`site-src/style.css` `:root`)

| 종류 | 값 | 쓰는 곳 |
| --- | --- | --- |
| 바탕 | `--mat #1d3a2c` + 36px 눈금 | 재단 매트. 폰 윤곽을 mm 눈금 위에 올린 느낌 |
| 종이 | `--paper #f7f1e1`, 글자 `--ink #1b241f` | 표·체크 목록·단계 안내 쪽지 |
| 강조 | `--orange #ff7a1a`(어두운 바탕), `--orange-ink #a84300`(종이 위) | 엄지 범위와 큰 숫자, 한 색만 |
| 글자 | Pretendard Variable, 본문 17px, 작은 글 14px, 출처 13px, 제목 `clamp(28px, 7.4vw, 44px)` | 부모님께 보여 줄 화면이라 본문을 크게 |
| 간격 | 바깥 여백 20px, 쪽지 안 18px, 구역 사이 44px, 단추 사이 10px | |
| 모양 | 단추 높이 52px(작은 선택 단추 36px), 쪽지 모서리 6px | 손가락으로 누르기 쉽게 |
| 구분 | 어림 = 점선 테두리 회색 표시, 측정값 = 주황 실선 표시, 두 번째 사람 = 크림색 점선 | 예시와 내 측정을 헷갈리지 않게 |
| 손 시험 표시 | 눌림 = 주황 채운 원, 못 누름 = 크림색 테두리 빈 원, 시험 못 함 = 회색 점선 원 | 결과 그림·카드·목록 번호가 같음 |

### 390px 화면에서 놓인 자리 (실제 측정, Playwright 390×844 터치 화면)

| 요소 | 위치·크기 |
| --- | --- |
| 제목 | 위에서 100px, 28.9px 굵기 850, 두 줄(높이 70px) |
| 손 시험 제목·설명 | 위에서 207px(21px 굵기 700), 설명 18px |
| 이름·폰·쥐는 손 | 위에서 431px·521px, 입력 높이 46~51px, 글자 17px |
| 크기 안내 | 위에서 579px, 14px. 작은 폰이면 첫 문장 주황 굵게 |
| 시작 단추 | 위에서 664px, 높이 52px. 844px 첫 화면 안에 보임 |
| 시험 화면 | 화면 전체. 고른 폰 화면 윤곽(점선)을 쥔 쪽 아래 모서리에 맞춤. 안내 카드는 위 16mm·아래 24mm를 비운 가운데(AI 말 18px, 할 일 20px). 단추는 48dp 원(1mm = 5.4px면 41px) |

### 반응형

- 휴대폰 폭부터 만들었습니다. 첫 화면은 손 시험 하나로 시작하고, 시작 단추가 390×844 첫 화면 안에 들어옵니다.
- 시험 화면의 단추는 CSS 픽셀이 아니라 mm로 놓습니다(동전 맞춤 값 × mm). 그래서 폭이 달라도 실제 크기는 같습니다. PC처럼 손에 쥐지 않는 기기에서는 ‘흐름만 보기’로 바뀝니다.
- `@media (max-width: 560px)`: 결과 그림과 단추 목록을 위아래로. `@media (max-width: 360px)`: 선택 단추 글자·여백 축소. `@media (min-width: 900px)`: 보조 어림판 폰 그림 220px 고정.
- 표는 `.table-scroll` 안에서만 옆으로 밀립니다. 320·390·768·1280px에서 가로 넘침과 콘솔 오류가 없는지 `tools/check-pages.mjs`로 확인합니다(손 시험 결과 쪽 포함).
- 시험 화면은 `touch-action: none`, pointer 이벤트로 받습니다. 전체 화면이 되면 전체 화면으로 합니다.

## 주소

| 주소 | 내용 | GenRank.com 원본 |
| --- | --- | --- |
| `/` | 첫 화면(엄마 손 시험, 바깥 근거, 이번 주 변화, 가족 기록, 보조 어림판, 꼽힌 폰). `?who=엄마`로 이름 미리 채움 | [효도폰 질문](https://www.genrank.com/ko-kr/q/electronics-phones-best-general-4) |
| `/measure/` | 보조: 엄지 범위 재기 | |
| `/r/?t=...&p=...&h=...&w=...&c=...&f=...` | 손 시험 결과. t = 단추 6개 1(눌림)·0(못 누름)·x(시험 못 함), p = 폰, h = 손, c = 동전 맞춤 여부, f = 전체 화면 여부 | |
| `/r/?m=...&w=...&m2=...&w2=...` | 보조: 엄지 재기 결과(한 사람 또는 두 사람 겹침) | |
| `/q/{질문}/` | 질문 5개마다 9주 답 수·판정·이름 언급 | 각 쪽 위에 그 질문 링크 |
| `/phones/{폰}/` | 폰 14개마다 치수, AI 답 구절, 내 엄지 겹치기 | 각 쪽에 그 폰(엔티티) 링크 |
| `/finding/` | 데이터에서 찾은 것(질문별 화면 크기, AI별 표) | [휴대폰 분류](https://www.genrank.com/ko-kr/c/products-electronics-phones) |
| `/method/` | 출처와 방법, 치수 표 | |

쪽마다 제목, 설명, 공유 그림(`og/*.png`, 24장), canonical이 따로 있습니다. 코드: `tools/build.mjs`에서 첫 화면 `og: 'home'`, 질문마다 `add(`q/${q.slug}/`, … og: `q-${q.slug}`)`, 폰마다 `add(`phones/${p.id}/`, … og: `phone-${p.id}`)`, 그림은 `tools/make-og.mjs`가 만듭니다. `site/sitemap.xml`에 24개 주소가 모두 있습니다. 데이터가 나오는 곳마다 측정 주와 GenRank.com 해당 질문·폰 페이지 링크를 옆에 둡니다.

## 키 없이 바로 보기 (예시 자료)

Node 20 이상이면 설치할 패키지가 없습니다.

```bash
npm run build:sample   # fixtures/sample-raw 예시 자료로 site/ 생성 (화면 위에 '예시 자료' 띠)
npm run serve          # http://127.0.0.1:8797/eomma-eomji/
npm test               # 손 시험(단추 배치·작은 폰·결과 코드), 측정 계산, 판정 규칙, 데이터 발견 계산, 예시 빌드 시험
```

저장소에 들어 있는 `data/derived/genrank.json`(실제 측정에서 뽑은 수치와 60자 안쪽 구절)으로 실제 화면을 만들려면 `npm run build`만 하면 됩니다.

## 실제 자료 새로 받기 (키 필요)

```bash
export GENRANK_API_KEY=...        # 화면·파일에 출력하지 않습니다
node tools/collect.mjs --mode=plan       # 요청 계획만 (요청 0건)
node tools/collect.mjs --mode=backfill   # 최근 9주, 약 49건, 분당 26건 이하
node tools/derive-cli.mjs                # data/raw -> data/derived/genrank.json
npm run build
```

- `data/raw/`(답 원문 포함)는 `.gitignore`로 저장소에 올리지 않습니다.
- 매주 화요일 `.github/workflows/weekly.yml`이 같은 일을 하고 GitHub Pages에 올립니다. 저장소 Secrets에 `GENRANK_API_KEY`가 있어야 합니다.

## 쓴 GenRank API 경로 (v2)

| 경로 | 쓰는 곳 |
| --- | --- |
| `GET /runs?language=ko&weeks=12` | 측정 주와 완료 시각 |
| `GET /categories/products-electronics-phones/questions?language=ko` | 휴대폰 분류 질문 목록 |
| `GET /categories/products-electronics-phones/rankings?language=ko` | 분류 엔티티 이름·주소 |
| `GET /questions/results?language=ko&slugs=...` | 최신 주 질문별 답·이름 언급·4주 셀 |
| `GET /questions/{slug}/results?language=ko&week=YYYY-MM-DD` | 지난 8주 답 |

## 구조

| 경로 | 하는 일 |
| --- | --- |
| `tools/collect.mjs` | GenRank API v2 수집. 401이면 멈추고, 측정 안 된 주(404)는 건너뜀, ETag로 바뀐 것만 |
| `src/derive.mjs`, `src/flags.mjs` | 답을 '큰 화면 칭찬 / 화면 숫자 / 한 손 얘기 / 한 손 조작 모드' 낱말 규칙으로 세고, 4주 이름 언급을 합침 |
| `src/reach.mjs` | 엄지 범위 계산(동전 보정, 19칸 각도별 최대 거리, 화면 덮는 비율, 링크 39글자 인코딩) |
| `src/specs.json`, `src/hand.json` | 폰 공식 치수와 출처, 사이즈코리아 손 길이 표 |
| `tools/build.mjs` | 첫 화면, 재기, 결과, 폰 14쪽, 질문 5쪽, 발견, 방법, 404, sitemap, robots |
| `src/targets.mjs` | AI가 하시라던 일의 단추 자리(dp→mm), 엄지 닿음, 그림 번호·목록 그리기 (화면과 빌드가 함께 씀) |
| `src/taptest.mjs` | 엄마 손 시험: 단추 순서·4초 제한, 추천 폰 화면을 지금 화면 쥔 쪽 모서리에 놓기, 작은 폰 판정, 결과 코드(1·0·x 6글자)와 링크 |
| `src/insights.mjs` | 이번 주 새로 꼽힌 폰·빠진 폰, AI별 답 수, 터치폰 화면 크기 요약 |
| `site-src/app.js` | 손 시험(`tapHome`, `runTap`, `pageTapResult`, `makeTapCard`), 보조 어림판, 측정 패드, 결과 그림, 체크 목록, 두 폰 비교 (서버 요청 없음) |
| `tools/make-og.mjs`, `tools/check-pages.mjs`, `tools/e2e-tap.mjs`, `tools/e2e-measure.mjs` | 공유 이미지, 폭별 넘침 점검, 손 시험 흐름 시험(390px 터치, 같은 크기·작은 폰·예전 링크), 보조 흐름 시험 (로컬 Playwright 필요) |
| `tools/record-demo.mjs`, `tools/compose-demo.mjs` | 시연 영상 녹화·합성. 누르기는 스크립트가 보낸 터치 |

## 빈 결과·느린 응답·오류 처리 위치

| 상황 | 처리하는 곳 | 화면 |
| --- | --- | --- |
| 손 시험 결과 코드가 깨짐 | `src/taptest.mjs` `decodeTap()`이 null → `pageResult()`의 기존 오류 분기 | ‘측정 링크를 읽지 못했습니다’ (`/r/?t=xxxxxx`로 확인) |
| 시험한 폰이 이번 자료에 없음 | `site-src/app.js` `pageTapResult()` 첫 분기 | ‘시험한 폰을 이번 자료에서 찾지 못했습니다’ + 다시 시험 |
| 쥔 폰이 추천 폰보다 작음 | `src/taptest.mjs` `fitCheck()`, `site-src/app.js` `tapHome()` | 몇 mm 작은지, 화면 밖 단추 이름, ‘범위 안 N개만 시험하기’ |
| 단추를 하나도 띄울 수 없음 | `site-src/app.js` `tapHome()` | 시작 단추를 끄고 더 큰 폰으로 열라는 안내 |
| 결과 링크가 깨짐 | `site-src/app.js` `pageResult()`의 `decodeEnvelope` 실패 분기 | ‘측정 링크를 읽지 못했습니다’ + 새로 재기 (`/r/?state=error`로 확인) |
| 겹쳐 볼 폰 없음 | `site-src/app.js` `renderFit()` 첫 분기 | ‘이번 주에는 겹쳐 볼 폰이 없습니다’ (`/r/?state=empty&m=...`) |
| 느림 | `site-src/app.js` `pageResult()`의 `state === 'slow'` | 뼈대 화면과 ‘결과를 그리는 중입니다’ (`/r/?state=slow&m=...`) |
| 치수 있는 폰이 0개 | `tools/build.mjs` 첫 화면 `hy.list.length` 분기 | 빈 상태 안내와 방법 쪽 링크 |
| 주간 갱신이 멈춰 측정이 오래됨 | `site-src/app.js` `staleCheck()` | 화면 위 `stale-band` 알림 띠 |
| 엄지가 너무 적게 닿음 | `site-src/app.js` 측정 패드 끝 확인 | ‘닿은 자리가 너무 적게 잡혔습니다’ + 다시 쓸기 안내 |
| API 401·403·404·429 | `tools/collect.mjs` `get()` | 401·403이면 멈춤, 404(측정 안 된 주)는 건너뜀, 429면 Retry-After만큼 기다렸다 한 번 다시, 요청 간격 2.3초(분당 26건) |
| 최신 측정 주 확인이 느림 (3초 넘음) | `site-src/app.js` `checkWeek()` | ‘최신 측정 주를 확인하는 데 오래 걸리고 있습니다’ (`/?week=slow`로 확인) |
| 최신 측정 주 요청 실패·10초 넘게 응답 없음 | `site-src/app.js` `checkWeek()` (`AbortController`, `res.ok` 검사) | ‘확인하지 못했습니다’ + 다시 확인 단추, 화면 숫자 기준 주 표시 (`/?week=fail`) |
| 더 새 측정 주가 있음 | `site-src/app.js` `checkWeek()` | ‘새 측정 주가 나왔습니다’ + 새로 고침 |
| 브라우저에 공유 창 없음 | `site-src/app.js` 그림 카드 버튼 | PNG 내려받기, 링크는 클립보드 복사 |

## 시험의 한계

- 눌린 단추만 ‘닿음’입니다. 하지만 **한 손으로만 눌렀는지, 다른 손이 거들었는지, 폰을 고쳐 쥐었는지는 기계가 알 수 없습니다.** 결과 화면과 카드에 적어 둡니다.
- 단추 자리는 안드로이드 기본 배치(Material Design 3: 상태 표시줄 24dp, 위 앱 막대 64dp, 아래 탐색 막대 80dp)를 폰 공식 화면 치수에 놓은 어림입니다. 실제 카카오톡·유튜브와 몇 mm 다를 수 있습니다.
- 지금 쥔 폰과 고른 폰의 베젤·두께·무게·모서리 모양 차이는 반영하지 않습니다. 쥔 쪽 아래 모서리를 맞췄다고 가정합니다.
- 동전으로 맞추지 않으면 1 CSS 픽셀 = 1/160인치로 어림합니다. 이 경우 결과에 ‘크기 어림’이 붙습니다.
- 아이폰처럼 전체 화면이 안 되는 브라우저에서는 아래 도구 막대만큼 단추가 위로 올라가 실제보다 어렵게 나옵니다(결과에 표시).
- 실제 부모님 손으로 해 본 기록은 아직 없습니다. 이 저장소의 시험과 영상은 모두 스크립트가 보낸 터치입니다.

보조 엄지 재기: 결과는 '이 자세에서 여기까지 닿았다'는 기록입니다. 동전 맞춤, 주소창 높이 어림, 쥐는 위치에 따라 ±5mm 정도 달라질 수 있고, 재는 폰 화면 밖은 잴 수 없어 큰 폰에서는 실제보다 적게 나올 수 있습니다.

## 바깥 근거 (원문이나 공식 초록에서 확인한 것만)

| 자료 | 확인한 내용 | 이 사이트에 쓴 곳 |
| --- | --- | --- |
| [W3C WCAG 2.2 성공 기준 2.5.8·2.5.5](https://www.w3.org/TR/WCAG22/#target-size-minimum) | 누르는 대상 최소 24×24 CSS px(AA), 44×44(AAA) | 시험 단추 48dp가 기준을 넘음 |
| [NIA KWCAG 2.2 2.1.3 조작 가능](https://nia-a11y.github.io/kwcag22tech/2/1/3) | 대각선 6mm 이상, 모바일 24×24px, 붙은 컨트롤 1px 간격 | 같음. 크기 기준이지 닿는 자리 기준은 아님 |
| [한국소비자원 키오스크 이용 실태조사(2022)](https://clik.nanet.go.kr/clikr-collection/policyinfo/207/1037/2022/CLIKC6337614063940252_attach_1.pdf) | KS X 9211:2022 6.6.3 ‘모든 사용자 컨트롤은 손이 닿는 범위 내’, 터치스크린 높이 최대 1,220mm. 20대 중 17대가 초과 | 키오스크에는 닿는 범위 기준이 있다는 대비 |
| [Bergstrom-Lehtovirta·Oulasvirta, CHI 2014](https://doi.org/10.1145/2556288.2557354) | 쥔 손 엄지가 닿는 영역은 화면 크기·손 크기·검지 위치로 정해지고, 화면이 크고 손이 작을수록 비율이 작아짐(20명, 모델) | 어림 대신 직접 누르는 이유 |
| [Xiong·Muraki, Int. J. Industrial Ergonomics 53, 2016](https://doi.org/10.1016/j.ergon.2015.11.004) | 오른손 48명. 고령·긴 엄지는 화면 오른쪽·아래쪽에 닿지 않는 자리를 더 남김. 화면을 키워도 닿는 넓이는 같은 비율로 늘지 않음 | 같음. 출판사 페이지가 열리지 않아 초록과 소속 대학 요약만 확인 |
| [Kobayashi 외, INTERACT 2011](http://dl.ifip.org/db/conf/interact/interact2011-1/KobayashiHMAHI11.pdf) | 고령자 20명, 작은 기기 30px 표적 오류율 39%, 50·70px 6.5%·5.6% | 방법 쪽에만 인용 |

이 연구들의 숫자를 사이트 결과에 대입하지 않습니다. 사이트 결과는 GenRank.com 답과 엄마가 누른 기록에서만 나옵니다.

출처: GenRank.com
