import { describe, expect, it } from 'vitest';
import { createTranslator } from 'next-intl';
import type { ReportView } from '@/components/analysis-result/types';
import messages from '../../../../../messages/es.json';
import { REPORT as antibiotics } from '../(spanish)/bulos/antibioticos-gripe-resfriado/report';
import { REPORT as gluten } from '../(spanish)/bulos/dieta-sin-gluten/report';
import { REPORT as phones } from '../(spanish)/bulos/moviles-cancer/report';
import { buildScenes, frameAt } from './mcpScenes';

const SCENES = buildScenes(
  createTranslator({ locale: 'es', messages, namespace: 'homeClient.mcp' })
);
const [phrase, search, text] = SCENES;

describe('buildScenes', () => {
  it.each<[string, (typeof SCENES)[number], ReportView]>([
    ['antibiotics', phrase, antibiotics],
    ['gluten', text, gluten],
  ])('shows the results of the real %s report', (_, scene, report) => {
    expect(scene).toMatchObject({
      report: {
        credibility: report.credibility,
        verdict: report.verdict,
        sources: report.sources?.length,
        claims: report.claims?.map(({ text, verdict }) => ({ text, verdict })),
      },
    });
  });

  it('lists the studies of the real mobile phone report', () => {
    if (search.tool !== 'search_evidence') throw new Error('wrong scene');
    const { studies } = search.evidence;
    expect(studies).toHaveLength(phones.sources!.length);
    phones.sources!.forEach((source, i) => {
      expect(source.title.startsWith(studies[i].title)).toBe(true);
      expect(studies[i].database).toBe(source.database);
      expect(studies[i].stance).toBe(source.statements![0].stance);
      expect(studies[i].detail).toContain(source.year);
    });
  });
});

describe('frameAt', () => {
  it('opens a scene with an empty input and nothing sent', () => {
    expect(frameAt(phrase, 0)).toMatchObject({
      typed: 0,
      called: false,
      replied: 0,
      ended: false,
    });
  });

  it('writes no reply while the agents are still working', () => {
    for (let ms = 0; ms < 20_000; ms += 40) {
      const frame = frameAt(phrase, ms);
      if (frame.stage !== null) expect(frame.replied).toBe(0);
    }
  });

  it('shows the whole result once finished', () => {
    expect(frameAt(phrase, Infinity)).toEqual({
      typed: null,
      called: true,
      stage: null,
      replied: phrase.reply.length,
      ended: true,
    });
  });
});
