# 닭장수후라이드 창업 안내

[GitHub](https://github.com/Rusty951/dakjangsu-franchise-landing)의 `main`이 기준입니다. 두 Mac 모두 `~/Documents/Projects/web-projects/dakjangsu-franchise-landing`에서 작업합니다.

2026-10-05 Studio의 독립 이력, 로컬 설정과 stash 2개를 `~/Documents/Projects/dakjangsu-franchise-landing-preserved-legacy-20261005`에 보존한 기록이 있습니다. 배포나 자동 병합에 사용하지 않습니다.

## 화면

`/`는 [지원 안내 6장면](docs/context/brief.md), 고객 리뷰, 점주 후기와 영상 4개, FAQ, 지원 조건과 창업 상담으로 이어집니다. 매장 공간 소개는 제외했습니다. 승인 문구와 조건은 [현재 기준](docs/context/brief.md#지원-조건)을 따릅니다.

[검토 사이트](https://dakjangsu-client-sample.vercel.app/)와 운영 사이트는 같은 화면을 사용합니다. `?concept=`로 예전 시안을 전환하지 않습니다. 2026-11-26 제거한 기본, popart, street와 character 시안은 `818670a`에 남아 있습니다.

## 실행과 검증

프로젝트 루트에서 실행합니다. Node.js 요구사항은 루트 `package.json`의 `>=20.19.0`입니다.

```sh
npm ci
npm --prefix src/frontend ci
npm --prefix src/frontend run dev
npm run lint
npm test
VITE_REVIEW_ONLY=true npm run build
```

`npm test`는 외부 발송 없이 검사합니다. 실제 메일 도착이나 운영 추적은 별도 요청이 있을 때만 확인합니다.

## 코드와 운영 자료

React UI와 현재 GA/Meta 브라우저 추적, Resend 상담 API는 이 저장소의 코드입니다. 유입 경로 분류와 광고 플랫폼 이벤트 전송은 구분합니다. 문의 필드와 환경 변수 계약은 [API 계약](docs/backend/api-contract.md), 혜택 조건과 화면 기준은 [현재 프로젝트 기준](docs/context/brief.md)을 따릅니다.

`.env.local`, Vercel 연결 설정과 실제 문의 데이터는 로컬·운영 자료로 관리하며 Git에 올리지 않습니다. 환경 변수 이름과 필요한 설정만 문서에 두고 값은 기록하지 않습니다. 원본 브랜드 가이드와 자산의 출처·권리는 유지합니다.

## 배포

Vercel Root Directory는 저장소 루트, build command는 `npm run vercel-build`, output은 `src/frontend/dist`입니다. Git push 자동 배포는 꺼져 있으며 배포는 명시적 요청에 따라 CLI로 실행합니다.

공식 사이트 `dakjangsu-franchise.com`과 검토 사이트는 모두 닭장수 Vercel 계정(`dakjangsu-s-projects`)에서 배포합니다. 2026-11-26 기준 이 계정은 맥 스튜디오 Vercel CLI에 로그인돼 있고, 맥북 CLI는 개인 계정(`rusty951s-projects`)이라 배포하지 않습니다.

배포는 `/tmp`에 새로 clone한 뒤 아래처럼 link하고, link가 만드는 `.env.local`을 지운 다음 실행합니다. 끝나면 임시 폴더를 지웁니다.

| 대상 | 프로젝트 | 배포 명령 |
| --- | --- | --- |
| 공식 사이트 | `dakjangsu-franchise-landing-main-final` | `vercel deploy --prod` |
| 검토 사이트 | `dakjangsu-client-sample` | `vercel deploy --prod --build-env VITE_REVIEW_ONLY=true --env VITE_REVIEW_ONLY=true` |

link는 `vercel link --yes --project <프로젝트> --scope dakjangsu-s-projects`로 합니다.\
맥 스튜디오 저장소의 `.vercel`은 검토 사이트 프로젝트에 연결돼 있습니다.

운영 배포는 `VITE_REVIEW_ONLY`를 넣지 않고, `RESEND_API_KEY`, `LEAD_TO_EMAIL`, `LEAD_FROM_EMAIL`, `VITE_GA_MEASUREMENT_ID`, `VITE_META_PIXEL_ID`가 그 프로젝트에 있는지 먼저 확인합니다. 실제 전송까지 승인받은 경우에만 테스트 상담 1건으로 메일 수신과 `Lead` 이벤트를 확인합니다.

검토 사이트는 빌드와 함수 실행 환경 모두 `VITE_REVIEW_ONLY=true`를 유지합니다. 검토 모드에서는 검색 색인을 막고 분석 스크립트와 실제 상담 전송을 비활성화합니다.

[소스 위치](docs/context/source-map.md)에서 화면과 API를 찾고, [검수 기준](docs/review/checklist.md)으로 확인합니다.

전화 1588-2287, 카카오톡 https://pf.kakao.com/_IzdXX/chat, 페이스북 https://www.facebook.com/juwanfood

## 복구와 보존

코드 문제는 현재 `main`의 원인 커밋을 확인하고 수정 또는 revert 커밋으로 복구합니다. 이전 원본과 stash는 위 보존 경로에서 유지하며 복구를 이유로 현재 리브랜딩 소스에 다시 적용하지 않습니다. 배포 복구는 실제 배포 대상과 직전 성공 배포를 확인해 별도로 진행하고, 샘플의 빌드·함수 검토 모드를 다시 확인합니다.
