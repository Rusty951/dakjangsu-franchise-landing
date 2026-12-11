const ATTRIBUTION_PRESETS = {
  '/instagram': {
    utm_source: 'instagram',
    utm_medium: 'profile',
    utm_campaign: 'franchise_launch_2606',
    utm_content: 'bio_link',
  },
  '/ig': {
    utm_source: 'instagram',
    utm_medium: 'profile',
    utm_campaign: 'franchise_launch_2606',
    utm_content: 'bio_link',
  },
  '/youtube': {
    utm_source: 'youtube',
    utm_medium: 'social',
    utm_campaign: 'franchise_launch_2606',
    utm_content: 'video_description',
  },
  '/blog': {
    utm_source: 'naver_blog',
    utm_medium: 'blog',
    utm_campaign: 'franchise_launch_2606',
    utm_content: 'post_cta',
  },
  '/threads': {
    utm_source: 'threads',
    utm_medium: 'social',
    utm_campaign: 'franchise_launch_2606',
    utm_content: 'profile_link',
  },
};

const ATTRIBUTION_KEYS = [
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_content',
  'utm_term',
  'meta_campaign_id',
  'meta_adset_id',
  'meta_ad_id',
];

const normalizePathname = (pathname = '') => {
  const normalizedPath = pathname.replace(/\/+$/, '');

  return normalizedPath || '/';
};

// 광고를 보고 들어왔다가 며칠 뒤 주소를 직접 쳐서 신청하면 이번 방문에는 광고 표시가 없다.
// 그래서 광고나 다른 사이트에서 처음 들어온 경로를 이 브라우저에 30일 동안 기억해 문의 메일에 함께 보낸다.
const FIRST_TOUCH_STORAGE_KEY = 'dakjangsu_first_touch_v1';
const FIRST_TOUCH_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;
const FIRST_TOUCH_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'referrer', 'landing_path'];

const isExternalReferrer = (referrer) => {
  if (!referrer) return false;

  try {
    return new URL(referrer).hostname !== window.location.hostname;
  } catch {
    return false;
  }
};

const readFirstTouch = () => {
  try {
    const stored = JSON.parse(window.localStorage.getItem(FIRST_TOUCH_STORAGE_KEY) || 'null');
    const seenAt = Date.parse(stored?.seen_at);

    if (!stored || Number.isNaN(seenAt) || Date.now() - seenAt > FIRST_TOUCH_MAX_AGE_MS) {
      return null;
    }

    return stored;
  } catch {
    return null;
  }
};

export const rememberFirstTouch = () => {
  if (typeof window === 'undefined' || readFirstTouch()) return;

  const current = getLandingAttribution();

  if (!current.utm_source && !isExternalReferrer(current.referrer)) return;

  const firstTouch = FIRST_TOUCH_KEYS.reduce((fields, key) => {
    fields[key] = current[key] || '';
    return fields;
  }, { seen_at: new Date().toISOString() });

  try {
    window.localStorage.setItem(FIRST_TOUCH_STORAGE_KEY, JSON.stringify(firstTouch));
  } catch {
    // 저장이 막힌 브라우저에서는 이번 방문 정보만 보낸다.
  }
};

export const getFirstTouchFields = () => {
  if (typeof window === 'undefined') return {};

  const firstTouch = readFirstTouch();

  if (!firstTouch) return {};

  return [...FIRST_TOUCH_KEYS, 'seen_at'].reduce((fields, key) => {
    fields[`first_${key}`] = firstTouch[key] || '';
    return fields;
  }, {});
};

export const getLandingAttribution = () => {
  if (typeof window === 'undefined') {
    return {};
  }

  const params = new URLSearchParams(window.location.search);
  const preset = ATTRIBUTION_PRESETS[normalizePathname(window.location.pathname)] || {};

  const attribution = ATTRIBUTION_KEYS.reduce((fields, key) => {
    fields[key] = params.get(key) || preset[key] || '';
    return fields;
  }, {});

  return {
    ...attribution,
    landing_path: `${window.location.pathname}${window.location.search}`,
    referrer: document.referrer || '',
  };
};
