# 렌더링과 검증

## v1.2.1 · 반사광과 조작 성능

680 × 404 격자 해상도와 두 안료층을 유지했다. 얇은 물감이 접히는 곳에서 가느다란 반사가 끊겨 보였다. [공통 표면 계산](../src/graphics/geometry.ts)에서 광학적 높이에만 3 × 3 필터를 적용하고, 기울기가 빠르게 바뀌는 곳에서는 [면광원](../src/graphics/studio.ts)의 넓은 반사를 더 반영한다. 스포이드는 조명 효과를 적용하기 전의 안료를 읽는다.

| WebGL 2 | v1.2.0 | v1.2.1 |
| --- | --- | --- |
| 초기 26 g | ![기존 샘플](evidence/interaction/before/webgl-sample.png) | ![새 샘플](evidence/interaction/after/webgl-sample.png) |
| 스파출라 | ![기존 스파출라](evidence/interaction/before/webgl-stir.png) | ![새 스파출라](evidence/interaction/after/webgl-stir.png) |
| 튜브 추가 | ![기존 튜브](evidence/interaction/before/webgl-tube.png) | ![새 튜브](evidence/interaction/after/webgl-tube.png) |
| 전체 혼합 | ![기존 전체 혼합](evidence/interaction/before/webgl-uniform.png) | ![새 전체 혼합](evidence/interaction/after/webgl-uniform.png) |

<details>
<summary>Canvas 2D 동일 경로 비교</summary>

| 단계 | v1.2.0 | v1.2.1 |
| --- | --- | --- |
| 초기 26 g | ![기존 Canvas 샘플](evidence/interaction/before/canvas-sample.png) | ![새 Canvas 샘플](evidence/interaction/after/canvas-sample.png) |
| 스파출라 | ![기존 Canvas 스파출라](evidence/interaction/before/canvas-stir.png) | ![새 Canvas 스파출라](evidence/interaction/after/canvas-stir.png) |
| 튜브 추가 | ![기존 Canvas 튜브](evidence/interaction/before/canvas-tube.png) | ![새 Canvas 튜브](evidence/interaction/after/canvas-tube.png) |
| 전체 혼합 | ![기존 Canvas 전체 혼합](evidence/interaction/before/canvas-uniform.png) | ![새 Canvas 전체 혼합](evidence/interaction/after/canvas-uniform.png) |

</details>

### 동일 입력 처리 시간

Chromium 156, 소프트웨어 WebGL 2(SwiftShader)와 Canvas 2D에서 엔진 실행 순서를 바꾸며 두 번 측정했다. 첫 샘플을 안정시키고 스파출라를 48번 이동한 뒤 레드 1.2 g을 곡선으로 놓고 전체 혼합을 실행했다. 두 엔진은 기존 칼날의 변형 차이를 유지했다. 표본마다 입력 처리, 유동 한 단계, 그리기와 1픽셀 동기 읽기를 포함했다. 전체 혼합은 22단계 중 한 단계에 걸리는 시간이다.

| 렌더러와 동작 | 버전당 표본 | 중앙값 변화 (ms) | 95백분위 변화 (ms) |
| --- | ---: | ---: | ---: |
| WebGL · 정착 | 40 | 54.7 → 22.3 | 69.7 → 30.8 |
| WebGL · 스파출라 | 84 | 28.4 → 20.0 | 37.4 → 24.8 |
| WebGL · 튜브 | 64 | 11.7 → 8.8 | 30.5 → 13.3 |
| WebGL · 전체 혼합 | 44 | 59.2 → 22.7 | 70.9 → 32.7 |
| Canvas · 정착 | 40 | 60.5 → 38.8 | 68.2 → 41.6 |
| Canvas · 스파출라 | 84 | 56.7 → 40.0 | 70.5 → 46.0 |
| Canvas · 튜브 | 64 | 22.2 → 16.8 | 36.4 → 26.1 |
| Canvas · 전체 혼합 | 44 | 63.8 → 41.5 | 73.2 → 45.4 |

두 버전에서 마지막에 적분한 레드 8.2 g, 블루 7 g, 바이올렛 12 g은 안료별 오차가 0.000001 g 미만이었다. [초기 화면 측정](../tests/measure-pigment.mjs)에서 세 채널 모두 244 이상인 픽셀은 WebGL 1,331 → 1,021개, Canvas 1,332 → 1,022개였다. 광택이 넓게 퍼지면서 새하얗게 보이는 영역이 줄었다.

### 구현과 한계

- 물감이 움직일 수 있는 범위와 실제로 달라진 표면을 구분한다. 행별 변경점에 시선 투영과 그림자 여유를 더해 WebGL의 갱신 사각형을 좁히고 Canvas에서는 행별 구간만 그린다.
- 표면 기울기·반사 폭·접촉선 정보를 한 번 계산해 두 렌더러가 활용한다. Canvas의 색 변환은 미리 계산한 표를 보간한다. 칼날은 이동 방향에 맞춰 접촉 타원 근처만 처리한다.
- WebGL의 보조 텍스처는 약 4.2 MiB를 사용한다. 진단용 안료 배열은 필요할 때만 할당한다. 실제 GPU에서는 텍스처 전송 비용이 달라질 수 있다. Canvas에서 넓은 구역을 밀 때 여전히 33 ms를 넘는 경우가 있다. 표의 수치는 장치별 화면 주사율이나 사용자 입력 지연을 직접 나타내지 않는다.

### 재현

Node.js 22, 프로젝트 의존성과 Playwright Chromium이 필요하다. 아래 명령은 저장소 루트에서 임시 디렉터리를 만들어 과거 소스를 읽는다.

```sh
out=$(mktemp -d)
git archive v1.2.0 src | tar -xf - -C "$out"
node tests/interaction-profile.mjs "$out/before" "$out" 2
node tests/interaction-profile.mjs "$out/after" . 2
```

[기존 측정 원본](evidence/interaction/before/profile.json) · [개선 후 원본](evidence/interaction/after/profile.json) · [측정 코드](../tests/interaction-profile.mjs) · [경계와 캐시 회귀 테스트](../tests/geometry.test.ts)

## v1.0.0 당시의 렌더링 검증

두 엔진은 680 × 404 격자에 저장된 총높이와 노출층의 흡수계수를 사용합니다. WebGL 2는 변경 영역의 텍스처 데이터를 보내 셰이더에서 면광원과 법선을 계산합니다. Canvas 2D는 같은 표면 데이터를 CPU에서 그립니다. 혼합 모델은 공유하며 스파출라의 옆 방향 변형은 엔진별로 다릅니다. 브라우저 테스트에서 손으로 섞은 뒤 부분 갱신과 전체 재구성의 결과가 같은지 두 엔진 모두 확인했습니다.

| 엔진 | 120회 중앙값 | 95백분위 |
| --- | ---: | ---: |
| WebGL 2 · SwiftShader | 19.3 ms | 25.2 ms |
| Canvas 2D | 36.7 ms | 42.8 ms |

1440 × 960 Chromium 뷰포트에서 25 g의 안료에 짧은 경로를 적용했습니다. 한 표본은 물감 이동, 유동 1틱, 그리기와 1픽셀 동기 읽기를 포함합니다. 화면 주사율에 따른 프레임 시간이나 실제 모바일 GPU 결과는 별도로 측정해야 합니다. [측정 원본](evidence/color-studio/after/profile/benchmark.json) · [재현 코드](../tests/compare.mjs)

26 g 초기 샘플에서 세 채널이 모두 244 이상인 반사 픽셀은 WebGL에서 1,529개, Canvas에서 1,542개였습니다. 레드 10 g 위에 블루 2 g을 놓은 뒤에도 파란 면이 유지됐고, 첫 획이 지나간 위치부터 두 안료가 섞였습니다. [WebGL 픽셀 측정](evidence/color-studio/webgl-pixels.json) · [Canvas 픽셀 측정](evidence/color-studio/canvas-pixels.json) · [조작 단계](evidence/color-studio/interaction.jpg)

## 초기 샘플의 변화

각 단계의 앱에서 직접 촬영한 초기 장면입니다. 안료의 배치, 재질과 화면 구성도 버전별로 볼 수 있습니다.

![초기 Canvas부터 v1.0.0까지 초기 샘플 여섯 단계](evidence/sample-history.jpg)

- [초기 Canvas 원본](evidence/prototype-2d.png)
- [아크릴 재질 원본](evidence/acrylic/after/webgl-initial.png)
- [액체 흐름 원본](evidence/liquid/after/webgl-initial.png)
- [매니큐어 광택 원본](evidence/lacquer/after/webgl-sample.png)
- [불투명 물감의 습윤 반사 원본](evidence/wet-paint/after/webgl-sample.png)
- [v1.0.0 라이트 작업실 원본](evidence/color-studio/webgl-workspace.png)
- [v1.2.1 표면 반사 원본](evidence/interaction/after/webgl-sample.png)

## 초기 프로토타입과 재질 실험

| 단계 | 확인한 변화 | 기록 |
| --- | --- | --- |
| Canvas 프로토타입 | 높이장 기반의 표면과 조작 가능한 스트로크 | [초기 화면](evidence/prototype-2d.png) · [측정](evidence/benchmark.json) |
| 아크릴 질감 | 덩어리의 실루엣과 칼날이 미는 압력 | [장면 비교](evidence/acrylic/comparison.png) |
| 액체와 접촉 | 투입 후 퍼지는 흐름과 여러 획의 색 띠 | [WebGL](evidence/liquid/webgl-comparison.jpg) · [Canvas](evidence/liquid/canvas-comparison.jpg) |
| 매니큐어 참고 광택 | 원색 몸체와 길게 휘는 반사 | [재질 비교](evidence/lacquer/comparison.jpg) |
| 불투명 물감과 습윤 반사 | 바닥에 붙는 접촉선, 격자에서 계산한 반사, 부분 갱신 | [WebGL](evidence/wet-paint/comparison.jpg) · [Canvas](evidence/wet-paint/canvas-comparison.jpg) |
| v1.0.0 작업실 | 두 안료층, 광택, 국소 채취와 교반 | [UI 전후](evidence/color-studio/ui-comparison.jpg) · [모바일](evidence/color-studio/after/profile/mobile.png) |

젖은 표면을 도입한 당시 WebGL에서 변경 영역만 갱신하도록 조정하자 중앙값이 69.1 ms에서 16.8 ms로 줄었습니다. 각 실험은 당시 앱 버전에서 재현할 수 있습니다. 같은 포인터 경로로 서로 다른 버전을 비교할 때는 [개발 일지](development-log.md)의 커밋과 해당 시점의 테스트 스크립트를 사용합니다. [최적화 전 원본](evidence/wet-paint/unculled-benchmark.json) · [최적화 후 원본](evidence/wet-paint/after/profile/benchmark.json)
