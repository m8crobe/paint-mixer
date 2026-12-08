# Antigravity 인수인계

## 현재 재현 가능한 상태

로컬 저장소와 비공개 GitHub 저장소의 작업 브랜치는 `main`이다. 최초 Canvas 단독 프로토타입은 `d540eb3`, 두 렌더러·UI·테스트 구현은 `c50d0d7`에 있다. 최근 기록과 캡처는 [개발 일지](docs/development-log.md)와 [그래픽 비교](docs/graphics-comparison.md)에 있다.

Node 22에서 `npm ci && npm run dev`를 실행한다. 기본 5173 포트에서 열리는 첫 샘플은 26.0 g / `#746E64`다. Render lab의 기하평균 대조값은 `#A17878`다. 현재 Cloud 환경은 3000 포트에서 빌드 결과를 개인 HTTP Preview로 제공한다. 이 프리뷰의 수명은 작업 환경에 종속된다.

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
