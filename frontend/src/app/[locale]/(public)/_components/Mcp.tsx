'use client';

import { useFormatter, useTranslations } from 'next-intl';
import { useAuth } from '@clerk/nextjs';
import { memo, useEffect, useMemo, useRef, useState } from 'react';

import ArrowRightIcon from '@/assets/ArrowRight';
import ChatGptIcon from '@/assets/ChatGpt';
import CheckIcon from '@/assets/Check';
import ClaudeIcon from '@/assets/Claude';
import ClipboardIcon from '@/assets/Clipboard';
import CursorIcon from '@/assets/Cursor';
import GrokIcon from '@/assets/Grok';
import Logo from '@/assets/Logo';
import McpIcon from '@/assets/Mcp';
import PauseIcon from '@/assets/Pause';
import PlayIcon from '@/assets/Play';
import DatabaseMark from '@/components/analysis-result/DatabaseMark';
import { VERDICT_META } from '@/components/analysis-result/format';
import StanceChip from '@/components/analysis-result/StanceChip';
import type { Verdict } from '@/components/analysis-result/types';
import PublicButton from '@/components/PublicButton';
import { signUpThen } from '@/config/auth';
import { MCP_HREF, MCP_SERVER_URL } from '@/config/mcp';
import { SITE_CONFIG } from '@/config/site';
import { COPY_TEXT, useCopyToClipboard } from '@/hooks/useCopyToClipboard';
import { sourceValues } from '@/lib/sources';
import { container } from './container';
import {
  buildScenes,
  frameAt,
  stagesOf,
  type McpEvidence,
  type McpFrame,
  type McpReport,
  type McpScene,
} from './mcpScenes';

const TICK_MS = 40;
const FINISHED = Infinity;
const REDUCED_MOTION = '(prefers-reduced-motion: reduce)';

const CLIENTS = [
  { name: 'Claude', Icon: ClaudeIcon },
  { name: 'ChatGPT', Icon: ChatGptIcon },
  { name: 'Cursor', Icon: CursorIcon },
  { name: 'Grok', Icon: GrokIcon },
];

const focusRing =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current';

function VerdictChip({ verdict }: { verdict: Verdict }) {
  const t = useTranslations('verdict');
  return (
    <span
      className={`shrink-0 rounded-md px-2 py-0.5 text-xs font-bold tracking-wide uppercase ${VERDICT_META[verdict].pill}`}
    >
      {t(verdict)}
    </span>
  );
}

function ServerAddress() {
  const t = useTranslations('homeClient.mcp');
  const tCopy = useTranslations('report.copy');
  const { state, copy } = useCopyToClipboard();
  const Icon = state === 'copied' ? CheckIcon : ClipboardIcon;

  return (
    <div className="flex h-12 items-center rounded-md border border-console-edge bg-console-panel pl-4 text-console-text">
      <code className="min-w-0 flex-1 truncate text-left font-mono text-sm">
        {MCP_SERVER_URL}
      </code>
      <button
        type="button"
        onClick={() => void copy(MCP_SERVER_URL)}
        aria-label={t('copyAddress')}
        className={`grid size-11.5 shrink-0 cursor-pointer place-items-center rounded-md text-console-tag hover:text-white ${focusRing}`}
      >
        <Icon className="size-4.25" aria-hidden />
      </button>
      <span
        role="status"
        className={
          state === 'error' ? 'shrink-0 pr-4 text-sm text-white' : 'sr-only'
        }
      >
        {state === 'idle' ? '' : tCopy(COPY_TEXT[state])}
      </span>
    </div>
  );
}

/** The assistant's side of a scene, whose unwritten text keeps its space. */
function Conversation({ scene, frame }: { scene: McpScene; frame: McpFrame }) {
  return (
    <div className="space-y-5">
      <p className={`text-white ${frame.typed === null ? '' : 'invisible'}`}>
        <span aria-hidden className="mr-3 text-console-mint">
          ›
        </span>
        {scene.prompt}
      </p>
      <p
        className={`flex items-center gap-3 text-console-tag ${frame.called ? '' : 'invisible'}`}
      >
        <CheckIcon className="size-4 shrink-0 text-console-mint" aria-hidden />
        veritrust · {scene.tool}
      </p>
      <p>
        {scene.reply.slice(0, frame.replied)}
        <span className="invisible">{scene.reply.slice(frame.replied)}</span>
      </p>
    </div>
  );
}

const row = 'flex items-center gap-3.5 border-t border-line py-3 text-sm';

function ReportResult({ report }: { report: McpReport }) {
  const t = useTranslations('homeClient.mcp');

  return (
    <>
      <div className="mb-4 flex items-center gap-5">
        <div
          className={`grid size-21 shrink-0 place-content-center rounded-xl text-center ${VERDICT_META[report.verdict].pill}`}
        >
          <b className="font-display text-5xl leading-none font-normal">
            {report.credibility}
          </b>
          <small className="text-xs">{t('outOf')}</small>
        </div>
        <div>
          <VerdictChip verdict={report.verdict} />
          <p className="mt-2 text-lg leading-snug font-semibold text-balance text-ink">
            {report.headline}
          </p>
        </div>
      </div>
      <ul>
        {report.claims.map(claim => (
          <li key={claim.text} className={row}>
            <span className="line-clamp-2 min-w-0 flex-1 text-ink">
              {claim.text}
            </span>
            <VerdictChip verdict={claim.verdict} />
          </li>
        ))}
        {report.study && (
          <li className={row}>
            <DatabaseMark database={report.study.database} />
            <span className="min-w-0 flex-1">
              <b className="block font-medium text-ink">{report.study.title}</b>
              <small className="text-xs text-muted">
                {report.study.detail}
              </small>
            </span>
            <StanceChip stance={report.study.stance} />
          </li>
        )}
        <li className={row}>
          <span className="flex-1 text-muted">
            {t('cited', { count: report.sources })}
          </span>
          <DatabaseMark database="europepmc" size="sm" />
          <DatabaseMark database="pubmed" size="sm" />
        </li>
      </ul>
    </>
  );
}

function EvidenceResult({ evidence }: { evidence: McpEvidence }) {
  return (
    <>
      <p className="mb-3.5 text-lg leading-snug font-semibold text-ink">
        {evidence.title}
      </p>
      <ul>
        {evidence.studies.map(study => (
          <li key={study.title} className={row}>
            <span className="max-md:hidden">
              <DatabaseMark database={study.database} />
            </span>
            <span className="min-w-0 flex-1">
              <span lang="en" className="block truncate font-medium text-ink">
                {study.title}…
              </span>
              <small className="block truncate text-xs text-muted">
                {study.detail}
              </small>
            </span>
            <StanceChip stance={study.stance} className="shrink-0" />
          </li>
        ))}
      </ul>
    </>
  );
}

const Result = memo(function Result({ scene }: { scene: McpScene }) {
  return (
    <div className="px-5 pt-6 pb-3 md:px-7">
      {scene.tool === 'verify_claim' ? (
        <ReportResult report={scene.report} />
      ) : (
        <EvidenceResult evidence={scene.evidence} />
      )}
    </div>
  );
});

/** The agents at work, over the panel until the result is ready. */
function Progress({ scene, frame }: { scene: McpScene; frame: McpFrame }) {
  const t = useTranslations('homeClient.mcp');
  const tAgent = useTranslations('homeClient.agent');
  const sources = sourceValues(useFormatter());
  const { stage } = frame;

  return (
    <div
      aria-hidden
      className={`absolute inset-0 grid content-center bg-white px-7 md:px-10 ${stage === null ? 'invisible opacity-0 transition-[opacity,visibility] duration-250 motion-reduce:transition-none' : ''}`}
    >
      <p className="mb-4 text-xl font-semibold text-ink">{scene.progress}</p>
      <ul>
        {stagesOf(scene).map(({ agent, does }, index) => (
          <li
            key={agent}
            className="flex items-center gap-3.5 border-t border-line py-3 text-muted"
          >
            {stage === null || index < stage ? (
              <CheckIcon className="size-4.5 shrink-0 text-primary" />
            ) : (
              <span
                className={`size-4.5 shrink-0 rounded-full border-2 border-line-strong ${index === stage ? 'animate-spin border-t-primary' : ''}`}
              />
            )}
            <span>
              <b className="font-semibold text-ink">{tAgent(agent)}</b>{' '}
              {t(does, sources)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function Mcp() {
  const t = useTranslations('homeClient.mcp');
  const scenes = useMemo(() => buildScenes(t), [t]);
  const { isSignedIn } = useAuth();
  const demoRef = useRef<HTMLDivElement>(null);
  const [{ index, ms }, setPosition] = useState({ index: 0, ms: 0 });
  const [isAutoplay, setIsAutoplay] = useState(true);
  const [isInView, setIsInView] = useState(false);
  const [isReduced, setIsReduced] = useState(false);

  useEffect(() => {
    const query = window.matchMedia(REDUCED_MOTION);
    const update = () => setIsReduced(query.matches);
    update();
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);

  useEffect(() => {
    const node = demoRef.current;
    if (!node) return;
    const observer = new IntersectionObserver(
      ([entry]) => setIsInView(entry.isIntersecting),
      { threshold: 0.35 }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const isPlaying = isAutoplay && !isReduced && isInView;

  useEffect(() => {
    if (!isPlaying) return;
    const timer = setInterval(
      () =>
        setPosition(now =>
          frameAt(scenes[now.index], now.ms).ended
            ? { index: (now.index + 1) % scenes.length, ms: 0 }
            : { ...now, ms: now.ms + TICK_MS }
        ),
      TICK_MS
    );
    return () => clearInterval(timer);
  }, [isPlaying, scenes]);

  const scene = scenes[index];
  const frame = frameAt(scene, isPlaying ? ms : FINISHED);
  const isCalling = frame.called && frame.stage !== null;
  const shown = (other: number) =>
    `col-start-1 row-start-1 ${other === index ? '' : 'invisible'}`;

  return (
    <section
      id="mcp"
      aria-labelledby="mcp-title"
      className="bg-ink-deep py-24 text-console-text max-md:py-18"
    >
      <div className={container}>
        <div className="mx-auto flex max-w-170 flex-col items-center text-center">
          <h2
            id="mcp-title"
            className="font-display text-display-sm font-normal tracking-[-0.005em] text-balance text-white md:text-display-lg"
          >
            {t('title')}
          </h2>
          <p className="mt-5 text-lg leading-relaxed text-balance text-console-label">
            {t('intro')}
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3 max-md:w-full max-md:flex-col">
            <PublicButton
              href={isSignedIn ? MCP_HREF : signUpThen(MCP_HREF)}
              variant="light"
              size="card"
            >
              {t('connect')}
              <ArrowRightIcon className="size-4" aria-hidden />
            </PublicButton>
            <ServerAddress />
          </div>
        </div>

        <div
          ref={demoRef}
          className="mt-16 grid grid-cols-1 max-md:mt-11 lg:grid-cols-[minmax(0,1fr)_5.5rem_minmax(0,1fr)]"
        >
          <div className="flex min-w-0 flex-col rounded-2xl border border-console-edge bg-console-panel p-5 font-mono text-sm leading-relaxed md:p-7">
            <p className="mb-7 flex items-center gap-3 text-console-tag">
              <ClaudeIcon className="size-5" aria-hidden />
              Claude
            </p>
            <div className="sr-only">
              <p>{scene.prompt}</p>
              <p>{scene.reply}</p>
            </div>
            <div aria-hidden className="grid flex-1 grid-cols-1">
              {scenes.map((other, i) => (
                <div key={other.name} className={shown(i)}>
                  <Conversation
                    scene={other}
                    frame={i === index ? frame : frameAt(other, FINISHED)}
                  />
                </div>
              ))}
            </div>
            <div
              aria-hidden
              className="mt-7 flex h-13 items-center rounded-xl border border-console-edge bg-ink-deep px-4.5 text-white"
            >
              <span className="mr-3 text-console-mint">›</span>
              <span className="flex min-w-0 justify-end overflow-hidden whitespace-pre">
                {scene.prompt.slice(0, frame.typed ?? 0)}
              </span>
              <span
                className={`ml-0.5 h-4.5 w-2 shrink-0 bg-console-mint ${isPlaying ? 'animate-caret' : ''}`}
              />
            </div>
          </div>

          <div
            aria-hidden
            className="relative grid h-18 place-items-center lg:h-auto"
          >
            <span className="absolute bg-console-edge max-lg:inset-y-0 max-lg:w-px lg:inset-x-0 lg:h-px" />
            {isCalling && (
              <span className="animate-mcp-travel absolute h-0.75 w-6 rounded-full bg-console-mint max-lg:hidden" />
            )}
            <span
              className={`relative grid size-12 place-items-center rounded-xl border bg-console-panel transition-colors duration-300 ${isCalling ? 'border-console-mint text-console-mint' : 'border-console-edge text-console-tag'}`}
            >
              <McpIcon className="size-6" />
            </span>
          </div>

          <div className="flex min-w-0 flex-col overflow-hidden rounded-2xl bg-white text-body">
            <p className="flex items-center gap-2.5 border-b border-line px-5 py-4.5 font-semibold text-ink md:px-7">
              <Logo className="size-6" aria-hidden />
              {SITE_CONFIG.name}
            </p>
            <div className="relative grid flex-1 grid-cols-1">
              {scenes.map((other, i) => (
                <div key={other.name} className={shown(i)}>
                  <Result scene={other} />
                </div>
              ))}
              <Progress scene={scene} frame={frame} />
            </div>
          </div>
        </div>

        <div
          role="group"
          aria-label={t('examples')}
          className="mt-7 flex flex-wrap items-center justify-center gap-2 max-md:flex-col max-md:items-stretch"
        >
          {scenes.map((other, i) => (
            <button
              key={other.name}
              type="button"
              aria-pressed={i === index}
              onClick={() => setPosition({ index: i, ms: 0 })}
              className={`min-h-11 cursor-pointer rounded-md border px-4.5 text-sm font-medium hover:text-white ${focusRing} ${i === index ? 'border-console-edge bg-console-panel text-white' : 'border-transparent text-console-label'}`}
            >
              {other.name}
            </button>
          ))}
          <button
            type="button"
            aria-label={t(isAutoplay ? 'pause' : 'play')}
            onClick={() => {
              setIsAutoplay(on => !on);
              setPosition({ index, ms: 0 });
            }}
            className={`grid size-11 cursor-pointer place-items-center self-center rounded-md text-console-label hover:text-white motion-reduce:hidden ${focusRing}`}
          >
            {isAutoplay ? (
              <PauseIcon className="size-4.5" aria-hidden />
            ) : (
              <PlayIcon className="size-4.5" aria-hidden />
            )}
          </button>
        </div>

        <div className="mt-14 flex flex-wrap items-center justify-center gap-x-8 gap-y-4 border-t border-console-line pt-8 max-md:mt-10">
          <p className="text-console-tag max-md:w-full max-md:text-center">
            {t('worksWith')}
          </p>
          <ul className="flex flex-wrap justify-center gap-x-8 gap-y-4">
            {CLIENTS.map(({ name, Icon }) => (
              <li
                key={name}
                className="flex items-center gap-2.5 font-semibold"
              >
                <Icon className="size-5" aria-hidden />
                {name}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
