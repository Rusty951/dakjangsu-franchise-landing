import { useEffect, useRef, useState } from 'react';
import './LeadCapture.css';
import PrivacyPolicyDialog from './PrivacyPolicyDialog';
import { trackEvent } from '../utils/tracking';
import { getFirstTouchFields, getLandingAttribution } from '../utils/attribution';
import { assetPath } from '../assetPath';
import { RebrandKakaoTextLink, RebrandPhoneLink } from './RebrandContactActions';

const leadApiEndpoint = import.meta.env.VITE_LEAD_API_ENDPOINT || '/api/leads';

const initialFormData = {
  name: '',
  phone: '',
  region: '',
  timeline: '',
  currentBusiness: '',
  preferredContactTime: '',
  message: '',
  privacyConsent: false,
  smsConsent: false
};

const timelineOptions = [
  '상담 후 결정',
  '3개월 이내',
  '6개월 이내',
  '올해 안',
  '기존 매장 전환 검토'
];

const operationOptions = [
  '직접 운영 예정',
  '부부/가족 운영',
  '직원 운영 검토',
  '기존 매장 전환',
  '상담 후 결정'
];

const getTrackingFields = () => {
  if (typeof window === 'undefined') {
    return {
      submitted_at: new Date().toISOString()
    };
  }

  return {
    ...getLandingAttribution(),
    ...getFirstTouchFields(),
    user_agent: navigator.userAgent,
    submitted_at: new Date().toISOString()
  };
};

const normalizePhone = (phone) => phone.replace(/[^\d]/g, '');

const validateForm = (formData) => {
  const nextErrors = {};
  const phoneDigits = normalizePhone(formData.phone);

  if (formData.name.trim().length < 2) {
    nextErrors.name = '성함을 2자 이상 입력해 주세요.';
  }

  if (phoneDigits.length < 9 || phoneDigits.length > 11) {
    nextErrors.phone = '연락 가능한 번호를 입력해 주세요.';
  }

  if (formData.region.trim().length < 2) {
    nextErrors.region = '희망 지역을 입력해 주세요.';
  }

  if (!formData.privacyConsent) {
    nextErrors.privacyConsent = '상담 연락을 위해 동의가 필요합니다.';
  }

  return nextErrors;
};

const buildLeadPayload = (formData) => {
  const payload = {
    name: formData.name.trim(),
    phone: formData.phone.trim(),
    region: formData.region.trim(),
    privacyConsent: formData.privacyConsent,
    smsConsent: formData.smsConsent,
    smsTermsVersion: 3,
    ...getTrackingFields()
  };

  ['timeline', 'currentBusiness', 'preferredContactTime', 'message'].forEach((key) => {
    const value = formData[key].trim();
    if (value) {
      payload[key] = value;
    }
  });

  return payload;
};

const parseLeadResponse = (responseText) => {
  if (!responseText) {
    return {};
  }

  try {
    return JSON.parse(responseText);
  } catch {
    return {
      message: responseText
    };
  }
};

const LeadCapture = ({ onKakaoClick, rebrandCopy = false, hideKakao = false }) => {
  const sectionRef = useRef(null);
  const formRef = useRef(null);
  const previewOnly = import.meta.env.VITE_REVIEW_ONLY === 'true';
  const hasTrackedStartRef = useRef(false);
  const hasTrackedViewRef = useRef(false);
  const [isVisible, setIsVisible] = useState(false);
  const [formData, setFormData] = useState(initialFormData);
  const allConsentRef = useRef(null);
  const allConsented = formData.privacyConsent && formData.smsConsent;
  const [showSmsDetails, setShowSmsDetails] = useState(false);

  useEffect(() => {
    allConsentRef.current.indeterminate = formData.privacyConsent !== formData.smsConsent;
  }, [formData.privacyConsent, formData.smsConsent]);

  const [errors, setErrors] = useState({});
  const [status, setStatus] = useState('idle');
  const [statusMessage, setStatusMessage] = useState('');
  const [isPrivacyOpen, setIsPrivacyOpen] = useState(false);

  useEffect(() => {
    const section = sectionRef.current;

    if (!section || typeof window === 'undefined' || !('IntersectionObserver' in window)) {
      return undefined;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        setIsVisible(entry.isIntersecting);
        if (entry.isIntersecting && !hasTrackedViewRef.current) {
          hasTrackedViewRef.current = true;
          trackEvent('lead_form_view', { section: 'lead_capture_form' });
        }
      },
      { threshold: 0.26 }
    );

    observer.observe(section);

    return () => observer.disconnect();
  }, []);

  // Keep the historical section view separate from exposure of the first field.
  useEffect(() => {
    const field = formRef.current?.elements.namedItem('name');
    if (!field || !window.IntersectionObserver) return;

    const observer = new IntersectionObserver(([entry]) => {
      if (entry.intersectionRatio < 0.5 || document.hidden) return;
      observer.disconnect();
      document.removeEventListener('visibilitychange', observeField);
      trackEvent('lead_form_field_view', { section: 'lead_capture_form' });
    }, { threshold: 0.5 });

    function observeField() {
      observer.disconnect();
      if (!document.hidden) observer.observe(field);
    }
    observeField();
    document.addEventListener('visibilitychange', observeField);
    return () => {
      observer.disconnect();
      document.removeEventListener('visibilitychange', observeField);
    };
  }, []);

  const trackFormStart = () => {
    if (previewOnly || hasTrackedStartRef.current) {
      return;
    }

    hasTrackedStartRef.current = true;
    trackEvent('lead_form_start', { section: 'lead_capture_form' });
  };

  const handleFieldChange = (event) => {
    trackFormStart();

    const { checked, name, type, value } = event.target;
    setFormData((currentData) => ({
      ...currentData,
      [name]: type === 'checkbox' ? checked : value
    }));

    setErrors((currentErrors) => {
      if (!currentErrors[name]) {
        return currentErrors;
      }

      const nextErrors = { ...currentErrors };
      delete nextErrors[name];
      return nextErrors;
    });
  };

  const handleAllConsent = (event) => {
    trackFormStart();
    const { checked } = event.target;
    setFormData(current => ({ ...current, privacyConsent: checked, smsConsent: checked }));
    if (checked) setErrors(current => ({ ...current, privacyConsent: undefined }));
  };

  const handleKakaoClick = () => {
    trackEvent('click_kakao', { section: 'lead_capture_footer' });
    if (onKakaoClick) {
      onKakaoClick();
    }
  };

  const handlePrivacyOpen = () => {
    setIsPrivacyOpen(true);
    trackEvent('privacy_policy_open', { section: 'lead_capture_form' });
  };

  const handlePrivacyClose = () => {
    setIsPrivacyOpen(false);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const validationErrors = validateForm(formData);

    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      setStatus('error');
      setStatusMessage('필수 정보를 확인해 주세요.');
      const firstMissing = Object.keys(validationErrors)[0];
      const input = formRef.current?.elements.namedItem(firstMissing);
      input?.focus({ preventScroll: true });
      input?.scrollIntoView({ block: 'center', behavior: 'smooth' });
      trackEvent('lead_form_error', {
        reason: 'validation',
        fields: Object.keys(validationErrors)
      });
      return;
    }

    if (previewOnly) {
      setErrors({});
      setStatus('preview');
      setStatusMessage('입력 내용을 확인했습니다. 검토용 샘플이라 실제 상담 신청은 접수되지 않습니다.');
      return;
    }

    const payload = buildLeadPayload(formData);
    setStatus('submitting');
    setStatusMessage('');
    trackEvent('lead_form_submit', {
      section: 'lead_capture_form',
      region: payload.region,
      timeline: payload.timeline || ''
    });

    try {
      const response = await fetch(leadApiEndpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload)
      });
      const responseText = await response.text();
      const responseBody = parseLeadResponse(responseText);

      if (!response.ok) {
        throw new Error(responseBody.message || `Lead API failed with ${response.status}`);
      }

      setFormData(initialFormData);
      setShowSmsDetails(false);
      setErrors({});
      setStatus('success');
      setStatusMessage(
        responseBody.message || '문의가 접수되었습니다. 담당자가 희망 지역과 창업 조건을 확인한 뒤 연락드리겠습니다.'
      );
      trackEvent('submit_lead', { section: 'lead_capture_form' });
    } catch (error) {
      setStatus('error');
      setStatusMessage(rebrandCopy ? '접수 연결을 확인 중입니다. 잠시 후 다시 시도하거나 대표번호 1588-2287로 연락해 주세요.' : '문의 접수 연결을 확인 중입니다. 카카오톡 상담 또는 대표번호를 이용해 주세요.');
      trackEvent('lead_form_error', {
        reason: 'network_or_api',
        endpoint: leadApiEndpoint,
        message: error instanceof Error ? error.message : 'unknown_error'
      });
    }
  };

  return (
    <section
      ref={sectionRef}
      className={`lead-capture-section lead-capture-section--motion-ready${rebrandCopy ? ' lead-capture-section--compact-copy' : ''}${isVisible ? ' is-visible' : ''}`}
      id="lead-capture"
      aria-labelledby="lead-capture-title"
    >
      <div className="consultation-intro">
        <span className="consultation-label">{rebrandCopy ? '내 점포 지원 상담' : '닭장수 창업 상담'}</span>
        <h2 id="lead-capture-title">
          {rebrandCopy ? <><span>시작하고 싶은 동네를</span><span><em>알려주세요.</em></span></> : <><span>우리동네에서</span><span>닭장수 창업</span><span><em>가능할까요?</em></span></>}
        </h2>
        <p>
          {rebrandCopy ? (
            <>
              <span>점포가 없어도 상담할 수 있습니다.</span>
              <RebrandPhoneLink className="consultation-phone" label="창업 문의" section="rebrand_consultation" callout />
              <RebrandKakaoTextLink section="rebrand_consultation" />
            </>
          ) : (
            <>
              <span>상권분석부터 성장가능성까지 상담을 통해</span>
              <span>우리동네 조건을 함께 봅니다.</span>
            </>
          )}
        </p>
        {rebrandCopy && <div className="consultation-host consultation-host--compact">
          <img src={assetPath('/rebrand/poses/massive-portrait-v1/consultation-bust.png')} alt="" width="1122" height="1402" loading="lazy" />
        </div>}
        {!hideKakao && (
          <button className="consultation-kakao" onClick={handleKakaoClick}>
            카카오톡으로 우리동네 창업 확인하기
          </button>
        )}
      </div>

      <div className="consultation-form-wrap" id="lead-form" aria-label="닭장수 창업 상담 신청서">
        <form ref={formRef} className="consultation-form-card" onSubmit={handleSubmit} noValidate>
          <span className="consultation-note-clip" aria-hidden="true" />
          <div className="consultation-form-head">
            <span>상담 신청서</span>
            {!rebrandCopy && <strong>
              <span>희망 지역을</span>
              <span>먼저 남겨주세요</span>
            </strong>}
          </div>
          {previewOnly && <p className="consultation-preview-note">검토용 양식입니다. 입력 내용은 전송되지 않습니다.</p>}

          <div className="consultation-form-grid">
            <label className="consultation-field" htmlFor="lead-name">
              <span>성함 <em>필수</em></span>
              <input
                id="lead-name"
                name="name"
                required
                type="text"
                autoComplete="name"
                value={formData.name}
                onChange={handleFieldChange}
                aria-invalid={Boolean(errors.name)}
                aria-describedby={errors.name ? 'lead-name-error' : undefined}
              />
              {errors.name && (
                <small className="consultation-field-error" id="lead-name-error">
                  {errors.name}
                </small>
              )}
            </label>

            <label className="consultation-field" htmlFor="lead-phone">
              <span>연락처 <em>필수</em></span>
              <input
                id="lead-phone"
                name="phone"
                required
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                placeholder="010-0000-0000"
                value={formData.phone}
                onChange={handleFieldChange}
                aria-invalid={Boolean(errors.phone)}
                aria-describedby={errors.phone ? 'lead-phone-error' : undefined}
              />
              {errors.phone && (
                <small className="consultation-field-error" id="lead-phone-error">
                  {errors.phone}
                </small>
              )}
            </label>

            <label className="consultation-field consultation-field--wide" htmlFor="lead-region">
              <span>희망 지역 <em>필수</em></span>
              <input
                id="lead-region"
                name="region"
                required
                type="text"
                autoComplete="address-level2"
                placeholder="예: 천안, 성수동, 부산 해운대"
                value={formData.region}
                onChange={handleFieldChange}
                aria-invalid={Boolean(errors.region)}
                aria-describedby={errors.region ? 'lead-region-error' : undefined}
              />
              {errors.region && (
                <small className="consultation-field-error" id="lead-region-error">
                  {errors.region}
                </small>
              )}
            </label>

            <details className="consultation-optional">
              <summary>추가 정보 입력하기 (선택)</summary>
              <p>창업 시기, 운영 형태, 통화 가능 시간, 남기실 말</p>
              <div className="consultation-optional-fields">
                <label className="consultation-field" htmlFor="lead-timeline">
                  <span>창업 시기</span>
                  <select
                    id="lead-timeline"
                    name="timeline"
                    value={formData.timeline}
                    onChange={handleFieldChange}
                  >
                    <option value="">선택</option>
                    {timelineOptions.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="consultation-field" htmlFor="lead-current-business">
                  <span>운영 형태</span>
                  <select
                    id="lead-current-business"
                    name="currentBusiness"
                    value={formData.currentBusiness}
                    onChange={handleFieldChange}
                  >
                    <option value="">선택</option>
                    {operationOptions.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="consultation-field consultation-field--wide" htmlFor="lead-contact-time">
                  <span>통화 가능 시간</span>
                  <input
                    id="lead-contact-time"
                    name="preferredContactTime"
                    type="text"
                    placeholder="예: 평일 오후 2시 이후"
                    value={formData.preferredContactTime}
                    onChange={handleFieldChange}
                  />
                </label>

                <label className="consultation-field consultation-field--wide" htmlFor="lead-message">
                  <span>남기실 말</span>
                  <textarea
                    id="lead-message"
                    name="message"
                    rows="3"
                    maxLength="300"
                    placeholder="궁금한 지역 조건이나 기존 매장 전환 여부를 남겨주세요."
                    value={formData.message}
                    onChange={handleFieldChange}
                  />
                </label>
              </div>
            </details>
          </div>

          <div className="consent-options">
            <div className="consultation-consent">
              <label className="consultation-consent-check consent-all">
                <input
                  ref={allConsentRef}
                  id="lead-all-consent"
                  type="checkbox"
                  checked={allConsented}
                  onChange={handleAllConsent}
                />
                <span><strong>전체 동의하기</strong> (선택 항목 포함)</span>
              </label>
            </div>

            <div className={`consultation-consent consent-row ${errors.privacyConsent ? 'is-invalid' : ''}`}>
              <label className="consultation-consent-check" htmlFor="lead-privacy-consent">
                <input
                  id="lead-privacy-consent"
                  name="privacyConsent"
                  required
                  type="checkbox"
                  checked={formData.privacyConsent}
                  onChange={handleFieldChange}
                  aria-invalid={Boolean(errors.privacyConsent)}
                  aria-describedby={errors.privacyConsent ? 'lead-consent-error' : undefined}
                />
                <span>[필수] 개인정보 수집 및 이용 동의</span>
              </label>
              <button className="consultation-privacy-link" type="button" onClick={handlePrivacyOpen} aria-label="개인정보 처리방침 보기">
                보기
              </button>
            </div>
            {errors.privacyConsent && <small id="lead-consent-error" className="consultation-field-error">{errors.privacyConsent}</small>}

            <div className="consultation-consent consent-row consultation-sms">
              <label className="consultation-consent-check" htmlFor="lead-sms-consent">
                <input
                  id="lead-sms-consent"
                  name="smsConsent"
                  type="checkbox"
                  checked={formData.smsConsent}
                  onChange={handleFieldChange}
                  aria-describedby="lead-sms-info"
                />
                <span>[선택] 창업 자료 및 가맹 혜택 문자 받기</span>
              </label>
              <button
                className="consultation-privacy-link"
                type="button"
                aria-expanded={showSmsDetails}
                aria-controls="lead-sms-details"
                aria-label={showSmsDetails ? '광고성 문자 수신 동의 내용 접기' : '광고성 문자 수신 동의 내용 보기'}
                onClick={() => setShowSmsDetails(current => !current)}
              >
                {showSmsDetails ? '접기' : '보기'}
              </button>
            </div>
            <p id="lead-sms-info">
              창업 비용과 매장 운영 사례 등을 <strong>최대 1년간 광고성 문자</strong>로 받아보실 수 있습니다.
            </p>
            <p id="lead-sms-details" hidden={!showSmsDetails}>
              주식회사 주완푸드는 창업 자료 및 가맹 혜택 안내를 위해 휴대전화번호를 동의일부터 최대 1년간 보유하고 이용합니다.
              동의하지 않아도 상담을 신청할 수 있습니다. 1588-2287로 동의를 철회하면 즉시 문자 안내를 중단합니다.
            </p>
          </div>

          <button className="consultation-submit" type="submit" disabled={status === 'submitting'}>
            <span>{status === 'submitting' ? '문의 접수 중' : previewOnly ? '입력 내용 확인하기' : rebrandCopy ? '창업 상담 신청하기' : '상담 문의 남기기'}</span>
          </button>

          {statusMessage && (
            <p className={`consultation-status consultation-status--${status}`} role="status">
              {statusMessage}
            </p>
          )}
        </form>
      </div>

      {isPrivacyOpen && <PrivacyPolicyDialog onClose={handlePrivacyClose} />}
    </section>
  );
};

export default LeadCapture;
