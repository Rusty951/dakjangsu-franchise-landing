# 닭장수후라이드 작업 지침

[현재 구성과 승인 문구](docs/context/brief.md)에서 요청한 구간을 읽고 [소스 위치](docs/context/source-map.md)로 이동합니다.\
공개 문구는 2026-11-09 승인본을 따릅니다. 적용 여부를 단정하거나 매출을 보장하지 않습니다.

- 화면은 [검수 기준](docs/review/checklist.md), 상담은 [API 계약](docs/backend/api-contract.md), 실행과 복구는 [README](README.md)를 따릅니다.
- 변경에 맞는 검사만 실행합니다. 오류를 고치면 실패한 입력과 정상 입력을 모두 확인합니다. 검수 이력은 현재 기준과 구분합니다.
- 비밀 값과 환경 파일은 커밋하지 않습니다. 실제 문의, 전화, 메시지와 배포는 각각 요청받았을 때만 실행합니다.
- 검토 사이트는 빌드와 함수 양쪽에 `VITE_REVIEW_ONLY=true`를 설정합니다. Git push로 배포하지 않습니다.
