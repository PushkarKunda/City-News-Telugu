const test = require('node:test');
const assert = require('node:assert/strict');
const {
  isVersionLower,
  normalizeAppConfig,
  DEFAULT_APP_CONFIG,
} = require('../utils/appConfig.ts');

test('isVersionLower compares semantic versions accurately', () => {
  assert.equal(isVersionLower('1.0.0', '1.0.0'), false);
  assert.equal(isVersionLower('1.0.0', '1.0.1'), true);
  assert.equal(isVersionLower('1.0.9', '1.1.0'), true);
  assert.equal(isVersionLower('1.2.0', '1.1.9'), false);
  assert.equal(isVersionLower('v1.0.0', '1.2.0'), true);
  assert.equal(isVersionLower('2.0', '2.0.1'), true);
});

test('normalizeAppConfig applies defaults and preserves remote overrides', () => {
  const normalized = normalizeAppConfig({
    min_supported_version: '1.2.0',
    force_update: true,
    maintenance_mode: false,
    feature_flags: {
      enable_polls: false,
    },
  });

  assert.equal(normalized.min_supported_version, '1.2.0');
  assert.equal(normalized.force_update, true);
  assert.equal(normalized.maintenance_mode, false);
  assert.equal(normalized.feature_flags.enable_polls, false);
  assert.equal(normalized.feature_flags.enable_ads, true);
  assert.equal(normalized.play_store_url, DEFAULT_APP_CONFIG.play_store_url);
});
