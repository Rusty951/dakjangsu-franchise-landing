import './RebrandLanding.css';
import { assetPath } from '../assetPath';
import LeadCapture from './LeadCapture';
import SiteFooter from './SiteFooter';
import PrivacyPolicyDialog from './PrivacyPolicyDialog';
import { useEffect, useRef, useState } from 'react';
import RebrandScrollStory from './RebrandScrollStory';
import RebrandClosing from './RebrandClosing';
import { trackEvent } from '../utils/tracking';
import { RebrandConsultLink, RebrandPhoneLink } from './RebrandContactActions';
import { rebrandMetaEntries, rebrandShareMeta } from '../utils/rebrandShareMeta.mjs';
import './RebrandRefinement.css';
import './RebrandImpact.css';
import './JangsuLiftMotion.css';
import './RebrandBenefitReadability.css';
import './RebrandJourney.css';
import './RebrandHeroOffer.css';
import './RebrandEditorial.css';
import './RebrandPortraitStory.css';
import './RebrandLayout.css';
import './RebrandCharacterScale.css';
import './RebrandContactActions.css';
import './RebrandMeetingUpdate.css';
import './JangsuChapterMotion.css';
import './RebrandBrandStory.css';
import './RebrandHeroMobileFrame.css';
import './RebrandRecruitmentHero.css';
import './RebrandCompactCopy.css';

const RebrandLanding = ({ onKakaoClick, socialLinks }) => {
  const [isPrivacyOpen, setIsPrivacyOpen] = useState(false);
  const conditionsRef = useRef(null);
  const openConditions = (section) => {
    trackEvent('click_conditions', { section: typeof section === 'string' ? section : 'unknown' });
    if (conditionsRef.current) conditionsRef.current.open = true;
  };

  useEffect(() => {
    const previousTitle = document.title;
    const previous = rebrandMetaEntries.map(([attribute, key, content]) => {
      const element = document.querySelector(`meta[${attribute}="${key}"]`);
      const value = element?.getAttribute('content');
      element?.setAttribute('content', content);
      return { element, value };
    });
    document.title = rebrandShareMeta.title;
    return () => {
      document.title = previousTitle;
      previous.forEach(({ element, value }) => {
        if (element && value !== null) element.setAttribute('content', value);
      });
    };
  }, []);

  useEffect(() => {
    const revealLinkedConditions = () => {
      if (window.location.hash === '#rebrand-benefits' && conditionsRef.current) {
        conditionsRef.current.open = true;
        conditionsRef.current.scrollIntoView({ block: 'start' });
      }
    };
    revealLinkedConditions();
    window.addEventListener('hashchange', revealLinkedConditions);
    return () => window.removeEventListener('hashchange', revealLinkedConditions);
  }, []);

  return (
    <div className="rebrand-page" id="top">
      <a className="rebrand-skip" href="#rebrand-story">본문 바로가기</a>
      <header className="rebrand-header">
        <a href="#top" className="rebrand-logo" aria-label="닭장수후라이드 가맹 안내 첫 화면">
          <img src={assetPath('/rebrand/bi-warm-ink.png')} alt="닭장수후라이드 和" width="512" height="128" />
        </a>
        <nav aria-label="창업 문의와 상담 신청">
          <RebrandPhoneLink className="rebrand-header-phone" section="rebrand_header" />
          <RebrandConsultLink />
        </nav>
      </header>

      <main>
        <RebrandScrollStory onConditionsClick={openConditions} />
        <RebrandClosing conditionsRef={conditionsRef} />

        <LeadCapture onKakaoClick={onKakaoClick} rebrandCopy hideKakao />
      </main>

      <SiteFooter socialLinks={socialLinks} onPrivacyClick={() => setIsPrivacyOpen(true)} />
      {isPrivacyOpen && <PrivacyPolicyDialog onClose={() => setIsPrivacyOpen(false)} />}
    </div>
  );
};

export default RebrandLanding;
