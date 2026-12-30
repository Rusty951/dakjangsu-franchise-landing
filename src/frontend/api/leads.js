import { Resend } from 'resend';

const SUCCESS_MESSAGE = '문의가 접수되었습니다. 담당자가 희망 지역과 창업 조건을 확인한 뒤 연락드리겠습니다.';
const SAFE_ERROR_MESSAGE = '문의 접수 연결을 확인 중입니다. 카카오톡 상담 또는 대표번호를 이용해 주세요.';
const RATE_LIMIT_WINDOW_MS = 60 * 1000;
const RATE_LIMIT_MAX = 5;
const MAX_FIELD_LENGTH = 1000;

const rateLimitStore = globalThis.__dakjangsuLeadRateLimit || new Map();
globalThis.__dakjangsuLeadRateLimit = rateLimitStore;

const textFields = [
  'name',
  'phone',
  'region',
  'timeline',
  'currentBusiness',
  'preferredContactTime',
  'message',
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_content',
  'utm_term',
  'meta_campaign_id',
  'meta_adset_id',
  'meta_ad_id',
  'landing_path',
  'referrer',
  'user_agent',
  'submitted_at',
  'first_utm_source',
  'first_utm_medium',
  'first_utm_campaign',
  'first_utm_content',
  'first_referrer',
  'first_landing_path',
  'first_seen_at'
];

const optionalLabels = [
  ['smsDecision', '광고성 문자 수신'],
  ['smsRecordedAt', '문자 동의 여부 접수 시각'],
  ['smsExpiresAt', '문자 이용 만료 시각'],
  ['smsTerms', '문자 동의 문안'],
  ['visit_source', '이번 방문 경로'],
  ['first_visit_source', '처음 들어온 경로'],
  ['timeline', '창업 시기'],
  ['currentBusiness', '운영 형태'],
  ['preferredContactTime', '통화 가능 시간'],
  ['message', '남기실 말'],
  ['utm_source', 'UTM source'],
  ['utm_medium', 'UTM medium'],
  ['utm_campaign', 'UTM campaign'],
  ['utm_content', 'UTM content'],
  ['utm_term', 'UTM term'],
  ['meta_campaign_id', 'Meta campaign ID'],
  ['meta_adset_id', 'Meta ad set ID'],
  ['meta_ad_id', 'Meta ad ID'],
  ['landing_path', '랜딩 경로'],
  ['referrer', '이전 페이지'],
  ['first_utm_source', '처음 방문 UTM source'],
  ['first_utm_medium', '처음 방문 UTM medium'],
  ['first_utm_campaign', '처음 방문 UTM campaign'],
  ['first_utm_content', '처음 방문 UTM content'],
  ['first_referrer', '처음 방문 이전 페이지'],
  ['first_landing_path', '처음 방문 랜딩 경로'],
  ['submitted_at', '제출 시각']
];

// 제출 시각은 브라우저가 세계 표준시(ISO)로 보낸다. 본사가 바로 읽도록 메일에는 한국 시간으로 적는다.
export const formatKoreanTime = (value) => {
  const date = new Date(value);
  if (!value || Number.isNaN(date.getTime())) return value;
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Seoul',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: 'numeric',
      minute: '2-digit',
      hourCycle: 'h23'
    })
      .formatToParts(date)
      .map(({ type, value: part }) => [type, part])
  );
  const hour = Number(parts.hour);
  const period = hour < 12 ? '오전' : '오후';
  const hour12 = hour % 12 === 0 ? 12 : hour % 12;
  return `${parts.year}-${parts.month}-${parts.day} ${period} ${hour12}:${parts.minute} (한국 시간)`;
};

const displayValue = (key, value) => (key === 'submitted_at' ? formatKoreanTime(value) : value);

const SOURCE_NAMES = {
  ig: '인스타그램',
  instagram: '인스타그램',
  fb: '페이스북',
  facebook: '페이스북',
  th: '스레드',
  threads: '스레드',
  an: '메타 제휴 앱',
  msg: '메신저',
  daangn: '당근',
  karrot: '당근',
  youtube: '유튜브',
  naver_blog: '네이버 블로그',
  kakao: '카카오'
};

const REFERRER_NAMES = [
  [/(^|\.)naver\.com$/, '네이버'],
  [/(^|\.)google\./, '구글'],
  [/(^|\.)daum\.net$/, '다음'],
  [/(^|\.)kakao\.com$/, '카카오'],
  [/(^|\.)instagram\.com$/, '인스타그램'],
  [/(^|\.)facebook\.com$/, '페이스북'],
  [/(^|\.)threads\.(net|com)$/, '스레드'],
  [/(^|\.)daangn\.com$/, '당근'],
  [/(^|\.)youtube\.com$/, '유튜브']
];

const referrerHost = (referrer) => {
  try {
    return new URL(referrer).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
};

// 본사가 UTM 값을 읽지 않아도 어디서 왔는지 한 줄로 알 수 있게 한다.
export const describeVisitSource = ({ utm_source: source = '', utm_medium: medium = '', referrer = '' } = {}) => {
  if (source) {
    const name = SOURCE_NAMES[source.toLowerCase()] || source;
    if (/paid|cpc|ads?$/i.test(medium)) return `${name} 광고`;
    if (/profile|bio/i.test(medium)) return `${name} 프로필 링크`;
    return medium ? `${name} (${medium})` : name;
  }

  const host = referrerHost(referrer);
  if (host) {
    const known = REFERRER_NAMES.find(([pattern]) => pattern.test(host));
    return `${known ? known[1] : host}에서 링크로 들어옴 (광고 표시 없음)`;
  }

  return '직접 방문 (주소 입력, 즐겨찾기, 카톡 링크 등, 광고 표시 없음)';
};

const addVisitSources = (lead) => {
  lead.visit_source = describeVisitSource(lead);

  const sameAsThisVisit = lead.first_landing_path === lead.landing_path && lead.first_referrer === lead.referrer;

  if ((lead.first_utm_source || lead.first_referrer) && !sameAsThisVisit) {
    const firstSource = describeVisitSource({
      utm_source: lead.first_utm_source,
      utm_medium: lead.first_utm_medium,
      referrer: lead.first_referrer
    });
    const firstDate = lead.first_seen_at ? ` / ${formatKoreanTime(lead.first_seen_at)}` : '';
    lead.first_visit_source = `${firstSource}${firstDate}`;
  }
};

const normalizePhone = (phone) => phone.replace(/[^\d]/g, '');

const escapeHtml = (value) =>
  String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');

const sanitizeText = (value) => {
  if (typeof value !== 'string') {
    return '';
  }

  return value.replace(/\s+/g, ' ').trim().slice(0, MAX_FIELD_LENGTH);
};

const parseEmails = (value) =>
  (value || '')
    .split(',')
    .map((email) => email.trim())
    .filter(Boolean);

const getClientIp = (request) => {
  const forwardedFor = request.headers['x-forwarded-for'];

  if (typeof forwardedFor === 'string' && forwardedFor.trim()) {
    return forwardedFor.split(',')[0].trim();
  }

  return request.socket?.remoteAddress || 'unknown';
};

const isRateLimited = (request) => {
  const now = Date.now();
  const ip = getClientIp(request);
  const current = rateLimitStore.get(ip) || [];
  const recent = current.filter((timestamp) => now - timestamp < RATE_LIMIT_WINDOW_MS);

  if (recent.length >= RATE_LIMIT_MAX) {
    rateLimitStore.set(ip, recent);
    return true;
  }

  recent.push(now);
  rateLimitStore.set(ip, recent);
  return false;
};

const readJsonBody = async (request) => {
  if (request.body && typeof request.body === 'object' && !Buffer.isBuffer(request.body)) {
    return request.body;
  }

  if (typeof request.body === 'string') {
    return JSON.parse(request.body || '{}');
  }

  const chunks = [];

  for await (const chunk of request) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }

  if (chunks.length === 0) {
    return {};
  }

  return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
};

export function smsYearEnd(timestamp) {
  const korea = new Date(+timestamp + 9 * 3600000);
  const month = korea.getUTCMonth();
  korea.setUTCFullYear(korea.getUTCFullYear() + 1);
  if (korea.getUTCMonth() !== month) korea.setUTCDate(0);
  return +korea - 9 * 3600000;
}

const normalizeLead = (body) => {
  const lead = {};

  textFields.forEach((field) => {
    lead[field] = sanitizeText(body[field]);
  });

  lead.privacyConsent = body.privacyConsent === true;
  const receivedAt = Date.now();
  lead.smsConsent = body.smsConsent === true;
  lead.smsDecision = lead.smsConsent ? '동의' : '미동의';
  lead.smsRecordedAt = formatKoreanTime(receivedAt);
  if (lead.smsConsent) {
    const annual = [3, 4].includes(body.smsTermsVersion);
    lead.smsExpiresAt = formatKoreanTime(annual ? smsYearEnd(receivedAt) : receivedAt + 30 * 86400000);
    const version = body.smsTermsVersion === 4 ? 'SMS-v4' : annual ? 'SMS-v3' : body.smsTermsVersion === 2 ? 'SMS-v2' : 'SMS-v1';
    lead.smsTerms = version + ' / 주식회사 주완푸드 / 닭장수후라이드 창업 자료 및 가맹 혜택 / ' + (annual ? '1년' : '30일') + ' 이내, 철회 시 즉시 중단';
  }
  lead.phoneDigits = normalizePhone(lead.phone);
  addVisitSources(lead);

  return lead;
};

const validateLead = (lead) => {
  const errors = {};

  if (lead.name.length < 2) {
    errors.name = '성함을 2자 이상 입력해 주세요.';
  }

  if (lead.phoneDigits.length < 9 || lead.phoneDigits.length > 11) {
    errors.phone = '연락 가능한 번호를 입력해 주세요.';
  }

  if (lead.region.length < 2) {
    errors.region = '희망 지역을 입력해 주세요.';
  }

  if (!lead.privacyConsent) {
    errors.privacyConsent = '상담 연락을 위해 동의가 필요합니다.';
  }

  return errors;
};

const buildPlainTextEmail = (lead) => {
  const lines = [
    '[닭장수후라이드 창업 상담 신청]',
    '',
    `성함: ${lead.name}`,
    `연락처: ${lead.phone}`,
    `희망 지역: ${lead.region}`,
    ''
  ];

  optionalLabels.forEach(([key, label]) => {
    if (lead[key]) {
      lines.push(`${label}: ${displayValue(key, lead[key])}`);
    }
  });

  if (lead.user_agent) {
    lines.push(`브라우저: ${lead.user_agent}`);
  }

  return lines.join('\n');
};

const buildHtmlEmail = (lead) => {
  const rows = [
    ['성함', lead.name],
    ['연락처', lead.phone],
    ['희망 지역', lead.region],
    ...optionalLabels.filter(([key]) => lead[key]).map(([key, label]) => [label, displayValue(key, lead[key])])
  ];

  const tableRows = rows
    .map(
      ([label, value]) => `
        <tr>
          <th style="width: 150px; padding: 10px 12px; text-align: left; background: #f7f2e7; border: 1px solid #e5d9c5;">${escapeHtml(label)}</th>
          <td style="padding: 10px 12px; border: 1px solid #e5d9c5;">${escapeHtml(value).replaceAll('\n', '<br>')}</td>
        </tr>
      `
    )
    .join('');

  return `
    <div style="font-family: Arial, 'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif; color: #142A4D; line-height: 1.6;">
      <h1 style="font-size: 22px; margin: 0 0 16px;">닭장수후라이드 창업 상담 신청</h1>
      <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
        <tbody>${tableRows}</tbody>
      </table>
      <p style="margin-top: 16px; color: #6f665c; font-size: 12px;">
        이 메일은 랜딩페이지 상담 신청 폼에서 자동 발송되었습니다.
      </p>
    </div>
  `;
};

const sendLeadEmail = async (lead) => {
  const resendApiKey = process.env.RESEND_API_KEY;
  const to = parseEmails(process.env.LEAD_TO_EMAIL);
  const from = process.env.LEAD_FROM_EMAIL;
  const replyTo = parseEmails(process.env.LEAD_REPLY_TO_EMAIL);
  const subjectPrefix = process.env.LEAD_EMAIL_SUBJECT_PREFIX || '[닭장수 창업상담]';

  if (!resendApiKey || to.length === 0 || !from) {
    const missing = [
      !resendApiKey && 'RESEND_API_KEY',
      to.length === 0 && 'LEAD_TO_EMAIL',
      !from && 'LEAD_FROM_EMAIL'
    ].filter(Boolean);
    const error = new Error(`Missing lead email environment variables: ${missing.join(', ')}`);
    error.statusCode = 500;
    throw error;
  }

  const resend = new Resend(resendApiKey);
  const emailPayload = {
    from,
    to,
    subject: `${subjectPrefix} ${lead.name} / ${lead.region}`,
    text: buildPlainTextEmail(lead),
    html: buildHtmlEmail(lead)
  };

  if (replyTo.length > 0) {
    emailPayload.replyTo = replyTo;
  }

  const { error } = await resend.emails.send(emailPayload);

  if (error) {
    const sendError = new Error(error.message || 'Lead email send failed');
    sendError.statusCode = 502;
    throw sendError;
  }
};

const sendJson = (response, statusCode, body) => {
  response.status(statusCode).json(body);
};

export default async function handler(request, response) {
  response.setHeader('Cache-Control', 'no-store');

  if (request.method === 'OPTIONS') {
    response.status(204).end();
    return;
  }

  if (request.method !== 'POST') {
    sendJson(response, 405, { ok: false, message: 'POST 요청만 지원합니다.' });
    return;
  }

  if (process.env.VITE_REVIEW_ONLY === 'true') {
    sendJson(response, 403, { ok: false, message: '검토용 샘플에서는 상담 신청을 접수하지 않습니다.' });
    return;
  }

  if (isRateLimited(request)) {
    sendJson(response, 429, { ok: false, message: '잠시 후 다시 시도해 주세요.' });
    return;
  }

  try {
    const body = await readJsonBody(request);
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      throw new SyntaxError('Expected a JSON object');
    }
    const lead = normalizeLead(body);
    const errors = validateLead(lead);

    if (Object.keys(errors).length > 0) {
      sendJson(response, 400, { ok: false, message: '필수 정보를 확인해 주세요.', errors });
      return;
    }

    await sendLeadEmail(lead);
    const message = lead.smsConsent
      ? `${SUCCESS_MESSAGE} 주식회사 주완푸드의 광고성 문자 수신 동의가 ${lead.smsRecordedAt}에 등록되었습니다. ${lead.smsExpiresAt}까지 유효하며 1588-2287로 언제든 철회할 수 있습니다.`
      : SUCCESS_MESSAGE;
    sendJson(response, 200, { ok: true, message });
  } catch (error) {
    const statusCode = error?.statusCode || (error instanceof SyntaxError ? 400 : 500);
    const message = error instanceof SyntaxError ? '요청 형식을 확인해 주세요.' : SAFE_ERROR_MESSAGE;

    console.error('[lead-api]', error?.message || error);
    sendJson(response, statusCode, { ok: false, message });
  }
}
