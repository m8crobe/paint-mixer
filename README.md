# Paint Mixer

안료의 무게를 정하고 스파출라로 직접 섞는 디지털 조색 스튜디오다. 물감을 부으면 낮게 퍼져 자리를 잡는다. 스파출라로 밀면 칼날 앞쪽에 물감이 모이고, 지나간 자리에는 얇은 색층이 남는다. 배합표는 같은 안료를 전부 균일하게 섞었을 때의 색을 계산한다.

![초기 샘플을 띄운 Paint Mixer 작업 화면](docs/evidence/wet-paint/after/workspace.png)

## 실행

Node.js 22.x와 npm이 필요하다. 이 저장소 루트에서 실행한다.

```sh
npm ci
npm run dev
```

개발 서버는 `http://localhost:5173`에서 열린다. 프로덕션 파일은 `npm run build`로 생성하고 `npm run preview`로 확인한다. 가입, API 키, 이미지 업로드 없이 사용할 수 있다.

빌드 결과를 포함한 작업 인계 ZIP은 압축을 풀고 `paint-mixer` 폴더에서 `python3 -m http.server 5173 --bind 127.0.0.1 --directory dist`로 바로 확인할 수 있다.

## 처음 섞어 보기

1. 첫 화면에는 레드 7 g, 스카이 블루 7 g, 바이올렛 12 g이 놓여 있다. 스파출라로 색 경계를 가로질러 몇 번 드래그한다.
2. **Reset**으로 비우고 안료를 고른다. **Amount**에 중량을 입력해 **Dispense paint**를 누르거나 **Pour**로 캔버스를 길게 누른다. 키보드의 1과 2는 스파출라와 투입 도구를 전환한다.
3. **Mix analysis**에서 예상 색과 중량 비율을 확인한다. 코드 형식을 고르고 복사 버튼을 누른다.
4. **Render engine**으로 같은 표면을 WebGL과 Canvas 2D에서 살펴본다. **Render lab**에는 두 색상 알고리즘의 결과가 함께 표시된다. 샘플을 다시 불러오려면 **Studio guide → Load sample palette**를 선택한다.

컬러피커와 HEX 입력 오른쪽의 + 버튼은 현재 색을 이 브라우저에 저장한다. 새로고침하면 물감장은 초기 샘플로 돌아온다.

## 재현과 검증

```sh
npm run lint
npm test
npm run build
npx playwright install chromium
npm run test:e2e
npm run compare
```

Linux에서 브라우저 시스템 라이브러리도 필요하면 Playwright의 `install --with-deps chromium`을 사용할 수 있다. 이미 설치된 Chromium을 사용하려면 `PAINT_CHROMIUM=/usr/bin/chromium`을 환경 변수로 지정한다. E2E는 빌드된 앱을 4173에서 서빙하며, 비교 스크립트는 4174에서 격리된 실험을 실행하고 `docs/evidence/wet-paint/after/profile`의 캡처와 측정값을 갱신한다.

같은 색과 중량으로 투입 직후, 안정 후, 두 색이 닿은 순간, 스파출라로 한 번과 일곱 번 섞은 결과를 비교할 수 있다. [WebGL 전후 비교](docs/evidence/wet-paint/comparison.jpg) · [Canvas 2D 전후 비교](docs/evidence/wet-paint/canvas-comparison.jpg) · [실험 조건과 원본](docs/graphics-comparison.md#매니큐어-광택과-불투명-페인트)

## 프로젝트 안내

| 살펴볼 내용 | 자료 |
|---|---|
| 목적과 기능 범위 | [PROJECT.md](PROJECT.md) |
| 엔진 비교, 측정 조건, 동일 경로 캡처 | [그래픽 실험](docs/graphics-comparison.md) |
| 감산 혼합, 한·영 이름, 라이선스 | [색상 모델](docs/color-mixing.md) |
| AWS Amplify Basic, GitHub 연동, 비용·복구 | [클라우드 설계](docs/cloud-architecture.md) |
| 실제 요청·개선·검증 기록 | [개발 일지](docs/development-log.md) |
| 다음 담당자의 시작점 | [HANDOFF.md](HANDOFF.md) · [AGENTS.md](AGENTS.md) |

이 프로젝트는 사용자의 요구사항에 따라 **OpenAI Codex(GPT-6)를 사용한 바이브 코딩**으로 개발했다. 구현·실험·문서화에는 Codex를 사용했다. Antigravity 교차 리뷰는 다음 개발 단계에 남아 있다.
