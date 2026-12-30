import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import handler from '../src/frontend/api/leads.js';

let requestId = 0;
const validLead = { name: '검수용', phone: '010-0000-0000', region: '테스트지역', privacyConsent: true };

beforeEach(t => {
  const names = ['VITE_REVIEW_ONLY', 'RESEND_API_KEY', 'LEAD_TO_EMAIL', 'LEAD_FROM_EMAIL', 'LEAD_REPLY_TO_EMAIL', 'LEAD_EMAIL_SUBJECT_PREFIX'];
  const previous = Object.fromEntries(names.map(name => [name, process.env[name]]));
  names.forEach(name => delete process.env[name]);
  t.after(() => names.forEach(name => {
    if (previous[name] === undefined) delete process.env[name];
    else process.env[name] = previous[name];
  }));
  // Every test is offline, including unexpected provider calls.
  t.mock.method(globalThis, 'fetch', async () => { throw new Error('Unexpected network request'); });
  t.mock.method(console, 'error', () => {});
});

async function request(body, { method = 'POST', ip = `local-test-${++requestId}` } = {}) {
  const response = {
    headers: {},
    setHeader(key, value) { this.headers[key] = value; },
    status(code) { this.statusCode = code; return this; },
    json(payload) { this.body = payload; },
    end() {},
  };
  await handler({ method, headers: { 'x-forwarded-for': ip }, body }, response);
  return response;
}

function configureFakeProvider() {
  process.env.RESEND_API_KEY = 're_test_local_only';
  process.env.LEAD_TO_EMAIL = 'qa@example.invalid';
  process.env.LEAD_FROM_EMAIL = 'Sample <qa@example.invalid>';
}

test('review deployment refuses even a valid lead before contacting the provider', async () => {
  process.env.VITE_REVIEW_ONLY = 'true';
  configureFakeProvider();
  for (const body of [validLead, '{']) {
    const response = await request(body);
    assert.equal(response.statusCode, 403);
    assert.equal(response.body.ok, false);
  }
  assert.equal(globalThis.fetch.mock.calls.length, 0);
});

test('required fields and consent fail with actionable errors', async () => {
  const response = await request({ name: ' ', phone: '123', region: '', privacyConsent: 'true' });
  assert.equal(response.statusCode, 400);
  assert.deepEqual(Object.keys(response.body.errors).sort(), ['name', 'phone', 'privacyConsent', 'region']);
  assert.equal(globalThis.fetch.mock.calls.length, 0);
});

test('malformed or non-object JSON is a client error, never an internal error', async () => {
  for (const body of ['{', 'null', '[]', '42', '"text"']) {
    const response = await request(body);
    assert.equal(response.statusCode, 400, body);
    assert.equal(response.body.ok, false);
  }
});

test('method, preflight and rate limit contracts hold', async () => {
  assert.equal((await request({}, { method: 'GET' })).statusCode, 405);
  assert.equal((await request({}, { method: 'OPTIONS' })).statusCode, 204);
  for (let i = 0; i < 5; i++) assert.equal((await request({}, { ip: 'rate-limit-test' })).statusCode, 400);
  const limited = await request({}, { ip: 'rate-limit-test' });
  assert.equal(limited.statusCode, 429);
  assert.equal(limited.headers['Cache-Control'], 'no-store');
});

test('missing provider configuration returns only the safe user message', async () => {
  const response = await request(validLead);
  assert.equal(response.statusCode, 500);
  assert.doesNotMatch(response.body.message, /RESEND|LEAD_TO|environment/);
  assert.equal(globalThis.fetch.mock.calls.length, 0);
});

test('valid production lead preserves attribution and escapes email markup', async () => {
  configureFakeProvider();
  let outbound;
  globalThis.fetch.mock.mockImplementation(async (url, options) => {
    assert.equal(String(url), 'https://api.resend.com/emails');
    outbound = JSON.parse(options.body);
    return new Response(JSON.stringify({ id: 'offline-test-id' }), { status: 200 });
  });
  const response = await request({ ...validLead, name: '<검수>', message: '<script>sample</script>', utm_source: 'test', submitted_at: '2026-11-26T04:39:21.462Z' });
  assert.equal(response.statusCode, 200);
  assert.equal(response.body.ok, true);
  assert.deepEqual(outbound.to, ['qa@example.invalid']);
  assert.match(outbound.html, /&lt;script&gt;sample&lt;\/script&gt;/);
  assert.doesNotMatch(outbound.html, /<script>/);
  assert.match(outbound.text, /UTM source: test/);
  assert.match(outbound.text, /제출 시각: 2026-11-26 오후 1:39 \(한국 시간\)/);
  assert.match(outbound.html, /2026-11-26 오후 1:39 \(한국 시간\)/);
  assert.doesNotMatch(outbound.html, /04:39:21/);
});

test('submission time is written in Korean time for the head office', async () => {
  const { formatKoreanTime } = await import('../src/frontend/api/leads.js');
  assert.equal(formatKoreanTime('2026-11-26T04:39:21.462Z'), '2026-11-26 오후 1:39 (한국 시간)');
  assert.equal(formatKoreanTime('2026-11-26T15:05:00Z'), '2026-11-27 오전 12:05 (한국 시간)');
  assert.equal(formatKoreanTime('2026-11-26T03:00:00Z'), '2026-11-26 오후 12:00 (한국 시간)');
  assert.equal(formatKoreanTime('not a date'), 'not a date');
});

test('provider failure never claims success or exposes provider details', async () => {
  configureFakeProvider();
  globalThis.fetch.mock.mockImplementation(async () => new Response(
    JSON.stringify({ message: 'private provider detail', name: 'application_error' }), { status: 503 },
  ));
  const response = await request(validLead);
  assert.equal(response.statusCode, 502);
  assert.equal(response.body.ok, false);
  assert.doesNotMatch(response.body.message, /private provider detail/);
});

test('the email names where this visit and the first visit came from', async () => {
  const { describeVisitSource } = await import('../src/frontend/api/leads.js');
  assert.equal(describeVisitSource({ utm_source: 'ig', utm_medium: 'paid' }), '인스타그램 광고');
  assert.equal(describeVisitSource({ utm_source: 'daangn', utm_medium: 'paid_social' }), '당근 광고');
  assert.equal(describeVisitSource({ utm_source: 'instagram', utm_medium: 'profile' }), '인스타그램 프로필 링크');
  assert.equal(describeVisitSource({ referrer: 'https://m.search.naver.com/search.naver?q=x' }), '네이버에서 링크로 들어옴 (광고 표시 없음)');
  assert.match(describeVisitSource({}), /^직접 방문/);

  configureFakeProvider();
  let outbound;
  globalThis.fetch.mock.mockImplementation(async (url, options) => {
    outbound = JSON.parse(options.body);
    return new Response(JSON.stringify({ id: 'offline-test-id' }), { status: 200 });
  });

  // 인스타 광고로 처음 왔다가 며칠 뒤 직접 들어와 신청한 경우
  await request({
    ...validLead,
    landing_path: '/',
    first_utm_source: 'ig',
    first_utm_medium: 'paid',
    first_landing_path: '/?utm_source=ig&utm_medium=paid',
    first_referrer: 'https://instagram.com/',
    first_seen_at: '2026-12-07T03:00:00Z',
    visit_source: '위조 값',
  });
  assert.match(outbound.text, /이번 방문 경로: 직접 방문/);
  assert.match(outbound.text, /처음 들어온 경로: 인스타그램 광고 \/ 2026-12-07 오후 12:00 \(한국 시간\)/);
  assert.match(outbound.html, /처음 들어온 경로/);
  assert.doesNotMatch(outbound.text, /위조 값/);

  // 광고로 들어와 그 방문에서 바로 신청하면 처음 경로를 되풀이하지 않는다
  await request({
    ...validLead,
    utm_source: 'daangn',
    utm_medium: 'paid_social',
    landing_path: '/?utm_source=daangn',
    first_utm_source: 'daangn',
    first_utm_medium: 'paid_social',
    first_landing_path: '/?utm_source=daangn',
    first_seen_at: '2026-12-11T03:00:00Z',
  });
  assert.match(outbound.text, /이번 방문 경로: 당근 광고/);
  assert.doesNotMatch(outbound.text, /처음 들어온 경로/);
});

test('SMS is optional, explicit and recorded using server time only', async () => {
  configureFakeProvider();
  let mail;
  globalThis.fetch.mock.mockImplementation(async (_, options) => {
    mail = JSON.parse(options.body);
    return Response.json({ id: 'offline-test-id' });
  });
  const now = Date.now();
  for (const [smsConsent, smsTermsVersion] of [[undefined], [false], ['true'], [true], [true, 2], [true, 3], [true, 4]]) {
    const response = await request({ ...validLead, smsConsent, smsTermsVersion, allConsent: true, smsExpiresAt: 'fake', submitted_at: '2000-01-01' });
    assert.equal(response.statusCode, 200);
    for (const body of [mail.text, mail.html]) {
      assert.ok(body.includes(smsConsent === true ? `SMS-v${smsTermsVersion || 1}` : '미동의'));
      assert.equal(body.includes('문자 이용 만료 시각'), smsConsent === true);
      assert.ok(!body.includes('fake'));
    }
    assert.equal(response.body.message.includes('수신 동의가'), smsConsent === true);
    if (smsConsent === true) {
      const { formatKoreanTime, smsYearEnd } = await import('../src/frontend/api/leads.js');
      for (const offset of [0, smsTermsVersion >= 3 ? smsYearEnd(now) - now : 30 * 86400000]) {
        assert.ok([now, Date.now()].some(t => mail.text.includes(formatKoreanTime(t + offset))));
      }
    }
  }
  assert.equal((await request({ ...validLead, smsConsent: true, privacyConsent: false })).statusCode, 400);
  assert.equal(globalThis.fetch.mock.calls.length, 7);
});

test('SMS annual term follows Korean dates across leap day', async () => {
  const { smsYearEnd } = await import('../src/frontend/api/leads.js');
  for (const [start, end] of [['2027-03-01', '2028-03-01'], ['2028-02-29', '2029-02-28']]) {
    const time = 'T00:15:00+09:00';
    assert.equal(smsYearEnd(Date.parse(start + time)), Date.parse(end + time));
  }
});
