// tests/shareDeepLink.test.cjs
// Verifies shared link URL parsing for redirecting incoming deep links & universal links
// directly to the corresponding news story or community post inside the app.

const test = require('node:test');
const assert = require('node:assert/strict');

function parseShareDeepLink(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  try {
    const normalized = trimmed.replace(
      /^(hyperlocalnews|com\.hypernews\.app|exp\+hyperlocal-news):\/\//i,
      'https://app.local/'
    );
    const parsed = new URL(normalized);
    const host = parsed.hostname.toLowerCase();

    const isKnownHost =
      host === 'app.local' ||
      host === 'hypernews-production.up.railway.app' ||
      host === 'citynewstelugu.com' ||
      host === 'www.citynewstelugu.com';
    if (!isKnownHost) return null;

    const segments = parsed.pathname.split('/').filter(Boolean);
    if (segments.length < 2) return null;

    const section = segments[0].toLowerCase();
    const id = decodeURIComponent(segments[1]);
    if (!id) return null;

    const typeParam = parsed.searchParams.get('type')?.toLowerCase();
    if (section === 'posts' || section === 'post' || typeParam === 'post') {
      return { pathname: '/posts/[id]', params: { id } };
    }

    if (section === 'news' || section === 'v1') {
      return { pathname: '/news/[id]', params: { id } };
    }

    return null;
  } catch {
    return null;
  }
}

test('parses universal news & post share URLs', () => {
  assert.deepEqual(parseShareDeepLink('https://hypernews-production.up.railway.app/news/och2e5'), {
    pathname: '/news/[id]',
    params: { id: 'och2e5' },
  });
  assert.deepEqual(parseShareDeepLink('https://hypernews-production.up.railway.app/v1/och2e5'), {
    pathname: '/news/[id]',
    params: { id: 'och2e5' },
  });
  assert.deepEqual(parseShareDeepLink('https://citynewstelugu.com/news/och2e5'), {
    pathname: '/news/[id]',
    params: { id: 'och2e5' },
  });
  assert.deepEqual(parseShareDeepLink('https://www.citynewstelugu.com/posts/post_42'), {
    pathname: '/posts/[id]',
    params: { id: 'post_42' },
  });
});

test('parses custom app scheme deep links', () => {
  assert.deepEqual(parseShareDeepLink('hyperlocalnews://news/och2e5'), {
    pathname: '/news/[id]',
    params: { id: 'och2e5' },
  });
  assert.deepEqual(parseShareDeepLink('hyperlocalnews://news/99?type=post'), {
    pathname: '/posts/[id]',
    params: { id: '99' },
  });
  assert.deepEqual(parseShareDeepLink('com.hypernews.app://news/abc123'), {
    pathname: '/news/[id]',
    params: { id: 'abc123' },
  });
});

test('ignores external or malformed URLs', () => {
  assert.equal(parseShareDeepLink('https://thehindu.com/news/123'), null);
  assert.equal(parseShareDeepLink('https://citynewstelugu.com/'), null);
  assert.equal(parseShareDeepLink(''), null);
  assert.equal(parseShareDeepLink(null), null);
});
