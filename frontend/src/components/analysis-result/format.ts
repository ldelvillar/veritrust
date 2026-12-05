import Check from '@/assets/Check';
import Cross from '@/assets/Cross';
import WarningIcon from '@/assets/Warning';
import type { HistoryItem } from '@/lib/historyQuery';
import type { ConfidenceLevel, Database, StudyType, Verdict } from './types';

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
  }
> = {
  real: {
    label: 'Verdadero',
    solid: 'bg-verdict-real',
    soft: 'bg-verdict-real-soft',
    ink: 'text-verdict-real-ink',
    text: 'text-verdict-real',
    pill: 'bg-verdict-real-soft text-verdict-real-ink',
  },
  fake: {
    label: 'Falso',
    solid: 'bg-verdict-fake',
    soft: 'bg-verdict-fake-soft',
    ink: 'text-verdict-fake-ink',
    text: 'text-verdict-fake',
    pill: 'bg-verdict-fake-soft text-verdict-fake-ink',
  },
  uncertain: {
    label: 'Dudoso',
    solid: 'bg-verdict-uncertain',
    soft: 'bg-verdict-uncertain-soft',
    ink: 'text-verdict-uncertain-ink',
    text: 'text-verdict-uncertain',
    pill: 'bg-verdict-uncertain-soft text-verdict-uncertain-ink',
  },
  mixed: {
    label: 'Parcialmente falso',
    solid: 'bg-verdict-mixed',
    soft: 'bg-verdict-mixed-soft',
    ink: 'text-verdict-mixed-ink',
    text: 'text-verdict-mixed',
    pill: 'bg-verdict-mixed-soft text-verdict-mixed-ink',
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
  description: string;
  band: string;
} {
  if (verdict === 'real') {
    return {
      text: `Contenido ${VERDICT_LABEL.real.toLowerCase()}`,
      description:
        'Las fuentes médicas del informe respaldan todas las afirmaciones del contenido.',
      band: 'linear-gradient(135deg,#2bc488,#10a566 70%,#0c9059)',
    };
  }
  if (verdict === 'fake') {
    return {
      text: `Contenido ${VERDICT_LABEL.fake.toLowerCase()}`,
      description:
        'Las fuentes médicas del informe contradicen al menos una afirmación del contenido y no respaldan ninguna.',
      band: 'linear-gradient(135deg,#e2607a,#d23c5d 70%,#c33051)',
    };
  }
  if (verdict === 'mixed') {
    return {
      text: `Contenido ${VERDICT_LABEL.mixed.toLowerCase()}`,
      description:
        'El contenido mezcla afirmaciones respaldadas por fuentes médicas con otras que estas contradicen. Revisa el desglose para ver cuáles son falsas.',
      band: 'linear-gradient(135deg,#ee8c4f,#db6a28 70%,#c95d1f)',
    };
  }
  return {
    text: `Contenido ${VERDICT_LABEL.uncertain.toLowerCase()}`,
    description:
      'No se ha podido determinar con certeza la veracidad del contenido. Se recomienda consultar fuentes adicionales.',
    band: 'linear-gradient(135deg,#e8b057,#d98e29 70%,#c97e1c)',
  };
}

export function formatCoverage(value: number): string {
  return `${Math.round(value * 100)}%`;
}

// How long the pipeline took (submission to end), null if the row predates completed_at.
export function formatDuration(
  createdAt: string,
  completedAt?: string | null
): string | null {
  if (!completedAt) return null;
  const seconds = Math.round(
    (new Date(completedAt).getTime() - new Date(createdAt).getTime()) / 1000
  );
  if (!Number.isFinite(seconds) || seconds < 0) return null;
  return seconds < 60 ? `${seconds} s` : `${Math.round(seconds / 60)} min`;
}

// The backend sets the Confidence tiers alongside the Verdict bands, and this only labels them.
export const CONFIDENCE_LEVEL_LABEL: Record<ConfidenceLevel, string> = {
  high: 'Alta',
  medium: 'Media',
  low: 'Baja',
};

export function getClaimStyle(verdict: Verdict): {
  Icon: typeof Check;
  text: string;
  tile: string;
  pill: string;
} {
  if (verdict === 'fake') {
    return { Icon: Cross, text: VERDICT_META.fake.label, ...pillFor('fake') };
  }
  if (verdict === 'real') {
    return { Icon: Check, text: VERDICT_META.real.label, ...pillFor('real') };
  }
  return {
    Icon: WarningIcon,
    text: VERDICT_META.uncertain.label,
    ...pillFor('uncertain'),
  };
}

function pillFor(verdict: Verdict): { tile: string; pill: string } {
  return { tile: VERDICT_META[verdict].pill, pill: VERDICT_META[verdict].pill };
}

// Readable domain of an analyzed link without «www.», or the text as is if it is not a valid URL.
export function displayHostname(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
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

// "For / against" summary of a claim's Sources, in order.
export const STANCE_SUMMARY_META = [
  { key: 'supports', label: 'a favor', dot: VERDICT_META.real.solid },
  { key: 'contradicts', label: 'en contra', dot: VERDICT_META.fake.solid },
  {
    key: 'inconclusive',
    label: 'no concluyente',
    dot: VERDICT_META.uncertain.solid,
  },
] as const;

// Stance of a Source on the claim it is linked to.
export function getStanceInfo(
  stance: string | null | undefined
): { text: string; className: string } | null {
  if (stance === 'supports') {
    return { text: 'Respalda', className: VERDICT_META.real.pill };
  }
  if (stance === 'contradicts') {
    return { text: 'Contradice', className: VERDICT_META.fake.pill };
  }
  if (stance === 'inconclusive') {
    return { text: 'No concluyente', className: VERDICT_META.uncertain.pill };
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
};
