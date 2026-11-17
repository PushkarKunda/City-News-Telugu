const test = require('node:test');
const assert = require('node:assert');

test('News Detail Normalization and Fallback Rules', async (t) => {
  function normalizeArticle(raw) {
    if (!raw || typeof raw !== 'object') return raw;

    const category_names = Array.isArray(raw.category_names) && raw.category_names.length > 0
      ? raw.category_names
      : Array.isArray(raw.categories) && raw.categories.length > 0
        ? raw.categories.map((c) => (typeof c === 'string' ? c : c.name || c.category_name)).filter(Boolean)
        : [];

    const source = raw.source_name || raw.source || raw.publisher_name || 'Editorial Team';

    const location = raw.location && typeof raw.location === 'object'
      ? raw.location
      : {
          district: raw.district_name || null,
          city: raw.city_name || null,
          state: raw.state_name || null,
        };

    const views = raw.views ?? raw.engagement?.views ?? 0;
    const likes = raw.likes ?? raw.engagement?.likes ?? 0;
    const comments = raw.comments ?? raw.engagement?.comments ?? raw.comments_count ?? 0;
    const shares = raw.shares ?? raw.engagement?.shares ?? 0;

    return {
      ...raw,
      category_names,
      source,
      location,
      views,
      likes,
      comments,
      shares,
      is_breaking: Boolean(raw.is_breaking),
    };
  }

  await t.test('Normalizes backend raw article with nested engagement and source_name', () => {
    const rawBackendArticle = {
      news_uid: '5ev86o',
      title: 'Telugu News Headline',
      summary: 'Story summary in Telugu...',
      source_name: 'TV9 Telugu',
      engagement: {
        views: 120,
        likes: 15,
        comments: 4,
        shares: 2,
      },
      categories: [{ id: 1, name: 'Politics' }],
      district_name: 'Bapatla',
    };

    const normalized = normalizeArticle(rawBackendArticle);
    assert.strictEqual(normalized.news_uid, '5ev86o');
    assert.strictEqual(normalized.source, 'TV9 Telugu');
    assert.deepStrictEqual(normalized.category_names, ['Politics']);
    assert.strictEqual(normalized.location.district, 'Bapatla');
    assert.strictEqual(normalized.views, 120);
    assert.strictEqual(normalized.likes, 15);
    assert.strictEqual(normalized.comments, 4);
    assert.strictEqual(normalized.shares, 2);
  });

  await t.test('Provides safe defaults when fields are missing', () => {
    const minimal = { news_uid: 'abc123' };
    const normalized = normalizeArticle(minimal);

    assert.strictEqual(normalized.source, 'Editorial Team');
    assert.deepStrictEqual(normalized.category_names, []);
    assert.strictEqual(normalized.views, 0);
    assert.strictEqual(normalized.likes, 0);
    assert.strictEqual(normalized.comments, 0);
    assert.strictEqual(normalized.shares, 0);
    assert.strictEqual(normalized.is_breaking, false);
  });
});
