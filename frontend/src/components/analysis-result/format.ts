import Check from '@/assets/Check';
import Cross from '@/assets/Cross';
import WarningIcon from '@/assets/Warning';
import type { HistoryItem } from '@/lib/historyQuery';
import type { Database, Verdict } from './types';

// Single source of Verdict color classes, backed by semantic tokens.
export const VERDICT_META: Record<
  Verdict,
  {
    solid: string;
    stroke: string;
    soft: string;
    ink: string;
    onDark: string;
    pill: string;
    // Highlight of a claim's excerpt in the analysed text, and its swatch in the legend.
    mark: string;
    swatch: string;
  }
> = {
  real: {
    solid: 'bg-verdict-real',
    stroke: 'stroke-verdict-real',
    soft: 'bg-verdict-real-soft',
    ink: 'text-verdict-real-ink',
    onDark: 'text-verdict-real-on-dark',
    pill: 'bg-verdict-real-soft text-verdict-real-ink',
    mark: 'bg-verdict-real-soft decoration-verdict-real hover:bg-verdict-real/20',
    swatch: 'bg-verdict-real-soft border-verdict-real',
  },
  fake: {
    solid: 'bg-verdict-fake',
    stroke: 'stroke-verdict-fake',
    soft: 'bg-verdict-fake-soft',
    ink: 'text-verdict-fake-ink',
    onDark: 'text-verdict-fake-on-dark',
    pill: 'bg-verdict-fake-soft text-verdict-fake-ink',
    mark: 'bg-verdict-fake-soft decoration-verdict-fake hover:bg-verdict-fake/20',
    swatch: 'bg-verdict-fake-soft border-verdict-fake',
  },
  uncertain: {
    solid: 'bg-verdict-uncertain',
    stroke: 'stroke-verdict-uncertain',
    soft: 'bg-verdict-uncertain-soft',
    ink: 'text-verdict-uncertain-ink',
    onDark: 'text-verdict-uncertain-on-dark',
    pill: 'bg-verdict-uncertain-soft text-verdict-uncertain-ink',
    mark: 'bg-verdict-uncertain-soft decoration-verdict-uncertain hover:bg-verdict-uncertain/25',
    swatch: 'bg-verdict-uncertain-soft border-verdict-uncertain',
  },
  mixed: {
    solid: 'bg-verdict-mixed',
    stroke: 'stroke-verdict-mixed',
    soft: 'bg-verdict-mixed-soft',
    ink: 'text-verdict-mixed-ink',
    onDark: 'text-verdict-mixed-on-dark',
    pill: 'bg-verdict-mixed-soft text-verdict-mixed-ink',
    mark: 'bg-verdict-mixed-soft decoration-verdict-mixed hover:bg-verdict-mixed/20',
    swatch: 'bg-verdict-mixed-soft border-verdict-mixed',
  },
};

// Background of a shared report's preview image, by Verdict.
export const VERDICT_BAND: Record<Verdict, string> = {
  real: 'linear-gradient(135deg,#2bc488,#10a566 70%,#0c9059)',
  fake: 'linear-gradient(135deg,#e2607a,#d23c5d 70%,#c33051)',
  mixed: 'linear-gradient(135deg,#ee8c4f,#db6a28 70%,#c95d1f)',
  uncertain: 'linear-gradient(135deg,#e8b057,#d98e29 70%,#c97e1c)',
};

export function formatCoverage(value: number): string {
  return `${Math.round(value * 100)}%`;
}

// Readable domain of an analyzed link without «www.», or the text as is if it is not a valid URL.
export function displayHostname(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

// A Source's link without its protocol or trailing slash, as in «doi.org/10.1000/x».
export function displayUrl(url: string): string {
  return url.replace(/^https?:\/\//i, '').replace(/\/+$/, '');
}

export type AnalysisStatusKey = 'pending' | 'failed' | 'failed_no_claims';

// Status of an Analysis without a Verdict in lists, null once it has one.
export function getStatusKey(
  item: Pick<HistoryItem, 'status' | 'error_code'>
): AnalysisStatusKey | null {
  if (item.status === 'pending') return 'pending';
  if (item.status !== 'failed') return null;
  return item.error_code === 'NO_MEDICAL_CLAIMS'
    ? 'failed_no_claims'
    : 'failed';
}

// Title of an Analysis in lists, the Extractor's title, else the URL, the file name, the submitted text or the wording for none.
export function getAnalysisTitle(
  item: Pick<
    HistoryItem,
    'title' | 'source_type' | 'input_url' | 'file_filename' | 'input_text'
  >,
  untitled: string
): string {
  if (item.title) return item.title;
  if (item.source_type === 'url' && item.input_url) return item.input_url;
  if (item.source_type === 'file' && item.file_filename)
    return item.file_filename;
  if (item.input_text) return item.input_text;
  return untitled;
}

// Only PDFs are embedded in the viewer, while .txt and .md show their text.
export function isPdfFilename(name?: string | null): boolean {
  return Boolean(name && name.toLowerCase().endsWith('.pdf'));
}

// Look of a Source's stance on the claim it is linked to.
export function getStanceInfo(stance: string | null | undefined): {
  key: 'supports' | 'contradicts' | 'inconclusive';
  className: string;
  dot: string;
  Icon: typeof Check;
} | null {
  if (stance === 'supports') {
    return {
      key: 'supports',
      className: VERDICT_META.real.pill,
      dot: VERDICT_META.real.solid,
      Icon: Check,
    };
  }
  if (stance === 'contradicts') {
    return {
      key: 'contradicts',
      className: VERDICT_META.fake.pill,
      dot: VERDICT_META.fake.solid,
      Icon: Cross,
    };
  }
  if (stance === 'inconclusive') {
    return {
      key: 'inconclusive',
      className: VERDICT_META.uncertain.pill,
      dot: VERDICT_META.uncertain.solid,
      Icon: WarningIcon,
    };
  }
  return null;
}

// Name of the search each Source was found in.
export const DATABASE_LABEL: Record<Database, string> = {
  pubmed: 'PubMed',
  europepmc: 'Europe PMC',
  cima: 'CIMA',
  openfda: 'openFDA',
};

// Short name and colours on each Source's tile.
export const DATABASE_MARK: Record<
  Database,
  { abbr: string; className: string }
> = {
  pubmed: { abbr: 'PM', className: 'bg-db-pubmed-soft text-db-pubmed' },
  europepmc: {
    abbr: 'EPMC',
    className: 'bg-db-europepmc-soft text-db-europepmc',
  },
  cima: { abbr: 'CIMA', className: 'bg-db-cima-soft text-db-cima' },
  openfda: { abbr: 'FDA', className: 'bg-db-openfda-soft text-db-openfda' },
};
