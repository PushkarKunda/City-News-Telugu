const test = require('node:test');
const assert = require('node:assert/strict');

// Replicate isValidWebUrl logic for NodeJS test verification
function isValidWebUrl(url) {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed || trimmed.length < 5) return false;

  const lower = trimmed.toLowerCase();
  if (
    lower === '#' ||
    lower === 'null' ||
    lower === 'undefined' ||
    lower === 'none' ||
    lower === 'n/a' ||
    lower === 'about:blank' ||
    lower === 'http://' ||
    lower === 'https://' ||
    lower.startsWith('javascript:') ||
    lower.startsWith('mailto:') ||
    lower.startsWith('tel:')
  ) {
    return false;
  }

  try {
    const full = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    const parsed = new URL(full);
    const host = parsed.hostname.toLowerCase();
    return (
      (parsed.protocol === 'http:' || parsed.protocol === 'https:') &&
      Boolean(host) &&
      host.includes('.') &&
      !host.startsWith('.') &&
      !host.endsWith('.') &&
      host !== 'localhost'
    );
  } catch {
    return false;
  }
}

// Router destination decider
function resolveReadMoreDestination(item, itemType = 'news') {
  const contentUid = item.news_uid || item.post_uid || item.id || item.uid;
  const hasWebPage = isValidWebUrl(item.source_url);

  if (hasWebPage && item.source_url) {
    return {
      type: 'webview',
      pathname: '/webview',
      params: {
        url: item.source_url.trim(),
        title: item.title,
        source: item.source_name || item.source || '',
        articleId: contentUid ? String(contentUid) : '',
        articleType: itemType,
      },
    };
  }

  // Fallback edgecase: Show full news story inside app
  return {
    type: 'internal_reader',
    pathname: itemType === 'post' ? `/posts/${contentUid}` : `/news/${contentUid}`,
    params: {
      id: String(contentUid),
      type: itemType,
    },
  };
}

test('Valid Web URL Validation across all Edge Cases', () => {
  // Legitimate news URLs
  assert.equal(isValidWebUrl('https://www.eenadu.net/telugu-news/12345'), true);
  assert.equal(isValidWebUrl('http://sakshi.com/news/andhra-pradesh'), true);
  assert.equal(isValidWebUrl('andhrajyothy.com/national/article'), true);
  assert.equal(isValidWebUrl('https://telugu.news18.com/news/sports'), true);

  // Missing / empty edge cases
  assert.equal(isValidWebUrl(undefined), false);
  assert.equal(isValidWebUrl(null), false);
  assert.equal(isValidWebUrl(''), false);
  assert.equal(isValidWebUrl('   '), false);

  // Mock / placeholder string edge cases
  assert.equal(isValidWebUrl('#'), false);
  assert.equal(isValidWebUrl('null'), false);
  assert.equal(isValidWebUrl('undefined'), false);
  assert.equal(isValidWebUrl('N/A'), false);
  assert.equal(isValidWebUrl('none'), false);
  assert.equal(isValidWebUrl('http://'), false);
  assert.equal(isValidWebUrl('https://'), false);

  // Script / protocol edge cases
  assert.equal(isValidWebUrl('javascript:void(0)'), false);
  assert.equal(isValidWebUrl('javascript:;'), false);
  assert.equal(isValidWebUrl('mailto:editor@news.com'), false);
  assert.equal(isValidWebUrl('tel:9999999999'), false);

  // Broken host / local network edge cases
  assert.equal(isValidWebUrl('http://localhost:3000'), false);
  assert.equal(isValidWebUrl('internal_server'), false);
});

test('Read More Edge Case Navigation Decision Rules', () => {
  // Case A: Story has a valid publisher webpage
  const storyWithWebpage = {
    news_uid: 'news-101',
    title: 'Historic rainfall in Godavari district',
    source_url: 'https://eenadu.net/rain-update',
    source_name: 'Eenadu',
  };
  const destA = resolveReadMoreDestination(storyWithWebpage, 'news');
  assert.equal(destA.type, 'webview');
  assert.equal(destA.pathname, '/webview');
  assert.equal(destA.params.url, 'https://eenadu.net/rain-update');
  assert.equal(destA.params.articleId, 'news-101');

  // Case B: Story does NOT contain a webpage (undefined source_url) -> Show full news in app
  const storyWithoutWebpage = {
    news_uid: 'news-102',
    title: 'Local election update',
    source_url: undefined,
    source: 'City News Bureau',
  };
  const destB = resolveReadMoreDestination(storyWithoutWebpage, 'news');
  assert.equal(destB.type, 'internal_reader');
  assert.equal(destB.pathname, '/news/news-102');

  // Case C: Story has mock/empty placeholder source_url -> Fallback to full news in app
  const storyWithMockUrl = {
    news_uid: 'news-103',
    title: 'Power outage scheduled in Guntur',
    source_url: 'javascript:void(0)',
    source: 'Power Grid',
  };
  const destC = resolveReadMoreDestination(storyWithMockUrl, 'news');
  assert.equal(destC.type, 'internal_reader');
  assert.equal(destC.pathname, '/news/news-103');

  // Case D: Community user post (no webpage) -> Show full post in app
  const userPost = {
    post_uid: 'post-201',
    title: 'Traffic jam at Benz Circle',
    source_url: null,
  };
  const destD = resolveReadMoreDestination(userPost, 'post');
  assert.equal(destD.type, 'internal_reader');
  assert.equal(destD.pathname, '/posts/post-201');
});
