import Check from '@/assets/Check';
import Cross from '@/assets/Cross';
import WarningIcon from '@/assets/Warning';
import type { HistoryItem } from '@/lib/historyQuery';
import type { Database, StudyType, Verdict } from './types';

// Single source of Verdict label and color classes, backed by semantic tokens.
export const VERDICT_META: Record<
  Verdict,
  {
    label: string;
    solid: string;
    soft: string;
    ink: string;
    text: string;
    pill: string;
    // Highlight of a claim's excerpt in the analysed text, and its swatch in the legend.
    mark: string;
    swatch: string;
  }
> = {
  real: {
    label: 'Verdadero',
    solid: 'bg-verdict-real',
    soft: 'bg-verdict-real-soft',
    ink: 'text-verdict-real-ink',
    text: 'text-verdict-real',
    pill: 'bg-verdict-real-soft text-verdict-real-ink',
    mark: 'bg-verdict-real-soft decoration-verdict-real hover:bg-verdict-real/20',
    swatch: 'bg-verdict-real-soft border-verdict-real',
  },
  fake: {
    label: 'Falso',
    solid: 'bg-verdict-fake',
    soft: 'bg-verdict-fake-soft',
    ink: 'text-verdict-fake-ink',
    text: 'text-verdict-fake',
    pill: 'bg-verdict-fake-soft text-verdict-fake-ink',
    mark: 'bg-verdict-fake-soft decoration-verdict-fake hover:bg-verdict-fake/20',
    swatch: 'bg-verdict-fake-soft border-verdict-fake',
  },
  uncertain: {
    label: 'Dudoso',
    solid: 'bg-verdict-uncertain',
    soft: 'bg-verdict-uncertain-soft',
    ink: 'text-verdict-uncertain-ink',
    text: 'text-verdict-uncertain',
    pill: 'bg-verdict-uncertain-soft text-verdict-uncertain-ink',
    mark: 'bg-verdict-uncertain-soft decoration-verdict-uncertain hover:bg-verdict-uncertain/25',
    swatch: 'bg-verdict-uncertain-soft border-verdict-uncertain',
  },
  mixed: {
    label: 'Parcialmente falso',
    solid: 'bg-verdict-mixed',
    soft: 'bg-verdict-mixed-soft',
    ink: 'text-verdict-mixed-ink',
    text: 'text-verdict-mixed',
    pill: 'bg-verdict-mixed-soft text-verdict-mixed-ink',
    mark: 'bg-verdict-mixed-soft decoration-verdict-mixed hover:bg-verdict-mixed/20',
    swatch: 'bg-verdict-mixed-soft border-verdict-mixed',
  },
};

// Single Verdict vocabulary for the whole product.
export const VERDICT_LABEL: Record<Verdict, string> = {
  real: VERDICT_META.real.label,
  fake: VERDICT_META.fake.label,
  uncertain: VERDICT_META.uncertain.label,
  mixed: VERDICT_META.mixed.label,
};

export function getVerdictInfo(verdict: Verdict): {
  text: string;
  band: string;
} {
  if (verdict === 'real') {
    return {
      text: `Contenido ${VERDICT_LABEL.real.toLowerCase()}`,
      band: 'linear-gradient(135deg,#2bc488,#10a566 70%,#0c9059)',
    };
  }
  if (verdict === 'fake') {
    return {
      text: `Contenido ${VERDICT_LABEL.fake.toLowerCase()}`,
      band: 'linear-gradient(135deg,#e2607a,#d23c5d 70%,#c33051)',
    };
  }
  if (verdict === 'mixed') {
    return {
      text: `Contenido ${VERDICT_LABEL.mixed.toLowerCase()}`,
      band: 'linear-gradient(135deg,#ee8c4f,#db6a28 70%,#c95d1f)',
    };
  }
  return {
    text: `Contenido ${VERDICT_LABEL.uncertain.toLowerCase()}`,
    band: 'linear-gradient(135deg,#e8b057,#d98e29 70%,#c97e1c)',
  };
}

export function formatCoverage(value: number): string {
  return `${Math.round(value * 100)}%`;
}

// Count with its noun, as in "1 fuente" or "3 fuentes".
export function pluralize(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`;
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

export const STATUS_LABEL: Record<AnalysisStatusKey | 'done', string> = {
  done: 'Completado',
  pending: 'En curso',
  failed: 'Fallido',
  failed_no_claims: 'Sin afirmaciones',
};

// Title of an Analysis in lists, the Extractor's title, else the URL, the file name or the submitted text.
export function getAnalysisTitle(
  item: Pick<
    HistoryItem,
    'title' | 'source_type' | 'input_url' | 'file_filename' | 'input_text'
  >
): string {
  if (item.title) return item.title;
  if (item.source_type === 'url' && item.input_url) return item.input_url;
  if (item.source_type === 'file' && item.file_filename)
    return item.file_filename;
  if (item.input_text) return item.input_text;
  return 'Análisis sin título';
}

// Only PDFs are embedded in the viewer, while .txt and .md show their text.
export function isPdfFilename(name?: string | null): boolean {
  return Boolean(name && name.toLowerCase().endsWith('.pdf'));
}

// Stance of a Source on the claim it is linked to.
export function getStanceInfo(stance: string | null | undefined): {
  text: string;
  className: string;
  dot: string;
  Icon: typeof Check;
} | null {
  if (stance === 'supports') {
    return {
      text: 'Respalda',
      className: VERDICT_META.real.pill,
      dot: VERDICT_META.real.solid,
      Icon: Check,
    };
  }
  if (stance === 'contradicts') {
    return {
      text: 'Contradice',
      className: VERDICT_META.fake.pill,
      dot: VERDICT_META.fake.solid,
      Icon: Cross,
    };
  }
  if (stance === 'inconclusive') {
    return {
      text: 'No concluyente',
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

// Kind of publication each Source is, as its database names it.
export const STUDY_TYPE_LABEL: Record<StudyType, string> = {
  meta_analysis: 'Metaanálisis',
  systematic_review: 'Revisión sistemática',
  guideline: 'Guía clínica',
  rct: 'Ensayo aleatorizado',
  clinical_trial: 'Ensayo clínico',
  observational: 'Estudio observacional',
  case_report: 'Caso clínico',
  review: 'Revisión',
  drug_label: 'Ficha técnica',
  animal: 'Estudio en animales',
  in_vitro: 'Estudio de laboratorio',
};
