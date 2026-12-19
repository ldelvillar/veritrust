import type { ClaimType } from '@/components/analysis-result/types';

// A run of the analysed text, linked to the claim it states, and that claim's verdict, when it is one's excerpt.
export type Segment =
  | { text: string; claim?: undefined }
  | { text: string; claim: number; verdict: ClaimType['verdict'] };

export interface AnnotatedText {
  segments: Segment[];
  // Indices of the claims marked in the text, the ones whose cards link back to it.
  anchored: Set<number>;
}

// Splits the text at each claim's excerpt, skipping excerpts it lacks and any that overlap one earlier in the text.
export function annotate(text: string, claims: ClaimType[]): AnnotatedText {
  const spans = claims
    .map((claim, index) => ({
      index,
      verdict: claim.verdict,
      excerpt: claim.excerpt ?? '',
      start: claim.excerpt ? text.indexOf(claim.excerpt) : -1,
    }))
    .filter(span => span.start >= 0)
    .sort((a, b) => a.start - b.start || a.index - b.index);

  const segments: Segment[] = [];
  const anchored = new Set<number>();
  let position = 0;
  for (const span of spans) {
    if (span.start < position) continue;
    if (span.start > position) {
      segments.push({ text: text.slice(position, span.start) });
    }
    segments.push({
      text: span.excerpt,
      claim: span.index,
      verdict: span.verdict,
    });
    anchored.add(span.index);
    position = span.start + span.excerpt.length;
  }
  if (position < text.length) segments.push({ text: text.slice(position) });
  return { segments, anchored };
}
