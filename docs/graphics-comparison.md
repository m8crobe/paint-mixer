# 그래픽 실험
## 매니큐어 광택과 불투명 페인트

직전 샘플은 세 색에 비슷한 흰 테가 둘러져 평평한 일러스트처럼 보였다. 개선한 표면에서는 넓은 액면에 원색이 드러나고, 빛을 향해 휜 가장자리에서 반사가 길어진다. 칼이 얇은 막을 만들면 같은 광원이 짧게 끊어져 비친다. 두 버전에 같은 7/7/12 g 배합과 포인터 경로를 적용했다. [이전 구현](https://github.com/m8crobe/paint-mixer/commit/b95d775) · [개선 구현](https://github.com/m8crobe/paint-mixer/commit/6a55b89)

![실제 브라우저에서 같은 장면을 나란히 촬영한 WebGL 비교](evidence/wet-paint/comparison.jpg)

- **촬영.** 초기 샘플, 레드 8 g 투입 32 ms 뒤, 정착 뒤, 블루 6 g을 눌러 부은 뒤, 같은 14 g 경계를 한 번과 일곱 번 가로지른 뒤를 캡처했다. 격자는 680 × 404, 브라우저는 1440 × 960, DPR 1이다. 두 버전을 각각 빌드하고 Playwright의 가상 시계로 투입 시간을 고정했다. 엔진별 스파출라 변형 방식이 달라 혼합 비교는 같은 엔진 안에서 읽는다. [Canvas 2D 비교](evidence/wet-paint/canvas-comparison.jpg) · [이전 원본](evidence/wet-paint/before) · [개선 원본](evidence/wet-paint/after)
- **재질.** 현재 두께와 8방향 높이 표본으로 기울기를 계산한다. 비스듬한 시선으로 액면을 찾아 윗면과 가장자리의 미세한 시차를 표현한다. 현재 법선의 반사 방향으로 면광원과 보조광의 휘도를 읽어 프레넬 반사를 적용한다. 얇은 막은 유한 두께 Kubelka–Munk 근사로 바탕색을 일부 통과시킨다. 붓기와 스파출라가 바꾸는 높이·안료장에 매번 같은 계산을 적용한다. [조명 모델](../src/graphics/studio.ts) · [WebGL](../src/graphics/webgl.ts) · [Canvas](../src/graphics/canvas.ts)
- **발색과 광택.** 붉은 8 g이 안정됐을 때 유채색 픽셀 중 선택 RGB와 채널별 차가 8 이하인 비율은 WebGL 61.3% → 51.9%, Canvas 61.3% → 51.9%였다. 몸체에 방향성 있는 명암이 생겨 선택값 근처의 면적은 줄었다. 스파출라 첫 획 뒤 WebGL 캡처에서 세 채널이 모두 244 이상인 부분은 21픽셀이었다. 사진과의 일치도는 측정하지 않았다. [이전 픽셀 측정](evidence/wet-paint/before/pixels.json) · [개선 픽셀 측정](evidence/wet-paint/after/pixels.json)

| 25 g 스트로크 120회씩 | 이전 중앙값 / p95 | 개선 중앙값 / p95 |
|---|---:|---:|
| Canvas 2D | 13.8 / 17.4 ms | 37.1 / 51.0 ms |
| WebGL 2 · SwiftShader | 22.8 / 43.2 ms | 16.8 / 29.4 ms |

각 표본에는 물감 이동, 활성 유동 1틱, 그리기, 동기 픽셀 읽기까지 포함된다. WebGL에서는 조명과 얇은 막 계산을 셰이더에 맡길 수 있어 기본 경로로 사용한다. Canvas 폴백은 광원 표와 변경 영역을 재사용한다. 소프트웨어 환경의 Canvas 경로는 이전 재질보다 느려서 저사양 기기에서의 입력 지연과 배터리 사용량을 우선 확인해야 한다. 실제 모바일 GPU의 입력 지연은 별도 측정이 필요하다. [기존 측정](evidence/lacquer/after/profile/benchmark.json) · [현재 측정](evidence/wet-paint/after/profile/benchmark.json) · [모바일 뷰포트](evidence/wet-paint/after/profile/mobile.png)

**재현 방법.** 두 빌드를 서로 다른 포트로 서빙한 뒤 아래 명령을 현재 체크아웃에서 실행한다. 첫 두 명령은 같은 단계의 PNG와 화면 픽셀 집계를 갱신하고, 마지막 명령은 별도 서버를 열어 성능을 측정한다.

```sh
node tests/lacquer-capture.mjs before http://127.0.0.1:4178
node tests/lacquer-capture.mjs after http://127.0.0.1:3000
npm run compare
```

## 매니큐어 레퍼런스

2026-12-11에 제공된 사진에서 넓은 원색 면, 오른쪽 위에서 휘어지는 흰 반사, 반대편의 얇은 반사와 둥근 접촉선을 기준으로 삼았다. 기준 빌드는 `777f8b5`, 재질 구현은 `f0cc213`이다. 비교표의 첫 행에는 각 버전의 시작 샘플이 있으며 나머지 세 행은 색·중량·입력 경로를 동일하게 맞췄다.

![이전 액체 모델과 매니큐어 재질의 동일 경로 WebGL 캡처](evidence/lacquer/comparison.jpg)

| 장면 | WebGL 2 | Canvas 2D |
|---|---|---|
| 초기 26 g 샘플 | [초기 화면](evidence/lacquer/after/webgl-sample.png) | [초기 화면](evidence/lacquer/after/canvas-sample.png) |
| 정량 투입한 레드 8 g | [단색](evidence/lacquer/after/webgl-drop.png) | [단색](evidence/lacquer/after/canvas-drop.png) |
| 스카이 블루를 1.9초간 눌러 6 g 추가 | [접촉](evidence/lacquer/after/webgl-contact.png) | [접촉](evidence/lacquer/after/canvas-contact.png) |
| 경계를 스파출라로 1회 통과 | [혼합](evidence/lacquer/after/webgl-stroke.png) | [혼합](evidence/lacquer/after/canvas-stroke.png) |

표면 기울기를 가로·세로·대각선의 높이 차로 추정한다. 반사 방향에 길쭉한 곡면 광원이 들어오는 구간에서만 흰색을 더하고, 나머지 면에는 안료 색에 비례하는 약한 명암을 적용한다. 얇은 접촉 그림자는 바닥의 가까운 두 점에서 계산한다. 칼이 물감을 옮기면 다음 프레임의 법선과 반사 위치가 함께 바뀐다. Canvas에서도 안료 반사율을 직접 역변환해 밝은 채널의 양자화 오차를 줄였다.

**발색 측정.** 프로덕션 앱을 Chromium에서 1440 × 960, DPR 1로 실행했다. 캔버스 라벨과 도구 영역을 제외하고 채널 최댓값과 최솟값의 차가 65를 넘는 픽셀을 유채색으로 집계했다. 레드 8 g 장면에서 이 중 입력 `#F20B21`과 세 채널 모두 8 이하로 차이 나는 비율은 WebGL 3.5% → 61.3%, Canvas 2D 47.4% → 61.3%였다. 밝은 반사와 얇은 가장자리에는 의도적으로 다른 색이 보인다. 이 비율은 브라우저 화면에서 선택 색을 얼마나 유지하는지 나타낸다. [기준 측정](evidence/lacquer/before/pixels.json) · [개선 후 측정](evidence/lacquer/after/pixels.json)

**처리 시간.** 각 엔진에서 짧은 스트로크, 흐름 1틱, 표시 및 1픽셀 동기 읽기를 120회 측정했다. SwiftShader에서 중앙값/95백분위는 Canvas 2D 13.8/17.4 ms, WebGL 22.8/43.2 ms였다. 이전 액체 버전에서 Canvas 중앙값은 8.5 ms였다. 새 Canvas 경로는 대각선 기울기와 픽셀별 반사율 역변환을 계산한다.

**재현.** 이전 매니큐어 재질은 `b95d775`를 빌드해 서빙한 뒤 현재 체크아웃의 `node tests/lacquer-capture.mjs after http://127.0.0.1:3000 lacquer`로 촬영할 수 있다. 이전 커밋을 따로 빌드해 서빙하고 첫 인수를 `before`로 지정하면 대조군을 재현할 수 있다. 자동화는 투입 후 정착, 총중량 14 g, 각 장면의 흰 반사와 단색 면의 발색을 확인한다. 선택 색은 별도 파일이나 이미지 없이 현재 높이장과 흡수계수에서 계산된다. [캡처·픽셀 측정 코드](../tests/lacquer-capture.mjs) · [현재 처리 시간](evidence/lacquer/after/profile/benchmark.json)

## 액체 페인트 실험

비교 기준은 아크릴 버전 `8bc82d3`과 액체 버전 `38432d4`다. 첨부 레퍼런스에서 바닥에 붙은 넓은 웅덩이, 굽은 가장자리에 맺히는 밝은 반사, 스파출라 끝에서 휘어지는 색 경계를 관찰했다. 아래 이미지는 모두 사용자가 조작하는 앱을 Chromium에서 촬영한 화면이다.

| 장면 | 개선 전 WebGL | 개선 후 WebGL | 관찰 |
|---|---|---|---|
| 처음 26 g | [화면](evidence/liquid/before/webgl-initial.png) | [화면](evidence/liquid/after/webgl-initial.png) | 세 안료를 짧게 옮겨 부은 형상이 정착한다. |
| 10 g 투입 직후 | [화면](evidence/liquid/before/webgl-fresh.png) | [화면](evidence/liquid/after/webgl-fresh.png) | 정량 버튼을 누르고 가상 시계로 32 ms를 진행했다. |
| 10 g 안정 후 | [화면](evidence/liquid/before/webgl-single.png) | [화면](evidence/liquid/after/webgl-single.png) | 낙하지점 주변으로 번지고 반사가 바깥쪽으로 이동한다. |
| 같은 자리에서 붓는 중 | [화면](evidence/liquid/before/webgl-pouring.png) | [화면](evidence/liquid/after/webgl-pouring.png) | 버튼을 누른 지 900 ms에 투입 흐름을 촬영했다. |
| 6 g 추가 후 | [화면](evidence/liquid/before/webgl-expansion.png) | [화면](evidence/liquid/after/webgl-expansion.png) | 가운데와 도포 면적이 함께 커진다. |
| 청색 9 g과 접촉 | [화면](evidence/liquid/before/webgl-contact.png) | [화면](evidence/liquid/after/webgl-contact.png) | 맞닿은 면을 따라 농도와 반사의 방향이 변한다. |
| 스파출라 1회 | [화면](evidence/liquid/before/webgl-first.png) | [화면](evidence/liquid/after/webgl-first.png) | 색 경계가 칼의 이동 경로를 따라 휘고, 중앙이 얇아진다. |
| 스파출라 7회 | [화면](evidence/liquid/before/webgl-repeated.png) | [화면](evidence/liquid/after/webgl-repeated.png) | 획이 겹친 중심에 혼합색이 늘고 바깥에는 원색이 남는다. |

같은 장면을 나란히 배치한 비교표와 Canvas 2D 원본도 보관했다. [WebGL 전후 비교](evidence/liquid/webgl-comparison.jpg) · [Canvas 2D 전후 비교](evidence/liquid/canvas-comparison.jpg) · [이전 원본](evidence/liquid/before) · [개선 원본](evidence/liquid/after)

### 표면, 움직임과 색

- **투입과 정착.** 투입량을 넓고 비대칭인 높이 분포에 정규화한다. 기존 높이와 새 양으로 충격을 가감한다. 활성 구간에서는 이웃 셀의 높이 차와 감쇠하는 수평 충격으로 매 틱 이동량을 구한다. 젖은 경계가 만나면 같은 셀을 통해 자연스럽게 이어진다. 새 입력이 없으면 26틱에 걸쳐 정착하며 화면 갱신도 멈춘다.
- **빛과 재질.** 중심과 가장자리의 기울기에서 법선을 얻고, 반사 방향에 비친 두 면광원과 부드러운 주변광을 계산한다. 바닥의 짧은 그림자와 얇은 가장자리의 명암이 도포 두께를 드러낸다. 밝은 반사의 위치는 현재 높이장에서 계산한다.
- **스파출라와 혼합.** 지나간 자리에는 얇은 막을 남긴다. 이동하는 액체는 부피와 세 채널의 흡수량을 함께 운반한다. WebGL 모드의 기울어진 칼끝은 색을 옆으로 감아 보내고, Canvas 모드에서는 곧은 밀기와 양옆으로의 퍼짐을 사용한다. 전체 배합색 계산과 한·영 이름 검색은 기존 모듈을 사용한다.
- **유지보수와 기기 대응.** 흐름과 투입은 두 엔진이 공유한다. Canvas 2D는 바뀐 영역을 CPU에서 다시 그리며 그림자 표본을 줄였다. WebGL 2는 변경된 높이·농도 텍스처를 업로드하고 프래그먼트 셰이더로 면광원을 평가한다. 두 경로 모두 부분 갱신을 전체 재구성 화면과 비교한다.

### 실험 재현

단계별 이미지는 1440 × 960, DPR 1에서 정규화한 같은 좌표와 경로를 사용한다. 붉은색 `#D62F3B` 10 g을 한 번에 놓고 같은 위치에서 1.9초간 누른 뒤 청색 `#008FCB`를 옆에 2.9초간 붓는다. 각 획은 네 구간, 구간당 포인터 이동 12회다. 흘러가는 동안의 프레임과 안정 후 프레임을 구분한다. 색·중량·경로·캡처 기준은 두 버전에 동일하다. [캡처 코드](../tests/liquid-capture.mjs)

이전 액체 실험을 그대로 재현하려면 `38432d4`의 비교 스크립트에서 실행한다. `before`는 기준 커밋을 별도 디렉터리에 풀어 빌드한 서버, `after`는 현재 빌드를 가리킨다. 두 스크립트 모두 증거 폴더를 갱신한다.

```sh
node tests/liquid-capture.mjs before http://127.0.0.1:4176
node tests/liquid-capture.mjs after http://127.0.0.1:3000
npm run compare -- before /path/to/baseline
npm run compare
```

### 처리 시간과 적용 범위

Linux Chromium 156.0.8078.79, ANGLE Vulkan SwiftShader, 680 × 404셀에서 측정했다.

| 엔진 | 이전 중앙값 | 이전 95백분위 | 액체 중앙값 | 액체 95백분위 |
|---|---:|---:|---:|---:|
| Canvas 2D | 4.0 ms | 8.8 ms | 8.5 ms | 10.5 ms |
| WebGL 2 | 25.3 ms | 55.7 ms | 25.7 ms | 49.1 ms |

부드러운 액면 반사와 칼끝의 접힘을 보려면 기본 WebGL 2를 권장한다. 이 소프트웨어 렌더링 환경에서 입력 처리 시간을 우선할 때는 Canvas 2D가 더 짧았다. 액체 계산이 추가되면서 Canvas 중앙값은 4.5 ms 늘었다. 실기기 GPU에서의 순위는 측정하지 않았다.

두 버전 모두 같은 좌표에 16 g과 9 g을 정량 투입한 뒤 짧은 스트로크로 측정했다. 엔진당 8회 워밍업과 40회 측정을 세 차례 반복했다. 값은 칼날 변형, 활성 상태의 흐름 1틱, 그리기, 1픽셀 동기 읽기를 포함한다. 브라우저 입력부터 디스플레이 표시까지의 지연과 실기기 FPS는 별도 측정이 필요하다. [이전 원시값](evidence/liquid/before/benchmark.json) · [개선 후 원시값](evidence/liquid/after/benchmark.json) · [측정 코드](../tests/compare.mjs)

## 최초 구현 비교 기록

아래 표와 수치는 최초 구현 당시 기록이다. 중간 아크릴 버전의 실험도 개발 일지에 보관했다. [개발 일지](development-log.md)

**표면 광택을 우선하는 기본 엔진은 WebGL 2, 소프트웨어 렌더링에서 짧은 입력 지연을 우선할 때는 Canvas 2D를 추천한다.**  두 엔진은 같은 초기 샘플과 중량을 사용한다. WebGL 초기화에 실패하거나 컨텍스트를 잃으면 현재 물감장을 유지한 채 Canvas 2D로 전환한다.

## 구현

680 × 404 격자의 셀마다 두께와 세 채널의 K/S 계수를 저장한다. 투입은 비대칭 윤곽과 골을 가진 높이 분포를 계산한 뒤 면적 적분이 투입 중량에 비례하도록 정규화한다. 붓는 위치에 이미 물감이 쌓여 있으면 새 물감이 퍼지는 폭도 커진다. 스파출라는 긴 포인터 이동을 최대 7셀 간격으로 나누고 브러시 안의 물감을 인접 네 셀에 분배한다. 잔류량과 이동량에 대해 질량과 흡수계수를 함께 누적해 경계에서 색이 섞인다. 정지 시에는 렌더 루프를 유지하지 않는다.

| 비교 기준 | Canvas 2D | WebGL 2 |
|---|---|---|
| 투입 효과 | CPU에서 바뀐 영역의 표면 광량을 계산한다. 투입 직후 테두리와 그림자가 뚜렷하다. | 같은 물감 방울에 셰이더의 연속적인 반사 하이라이트와 방향성 그림자가 생긴다. |
| 점성·광택 | 높이 차분 조명과 짧은 그림자. 얇게 편 물감에서 골이 선명하고 광택이 단순하다. | 법선, 반벡터 광택, 주변 8개 높이 표본으로 두께와 접촉 그림자를 표현한다. 돌출된 부분의 밝기 변화가 부드럽다. |
| 스파출라 조작 | 이동 방향으로 밀고 일부를 남긴다. 짧은 직선 획을 반복하기 쉽다. | 진행 방향에 수직인 전단 변위를 추가한다. 경계에 걸쳐 왕복하면 색 띠가 더 휘어진다. |
| 변형·마블링 | 색 경계가 늘어나고 곧은 흔적을 남긴다. 후속 획이 경계를 지날 때 지역 농도가 평균화된다. | 같은 경로에서 휘어진 띠와 접힘이 생긴다. 반복하면 지역 흡수계수의 분산이 줄어든다. |
| 측정 성능 | 작은 변경 영역만 다시 칠해 이 환경에서 중앙값 5.9 ms | 변경된 텍스처 영역을 전송하고 표면을 셰이딩한다. SwiftShader 중앙값 19.7 ms |
| 유지보수 | TypeScript와 ImageData만으로 디버깅 가능하다. 부분 갱신 시 그림자 범위까지 포함해야 한다. | GLSL 컴파일, 텍스처 수명, 컨텍스트 소실 대응이 추가된다. 공통 물감장을 재사용한다. |
| 모바일 | WebGL이 차단된 기기에서도 사용 가능하다. 내장 해상도를 고정해 DPR에 따른 계산량 증가를 제한한다. | WebGL 2가 필요하다. 터치 이벤트는 Chromium 에뮬레이션에서 검증했다. 실제 모바일 GPU·발열·배터리 측정은 후속 과제다. |

완전한 유체 해석은 속도장과 압력 반복 계산을 추가로 요구한다. 이번 범위에서는 사용자가 직접 제어하는 밀기·펴기와 질량 보존을 우선해 국소 전달을 선택했다. 이웃 간 농도 전달은 디지털 근사이며 건조, 중력 유동, 점도계로 측정한 재료 상수는 모델에 포함하지 않았다.

## 동일 조건의 캡처

각 엔진마다 앱을 다시 열고 26.0 g 샘플에서 시작했다. 1440 × 960 뷰포트, DPR 1, 동일한 정규화 좌표 6개, 구간당 포인터 이동 9회를 사용했다. 첫 프로토타입의 원본 소스는 커밋 `d540eb3`에 있다. [초기 2D 캡처](evidence/prototype-2d.png) · [비교 실행 코드](../tests/compare.mjs)

| Canvas 2D | WebGL 2 |
|---|---|
| ![직선 밀기 후의 물감장](evidence/canvas-stroke.png) | ![전단 변형 후의 물감장](evidence/webgl-stroke.png) |

## 측정 방법과 결과

Linux Chromium 156.0.8078.79, Playwright 1.65.2, ANGLE Vulkan SwiftShader에서 실행했다. 격자와 스트로크 좌표를 고정하고 엔진별 3회 실행했다. 실행마다 8회 워밍업 후 40회를 측정했다. 각 표본은 인접 셀 전달, 그리기, 1픽셀 동기 읽기 완료까지의 시간이다. 제어 화면·네트워크·입력 이벤트 대기 시간은 제외한다. 실제 화면 FPS 또는 하드웨어 GPU 성능으로 환산할 수 없다.

| 엔진 | 표본 수 | 중앙값 | 95백분위 |
|---|---:|---:|---:|
| Canvas 2D | 120 | 5.9 ms | 9.7 ms |
| WebGL 2 | 120 | 19.7 ms | 52.8 ms |

초기 전체 갱신 방식에서는 같은 실험의 Canvas 2D 중앙값이 48.1 ms였다. 변경 영역을 추적해 CPU 픽셀 계산과 텍스처 전송 면적을 줄였다. 부분 갱신의 결과는 양쪽 엔진에서 전체 재구성 결과와 스크린샷 바이트 단위로 일치했다. 최종 원시 측정값과 렌더 장치명은 JSON에 보존했다. [측정 원본](evidence/benchmark.json) · [회귀 테스트](../tests/studio.spec.ts) · [모바일 화면](evidence/mobile.png)

## 라이트 작업실과 레이어 혼합

같은 26 g 초기 배합을 1440 × 960 Chromium 뷰포트에서 촬영했다. 기존 젖은 표면 셰이딩에 총두께와 윗층의 흡수계수를 전달하고, 팔레트 바탕을 밝은 무채색으로 조정했다. 초기 캔버스에서 RGB 세 채널이 모두 244 이상인 반사 픽셀은 WebGL 1,529개, Canvas 2D 1,542개였다. 고립된 강한 반사, 원래 발색이 유지되는 넓은 면과 분리된 색 경계를 실제 캡처에서도 확인했다. [UI 전후](evidence/color-studio/ui-comparison.jpg) · [WebGL 측정](evidence/color-studio/webgl-pixels.json) · [Canvas 측정](evidence/color-studio/canvas-pixels.json)

레드 10 g 위에 블루 2 g을 지정한 좌표에 놓고 한 획을 그은 뒤 Mix all을 실행했다. 비교 스크립트와 브라우저 테스트는 Render lab에서 엔진을 선택한다. 실험 장면은 `PAINT_CAPTURE=1 npm run test:e2e`로 갱신한다. 예전 캡처를 그대로 재현하려면 당시 구현 커밋과 당시의 UI를 사용한다. [조작 단계](evidence/color-studio/interaction.jpg) · [두 엔진별 PNG](evidence/color-studio) · [성능 측정](evidence/color-studio/after/profile/benchmark.json)
