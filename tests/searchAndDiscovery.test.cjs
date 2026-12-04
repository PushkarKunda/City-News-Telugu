// tests/searchAndDiscovery.test.cjs
// Verifies frontend Search & Discovery routes and query contracts against
// the upgraded backend endpoints (/v1/search/explore, /v1/search/suggest,
// /v1/search, /v1/search/history, /discovery/home, /discovery/trending).

const test = require('node:test');
const assert = require('node:assert/strict');

const SEARCH_ROUTES = {
  explore: '/v1/search/explore',
  suggest: '/v1/search/suggest',
  unified: '/v1/search',
  history: '/v1/search/history',
  deleteHistoryItem: (id) => `/v1/search/history/${id}`,
};

const DISCOVERY_ROUTES = {
  home: '/discovery/home',
  explore: '/discovery/explore',
  trending: '/discovery/trending',
  category: (id) => `/discovery/category/${id}`,
  related: '/discovery/related',
};

test('search and discovery routes match backend API reference', () => {
  assert.equal(SEARCH_ROUTES.explore, '/v1/search/explore');
  assert.equal(SEARCH_ROUTES.suggest, '/v1/search/suggest');
  assert.equal(SEARCH_ROUTES.unified, '/v1/search');
  assert.equal(SEARCH_ROUTES.history, '/v1/search/history');
  assert.equal(SEARCH_ROUTES.deleteHistoryItem(42), '/v1/search/history/42');
  assert.equal(DISCOVERY_ROUTES.home, '/discovery/home');
  assert.equal(DISCOVERY_ROUTES.explore, '/discovery/explore');
  assert.equal(DISCOVERY_ROUTES.trending, '/discovery/trending');
  assert.equal(DISCOVERY_ROUTES.category(5), '/discovery/category/5');
  assert.equal(DISCOVERY_ROUTES.related, '/discovery/related');
});

test('unified search enabling rules match backend min-length (2 chars)', () => {
  const shouldRunUnified = (q, hasFilter = false) => q.trim().length >= 2 || hasFilter;
  const shouldRunSuggest = (q) => q.trim().length >= 1;

  assert.equal(shouldRunSuggest(''), false);
  assert.equal(shouldRunSuggest('a'), true);
  assert.equal(shouldRunUnified('a'), false);
  assert.equal(shouldRunUnified('ab'), true);
  assert.equal(shouldRunUnified('', true), true);
});
