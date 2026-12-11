# Antigravity 인수인계

## 현재 재현 가능한 상태

로컬 저장소와 비공개 GitHub 저장소의 작업 브랜치는 `main`이다. 최초 Canvas 단독 프로토타입은 `d540eb3`, 두 렌더러·UI·테스트 구현은 `c50d0d7`에 있다. 최근 기록과 캡처는 [개발 일지](docs/development-log.md)와 [그래픽 비교](docs/graphics-comparison.md)에 있다.

Node 22에서 `npm ci && npm run dev`를 실행한다. 기본 5173 포트에서 열리는 첫 샘플은 26.0 g / `#1C1B4E`다. Render lab의 기하평균 대조값은 `#5A2B8C`다. 현재 Cloud 환경은 3000 포트에서 빌드 결과를 개인 HTTP Preview로 제공한다. 이 프리뷰의 수명은 작업 환경에 종속된다.

## 코드 지도

| 위치 | 책임 |
|---|---|
| src/color.ts | K/S 및 기하평균, Oklab 이름 검색, HSL 변환, 샘플 배합 |
| src/graphics/field.ts | 부피 정규화, 샘플 조각, 질량 보존 전달, 변경 영역 추적 |
| src/graphics/canvas.ts / webgl.ts | 각각 CPU 높이 조명과 WebGL 2 셰이더·텍스처 관리 |
| src/Surface.tsx | 포인터 캡처·취소, 누르고 붓기 타이머, 다시 그리기, 컨텍스트 소실 처리 |
| src/main.tsx | 배합 장부, 엔진 선택, 초기화와 샘플 복원 |
| src/PigmentControls.tsx / MixAnalysis.tsx / Dialogs.tsx | 입력·스와치 보존, 계산 결과·복사, 비교 화면과 가이드 |
| tests | 단위 테스트, 프로덕션 빌드의 브라우저 E2E, 재현 가능한 측정·캡처 |

## 시작할 점검

1. [협업 규칙](AGENTS.md)을 읽고 `git status -sb`와 원격 브랜치를 확인한다.
2. `npm run lint && npm test && npm run build` 후 `npm run test:e2e`를 실행한다. 시스템 브라우저 사용 시 `PAINT_CHROMIUM`으로 실행 경로를 전달한다.
3. 실험 재현은 `npm run compare`로 한다. 비교 환경에 따른 변동이 있으므로 기존 JSON을 보존할 필요가 있는 경우 별도 브랜치에서 실행한다.
4. 흰색·검정 조합이 매우 어두워지는 근사 모델의 한계, 실기기 터치·GPU, 청각·키보드 접근성을 다음 검토 대상으로 삼는다. 이번에 측정한 렌더 시간은 동기 읽기까지의 값이다.
5. 프로젝트용 Notion 연결 후 AGENTS의 필드에 맞춰 각자 기록한다. Antigravity의 첫 리뷰는 자신의 별도 항목으로 시작한다.

## 운영 경계

실제 AWS 리소스, 배포 파이프라인, 비용이 발생하는 API 연결은 없다. 계정 플랜과 배포 허가를 확인한 뒤 [클라우드 설계](docs/cloud-architecture.md)를 사용한다. 현재 사용자 색은 localStorage에만 저장된다. 레시피 공유·기기 간 동기화는 후속 설계다.

## 2026-12-09 KST · 액체 모델 인수인계

현재 기준 구현은 `38432d4`, 아크릴 대조군은 `8bc82d3`이다. `src/graphics/flow.ts`에서 감쇠하는 투입 충격과 이웃 셀 사이의 보존적 흐름을 계산한다. `field.ts`는 정량 투입과 칼날 이동을, 두 렌더러는 액면 법선·반사·그림자를 담당한다. `Surface.tsx`가 흐르는 동안 프레임을 예약하고 정착하면 대기한다.

1. 단위 테스트 17개와 Chromium 시나리오 9개, 린트·빌드가 통과했다. 기준 25 g 혼합에서 1회·7회 후 농도 분산 비율은 0.9428·0.7896이다. 두 방식 모두 자체 부분 갱신 결과가 정착된 전체 재구성 화면과 일치한다.
2. 이전 구현은 별도 디렉터리에서 빌드해 두고 현재 체크아웃의 캡처 스크립트로 두 서버를 지정한다. `npm run compare`의 기본 출력은 `docs/evidence/liquid/after`다. 기준 버전은 `npm run compare -- before /path/to/baseline`으로 재현한다. [실험 절차](docs/graphics-comparison.md#액체-페인트-실험)
3. 다음 검토에서는 청색과 밝은 안료가 닿는 부분의 층 표현, 넓은 단색면에서 반사 모양이 지나치게 선명한지, 실제 휴대전화에서 연속 투입 후 정착하는 동안의 입력 지연을 살펴본다. 스크린샷의 면적 증가와 두께 측정은 별개이므로 격자 적분과 영상을 함께 보존한다. [개발 일지](docs/development-log.md)

## 2026-12-11 KST · 매니큐어 재질

현재 샘플은 레드·스카이 블루·바이올렛 7/7/12 g이다. 작은 방울의 질량은 각 색 총량에 포함된다. 샘플 복원, 직접 붓기, 스파출라 조작은 같은 높이·농도장을 사용한다. 광택을 수정할 때는 `webgl.ts`의 GLSL과 `canvas.ts`의 소프트웨어 계산을 함께 점검한다.

프로덕션 서버에서 `node tests/lacquer-capture.mjs after http://127.0.0.1:3000`을 실행하면 초기 샘플, 단색 8 g, 두 색의 접촉, 한 획의 실제 화면과 발색 측정값이 생성된다. `npm run compare`의 현재 기본 출력은 `docs/evidence/lacquer/after/profile`이다. Antigravity는 실기기에서 얇게 펴진 부분의 흰 반사가 끊기는지, 작은 방울을 확대했을 때 가장자리 계단이 얼마나 드러나는지 확인한다. [단계별 비교](docs/graphics-comparison.md#매니큐어-레퍼런스)

## 2026-12-11 KST · 현재 매니큐어·페인트 재질 인수인계

구현은 `6a55b89`, 직전 기준은 `b95d775`다. `src/graphics/studio.ts`에서 면광원의 방향·크기·휘도를 정하며 WebGL과 Canvas가 같은 휘도 표를 읽는다. 법선, 지면 투영, 프레넬 계수나 색막 두께를 조정하면 두 렌더러의 대응 계산과 변경 영역 여유 폭을 함께 확인한다. 큰 샘플의 마지막 소량 투입과 위쪽의 작은 세 방울도 배합 중량에 포함된다.

빌드 후 `node tests/lacquer-capture.mjs after http://127.0.0.1:3000`으로 여섯 장면을 양쪽 엔진에서 재현한다. `npm run compare`의 현재 출력은 `docs/evidence/wet-paint/after/profile`이다. 이전 매니큐어 실험의 네 장면은 세 번째 인수 `lacquer`로 선택할 수 있다. 실제 휴대전화에서 14 g 첫 획의 얇은 막, 일곱 획 뒤의 어두운 혼합색과 입력 지연을 우선 검토한다. [두 엔진의 비교·측정](docs/graphics-comparison.md#매니큐어-광택과-불투명-페인트)

## 2026-12-12 KST · 컬러 작업실

구현 커밋은 `044c962`와 `a558128`, 변경 전 버전은 `fb8060d`다. Node 22에서 `npm ci`, `npm run build`, `npm run test:e2e`로 재현한다. PNG를 갱신할 때는 `PAINT_CAPTURE=1`을 설정한다. 오프라인 전달본은 빌드 후 `python3 scripts/offline.py 새파일.zip`으로 만든다. [이전·현재 화면](docs/evidence/color-studio/ui-comparison.jpg)

- `Field`의 film·bed는 각각 셀 높이와 원 안료별 질량분율을 저장한다. 셰이더와 Canvas에는 변경 사각형의 총높이와 노출층 K/S만 보낸다. `pigmentMasses()`는 장부를 참조하지 않고 두 층을 적분한다. `field.data`는 단위 테스트·분석용 깊이 평균이다.
- Surface가 도구 선택과 포인터 캡처, 100 ms마다 누적된 투입량을 처리한다. Paint의 좌표는 캔버스의 CSS 크기에서 격자 크기로 변환한다. 예상 배합색, 국소 추출색, 선택한 투입색을 구분한다. 선택·최근·저장 팔레트의 상태와 RGB↔HEX 변환은 각각 `main.tsx`, `PigmentControls.tsx`, `selection.ts`에서 확인한다.
- 사용 요청 1회와 재개 지시 1회, 관찰·수정·검증 4주기를 일지에 기록했다. 좌표를 스크롤 전에 고정한 초기 브라우저 테스트는 다른 지점을 검사했다. 실제 클릭 직전에 새 좌표를 읽도록 바꾼 후 두 엔진에서 다시 촬영했다. 단위 21개와 Chromium 시나리오 14개가 통과했다. [개발 일지](docs/development-log.md) · [조작 단계](docs/evidence/color-studio/interaction.jpg)
- 다음 리뷰 요청 예시. “실제 Android Chrome과 iPhone Safari에서 2 g씩 세 가지 안료를 같은 위치에 얹고 첫 획을 그려 주세요. 윗층 추출값, 칼날 밖 색 경계, 30색을 누적한 뒤의 메모리 및 입력 지연을 기록해 주세요.” 두 층으로 압축할 때의 색층 순서와 접촉 경계의 고정이 실제 페인트처럼 보이는지도 Antigravity가 검토할 부분이다. 현재 교차 리뷰는 대기 중이다.
