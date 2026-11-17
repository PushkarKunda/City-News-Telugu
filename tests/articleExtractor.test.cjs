const test = require('node:test');
const assert = require('node:assert');

test('Article Text Extraction from HTML', async (t) => {
  function extractArticleParagraphs(html) {
    if (!html || typeof html !== 'string') return [];

    const clean = html
      .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
      .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, '')
      .replace(/<nav\b[^<]*(?:(?!<\/nav>)<[^<]*)*<\/nav>/gi, '')
      .replace(/<header\b[^<]*(?:(?!<\/header>)<[^<]*)*<\/header>/gi, '')
      .replace(/<footer\b[^<]*(?:(?!<\/footer>)<[^<]*)*<\/footer>/gi, '')
      .replace(/<aside\b[^<]*(?:(?!<\/aside>)<[^<]*)*<\/aside>/gi, '')
      .replace(/<svg\b[^<]*(?:(?!<\/svg>)<[^<]*)*<\/svg>/gi, '');

    const pRegex = /<p[^>]*>([\s\S]*?)<\/p>/gi;
    let match;
    const paragraphs = [];
    const seen = new Set();

    while ((match = pRegex.exec(clean)) !== null) {
      let text = match[1]
        .replace(/<br\s*[\/]?>/gi, '\n')
        .replace(/<[^>]+>/g, '')
        .trim();

      text = text
        .replace(/&nbsp;/g, ' ')
        .replace(/&amp;/g, '&')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
        .replace(/\s+/g, ' ')
        .trim();

      if (
        text.length > 35 &&
        !seen.has(text) &&
        !text.toLowerCase().includes('copyright') &&
        !text.toLowerCase().includes('all rights reserved') &&
        !text.includes('var ') &&
        !text.includes('display:') &&
        !text.includes('{') &&
        !text.includes('}')
      ) {
        seen.add(text);
        paragraphs.push(text);
      }
    }

    return paragraphs;
  }

  await t.test('Extracts legitimate story paragraphs while stripping boilerplate and scripts', () => {
    const sampleHtml = `
      <!DOCTYPE html>
      <html>
        <head>
          <style>p { color: red; }</style>
          <script>var x = 10;</script>
        </head>
        <body>
          <header><p>Header site navigation link</p></header>
          <article>
            <p>విరిగిన ఎముకలను మళ్ళీ అతుక్కునేలా చేసి మిమ్మల్ని శక్తివంతులుగా మార్చే పొడి.. బెస్ట్ ఆర్గానిక్ మెడిసిన్.</p>
            <p>Short</p>
            <p>నల్లేరు కాడ కారం పొడికి కావాల్సిన పదార్ధాలు : నల్లేరు కాడ ముక్కలు, 10 వెల్లుల్లి రెబ్బలు, 5 ఎండుమిర్చి.</p>
          </article>
          <footer><p>Copyright 2026. All rights reserved.</p></footer>
        </body>
      </html>
    `;

    const paras = extractArticleParagraphs(sampleHtml);
    assert.strictEqual(paras.length, 2);
    assert.match(paras[0], /విరిగిన ఎముకలను/);
    assert.match(paras[1], /నల్లేరు కాడ/);
  });

  await t.test('Gracefully handles empty or non-string inputs', () => {
    assert.deepStrictEqual(extractArticleParagraphs(''), []);
    assert.deepStrictEqual(extractArticleParagraphs(null), []);
    assert.deepStrictEqual(extractArticleParagraphs(undefined), []);
  });
});
