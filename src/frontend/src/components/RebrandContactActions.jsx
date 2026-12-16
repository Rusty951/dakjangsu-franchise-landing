import { franchiseKakaoUrl, franchisePhoneHref, franchisePhoneNumber } from '../utils/rebrandContact';
import { trackEvent } from '../utils/tracking';

export const RebrandPhoneLink = ({ className = '', label = '창업 문의', section, callout = false }) => (
  <a className={`rebrand-phone-link ${className}`} href={franchisePhoneHref}
    aria-label={`${label} ${franchisePhoneNumber}, 전화 연결`}
    onClick={() => trackEvent('click_phone', { section })}>
    <span>{callout ? '창업 문의' : label}</span>
    <strong>{franchisePhoneNumber}</strong>
  </a>
);

export const RebrandKakaoTextLink = ({ section }) => (
  <a className="rebrand-kakao-text" href={franchiseKakaoUrl} target="_blank" rel="noopener noreferrer"
    aria-label="카카오톡으로 문의하기, 새 창"
    onClick={() => trackEvent('click_kakao', { section })}>
    카카오톡으로 문의하기
  </a>
);

export const RebrandConsultLink = () => (
  <a className="rebrand-header-consult" href="#lead-form" aria-label="창업 상담 신청, 신청서로 이동"
    onClick={() => trackEvent('click_consult_header', { section: 'rebrand_header' })}>
    <span className="rebrand-header-consult__long">창업 상담 신청</span>
    <span className="rebrand-header-consult__short" aria-hidden="true">상담 신청</span>
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h13M13 6l6 6-6 6" /></svg>
  </a>
);
