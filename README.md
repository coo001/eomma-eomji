# 엄마 엄지

AI에 부모님 효도폰을 물으면 답 63개 중 56개가 카카오톡을 하시라고 합니다. 이 사이트는 AI가 가장 많이 꼽은 폰(갤럭시 A37 5G) 화면을 지금 폰에 실제 크기로 그리고, AI가 한 말과 그 일의 단추(카톡 뒤로·유튜브 검색·알림창 등 6개)를 하나씩 띄웁니다. 엄마가 한 손으로 쥐고 4초 안에 누른 단추만 '닿음'으로 남습니다(30초 안에 끝). 설 전에 부모님 폰을 바꿔 드리려는 자녀가 엄마께 링크를 보내거나 엄마 손에 폰을 쥐여 드리는 순간을 위해 만들었습니다.

- 주소: https://coo001.github.io/eomma-eomji/
- 시연 영상(74초, 무음): https://youtu.be/tQ1hDAQWJ1E
- 데이터: [GenRank.com](https://www.genrank.com/ko-kr) 공개 API v2, [휴대폰 분류](https://www.genrank.com/ko-kr/c/products-electronics-phones) 질문 5개, 2026-11-01~12-27 시작 주 9주

## 실행 방법

Node 20 이상. 설치할 패키지가 없습니다.

```bash
# 1) 키 없이: 저장소의 data/derived/genrank.json으로 실제 화면 만들기
npm run build            # -> site/
npm run serve            # http://127.0.0.1:8797/eomma-eomji/
npm test                 # 단위 시험

# 2) 실제 자료 새로 받기 (키는 환경변수로만, 화면·파일에 출력하지 않음)
export GENRANK_API_KEY=...
node tools/collect.mjs --mode=plan       # 요청 계획만 출력 (요청 0건)
node tools/collect.mjs --mode=backfill   # 최근 9주 약 49건, 분당 26건 이하 -> data/raw/ (.gitignore)
node tools/derive-cli.mjs                # data/raw -> data/derived/genrank.json
npm run build

# 3) 화면 점검 (Playwright 필요, serve 켠 뒤)
node tools/e2e-tap.mjs && node tools/e2e-measure.mjs && node tools/check-pages.mjs
```

매주 화요일 `.github/workflows/weekly.yml`이 2)를 하고 GitHub Pages에 올립니다(Secrets에 `GENRANK_API_KEY`).

## 쓴 GenRank.com API 경로

기본 주소 `https://www.genrank.com/api/v2`, 머리글 `Authorization: Bearer $GENRANK_API_KEY`. 코드: `tools/collect.mjs`.

| 경로 | 쓰는 곳 |
| --- | --- |
| `GET /runs?language=ko&weeks=12` | 측정 주와 완료 시각 (새 주가 있을 때만 다시 받음) |
| `GET /categories/products-electronics-phones/questions?language=ko` | 휴대폰 분류 질문 목록 |
| `GET /categories/products-electronics-phones/rankings?language=ko` | 폰(엔티티) 이름·GenRank.com 주소 |
| `GET /questions/results?language=ko&slugs=...` | 최신 주 질문별 답·이름 언급·4주 셀 |
| `GET /questions/{slug}/results?language=ko&week=YYYY-MM-DD` | 지난 8주 답 |

401·403이면 멈추고, 404(측정 안 된 주)는 건너뛰고, 429면 Retry-After만큼 기다렸다 한 번 다시 합니다. ETag로 바뀐 것만 받습니다.

## GenRank.com 링크와 주소별 페이지

데이터 바로 옆에 `출처: GenRank.com ‘질문’, 12/27 시작 주` 형식의 텍스트 링크를 정적 HTML로 둡니다(`tools/build.mjs`의 `gr()`, `grAll()`; 화면에서 그리는 결과는 `site-src/app.js`의 `grSrc()`).

- 첫 화면: AI 말 인용 6개마다, 폰 옆 숫자(13/24), 이번 주 새로 꼽힌 폰, 찾은 사실의 숫자, 질문 5개 비교 표의 행마다, 꼽힌 폰 목록의 숫자(GenRank.com 폰 페이지)
- 질문·폰 쪽: 위에 그 질문·폰의 GenRank.com 페이지 링크

| 주소 | 제목·설명·og 그림 |
| --- | --- |
| `/` | 손 시험 첫 화면, `og/home.png` |
| `/r/?t=...` | 손 시험 결과(t = 단추 6개 1·0·x), `og/result.png` |
| `/q/{질문}/` (5개) | 질문마다 다른 제목·설명, `og/q-{질문}.png` |
| `/phones/{폰}/` (14개) | 폰마다 다른 제목·설명, `og/phone-{폰}.png` |
| `/finding/`, `/method/`, `/measure/` | 찾은 사실, 방법과 출처, 보조 엄지 재기 |

`layout()`이 쪽마다 `<title>`, `meta description`, `og:image`, canonical을 따로 넣고, `site/sitemap.xml`에 24개 주소가 있습니다.

## 느림·빈 결과·오류 처리

안내 문구는 정적 HTML의 `<template>`에 있고, `site-src/app.js`의 `tpl()`이 꺼내 씁니다.

| 상황 | 문구가 있는 곳 → 처리 코드 | 확인 주소 |
| --- | --- | --- |
| 최신 측정 주 확인이 3초 넘음 | `#t-week-slow` → `checkWeek()` | `/?week=slow` |
| 요청 실패·10초 넘게 응답 없음 | `#t-week-fail`(다시 확인 단추) → `checkWeek()` | `/?week=fail` |
| 더 새 측정 주가 있음 | `#t-week-newer` → `checkWeek()` | |
| 결과 링크가 깨짐 | `#t-res-error` → `pageResult()` | `/r/?t=xxxxxx` |
| 시험한 폰이 이번 자료에 없음 | `#t-res-nophone` → `pageTapResult()` | |
| 겹쳐 볼 폰 없음 | `#t-res-empty` → `renderFit()` | `/r/?state=empty&m=...` |
| 결과를 그리는 중 | `#t-res-slow`, 뼈대 화면 | `/r/?state=slow&m=...` |
| 쥔 폰이 추천 폰보다 작음 | `fitCheck()`(`src/taptest.mjs`) → `tapHome()` | 범위 안 단추만 시험, 나머지 '시험 못 함' |
| 주간 갱신이 멈춤 | `staleCheck()` | 화면 위 알림 띠 |

## 결과 뒤 이어지는 동작

결과 화면(`/r/`)의 정적 HTML에 '시험 뒤 바로 할 일' 목록이 있고, 각 동작은 아래 코드가 맡습니다.

| 동작 | 코드 |
| --- | --- |
| 가족에게 결과 그림 보내기 (1080×1350 PNG, 공유 창, 없으면 내려받기) | `makeTapCard()`, `#card-btn` |
| 결과 링크 보내기 (공유 창, 없으면 복사) | `#share` |
| 크기를 어림했으면 동전으로 맞추고 다시 시험 (`/?cal=1#tap-cal`) | `pageTapResult()`의 `#cal-again`, `tapHome()` |
| 못 누른 단추가 있으면 한 손 조작 모드 켜는 단계 (갤럭시·아이폰) | `#onehand` |
| 매장 체크 목록 (이 기기에 저장) | `checklist()` |
| 다시 열면 첫 화면에 가족 시험 기록, 이번 주 새로 꼽힌 폰 | `family()`, `savedTaps()` |

결과는 서버로 보내지 않습니다. 이 기기와 결과 링크 안에만 남습니다.

## 데이터에서 찾은 것

효도폰 질문, AI 6종, 9주, 답 63개(`data/derived/genrank.json`).

- **AI는 부모님 폰을 물으면 답 63개 중 58개가 큰 화면을 칭찬했지만, 한 손·그립감·크기 부담을 말한 답은 9개로 휴대폰 질문 5개 중 가장 적었고(가장 많은 '폴더블폰 뭐가 좋아?'는 63개 중 22개), 한 손 조작 모드를 알려 준 답은 0개였습니다.**
- 같은 답 56개가 카카오톡을 하시라고 했습니다('가성비 좋은 스마트폰 추천해 줘'는 64개 중 19개).
- A37 5G에서 카톡 뒤로·유튜브 검색·알림창은 오른손으로 쥔 아래 모서리에서 146~160mm입니다(단추 자리는 Material Design 3 기본 배치 어림).

## 화면

| 첫 화면 (390×844) | 시험 중 | 결과 | 작은 폰 안내 | 결과 그림 |
| --- | --- | --- | --- | --- |
| ![첫 화면](docs/screens/mobile-home.jpg) | ![시험 중](docs/screens/mobile-tap-run.jpg) | ![결과](docs/screens/mobile-tap-result.jpg) | ![작은 폰](docs/screens/mobile-tap-small.jpg) | ![카드](docs/screens/tap-card.jpg) |

화면 그림은 스크립트가 터치로 조작해 찍었습니다. 자세한 내용: [디자인 토큰·390px 실측·반응형](docs/design.md), [시험의 한계](docs/limits.md), [바깥 근거](docs/evidence.md), 구조는 `src/`(계산), `tools/`(수집·빌드·점검), `site-src/`(화면).

출처: GenRank.com
