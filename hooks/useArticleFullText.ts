import { useQuery } from '@tanstack/react-query';
import { extractArticleParagraphs } from '@/services/articleExtractor';

/**
 * Hook to fetch and extract the full news story text directly from publisher URLs
 * Returns clean paragraphs array.
 */
export function useArticleFullText(sourceUrl?: string | null) {
  return useQuery({
    queryKey: ['article-full-text', sourceUrl],
    queryFn: async ({ signal }) => {
      if (!sourceUrl) return [];
      try {
        const res = await fetch(sourceUrl, {
          signal,
          headers: {
            'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
            'User-Agent':
              'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
          },
        });
        if (!res.ok) return [];
        const html = await res.text();
        return extractArticleParagraphs(html);
      } catch (err) {
        console.warn('[useArticleFullText] Failed to fetch source article text:', err);
        return [];
      }
    },
    enabled: Boolean(sourceUrl),
    staleTime: 1000 * 60 * 60 * 24, // Cache for 24 hours
    gcTime: 1000 * 60 * 60 * 48,
    retry: 1,
  });
}
