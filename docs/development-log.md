# 개발 일지

## 2026-12-08 KST · Codex / GPT-6

**목표**는 기존 프로젝트가 없는 환경에서 편집 가능한 물감장을 만들고, 서로 다른 표현 방식의 선택 근거를 실측과 함께 남기는 것이었다. 이번 작성자는 OpenAI Codex다. Antigravity의 선행 기록이나 구현은 제공되지 않아 교차 리뷰 의견은 대기 상태다.

**사용자 요청 2회.** 첫 요청은 환경 구성부터 검증·문서화까지의 개발, 두 번째 요청은 사용자가 생성한 비공개 원격에 이력을 유지하며 푸시하는 일이었다. 환경 메타데이터와 도구 호출은 사용자 요청에 넣지 않았다.

**내부 개선 주기 5회.** 아래 표는 하나의 관찰을 코드 또는 검증 절차의 변경으로 연결해 다시 확인한 단위다. 개별 명령이나 재시도 수를 뜻하지 않는다.

| 관찰 | 변경 | 다시 확인한 근거 |
|---|---|---|
| 첫 2D 시안에서 얇고 평행한 줄무늬가 두드러짐 | 칼날 회전을 닮은 국소 좌표 비틀기, 서로 다른 폭의 홈과 접촉 그림자를 추가 | 첫 시안과 최종 양쪽 엔진의 Chromium 캡처 |
| 샘플 모양·투입 크기와 중량 사이의 대응이 불명확 | 샘플과 방울의 부피 정규화, 세 채널별 질량을 보존하는 이동, 반복 혼합 실험을 추가 | 샘플 적분 HEX 일치, 모서리 투입·두 모드의 질량 보존·농도 분산 감소 테스트 |
| 최초 E2E 6개 중 1개가 단축키를 앱 마운트 전에 보냄 | 실제 사용자처럼 도구 버튼에 포커스가 놓인 후 키를 입력하도록 변경 | 길게 붓기·해제·리셋·샘플 복원 시나리오 통과 |
| 소프트웨어 환경에서 전체 2D 프레임 계산이 느림 | 바뀐 셀과 그림자 여백만 CPU에서 갱신하고 WebGL 텍스처도 부분 전송 | 전체 재구성과 캡처 일치, 최종 중앙값 5.9 ms |
| 좁은 화면 캡처에서 조작 패널이 콘텐츠 너비로 수축 | 모바일 패널을 늘려 캔버스와 같은 폭으로 배치하고 너비 검증 추가 | 390 px에서 터치 붓기·드래그, 패널 너비 및 가로 넘침 검사 통과 |

### 개발 과정과 실패

1. 새 전용 디렉터리에서 Git을 초기화했다. 기본 Node 24와 별도로 Node 22.23.5를 설치했다. 기본 npm 캐시가 쓰기 불가해 작업용 캐시로 바꿨다.
2. Canvas 2D 단독 시안을 먼저 Chromium으로 열고 드래그로 이미지가 바뀌는 것을 확인했다. 첫 캡처와 커밋을 보존했다.
3. 직접 비공개 저장소 생성은 GitHub 통합의 생성 권한 부족으로 실패했다. 사용자가 저장소를 생성한 후 private·빈 원격을 확인하고 기존 로컬에 origin을 추가했다. 첫 커밋을 검사·푸시한 뒤부터 같은 브랜치에서 작업했다.
4. WebGL 2 셰이더와 전단 변형을 구현하고 기존 물감장을 공유했다. 스와치·정량 및 연속 투입·스파출라·배합 분석을 UI에 연결했다. 폰트 CSS 경로를 패키지의 실제 내보내기에 맞춰 수정했다. 초기 린트는 테스트 파일 생성 전 실행해 대상 디렉터리가 비어 실패했고, 테스트를 추가한 뒤 재실행했다.
5. 1픽셀 동기 읽기를 포함한 실측을 수행했다. 모바일 터치, 권한 거절, 저장 데이터 손상, WebGL 비가용·컨텍스트 소실, 부분 렌더링 일치를 브라우저에서 확인했다.
6. AWS 공식 문서에서 Gen 3 Basic 제공량, 계정 무료 플랜 만료, 백엔드 7일 비활성 정책을 각각 확인했다. AWS 리소스를 생성하거나 배포한 실적은 없다.

### 검증 기록

| 실행 | 결과 |
|---|---|
| Node 22에서 `npm ci` | 잠금 파일로 설치 성공 |
| `npm run lint` | 성공 |
| `npm test` | 색 계산 5개, 표면 5개 통과 |
| `npm run build` | TypeScript 검사와 Vite 프로덕션 빌드 성공 |
| 시스템 Chromium으로 `npm run test:e2e` | 최종 8개 통과, 재시도 0 |
| `npm run compare` | 엔진별 120개 표본과 데스크톱·모바일·동일 경로 캡처 생성 |
| Gitleaks 8.30.0 | 푸시 전 전체 커밋 이력 검사. 발견 항목 0 |

[측정 원본](evidence/benchmark.json) · [그래픽 비교](graphics-comparison.md) · [색상 검증](color-mixing.md)

### 인수인계와 다음 요청

브라우저 자동화에서 소프트웨어 WebGL과 터치 이벤트를 확인했다. 실물 안료의 측색 정확도, iOS Safari·Android의 실기기 지연, 배포 후 비용은 검증 대상에 남아 있다. Notion 연결 전 기록은 이 문서에 보존한다. 다음 AI는 자기 이름과 검토한 커밋을 밝힌 새 항목에 재현 결과를 남긴다.

**개선 프롬프트 예시** — “이 커밋의 고정 26 g 샘플과 비교 경로를 실제 Android Chrome 및 iPhone Safari에서 각각 3회 재현해 주세요. 브라우저·기기명, 입력부터 표시까지의 측정 방식, 터치 취소 후 투입 정지, WebGL 복구 결과를 기록하고 이번 SwiftShader 수치와 측정 정의가 같은 항목만 비교해 주세요.”

**관련 커밋** — [첫 Canvas 검증 d540eb3](https://github.com/m8crobe/paint-mixer/commit/d540eb3) · [두 엔진과 검증 코드 c50d0d7](https://github.com/m8crobe/paint-mixer/commit/c50d0d7). 이 문서와 캡처의 커밋은 `git log -1 -- docs/development-log.md`로 확인할 수 있다.

## 2026-12-09 KST · 아크릴 표면과 스파출라 · OpenAI Codex / GPT-6.2 Astra

이번 작업의 사용자 요청은 1회였다. 초기 샘플, 투입 높이 분포, 칼날의 압력 분포와 두 엔진의 조명을 수정했다. 실제 아크릴 사진에서는 덩어리 전체보다 굽은 어깨의 일부에 반사가 모이고, 뾰족해진 끝으로 갈수록 두께가 달라지는 점을 참고했다. 캔버스의 각 픽셀은 현재 물감장의 높이와 흡수계수로 계산한다. [시각 참고 사진 — Pyrrole Red Dab](https://commons.wikimedia.org/wiki/File:Pyrrole_Red_Dab.JPG)

### 내부 개선 3회

1. 주기적인 높이 파형과 미리 그린 색 띠를 제거하고 초기 샘플도 일반 투입 함수를 통해 만들었다. 첫 Chromium 캡처에서는 덩어리가 매끈한 조약돌처럼 보였고, 칼날 앞에 주기적인 자국이 쌓였다.
2. 투입 위치와 순번에 따라 재현되는 저주파 윤곽 변화, 한쪽으로 휘는 접힘, 높이 차에 따른 국소 재분배를 넣었다. 다음 캡처에서 덩어리의 어깨와 드래그 가장자리가 드러났으나 진행 방향에 잔물결이 보였다.
3. 이동 적분 간격을 최대 2.75셀로 줄이고 윤곽 변화의 진폭을 낮췄다. 넓은 확산광에 약한 습윤 반사를 더하고 두께가 낮은 곳은 바탕이 비치게 했다. 결과는 아래 빌드 캡처로 확인했다.

### 동일 조작 비교

기존 커밋 0a166e2와 개선 커밋 2e7d74e에서 Chromium 156, SwiftShader, 1440 × 960, DPR 1, 동작 줄이기를 사용했다. 각 버전·엔진에서 처음 화면을 캡처하고 Reset을 눌렀다. 정량 투입 버튼으로 주홍 12 g, 울트라마린 8 g, 크림 화이트 6 g을 같은 순서로 넣은 뒤, 다섯 좌표를 통과하는 드래그 1회와 같은 영역의 왕복 드래그 6회를 차례로 수행했다. 각 구간에 실제 마우스 이동 12개를 전송했다. 아래 비교판은 원본의 같은 영역을 잘라 같은 배율로 배치했다.

![초기 샘플, 투입 직후, 첫 드래그, 7회 혼합의 기존·개선 WebGL 비교](evidence/acrylic/comparison.png)

| 단계 | WebGL 2 | Canvas 2D |
|---|---|---|
| 초기 샘플 | [기존](evidence/acrylic/before/webgl-initial.png) · [개선](evidence/acrylic/after/webgl-initial.png) | [기존](evidence/acrylic/before/canvas-initial.png) · [개선](evidence/acrylic/after/canvas-initial.png) |
| 정량 투입 직후 | [기존](evidence/acrylic/before/webgl-deposit.png) · [개선](evidence/acrylic/after/webgl-deposit.png) | [기존](evidence/acrylic/before/canvas-deposit.png) · [개선](evidence/acrylic/after/canvas-deposit.png) |
| 첫 드래그 후 | [기존](evidence/acrylic/before/webgl-first.png) · [개선](evidence/acrylic/after/webgl-first.png) | [기존](evidence/acrylic/before/canvas-first.png) · [개선](evidence/acrylic/after/canvas-first.png) |
| 총 7회 후 | [기존](evidence/acrylic/before/webgl-repeated.png) · [개선](evidence/acrylic/after/webgl-repeated.png) | [기존](evidence/acrylic/before/canvas-repeated.png) · [개선](evidence/acrylic/after/canvas-repeated.png) |

재현하려면 대상 빌드를 서빙하고 개선 커밋의 캡처 스크립트에 버전 표기와 서버 URL을 넘긴다. 예를 들어 `node tests/acrylic-capture.mjs after http://127.0.0.1:3000`을 실행한다. before와 after는 출력 폴더를 정하므로 대상 서버의 실제 커밋을 별도로 확인한다. [실험 코드](../tests/acrylic-capture.mjs)

### 검증 결과와 남은 한계

- 별도 12 g 단색 직선 실험에서 높이 0.2 초과 도포 면적이 9,816셀에서 WebGL 방식 14,057셀, Canvas 방식 14,140셀로 증가했다. WebGL 방식의 중앙 측정 구간 두께 합은 10,325에서 977로 줄고 양옆 구간은 9,616에서 26,026으로 늘었다. 총중량은 12 g을 유지했다. 수치는 모형의 격자 단위다. [측정 구간과 회귀 테스트](../tests/field.test.ts)
- 단위 테스트 14개와 프로덕션 빌드 Chromium E2E 8개가 통과했다. 모서리 이동 시 총량·세 흡수 채널 보존, 단일 획의 중앙·양옆 두께 변화, 샘플 재생성, 반복 혼합의 농도 분산 감소를 확인했다. 26 g 배합 전체의 적분값은 기존 예상 색 #746E64와 일치했다. 린트·타입 검사·빌드도 통과했다.
- 최종 샘플에서 각 120회 동기 읽기 포함 스트로크 처리 시간은 Canvas 중앙값 3.9 ms / 95백분위 4.8 ms, WebGL 28.0 / 56.1 ms였다. 이전 시간 측정은 이전 초기 샘플을 사용했으므로 동일 물감 분포에서의 속도 향상으로 해석할 수 없다. [측정 원본](evidence/acrylic/after/benchmark.json)
- 칼날이 지나간 경계에서 색이 섞이고 얇은 면과 도톰한 가장자리가 생긴다. 한 셀에는 깊이 평균 농도 하나만 저장하므로 여러 색층이 포개졌다가 갈라지는 과정은 단순화되어 있다. 점도와 광택은 시각적으로 조정했고 실물 측정값이나 실제 모바일 GPU와 대조하지 않았다.
- Antigravity 리뷰는 대기 상태다. 후속 요청 예시는 “동일한 12 g 도포 실험을 실제 모바일 기기에서 재현하고, 중심부가 너무 매끈한지와 접촉 그림자가 실물 기준 사진에 비해 얼마나 진한지 같은 조명에서 비교해 주세요”다. [구현 커밋](https://github.com/m8crobe/paint-mixer/commit/2e7d74e)
