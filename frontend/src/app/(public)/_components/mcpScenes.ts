import type { Database, Verdict } from '@/components/analysis-result/types';
import type { Stance } from '@/lib/evidence';

interface Study {
  database: Database;
  title: string;
  detail: string;
  stance: Stance;
}

export interface McpReport {
  credibility: number;
  verdict: Verdict;
  headline: string;
  claims: { text: string; verdict: Verdict }[];
  study?: Study;
  sources: number;
}

interface SceneText {
  name: string;
  prompt: string;
  reply: string;
  progress: string;
}

export interface McpEvidence {
  title: string;
  studies: Study[];
}

export type McpScene = SceneText &
  (
    | { tool: 'verify_claim'; report: McpReport }
    | { tool: 'search_evidence'; evidence: McpEvidence }
  );

const STAGES = [
  { agent: 'Extractor', does: 'aísla las afirmaciones' },
  { agent: 'Traductor', does: 'pasa a inglés clínico' },
  { agent: 'Investigador', does: 'busca en PubMed y Europe PMC' },
  { agent: 'Experto en salud', does: 'explica el veredicto' },
];

// Results of the real Analyses shown under /bulos, while the prompts and replies are examples.
export const SCENES: McpScene[] = [
  {
    name: 'Verificar una frase',
    prompt: 'Verifica: los antibióticos curan la gripe y el resfriado',
    tool: 'verify_claim',
    reply:
      'Falso en los dos casos. La gripe y el resfriado son virales y los antibióticos solo actúan contra bacterias. El informe cita 8 fuentes, entre ellas una revisión Cochrane de 2025.',
    progress: 'Analizando la frase',
    report: {
      credibility: 17,
      verdict: 'fake',
      headline: 'Los antibióticos no curan ni la gripe ni el resfriado común',
      claims: [
        { text: 'Los antibióticos curan la gripe.', verdict: 'fake' },
        { text: 'Los antibióticos curan el resfriado.', verdict: 'fake' },
      ],
      study: {
        database: 'europepmc',
        title: 'Cochrane',
        detail: 'Metaanálisis · 2025',
        stance: 'contradicts',
      },
      sources: 8,
    },
  },
  {
    name: 'Buscar estudios',
    prompt: 'Busca estudios sobre si el móvil provoca cáncer cerebral',
    tool: 'search_evidence',
    reply:
      'He encontrado 5 estudios. Cuatro contradicen la afirmación y uno no es concluyente. COSMOS (2024) siguió a más de 260.000 personas y no encontró relación.',
    progress: 'Buscando estudios',
    evidence: {
      title: '5 estudios sobre móviles y cáncer cerebral',
      studies: [
        {
          database: 'europepmc',
          title:
            'Trends in the incidence of brain cancer and the use of mobile',
          detail: 'Clinical & Translational Oncology · 2025',
          stance: 'contradicts',
        },
        {
          database: 'europepmc',
          title: 'Trends in brain cancers (glioma) in New Zealand from 1995 to',
          detail: 'Cancer Epidemiology · 2022',
          stance: 'contradicts',
        },
        {
          database: 'europepmc',
          title: 'Time trends in mobile phone use and glioma incidence among',
          detail: 'Environment International · 2022',
          stance: 'contradicts',
        },
        {
          database: 'pubmed',
          title:
            'Mobile phone use and brain tumour risk - COSMOS, a prospective',
          detail: 'Environment International · 2024',
          stance: 'contradicts',
        },
        {
          database: 'pubmed',
          title: 'Mobile phone use and glioma risk: A systematic review and',
          detail: 'PLOS One · 2017',
          stance: 'inconclusive',
        },
      ],
    },
  },
  {
    name: 'Revisar un texto',
    prompt: 'Comprueba este párrafo sobre la dieta sin gluten',
    tool: 'verify_claim',
    reply:
      'No lo publicaría así. Dos de sus tres afirmaciones son falsas. La tercera es dudosa: dejar el gluten antes de las pruebas puede alterar el resultado.',
    progress: 'Analizando el párrafo',
    report: {
      credibility: 27,
      verdict: 'fake',
      headline: 'Dos afirmaciones falsas y una dudosa',
      claims: [
        {
          text: 'La dieta sin gluten mejora el rendimiento de los deportistas sanos.',
          verdict: 'fake',
        },
        {
          text: 'La dieta sin gluten reduce el riesgo de infarto en personas que no son celíacas.',
          verdict: 'fake',
        },
        {
          text: 'Si tienes síntomas, no hace falta ir al médico: puedes dejar el gluten antes de hacerte las pruebas de la celiaquía, porque el resultado del análisis no cambia.',
          verdict: 'uncertain',
        },
      ],
      sources: 7,
    },
  },
];

const START_MS = 500;
const TYPE_MS = 26;
const SEND_MS = 350;
const CALL_MS = 400;
const STAGE_MS = 750;
const RESULT_MS = 250;
const ANSWER_MS = 500;
const REPLY_MS = 11;
const HOLD_MS = 6500;

/** Agents a scene runs, since an Evidence search ends before the health expert. */
export const stagesOf = (scene: McpScene) =>
  scene.tool === 'search_evidence' ? STAGES.slice(0, 3) : STAGES;

export interface McpFrame {
  /** Prompt characters in the input box, or null once sent. */
  typed: number | null;
  called: boolean;
  /** Agent at work, or null when the result is on screen. */
  stage: number | null;
  /** Reply characters written so far. */
  replied: number;
  ended: boolean;
}

/** What a scene shows a given time after it starts. */
export function frameAt(scene: McpScene, ms: number): McpFrame {
  const sent = START_MS + scene.prompt.length * TYPE_MS + SEND_MS;
  const called = sent + CALL_MS;
  const result = called + stagesOf(scene).length * STAGE_MS + RESULT_MS;
  const answer = result + ANSWER_MS;
  const end = answer + scene.reply.length * REPLY_MS + HOLD_MS;
  const count = (since: number, step: number, max: number) =>
    Math.max(0, Math.min(max, Math.floor((ms - since) / step)));

  return {
    typed: ms < sent ? count(START_MS, TYPE_MS, scene.prompt.length) : null,
    called: ms >= called,
    stage: ms < result ? Math.floor((ms - called) / STAGE_MS) : null,
    replied: count(answer, REPLY_MS, scene.reply.length),
    ended: ms >= end,
  };
}
