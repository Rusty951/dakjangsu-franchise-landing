// 당근 전환 추적 코드 (당근 광고 전문가모드 > 전환 추적 관리 > 닭장수 가맹상담 랜딩)
const karrotPixelId = import.meta.env.VITE_KARROT_PIXEL_ID || '1796637623892136001';

const KARROT_EVENT_MAP = {
  submit_lead: 'Lead',
};

export const initKarrotPixel = () => {
  if (import.meta.env.VITE_REVIEW_ONLY === 'true') return;
  if (typeof window === 'undefined' || !karrotPixelId || window.__dakjangsuKarrotPixelInitialized) {
    return;
  }

  window.__dakjangsuKarrotPixelInitialized = true;

  if (!window.karrotPixel) {
    const queue = [];
    window.karrotPixel = {
      stub: true,
      queue,
      init: function init() {
        queue.push(['init', arguments, Date.now()]);
      },
      track: function track() {
        queue.push(['track', arguments, Date.now()]);
      },
    };

    const script = document.createElement('script');
    script.async = true;
    script.src = 'https://karrot-pixel.business.daangn.com/karrot-pixel.js';
    document.head.appendChild(script);
  }

  window.karrotPixel.init(karrotPixelId);
  window.karrotPixel.track('ViewPage');
};

export const trackKarrotPixelEvent = (eventName) => {
  if (typeof window === 'undefined' || !window.karrotPixel || typeof window.karrotPixel.track !== 'function') {
    return;
  }

  const karrotEventName = KARROT_EVENT_MAP[eventName];

  if (karrotEventName) {
    window.karrotPixel.track(karrotEventName);
  }
};
