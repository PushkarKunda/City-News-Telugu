/**
 * Utility to parse and extract clean readable article paragraphs
 * from syndicated news publisher websites (TV9 Telugu, Sakshi, Eenadu, etc.)
 */
export function extractArticleParagraphs(html: string): string[] {
  if (!html || typeof html !== 'string') return [];

  // Strip scripts, styles, navs, headers, footers, forms, svg, and aside
  const clean = html
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, '')
    .replace(/<nav\b[^<]*(?:(?!<\/nav>)<[^<]*)*<\/nav>/gi, '')
    .replace(/<header\b[^<]*(?:(?!<\/header>)<[^<]*)*<\/header>/gi, '')
    .replace(/<footer\b[^<]*(?:(?!<\/footer>)<[^<]*)*<\/footer>/gi, '')
    .replace(/<aside\b[^<]*(?:(?!<\/aside>)<[^<]*)*<\/aside>/gi, '')
    .replace(/<svg\b[^<]*(?:(?!<\/svg>)<[^<]*)*<\/svg>/gi, '');

  const pRegex = /<p[^>]*>([\s\S]*?)<\/p>/gi;
  let match: RegExpExecArray | null;
  const paragraphs: string[] = [];
  const seen = new Set<string>();

  while ((match = pRegex.exec(clean)) !== null) {
    let text = match[1]
      .replace(/<br\s*[\/]?>/gi, '\n')
      .replace(/<[^>]+>/g, '')
      .trim();

    // Decode common HTML entities
    text = text
      .replace(/&nbsp;/g, ' ')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/&#8217;/g, "'")
      .replace(/&#8216;/g, "'")
      .replace(/&#8220;/g, '"')
      .replace(/&#8221;/g, '"')
      .replace(/&#8211;/g, '–')
      .replace(/&#8212;/g, '—')
      .replace(/\s+/g, ' ')
      .trim();

    // Filter out boilerplate, short snippets, scripts, tracking pixels, and styles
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
