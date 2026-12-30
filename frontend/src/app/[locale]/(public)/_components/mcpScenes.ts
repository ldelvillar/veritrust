import type { useTranslations } from 'next-intl';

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
  { agent: 'extractor', does: 'extracts' },
  { agent: 'translator', does: 'translates' },
  { agent: 'researcher', does: 'searches' },
  { agent: 'expert', does: 'explains' },
] as const;

const STUDIES: Study[] = [
  {
    database: 'europepmc',
    title: 'Trends in the incidence of brain cancer and the use of mobile',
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
    title: 'Mobile phone use and brain tumour risk - COSMOS, a prospective',
    detail: 'Environment International · 2024',
    stance: 'contradicts',
  },
  {
    database: 'pubmed',
    title: 'Mobile phone use and glioma risk: A systematic review and',
    detail: 'PLOS One · 2017',
    stance: 'inconclusive',
  },
];

type McpTranslator = ReturnType<typeof useTranslations<'homeClient.mcp'>>;

// Results of the real Analyses shown under /bulos, while the prompts and replies are examples.
export const buildScenes = (t: McpTranslator): McpScene[] => [
  {
    name: t('phrase.name'),
    prompt: t('phrase.prompt'),
    tool: 'verify_claim',
    reply: t('phrase.reply'),
    progress: t('phrase.progress'),
    report: {
      credibility: 17,
      verdict: 'fake',
      headline: t('phrase.headline'),
      claims: [
        { text: t('phrase.claim1'), verdict: 'fake' },
        { text: t('phrase.claim2'), verdict: 'fake' },
      ],
      study: {
        database: 'europepmc',
        title: 'Cochrane',
        detail: t('phrase.study'),
        stance: 'contradicts',
      },
      sources: 8,
    },
  },
  {
    name: t('search.name'),
    prompt: t('search.prompt'),
    tool: 'search_evidence',
    reply: t('search.reply'),
    progress: t('search.progress'),
    evidence: {
      title: t('search.headline'),
      studies: STUDIES,
    },
  },
  {
    name: t('text.name'),
    prompt: t('text.prompt'),
    tool: 'verify_claim',
    reply: t('text.reply'),
    progress: t('text.progress'),
    report: {
      credibility: 27,
      verdict: 'fake',
      headline: t('text.headline'),
      claims: [
        { text: t('text.claim1'), verdict: 'fake' },
        { text: t('text.claim2'), verdict: 'fake' },
        { text: t('text.claim3'), verdict: 'uncertain' },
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
