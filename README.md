# 엄마 엄지

설 전에 부모님 효도폰을 고를 때, 엄마 엄지가 닿는 범위를 휴대폰 화면으로 재고 AI가 꼽은 폰 화면 위에 겹쳐 보는 정적 사이트입니다.

- 주소(배포 후): https://coo001.github.io/eomma-eomji/
- 데이터 출처: [GenRank.com](https://www.genrank.com/ko-kr) 공개 API v2 (휴대폰 분류 질문, AI 6종 주간 답)
- 함께 쓴 공공 자료: 제조사 공식 사양(폰 치수), 사이즈코리아 제8차 한국인 인체치수조사(손직선길이), 우주항공청 2027년 월력요항(설 날짜)

## 화면

| 첫 화면 (390px) | 재기 | 결과 | 링크 오류 |
| --- | --- | --- | --- |
| ![첫 화면](docs/screens/mobile-home.jpg) | ![재기](docs/screens/mobile-measure.jpg) | ![결과](docs/screens/mobile-result.jpg) | ![오류](docs/screens/mobile-error.jpg) |

- 디자인: 재단 매트(짙은 초록 + 눈금)와 크림색 종이 쪽지, 주황 자 한 가지 강조색. 엄지 범위는 주황 부채꼴, 폰은 실제 비율 윤곽선으로만 그립니다.
- 폭: 휴대폰 기준으로 먼저 만들고 `@media (max-width: 360px)`, `@media (min-width: 900px)`에서 간격·그림 크기를 바꿉니다. 320·390·768·1280px에서 가로 넘침이 없는지 `tools/check-pages.mjs`로 확인합니다.
- 큰 글씨(17~18px 본문), 52px 이상 단추, 키보드 초점 표시, 움직임 줄이기 설정을 지킵니다.

## 키 없이 바로 보기 (예시 자료)

Node 20 이상이면 설치할 패키지가 없습니다.

```bash
npm run build:sample   # fixtures/sample-raw 예시 자료로 site/ 생성 (화면 위에 '예시 자료' 띠)
npm run serve          # http://127.0.0.1:8797/eomma-eomji/
npm test               # 측정 계산, 판정 규칙, 예시 빌드 시험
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
| `site-src/app.js` | 측정 패드, 결과 그림, 실제 크기로 대 보기 (서버 요청 없음) |
| `tools/make-og.mjs`, `tools/check-pages.mjs`, `tools/e2e-measure.mjs` | 공유 이미지, 폭별 넘침 점검, 재기 흐름 시험 (로컬 Playwright 필요) |

## 빈 결과·오류

- 결과 링크가 깨짐: `/r/?state=error`
- 겹쳐 볼 폰 없음: `/r/?state=empty&m=...`
- 느림: `/r/?state=slow&m=...`
- 엄지가 너무 적게 닿음: 재기 화면에서 다시 쓸어 달라는 안내

## 측정의 한계

결과는 '이 자세에서 여기까지 닿았다'는 기록입니다. 동전 맞춤, 주소창 높이 어림, 쥐는 위치에 따라 ±5mm 정도 달라질 수 있고, 재는 폰 화면 밖은 잴 수 없어 큰 폰에서는 실제보다 적게 나올 수 있습니다. 다른 폰에 겹칠 때는 같은 자세로 쥐고 화면 아래 모서리를 맞췄다고 가정합니다.

출처: GenRank.com
