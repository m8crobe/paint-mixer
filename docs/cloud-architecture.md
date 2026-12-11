# 과거 검토 · AWS Amplify 설계와 비용

## v1.0.0 결정

GitHub Pages에서 Vite 빌드 결과만 제공하기로 했습니다. 그래픽·배합 계산과 색 표본 조회는 방문자의 브라우저에서 실행되므로 CDN 정적 호스팅으로 운영할 수 있습니다. GitHub 기본 도메인과 무료 호스팅을 쓰고, 수동 릴리즈 배포와 복구 이력은 GitHub Actions로 관리합니다. 아래는 2026년 12월에 비교한 Amplify 설계의 기록입니다. [현재 배포 절차](../HANDOFF.md#릴리즈와-배포)

## 당시 검토한 운영안

2026-12-08 KST에 AWS 공식 가격표와 사용자 가이드를 열어 확인했다. 대상은 **AWS Amplify Gen 3 Basic에 정적 Vite 앱 하나를 Git으로 연결하는 설계**다. Gen 3와 기존 Amplify Hosting은 설정 형식과 요금 체계가 다르므로 콘솔에서 제품을 확인한 뒤 적용한다. 이번 단계의 산출물은 로컬 빌드와 설계 문서이며 AWS 계정의 자격·리전 가용성·청구액은 실측하지 않았다. [제품 비교](https://docs.aws.amazon.com/amplify/latest/userguide/amplify-gen3-vs-amplify-hosting.html) · [Amplify 요금](https://aws.amazon.com/amplify/pricing/)

## 서비스 경계

```text
비공개 GitHub main → Amplify 빌드 → dist 정적 파일 → CDN → 방문자 브라우저
                                                        ├─ 물감장, 셰이더, 색 혼합 계산
                                                        ├─ 한·영 색 표본 조회
                                                        └─ 사용자 스와치 localStorage
```

| 영역 | 선택과 이유 |
|---|---|
| 프런트엔드 | HTML·JS·CSS·로컬 폰트를 CDN에서 전달한다. 스트로크별 네트워크 왕복이 없고 방문자 인증도 필요 없다. |
| 색 DB와 계산 API | 자체 색 표본과 결정적 계산을 번들에 포함한다. API 게이트웨이, Lambda, 관리형 DB는 이 규모의 조회 지연과 운영 항목을 늘린다. |
| 레시피 저장과 공유 | 현재는 사용자 색만 기기에 보존한다. 후속안은 버전·HEX·0.1 g 단위 중량을 JSON으로 저장하고 URL fragment로 전달하는 방식이다. import 시 색 수·길이·수치 범위를 제한한다. 서버에 올리지 않아도 동일 비율을 재현할 수 있다. 스트로크 형태 재현에는 별도 경로 기록이 필요하다. |
| 클라우드 활용 | 변경된 버전의 빌드·전달, 배포 이력과 롤백, CDN 상태 확인에 집중한다. 향후 다중 기기 동기화가 필요해질 때만 저장 서비스 비용을 다시 검토한다. |

## GitHub와 배포 흐름

Amplify 운영안에서는 저장소를 연결한 뒤 main에서 production을 빌드하고 preview는 월간 예산에 맞춰 제한하는 방식을 검토했다. 루트는 저장소 최상단, Node는 22.x, 설치 `npm ci`, 검증 `npm run lint && npm test`, 빌드 `npm run build`, 출력은 `dist`다. 브라우저 E2E는 Chromium을 사용할 수 있는 CI에서 머지 전에 실행한다. 개발 중에는 로컬에서 동일 명령을 실행했다. 자동 배포와 GitHub Actions 워크플로는 활성화하지 않았다. [연속 배포](https://docs.aws.amazon.com/amplify/latest/userguide/continuous-deployment.html) · [빌드 설정](https://docs.aws.amazon.com/amplify/latest/userguide/build-settings.html)

## 비용과 한도

Basic의 Amplify 고정 요금은 월 USD 0이다. 계정 단위 월 제공량은 빌드 포함 5 vCPU-hours, 400 GB-hours, 데이터 전송 100 GB, CDN 요청 100만 건이다. 앱은 최대 25개, 각 앱의 환경은 최대 2개다. Basic은 한도 초과 과금 옵션을 제공하지 않는다. 컴퓨트 소진 시 새 빌드가 차단되며 CDN 전송·요청량 소진 시 다음 주기까지 콘텐츠 전달이 중단될 수 있다. 방문자가 적어도 잦은 빌드가 먼저 한도에 닿을 수 있다. [계획별 한도와 초과 동작](https://docs.aws.amazon.com/amplify/latest/userguide/pricing.html)

예를 들어 방문당 CDN 전송량을 0.25 MB, 요청을 8개로 **가정**하면 월 1만 방문은 약 2.5 GB와 8만 요청이다. 브라우저 캐시, 압축, 재방문율, 계정 내 다른 앱 사용량에 따라 달라진다. 기본 도메인을 쓰고 유료 플랜·별도 저장소·도메인 구매를 추가하지 않는 전제다. CloudWatch Logs의 수집·보관·조회는 별도 청구될 수 있어 액세스 로그 샘플링과 보관 기간을 배포 전에 확인한다. 계정 전체의 월 0원은 별도 서비스 사용량까지 확인해야 한다. [요금 세부 사항](https://docs.aws.amazon.com/amplify/latest/userguide/pricing.html)

## 비활성화와 복구

| 상황 | 영향과 운영 조치 |
|---|---|
| 정적 사이트에 방문자가 없음 | 공식 7일 비활성 규정의 대상은 Basic **백엔드**다. 이 설계는 정적 파일만 제공한다. 계정 상태와 CDN 한도는 별도로 확인한다. |
| 향후 추가한 백엔드가 5분간 유휴 | 다음 요청으로 수초 내 기동하며 유휴 동안 BCU 시간이 계량되지 않는다. |
| Basic 백엔드 전 브랜치가 7일간 미사용 | 백엔드가 일시정지되어 데이터를 유지하고 요청 처리를 멈춘다. 운영자가 `aws amplifygen3 backend resume --app <앱이름>`을 실행하고 READY 상태를 확인한다. BCU 소진이면 월간 초기화를 먼저 기다린다. |
| AWS 신규 무료 **계정 플랜** 종료 | 계정 개설 후 6개월 도달 또는 크레딧 소진 중 빠른 시점에 계정 접근이 중단될 수 있다. 90일 보존 기간에 유료 계정 플랜으로 업그레이드해 접근을 복구할 수 있다. 이후 영구 삭제될 수 있어 소스는 GitHub에 독립 보존한다. 유료 전환은 사용자 결정이다. |

[백엔드 유휴·재개](https://docs.aws.amazon.com/amplify/latest/userguide/backend-capacity.html) · [AWS 계정 플랜](https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/free-tier-plans.html) · [AWS Free Tier FAQ](https://aws.amazon.com/free/free-tier-faqs/)

## 오류와 운영 상태

배포 실패는 빌드 로그의 설치·타입 검사·번들 단계와 커밋을 대조한다. 게시 후 요청 오류·지연·계정 사용량을 확인하고, 정상 배포 이력이 있으면 이전 안정 버전으로 트래픽을 롤백한다. 프런트엔드의 WebGL 폴백과 localStorage·클립보드 오류는 브라우저에서 처리한다. CDN 지표만으로 클라이언트 스크립트 예외를 발견할 수 없으므로 주요 흐름은 Playwright로 재현한다. 이번 구현에는 원격 사용자 행동 수집기가 없다. [모니터링](https://docs.aws.amazon.com/amplify/latest/userguide/monitoring-overview.html) · [롤백](https://docs.aws.amazon.com/amplify/latest/userguide/instant-rollback.html)
