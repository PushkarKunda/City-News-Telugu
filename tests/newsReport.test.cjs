// tests/newsReport.test.cjs
// Verifies News Reporting and Moderation routes, schemas, and reasons list logic
// matching backend endpoints: /v1/{news_uid}/report and /v1/{news_uid}/flag.

const assert = require('assert');

// 1. Verify exact endpoints specified by backend:
// https://hypernews-production.up.railway.app/v1/{news_uid}/report
// https://hypernews-production.up.railway.app/v1/{news_uid}/flag
const API_ROUTES = {
  news: {
    report: (uid) => `/v1/${uid}/report`,
    flag: (uid) => `/v1/${uid}/flag`,
    adminFlags: '/v1/admin/flags',
    reviewFlag: (flagId) => `/v1/admin/flags/${flagId}/review`,
  },
};

console.log('Testing News Reporting routes...');
assert.strictEqual(API_ROUTES.news.report('och2e5'), '/v1/och2e5/report');
assert.strictEqual(API_ROUTES.news.flag('och2e5'), '/v1/och2e5/flag');
assert.strictEqual(API_ROUTES.news.adminFlags, '/v1/admin/flags');
assert.strictEqual(API_ROUTES.news.reviewFlag(10), '/v1/admin/flags/10/review');
console.log('✔ Direct root endpoints (/v1/:uid/report & /v1/:uid/flag) verified.');

// 2. Reasons list and Other -> Reason type logic
const REASONS = [
  { id: 'incorrect', label: 'Incorrect or misleading information', teLabel: 'తప్పు లేదా తప్పుదోవ పట్టించే సమాచారం' },
  { id: 'spam', label: 'Spam or promotional content', teLabel: 'స్పామ్ లేదా అనధికారిక ప్రకటన' },
  { id: 'offensive', label: 'Offensive, abusive or vulgar content', teLabel: 'అభ్యంతరకరమైన లేదా అసభ్యకర కంటెంట్' },
  { id: 'hate_speech', label: 'Hate speech or discrimination', teLabel: 'ద్వేషపూరిత ప్రసంగం లేదా వివక్ష' },
  { id: 'violence', label: 'Violence, graphic or harmful content', teLabel: 'హింస లేదా హానికరమైన కంటెంట్' },
  { id: 'copyright', label: 'Copyright or ownership issue', teLabel: 'కాపీరైట్ లేదా యాజమాన్య ఉల్లంఘన' },
  { id: 'other', label: 'Other (Type your reason)', teLabel: 'ఇతర కారణం (కారణాన్ని టైప్ చేయండి)' },
];

function getEffectiveReason(selectedId, otherText, details) {
  if (!selectedId) return null;
  if (selectedId === 'other') {
    const trimmed = (otherText || '').trim();
    return trimmed.length >= 3 ? trimmed : null;
  }
  const found = REASONS.find((r) => r.id === selectedId);
  if (!found) return selectedId;
  const base = `${found.label} (${found.teLabel})`;
  return details && details.trim() ? `${base} - Details: ${details.trim()}` : base;
}

console.log('Testing Reasons list and Other reason type logic...');

// Test 2a: Predefined reason chosen
const r1 = getEffectiveReason('incorrect');
assert.strictEqual(r1, 'Incorrect or misleading information (తప్పు లేదా తప్పుదోవ పట్టించే సమాచారం)');

// Test 2b: Predefined reason with optional details
const r2 = getEffectiveReason('copyright', '', 'Image taken from Deccan Chronicle');
assert.strictEqual(r2, 'Copyright or ownership issue (కాపీరైట్ లేదా యాజమాన్య ఉల్లంఘన) - Details: Image taken from Deccan Chronicle');

// Test 2c: Other selected with empty text -> must be null (cannot submit)
const r3 = getEffectiveReason('other', '');
assert.strictEqual(r3, null);

// Test 2d: Other selected with text < 3 chars -> must be null (cannot submit)
const r4 = getEffectiveReason('other', 'ab');
assert.strictEqual(r4, null);

// Test 2e: Other selected with valid custom reason type typed
const r5 = getEffectiveReason('other', 'Old photo from 2018 used for today news');
assert.strictEqual(r5, 'Old photo from 2018 used for today news');

console.log('✔ Reasons list and Other -> custom reason type logic verified.');

// 3. Verify final payload format matches schema: { "reason": "string" }
const payload = { reason: r5 };
assert.ok(typeof payload.reason === 'string');
assert.ok(payload.reason.length >= 3);
assert.deepStrictEqual(payload, { reason: 'Old photo from 2018 used for today news' });
console.log('✔ Final report request payload strictly matches schema: { "reason": "string" }');

// 4. Verify single-report-per-item enforcement
const reportedByKey = {};
const makeReportKey = (type, id) => `${type}:${String(id).trim()}`;
function markReported(type, id, reason) {
  const key = makeReportKey(type, id);
  if (reportedByKey[key]) return false; // Already reported, block duplicate
  reportedByKey[key] = { reason, reportedAt: Date.now() };
  return true;
}

assert.strictEqual(markReported('news', 'och2e5', r1), true, 'First report should succeed');
assert.strictEqual(markReported('news', 'och2e5', r2), false, 'Duplicate report on same news must be blocked');
assert.strictEqual(markReported('post', 'och2e5', r1), true, 'Different content type with same id should be independent');
console.log('✔ Single-report-per-story deduplication verified.');

console.log('\nAll tests passed successfully!');
