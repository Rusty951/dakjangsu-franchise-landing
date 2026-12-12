# 소스 위치

- React 진입: `src/frontend/src/App.jsx`
- 리브랜딩 페이지: `src/frontend/src/components/RebrandLanding.jsx`
- 지원 이야기와 첫 화면은 모바일 `RebrandScrollStory.jsx`, `RebrandHeroOffer.jsx`와 데스크톱 `DesktopRebrandStory.jsx`, `DesktopRebrandHeroOffer.jsx`에서 관리합니다. 계산 예시는 `utils/supportExample.mjs`를 따릅니다.
- 첫 손동작: `JangsuHeroMotion.jsx`, `utils/heroGreeting.mjs`, `utils/heroGestureRenderer.js`
- 현재 화면에서 제외한 매장 시안은 `RebrandSpaces.jsx`에 보존합니다.
- 고객 리뷰와 시그니처 실사: `RebrandCustomerProof.jsx`, [리뷰 입력 근거](customer-reviews.md)
- 점주 후기와 인터뷰 재생: `RebrandOwnerReviews.jsx`
- FAQ: `RebrandClosing.jsx`
- 상담: `LeadCapture.jsx`, `RebrandContactActions.jsx`
- 하단 링크: `SiteFooter.jsx`
- 공유 카드: `src/frontend/scripts/share-card-v1.html`, `utils/rebrandShareMeta.mjs`
- 웹 자산: `src/frontend/public`
- 상담 API: `src/frontend/api/leads.js`, `api/leads.js`
- 브랜드 가이드 원본: `references/source-pdfs`

컴포넌트 이름만 적힌 경로는 `src/frontend/src/components` 기준입니다. 유틸리티 경로는 `src/frontend/src` 기준입니다.
