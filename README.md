# 엄마 엄지

AI가 효도폰으로 꼽은 폰 화면 위를 손가락으로 끌어, 엄마 엄지가 어디까지 닿는지 바로 어림해 봅니다. 동전 하나로 정밀하게 재면 가족 엄지를 겹쳐 보고 그림으로 보낼 수 있습니다.

- 주소: https://coo001.github.io/eomma-eomji/
- 시연 영상(101초, 무음): https://youtu.be/CzUOrXnOy-U
- 데이터 출처: [GenRank.com](https://www.genrank.com/ko-kr) 공개 API v2 ([휴대폰 분류](https://www.genrank.com/ko-kr/c/products-electronics-phones) 질문 5개, 9주)
- 함께 쓴 자료: 제조사 공식 사양(폰 치수), 사이즈코리아 제8차 한국인 인체치수조사(손 길이), 우주항공청 2027년 월력요항(설 날짜)

## 쓰는 흐름

1. 첫 화면에 AI가 가장 많이 꼽은 폰 윤곽과 엄지 부채꼴이 바로 있습니다. 그림을 끌면 닿는 비율이 바뀌고, 폰 이름을 누르면 다른 폰으로 바뀝니다. 이 상태는 **어림**(점선 표시, 잰 값 아님)입니다.
2. ‘정밀하게 재기’를 누르면 500원 동전으로 화면 크기를 맞추고 엄지로 부채꼴을 세 번 쓸어 잽니다. 결과는 **측정값**(주황 실선 표시)으로 따로 보입니다.
3. 결과에서 바로: 나도 재서 겹쳐 보기(엄마 vs 나), 가족에게 그림 보내기(PNG, 공유 창), 매장 체크 목록(체크가 이 기기에 저장됨), 한 손 기능 켜는 단계(갤럭시·아이폰), 두 폰 나란히 견주기.
4. 다시 오면: 저장된 가족 엄지로 이번 주 AI가 새로 꼽은 폰에 닿는 비율이 첫 화면 표에 계산되고, 지난주와 달라진 폰 이름이 보입니다.

측정값은 서버로 보내지 않습니다. 이 기기(localStorage)와 결과 링크 안에만 남습니다.

## 데이터에서 찾은 것

모두 `data/derived/genrank.json`에서 `src/insights.mjs`로 계산합니다. 폰 이름은 제조사 치수를 확인한 14개 모델에 맞춘 것만 셉니다.

- 효도폰 질문 9주(답 63개)에서 이름이 나온 터치폰 124번 가운데 6.5형보다 작은 화면은 0번. 같은 기간 카메라·최고 성능·폴더블 질문에서는 아이폰 18 프로(6.3형), Z 폴드8(접었을 때 바깥 화면 5.5형)이 이름에 올랐습니다(발견 쪽 표).
- 효도폰 답 63개 중 41개가 폴더폰을 함께 꼽았습니다. AI별 답 수와 폴더폰 동반 답 수는 발견 쪽 표에 있습니다(주마다 측정된 AI가 달라 AI별 답 수는 2~9개).
- 효도폰 답 63개 중 큰 화면을 칭찬한 답 58개, 한 손 조작 모드를 말한 답 0개.
- 많이 꼽힌 폰 5개는 쥔 쪽 맨 위 띠까지 140~143mm, 반대편 위 모서리까지 168~170mm 떨어져 있습니다(화면 치수로 계산한 거리이며, 실제로 닿는지는 재 봐야 압니다).

## 화면

| 첫 화면 (390px) | 결과: 엄마 vs 나 | 결과에서 이어 할 일 | 재기 | 링크 오류 |
| --- | --- | --- | --- | --- |
| ![첫 화면](docs/screens/mobile-home.jpg) | ![결과](docs/screens/mobile-result.jpg) | ![이어 할 일](docs/screens/mobile-actions.jpg) | ![재기](docs/screens/mobile-measure.jpg) | ![오류](docs/screens/mobile-error.jpg) |

| PC 첫 화면 (1280px) | PC 결과 |
| --- | --- |
| ![PC 첫 화면](docs/screens/pc-home.jpg) | ![PC 결과](docs/screens/pc-result.jpg) |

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

### 반응형

- 휴대폰 폭부터 만들었습니다. 첫 화면 놀이판은 폰 그림(44%)과 숫자를 나란히 두어 390px에서도 끌기와 비율이 한 화면에 보입니다.
- `@media (max-width: 360px)`: 선택 단추 글자·여백 축소. `@media (min-width: 900px)`: 폰 그림 220px 고정, 숫자 88px.
- 표는 `.table-scroll` 안에서만 옆으로 밀립니다. 320·390·768·1280px에서 가로 넘침과 콘솔 오류가 없는지 `tools/check-pages.mjs`로 확인합니다.
- 끌기는 `touch-action: none`인 SVG에서 pointer 이벤트로 받고, 움직임 줄이기 설정을 지킵니다.

## 주소

| 주소 | 내용 | GenRank.com 원본 |
| --- | --- | --- |
| `/` | 첫 화면(어림판, 이번 주 변화, 가족 표, 꼽힌 폰) | [효도폰 질문](https://www.genrank.com/ko-kr/q/electronics-phones-best-general-4) |
| `/measure/` | 정밀하게 재기 | |
| `/r/?m=...&w=...&m2=...&w2=...` | 결과(한 사람 또는 두 사람 겹침) | |
| `/q/{질문}/` | 질문 5개마다 9주 답 수·판정·이름 언급 | 각 쪽 위에 그 질문 링크 |
| `/phones/{폰}/` | 폰 14개마다 치수, AI 답 구절, 내 엄지 겹치기 | 각 쪽에 그 폰(엔티티) 링크 |
| `/finding/` | 데이터에서 찾은 것(질문별 화면 크기, AI별 표) | [휴대폰 분류](https://www.genrank.com/ko-kr/c/products-electronics-phones) |
| `/method/` | 출처와 방법, 치수 표 | |

쪽마다 제목, 설명, 공유 그림(`og/*.png`, 24장), canonical이 따로 있습니다. 데이터가 나오는 곳마다 측정 주와 GenRank.com 해당 질문·폰 페이지 링크를 옆에 둡니다.

## 키 없이 바로 보기 (예시 자료)

Node 20 이상이면 설치할 패키지가 없습니다.

```bash
npm run build:sample   # fixtures/sample-raw 예시 자료로 site/ 생성 (화면 위에 '예시 자료' 띠)
npm run serve          # http://127.0.0.1:8797/eomma-eomji/
npm test               # 측정 계산, 판정 규칙, 데이터 발견 계산, 예시 빌드 시험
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
| `src/insights.mjs` | 이번 주 새로 꼽힌 폰·빠진 폰, AI별 답 수, 터치폰 화면 크기 요약 |
| `site-src/app.js` | 첫 화면 어림판, 측정 패드, 결과 그림, 그림 카드, 체크 목록, 두 폰 비교 (서버 요청 없음) |
| `tools/make-og.mjs`, `tools/check-pages.mjs`, `tools/e2e-measure.mjs` | 공유 이미지, 폭별 넘침 점검, 첫 화면 끌기부터 결과 이어 할 일까지 흐름 시험 (로컬 Playwright 필요) |

## 빈 결과·느린 응답·오류 처리 위치

| 상황 | 처리하는 곳 | 화면 |
| --- | --- | --- |
| 결과 링크가 깨짐 | `site-src/app.js` `pageResult()`의 `decodeEnvelope` 실패 분기 | ‘측정 링크를 읽지 못했습니다’ + 새로 재기 (`/r/?state=error`로 확인) |
| 겹쳐 볼 폰 없음 | `site-src/app.js` `renderFit()` 첫 분기 | ‘이번 주에는 겹쳐 볼 폰이 없습니다’ (`/r/?state=empty&m=...`) |
| 느림 | `site-src/app.js` `pageResult()`의 `state === 'slow'` | 뼈대 화면과 ‘결과를 그리는 중입니다’ (`/r/?state=slow&m=...`) |
| 치수 있는 폰이 0개 | `tools/build.mjs` 첫 화면 `hy.list.length` 분기 | 빈 상태 안내와 방법 쪽 링크 |
| 주간 갱신이 멈춰 측정이 오래됨 | `site-src/app.js` `staleCheck()` | 화면 위 `stale-band` 알림 띠 |
| 엄지가 너무 적게 닿음 | `site-src/app.js` 측정 패드 끝 확인 | ‘닿은 자리가 너무 적게 잡혔습니다’ + 다시 쓸기 안내 |
| API 401·403·404·429 | `tools/collect.mjs` `get()` | 401·403이면 멈춤, 404(측정 안 된 주)는 건너뜀, 429면 Retry-After만큼 기다렸다 한 번 다시, 요청 간격 2.3초(분당 26건) |
| 브라우저에 공유 창 없음 | `site-src/app.js` 그림 카드 버튼 | PNG 내려받기, 링크는 클립보드 복사 |

## 측정의 한계

결과는 '이 자세에서 여기까지 닿았다'는 기록입니다. 동전 맞춤, 주소창 높이 어림, 쥐는 위치에 따라 ±5mm 정도 달라질 수 있고, 재는 폰 화면 밖은 잴 수 없어 큰 폰에서는 실제보다 적게 나올 수 있습니다. 다른 폰에 겹칠 때는 같은 자세로 쥐고 화면 아래 모서리를 맞췄다고 가정합니다.

출처: GenRank.com
