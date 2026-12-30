# 상담 API

`POST /api/leads`는 [함수](../../src/frontend/api/leads.js)에서 검증한 상담을 Resend로 보냅니다.\
모든 응답은 `no-store`입니다. CRM이나 별도 기록 저장소는 연결하지 않습니다.

| 입력 | 조건 |
| --- | --- |
| `name`, `region` | 공백 정리 후 각각 두 글자 이상 |
| `phone` | 숫자 기준 9~11자리 |
| `privacyConsent` | 불리언 `true`만 허용 |
| `smsConsent` | 선택. 불리언 `true`만 동의로 기록하고 누락과 다른 값은 미동의 처리 |
| 선택 | `timeline`, `currentBusiness`, `preferredContactTime`, `message` |

문자열은 필드당 최대 1,000자입니다. 이번 방문의 UTM, Meta 광고 ID, 경로, 유입처, 사용자 에이전트와 제출 시각, 첫 방문의 `first_*` 항목은 함수의 `textFields`를 따릅니다. 두 방문 경로가 같으면 메일에 한 번만 표시합니다.

광고성 문자 동의는 상담 필수 동의와 분리한다. 접수 메일에 선택 결과와 서버 접수 시각을 남긴다. 전체 동의는 화면에서 두 항목을 함께 선택하거나 해제하며 서버는 개별 값만 사용한다. 동의 시 문안 버전과 만료 시각도 기록하며 접수 화면에서 처리 결과를 안내한다. 신규 양식은 `smsTermsVersion: 4`로 SMS-v4를 기록하고 SMS-v3와 같이 한국 시간 기준 1년 후 만료한다. 2월 29일의 다음 해 만료일은 2월 28일이다. 이전 SMS-v1과 SMS-v2는 30일을 유지하며 철회 시 즉시 중단한다. 문자 발송 기능은 없다. 발송 전 별도로 철회 여부와 유효 기간을 확인한다.

## 응답과 설정

- 검토 모드에서는 본문 처리와 발송 전에 POST를 403으로 거절합니다. OPTIONS는 204, 그 외 메서드는 405입니다.
- 운영에서는 인스턴스별로 같은 IP의 POST를 60초에 5회까지 허용합니다. 잘못된 입력도 횟수에 포함하며 초과 시 429입니다.
- JSON 객체, 필수값 또는 전화번호가 잘못되면 400입니다. 발송 성공은 200과 `{"ok":true,"message":"…"}`, 설정 오류는 500, 공급자 실패는 502입니다. 내부 오류 세부 정보는 응답에 싣지 않습니다.
- 발송에는 `RESEND_API_KEY`, `LEAD_TO_EMAIL`(쉼표로 구분), `LEAD_FROM_EMAIL`이 필요합니다. `LEAD_REPLY_TO_EMAIL`과 `LEAD_EMAIL_SUBJECT_PREFIX`는 선택 사항입니다. 값은 로컬 또는 운영 환경에서만 관리합니다.
- [검토 배포](../../README.md#배포)는 빌드와 함수 모두 `VITE_REVIEW_ONLY=true`입니다. 색인, 분석과 실제 접수를 막습니다. `npm test`는 [모의 요청](../../tests/lead-api.test.mjs)으로 검증합니다.
