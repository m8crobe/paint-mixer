# Paint Mixer

Paint Mixer는 물감을 놓고 섞어 나만의 색을 만드는 브라우저 작업실입니다. 실제로 만지고 있는 위치의 색을 찍거나, 배합 전체를 균일하게 섞었을 때의 색을 확인할 수 있습니다.

**운영 사이트 · v1.1.0** [m8crobe.github.io/paint-mixer](https://m8crobe.github.io/paint-mixer/) · [배포 상태](https://github.com/m8crobe/paint-mixer/actions/workflows/pages.yml)

[v1.1.0 릴리즈](https://github.com/m8crobe/paint-mixer/releases/tag/v1.1.0) · [변경 전후와 모바일 화면](docs/interface.md)

![도구와 언어 선택 메뉴가 있는 Paint Mixer 작업실](docs/evidence/interface/after.png)

[초기 샘플 이미지 변화 이력](docs/graphics-comparison.md#초기-샘플의-변화)

## 주요 기능

- **Dropper**로 한 방울에 0.1 g씩 넣으면 이번에 넣은 양이 커서 옆에 표시됩니다. 누른 채 움직이면 물감이 [선을 따라 이어집니다](docs/interface.md#튜브-드래그-비교). **Paint**를 선택하면 0.1–100.0 g을 지정해 원하는 위치에 놓을 수 있습니다.
- 영어·한국어·일본어와 라이트·다크 모드를 지원합니다. 설정을 바꾸는 동안 팔레트가 유지됩니다.
- 새 물감은 표면에 한 층을 이룹니다. **Spatula**를 움직이면 닿은 자리부터 섞이고, **Mix all**은 남은 물감 전체를 섞습니다.
- 색상환과 채도·밝기 조절, HEX·RGB 입력으로 색을 고릅니다. 최근 투입색과 직접 저장한 색은 같은 브라우저에서 다시 쓸 수 있습니다.
- **Color picker**로 표면의 안료색을 찍고, **Mix recipe**에서 전체 배합의 예상색과 중량 비율을 확인합니다. 선택색·추출색·예상색의 코드를 복사할 수 있습니다.

## 개발 배경

색 선택부터 직접 혼합해 보는 과정까지 한 화면에서 탐색할 수 있는 포트폴리오 프로젝트입니다. 질감과 조작을 연결하기 위해 젖은 광택, 색층, 중량 보존을 단계별로 검증했습니다. [개발 일지](docs/development-log.md)

## 기술 스택과 구현

React, TypeScript, Vite로 만든 정적 웹 앱입니다. WebGL 2 셰이더가 두께와 법선에 따라 반사를 계산하며 Canvas 2D로도 같은 안료장을 그립니다. 물감의 위층과 아래층에 원 안료별 질량분율을 저장합니다. 중량 가중 Kubelka–Munk 근사로 배합을 계산하고, Oklab 거리로 자체 제작한 한·영 색 표본 중 가장 가까운 이름을 찾습니다. [그래픽 실험](docs/graphics-comparison.md) · [혼합 모델과 색 데이터](docs/color-mixing.md)

## 주요 기술적 결정

모든 계산과 화면 갱신은 브라우저에서 처리합니다. GitHub Pages와 GitHub Actions로 정적 빌드만 제공하면 기본 도메인과 HTTPS를 쓰면서 호스팅 비용을 월 0원으로 유지할 수 있습니다. 운영 배포는 준비된 릴리즈를 선택해 수동으로 실행합니다. [배포와 복구](HANDOFF.md) · [이전 AWS 검토](docs/cloud-architecture.md)

## 테스트 및 검증

v1.1.0은 Node.js 22에서 린트, 단위 테스트 28개, Chromium 시나리오 22개와 `/paint-mixer/` 경로의 프로덕션 빌드를 통과했습니다. 데스크톱 포인터, 모바일 뷰포트의 터치 입력, 두 렌더러, 투입·부분 혼합·전체 교반·추출·복사를 포함합니다. 언어와 테마 전환 전후의 혼합 결과도 비교했습니다. [브라우저 시나리오](tests) · [배포 상태](https://github.com/m8crobe/paint-mixer/actions/workflows/pages.yml)

로컬 실행에는 Node.js 22가 필요합니다.

```sh
npm ci
npm run dev
```

브라우저에서 `http://localhost:5173/`을 엽니다. Pages 경로의 빌드와 검증 명령은 운영 문서에 있습니다. [재현 절차](HANDOFF.md#로컬-검증)

## 바이브 코딩

프로젝트 개발자가 기능 범위, 시각 방향, 반복 개선 기준과 배포 방식을 정했습니다. OpenAI Codex를 활용해 요구사항을 코드로 구현하고, 브라우저 테스트와 결과 문서화를 반복했습니다. [개발 기록](docs/development-log.md)

## 한계와 향후 개선

색 결과는 디지털 근사입니다. 개별 안료의 실제 분광 특성을 쓰지 않아 흰색과 검정, 보색을 섞으면 실물보다 어두워질 수 있습니다. 세 겹 이상 쌓인 물감은 묻힌 층의 순서를 압축합니다. 실제 모바일 GPU의 입력 지연, iPhone Safari의 색상 복사, 많은 안료를 쌓았을 때의 메모리 사용은 후속 검증 대상입니다. 향후 수정은 작업 브랜치에서 검증한 후 다음 릴리즈에 반영합니다. [릴리즈 변경 내역](CHANGELOG.md) · [외부 라이브러리 고지](public/third-party-notices.txt)
