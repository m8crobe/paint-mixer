# Paint Mixer 운영과 인수인계

## v1.2.1 릴리즈

`perf/interactive-paint`의 `e632163`에서 [표면 계산](src/graphics/geometry.ts)과 [변경 영역 추적](src/graphics/field.ts)을 개선했습니다. 표면 캐시의 행별 범위는 다음 그리기 때 재사용됩니다. 필터 반경이나 시선 투영 범위를 바꾸면 변경 영역의 여유 폭과 부분·전체 갱신 일치 여부를 함께 확인합니다. [비교 화면과 재현 절차](docs/graphics-comparison.md)

## v1.2.0 릴리즈

색상 검색은 `feature/expanded-color-names`의 `7b11d74`에서 추가했습니다. [색상표와 비교 실험](docs/color-names.md)에 갱신 절차가 있습니다. 데이터 갱신 시 출처와 라이선스, 제외 대상, 버전이 붙은 파일 경로, 행 수와 오프라인 HTML을 함께 확인합니다. [색상 검색 시나리오](tests/names.spec.ts)는 실제 배포 경로와 파일 요청 실패를 모두 검사합니다.

## v1.1.0 릴리즈

[v1.1.0](https://github.com/m8crobe/paint-mixer/releases/tag/v1.1.0)은 `feature/localized-studio`의 `3d384c2`에서 검토를 마친 앱을 사용합니다. `829a936`에서 [도구와 다국어 UI](docs/interface.md)를 구현했습니다.

후속 커밋 `5692690`, `e2e0bd0`, `d9202e5`에서 [튜브 경로 처리](src/tube.ts)를 추가했습니다. 마우스를 누른 시간으로 투입량을 정하고 이동 거리로 분배합니다. [검증과 캡처](docs/interface.md#튜브-드래그-비교)

도구 전환 중에는 정량 투입값을 상위 컴포넌트에 유지합니다. 언어와 테마 변경으로 캔버스를 다시 만들지 않도록 주의합니다. 다음 검증 대상은 실제 iOS와 Android 기기의 터치, 글꼴, 코드 복사입니다.

## 로컬 검증

Node.js 22와 Chromium을 사용합니다. 기본 개발·오프라인 빌드는 루트 경로에서 동작하고 Pages 빌드는 `/paint-mixer/`를 사용합니다.

```sh
npm ci
npm run lint
npm test
npm run build -- --mode pages
npx playwright install chromium
PAINT_TEST_PAGES=1 npm run test:e2e
```

테스트는 프로젝트 경로에서 첫 화면을 열고 새로고침, 마우스·터치 투입, 혼합, 채취, 복사, WebGL 폴백을 확인합니다. 시스템 Chromium을 사용할 때는 `PAINT_CHROMIUM`에 실행 파일을 지정합니다. 인터페이스 화면은 Pages 빌드 후 `PAINT_TEST_PAGES=1 PAINT_UI_CAPTURE=1 npm run test:e2e -- interface.spec.ts`로 갱신하며, 별도 성능 실험은 `npm run compare`로 재현합니다.

오프라인 HTML ZIP을 만들려면 기본 `npm run build` 후 `python3 scripts/offline.py paint-mixer-offline.zip`을 실행합니다. ZIP에 HTML과 제3자 라이선스 고지가 들어 있습니다.

## 릴리즈와 배포

1. 기능과 수정은 작업 브랜치에서 진행하고, 검증한 변경을 기본 브랜치 `main`에 통합합니다.
2. 배포할 커밋의 `package.json`과 잠금 파일의 버전, `CHANGELOG.md`를 확인합니다. 커밋에 `vX.Y.Z` 태그를 만들고 해당 태그의 일반 GitHub Release를 게시합니다.
3. 공개 저장소의 **Settings → Pages → Build and deployment → Source**에서 **GitHub Actions**를 선택합니다.
4. 저장소 소유자가 **Actions → Deploy Paint Mixer release → Run workflow**에서 브랜치 `main`과 승인한 릴리즈 태그를 지정합니다. 푸시와 태그 생성으로는 배포가 시작되지 않습니다.
5. Actions에서 빌드, 배포와 **Verify the anonymous site**가 통과했는지 확인합니다. 최초 배포 후 **Settings → Pages → Enforce HTTPS**가 켜져 있는지 확인합니다. [서비스 주소](https://m8crobe.github.io/paint-mixer/)

워크플로는 태그의 안정 릴리즈 게시 여부, 기본 브랜치 이력에 포함된 커밋인지, 패키지 버전이 태그와 같은지 확인합니다. 빌드·테스트를 통과한 `dist`를 Pages에 전달합니다. 게시 후에는 로그인 세션 없이 사이트 주소로 Chromium 테스트를 반복합니다. 검증이 실패하면 Actions 로그에서 경로, 정적 파일 응답, 브라우저 오류를 확인합니다. [배포 워크플로](.github/workflows/pages.yml) · [GitHub Pages 설정](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)

### 이전 버전으로 복구

같은 수동 워크플로에서 이전에 정상 배포된 릴리즈 태그를 선택합니다. 해당 태그로 빌드와 테스트를 다시 실행한 뒤 Pages에 반영되고, 공개 주소에서 검증을 다시 수행합니다. v1.2.1 배포 후 문제가 생기면 `main`에서 태그 입력값으로 [v1.2.0](https://github.com/m8crobe/paint-mixer/releases/tag/v1.2.0)을 지정합니다. [이전 배포 검증 기록](https://github.com/m8crobe/paint-mixer/actions/runs/48929550782)

## 코드 위치

- [물감장과 조작](src/graphics/field.ts) · [투입 및 입력 이벤트](src/Surface.tsx)
- [WebGL 2](src/graphics/webgl.ts) · [Canvas 2D](src/graphics/canvas.ts) · [공통 면광원](src/graphics/studio.ts)
- [혼합](src/color.ts) · [색 이름](src/colorNames.ts) · [HEX·RGB와 저장 색](src/selection.ts) · [검증 시나리오](tests)
- [개발 일지](docs/development-log.md) · [모델과 사용 라이선스](docs/color-mixing.md)
