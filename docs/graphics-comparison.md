# 렌더링과 검증

## 현재 버전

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

## 초기 프로토타입과 재질 실험

| 단계 | 확인한 변화 | 기록 |
| --- | --- | --- |
| Canvas 프로토타입 | 높이장 기반의 표면과 조작 가능한 스트로크 | [초기 화면](evidence/prototype-2d.png) · [측정](evidence/benchmark.json) |
| 아크릴 질감 | 덩어리의 실루엣과 칼날이 미는 압력 | [장면 비교](evidence/acrylic/comparison.png) |
| 액체와 접촉 | 투입 후 퍼지는 흐름과 여러 획의 색 띠 | [WebGL](evidence/liquid/webgl-comparison.jpg) · [Canvas](evidence/liquid/canvas-comparison.jpg) |
| 매니큐어 참고 광택 | 원색 몸체와 길게 휘는 반사 | [재질 비교](evidence/lacquer/comparison.jpg) |
| 불투명 물감과 습윤 반사 | 바닥에 붙는 접촉선, 격자에서 계산한 반사, 부분 갱신 | [WebGL](evidence/wet-paint/comparison.jpg) · [Canvas](evidence/wet-paint/canvas-comparison.jpg) |
| 현재 작업실 | 두 안료층, 광택, 국소 채취와 교반 | [UI 전후](evidence/color-studio/ui-comparison.jpg) · [모바일](evidence/color-studio/after/profile/mobile.png) |

젖은 표면을 도입한 당시 WebGL에서 변경 영역만 갱신하도록 조정하자 중앙값이 69.1 ms에서 16.8 ms로 줄었습니다. 각 실험은 당시 앱 버전에서 재현할 수 있습니다. 같은 포인터 경로로 서로 다른 버전을 비교할 때는 [개발 일지](development-log.md)의 커밋과 해당 시점의 테스트 스크립트를 사용합니다. [최적화 전 원본](evidence/wet-paint/unculled-benchmark.json) · [최적화 후 원본](evidence/wet-paint/after/profile/benchmark.json)
