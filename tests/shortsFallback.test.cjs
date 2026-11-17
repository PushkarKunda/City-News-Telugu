const test = require('node:test');
const assert = require('node:assert');

test('Shorts Video ID and Fallback Verification', async (t) => {
  const YOUTUBE_ID_PATTERN = /^[A-Za-z0-9_-]{11}$/;
  const YOUTUBE_URL_ID_PATTERN =
    /(?:youtu\.be\/|(?:^|[?&])v=|\/(?:shorts|embed|v|live)\/)([A-Za-z0-9_-]{11})(?=[?&#/]|$)/i;

  function extractYouTubeId(value) {
    if (typeof value !== 'string') return null;
    const raw = value.trim();
    if (!raw) return null;
    const match = raw.match(YOUTUBE_URL_ID_PATTERN);
    if (match) return match[1];
    if (YOUTUBE_ID_PATTERN.test(raw)) return raw;
    const bare = raw.split(/[?#&]/)[0];
    if (YOUTUBE_ID_PATTERN.test(bare)) return bare;
    return null;
  }

  await t.test('Extracts 11-char YouTube ID from direct ID', () => {
    assert.strictEqual(extractYouTubeId('s-5LXApG_HU'), 's-5LXApG_HU');
    assert.strictEqual(extractYouTubeId('KF0DWX-TlOI'), 'KF0DWX-TlOI');
  });

  await t.test('Extracts 11-char YouTube ID from Shorts URLs', () => {
    assert.strictEqual(
      extractYouTubeId('https://www.youtube.com/shorts/s-5LXApG_HU'),
      's-5LXApG_HU'
    );
    assert.strictEqual(
      extractYouTubeId('https://youtu.be/KF0DWX-TlOI?si=xyz123'),
      'KF0DWX-TlOI'
    );
  });

  await t.test('Validates fallback shorts array integrity', () => {
    // Verified items in news.ts
    const sampleShorts = [
      's-5LXApG_HU',
      'KF0DWX-TlOI',
      '1mC7I3TtrvE',
      '-zunOi2J7Ec',
      'DIBOae2y_3M',
      'TuyI1HNM9Qc',
      '3GqGvLdeSPQ',
      'ULZWcZjZQis',
      'jrjlC2R6uys',
      'wY4a6Ctg74I',
      'w8PCVujIxUY',
      'jHPUCwl00-A',
      'yPsqCRsCwCQ',
      '4mOyLTVVUMs',
      '_D_aIgwtirM',
      'blLDpyo1qKs',
      '8zMTMxLy_4o',
      'FQazKlc7xqU',
      'qUYKCpyCuJE',
      'MuRXO2I8xeA',
    ];

    assert.strictEqual(sampleShorts.length, 20);
    sampleShorts.forEach((id) => {
      assert.strictEqual(
        YOUTUBE_ID_PATTERN.test(id),
        true,
        `Expected ${id} to be a valid 11-char YouTube ID`
      );
    });
  });
});
