'use client';

import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';

import CheckIcon from '@/assets/Check';
import ClipboardIcon from '@/assets/Clipboard';
import McpIcon from '@/assets/Mcp';
import Button from '@/components/Button';
import { MCP_SERVER_URL } from '@/config/mcp';
import { COPY_TEXT, useCopyToClipboard } from '@/hooks/useCopyToClipboard';
import { usePlan } from '@/hooks/usePlan';
import type { Translator } from '@/i18n/translator';

const TOOLS = [
  'verify_claim',
  'get_verification',
  'search_evidence',
  'get_evidence',
] as const;

const CODE_CLASS =
  'rounded-md border border-line bg-surface-subtle px-1.5 py-0.5 font-mono text-xs break-all text-ink';

const strong = (chunks: ReactNode) => <strong>{chunks}</strong>;
const emphasis = (chunks: ReactNode) => <em>{chunks}</em>;
const code = (text: string) => <code className={CODE_CLASS}>{text}</code>;

function buildClients(
  serverUrl: string,
  t: Translator<'account.mcp'>
): { name: string; steps: ReactNode[] }[] {
  return [
    {
      name: t('claudeName'),
      steps: [
        t.rich('claude.open', { b: strong }),
        t('claude.paste'),
        t.rich('claude.signIn', { b: strong }),
      ],
    },
    {
      name: 'ChatGPT',
      steps: [
        t.rich('chatgpt.open', { b: strong }),
        t.rich('chatgpt.paste', { b: strong, em: emphasis }),
        t('chatgpt.signIn'),
      ],
    },
    {
      name: 'Claude Code',
      steps: [
        t.rich('claudeCode.run', {
          command: () =>
            code(`claude mcp add --transport http veritrust ${serverUrl}`),
        }),
        t.rich('claudeCode.signIn', { command: () => code('/mcp') }),
      ],
    },
    {
      name: 'Cursor',
      steps: [
        t.rich('cursor.add', {
          file: () => code('~/.cursor/mcp.json'),
          code: () =>
            code(
              `{ "mcpServers": { "veritrust": { "url": "${serverUrl}" } } }`
            ),
        }),
        t('cursor.signIn'),
      ],
    },
    {
      name: 'Grok',
      steps: [
        t.rich('grok.open', { b: strong, em: emphasis }),
        t('grok.signIn'),
      ],
    },
  ];
}

export default function McpCard() {
  const t = useTranslations('account.mcp');
  const tCopy = useTranslations('report.copy');
  const { limits } = usePlan();
  const { state: copyState, copy } = useCopyToClipboard();

  if (!limits) return null;

  return (
    <section
      id="mcp"
      aria-labelledby="cuenta-mcp-title"
      className="scroll-mt-6 rounded-2xl border border-line bg-card p-6 shadow-[0_1px_2px_rgba(18,33,31,.05),0_10px_30px_rgba(18,33,31,.06)] md:p-7"
    >
      <div className="flex items-start gap-3.5">
        <span
          aria-hidden
          className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary"
        >
          <McpIcon className="size-5" />
        </span>
        <div className="min-w-0">
          <h2
            id="cuenta-mcp-title"
            className="text-lg font-bold tracking-tight text-ink"
          >
            {t('title')}
          </h2>
          <p className="mt-1 text-sm font-medium text-muted">{t('text')}</p>
        </div>
      </div>

      {limits.mcp ? (
        <>
          <div className="mt-6 border-t border-line pt-6">
            <p className="text-sm font-bold text-ink">{t('address')}</p>
            <div className="mt-2 flex flex-wrap items-center gap-3">
              <code className="min-w-50 flex-1 rounded-xl border border-line bg-surface-subtle px-3.5 py-2.5 font-mono text-sm break-all text-ink">
                {MCP_SERVER_URL}
              </code>
              <Button variant="ghost" onClick={() => void copy(MCP_SERVER_URL)}>
                {copyState === 'copied' ? (
                  <CheckIcon className="size-4" aria-hidden />
                ) : (
                  <ClipboardIcon className="size-4" aria-hidden />
                )}
                <span aria-live="polite">{tCopy(COPY_TEXT[copyState])}</span>
              </Button>
            </div>
          </div>

          <div className="mt-6 flex flex-col gap-2.5">
            {buildClients(MCP_SERVER_URL, t).map(client => (
              <details
                key={client.name}
                className="group rounded-xl border border-line bg-surface-subtle px-4 py-3"
              >
                <summary className="cursor-pointer text-sm font-bold text-ink">
                  {client.name}
                </summary>
                <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm font-medium text-body marker:font-bold marker:text-primary">
                  {client.steps.map((step, index) => (
                    <li key={index}>{step}</li>
                  ))}
                </ol>
              </details>
            ))}
          </div>

          <div className="mt-6 border-t border-line pt-6">
            <p className="text-sm font-bold text-ink">{t('tools')}</p>
            <dl className="mt-3 grid gap-3">
              {TOOLS.map(tool => (
                <div key={tool}>
                  <dt>
                    <code className={CODE_CLASS}>{tool}</code>
                  </dt>
                  <dd className="mt-1 text-sm font-medium text-muted">
                    {t(`tool.${tool}`)}
                  </dd>
                </div>
              ))}
            </dl>
            <p className="mt-4 text-xs font-medium text-muted">{t('quota')}</p>
          </div>
        </>
      ) : (
        <p className="mt-5 rounded-xl bg-surface-subtle px-3.5 py-3 text-sm font-semibold text-muted">
          {t.rich('locked', {
            a: chunks => (
              <a
                href="#plan"
                className="text-primary underline underline-offset-2"
              >
                {chunks}
              </a>
            ),
          })}
        </p>
      )}
    </section>
  );
}
