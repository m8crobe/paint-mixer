# 색상명 검색 · v1.2.0

색상환과 직접 입력, 저장한 색과 최근 사용색, Color picker, 전체 배합 예상색과 Mix all 결과에 [같은 검색기](../src/colorNames.ts)를 적용한다. 선택색·채취색·예상색 아래의 **유사 색상**을 펼치면 가까운 세 색의 견본, 영어 이름, HEX를 볼 수 있다. 이름을 붙일 때에도 입력한 HEX와 안료별 중량은 유지된다.

![유사 색상을 펼친 화면](evidence/color-names.png)

## 데이터와 저작권

[meodai/color-names 전체 CSV](https://github.com/meodai/color-names/blob/3fbb7b5f5d2a7eaf97b76f2404711281445298d9/src/colornames.csv)를 사용한다. David Aerne의 [MIT 라이선스](https://github.com/meodai/color-names/blob/3fbb7b5f5d2a7eaf97b76f2404711281445298d9/LICENSE)와 출처를 [배포용 고지](../public/third-party-notices.txt)에 포함했다.

- 원본 32,004행에서 HEX 중복과 유니코드 정규화·공백 제거·소문자 변환 후 영어 이름 중복은 각각 0건이었다.
- 욕설과 성적인 표현 등으로 읽힐 수 있는 후보를 키워드로 추려 문맥을 검토했다. 12개를 HEX 기준으로 제외하고 원래 표기 그대로 31,992개를 저장했다. 다른 언어권의 맥락이나 중의적 표현을 모두 판별한 것은 아니다.
- 기존 39개 표본과 일치한 HEX 7개에는 작업실 이름을 우선했다. 예를 들어 `#00FF00`은 Lime으로 표시한다. 최종 검색 대상은 **서로 다른 HEX 32,024개**다. 한 목록 안에서 같은 이름은 대소문자와 관계없이 한 번만 표시한다.
- 기존 한·일 표기는 유지한다. 검증된 번역이 없는 새 이름은 영어 원문으로 표시한다. 색상명은 안료의 상표나 실물 표준색 일치를 보증하지 않는다.

## 검색과 부하 관리

1. 입력한 HEX가 표에 있으면 해당 행을 대표색으로 고정한다.
2. 선형 sRGB에서 미리 계산한 Oklab 좌표의 거리로 128개 후보를 고른다.
3. [CIEDE2000](https://hajim.rochester.edu/ece/sites/gsharma/ciede2000/) 색차가 작은 순서로 정렬한다. D65 기준 CIELAB을 사용하고 세 가중 인자를 1로 둔다. 가장 가까운 대표색을 정한 뒤 이름이 다른 후속 후보 세 개를 표시한다. 서로 다른 입력에 같은 대표색이 나올 수 있다.

[정적 파일](../public/color-names-3fbb7b5.txt)은 638,794바이트이며 gzip -9로 약 285 KiB다. 첫 화면이 열린 뒤 같은 사이트에서 한 번 읽는다. 좌표 변환 도중 주기적으로 브라우저에 제어권을 돌려준다. 준비 중이거나 파일이 누락·손상되면 39색 Oklab 검색을 사용하고 유사색 목록은 숨긴다. 단일 HTML 빌드에는 표를 내장한다. 안료장 시뮬레이션과 검색은 분리되어 있고 최근 512개 HEX 결과를 메모리에 보관한다.

## 이전 버전과 비교

| 입력 | v1.1.0 | v1.2.0 대표색 | 유사 색상 순서 |
|---|---|---|---|
| `#E1DBA0` | Naples yellow | Russet Green | Liminality · Bamboo Mat · Crystal Yellow |
| `#E2DAA1` | Naples yellow | Russet Green | Crystal Yellow · Bamboo Mat · Green Charm |
| `#1C1B4E` | Navy | Tetsu-Kon Blue | Fly-by-Night · Silent Orbit · Spacescape |

두 연노랑은 모두 `#E3D9A0`에 가깝다. 색상 이름과 검색 후보가 달라져도 시작 샘플의 배합 결과는 `#1C1B4E`로 동일하다.

## 비용과 정확도 비교

[공식 REST API](https://github.com/meodai/color-name-api)는 대량의 색상표를 미리 받지 않아도 된다. 개발 환경에서 서로 다른 12색을 한 번씩 요청했을 때 HTTPS 응답 시간 중앙값은 560 ms였다. Chromium 환경에서 API 인증서 검증이 실패해 이 네트워크 측정은 인증서를 검증한 curl로 수행했다. 네트워크 지연이 포함된 값이며 서버 계산 시간이나 모든 사용자 환경을 대표하지 않는다. 색상환을 움직일 때 요청이 늘어나는 점과 오프라인 지원을 고려해 운영 중에는 API를 호출하지 않는다.

배포용 색상표를 대상으로 Node.js 22에서 [비교 스크립트](../scripts/compare-color-names.ts)를 실행했다. 고정 12색과 결정적으로 생성한 200색을 조회하고 CIEDE2000 전체 검색을 기준으로 결과를 비교했다.

| 방식 | 평균 시간/조회 | 1순위 일치 | 상위 4개 순서 일치 |
|---|---:|---:|---:|
| CIEDE2000 전체 검색 | 17.181 ms | 212 | 212 |
| Oklab 전체 검색 | 0.590 ms | 138 | 12 |
| Oklab 128개 후보 후 CIEDE2000 | 0.472 ms | 212 | 212 |
| 같은 입력 재조회 | 0.0012 ms | 212 | 212 |

단일 실행에서 데이터 읽기와 초기 좌표 변환은 제외했다. 방식별 자료 구조가 다르므로 계산식 자체의 속도 차이만을 나타내지는 않는다. 128개 후보 밖에 더 가까운 색이 있을 수 있다. 일치 건수는 표본에 대한 알고리즘 비교이며 사람의 색 지각을 평가한 결과가 아니다.

## 재현

의존성 설치 후 `npx tsx scripts/compare-color-names.ts`로 비교한다. 일반 빌드는 저장소에 포함된 표를 사용한다. 데이터 재생성이 필요한 경우에만 위 링크의 해당 커밋에서 원본 CSV를 받아 `node scripts/import-color-names.mjs colornames.csv`를 실행한다. [가져오기 스크립트](../scripts/import-color-names.mjs)는 원본 SHA-256과 중복, 행 형식과 개수를 확인한다.

[색차 기준값과 검색 테스트](../tests/colorNames.test.ts) · [화면과 네트워크 오류 테스트](../tests/names.spec.ts) · [안료 혼합](color-mixing.md)
