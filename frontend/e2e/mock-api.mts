import { randomBytes, randomUUID } from 'node:crypto';
import { createServer, type IncomingMessage } from 'node:http';

import type { components, paths } from '../src/types/api';

type Schemas = components['schemas'];
type Analysis = Schemas['AnalysisHistoryItem'];
type Stage = NonNullable<Analysis['stage']>;
type ErrorCode = Schemas['ErrorCode'];
// JSON body of the 200 response of an operation in the generated contract.
type Ok<P extends keyof paths, M extends keyof paths[P]> = paths[P][M] extends {
  responses: { 200: { content: { 'application/json': infer T } } };
}
  ? T
  : never;

interface Row {
  analysis: Analysis;
  // When the mock pipeline finishes, null if it never does.
  finishesAt: number | null;
}

interface Reply {
  status: number;
  body?: unknown;
  // Text (CSV) body instead of JSON.
  text?: string;
}

interface Route {
  method: string;
  pattern: RegExp;
  public?: boolean;
  handle: (
    id: string,
    req: IncomingMessage,
    url: URL
  ) => Reply | Promise<Reply>;
}

function requiredEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} must be set; see playwright.config.ts.`);
  return value;
}

const PORT = Number(requiredEnv('MOCK_API_PORT'));
const WEB_ORIGIN = requiredEnv('WEB_ORIGIN');
const PIPELINE_MS = 4000;
const STAGES: Stage[] = [
  'preparing',
  'extractor',
  'translator',
  'investigator',
  'health_expert',
];
const DAYS_BY_RANGE: Record<string, number> = { '7d': 7, '30d': 30, '90d': 90 };
// How long the mock Stripe webhook takes to activate Pro after Checkout.
const CHECKOUT_ACTIVATION_MS = 2500;

type PlanName = Schemas['PlanLimits']['name'];

// The app/core/plans.py matrix that GET /billing/plan returns.
const LIMITS: Record<PlanName, Schemas['PlanLimits']> = {
  free: {
    name: 'free',
    analyses_per_month: 10,
    max_input_chars: 3000,
    history_days: 30,
    files: false,
    history_tools: false,
    dashboard: false,
    csv_export: false,
    share: false,
    mcp: false,
    pdf: false,
  },
  pro: {
    name: 'pro',
    analyses_per_month: 300,
    max_input_chars: 10_000,
    history_days: null,
    files: true,
    history_tools: true,
    dashboard: true,
    csv_export: true,
    share: true,
    mcp: true,
    pdf: true,
  },
};

interface Billing {
  plan: PlanName;
  // Done analyses already counted this month.
  used: number;
  // When the mock Checkout activates Pro, null with no Checkout in progress.
  upgradesAt: number | null;
}

const hoursAgo = (hours: number) =>
  new Date(Date.now() - hours * 3_600_000).toISOString();

// The report every Analysis a test submits or retries ends with.
const FAKE_REPORT = {
  title: 'Vitamina C en dosis altas y resfriado común',
  label: 'falsa',
  confidence: 0.82,
  evidence_coverage: 1,
  verdict: 'fake',
  headline: 'La vitamina C en dosis altas no previene el resfriado',
  // PubMed and openFDA answered without a shown Source.
  searched_databases: ['pubmed', 'europepmc', 'openfda'],
  credibility: 18,
  confidence_level: 'medium',
  explanation:
    'La evidencia revisada no respalda que la vitamina C en dosis altas prevenga el resfriado común en la población general.',
  summary: [
    {
      text: 'La vitamina C en dosis altas no previene el resfriado común.',
      sources: [0],
    },
  ],
  claims: [
    {
      text: 'La vitamina C en dosis altas previene por completo el resfriado común.',
      excerpt: 'previene por completo el resfriado común',
      label: 'falsa',
      confidence: 0.82,
      why: 'Tomarla a diario solo acorta un poco la duración del resfriado.',
      verdict: 'fake',
    },
  ],
  sources: [
    {
      title: 'Vitamin C for preventing and treating the common cold',
      url: 'https://example.org/vitamin-c-common-cold',
      database: 'europepmc',
      source: 'Cochrane Database of Systematic Reviews',
      year: '2013',
      study_type: 'systematic_review',
      quote:
        'Regular supplementation had a modest but consistent effect in reducing the duration of common cold symptoms.',
      quote_es:
        'La suplementación regular tuvo un efecto modesto pero constante en la reducción de la duración de los síntomas del resfriado común.',
      statements: [
        {
          claim_index: 0,
          text: 'Regular supplementation did not reduce the incidence of colds in the general population.',
          stance: 'contradicts',
        },
      ],
    },
  ],
} satisfies Partial<Analysis>;

function analysis(
  fields: Pick<
    Analysis,
    'analysis_id' | 'source_type' | 'status' | 'created_at'
  > &
    Partial<Analysis>
): Analysis {
  return {
    origin: 'web',
    user_id: 'user_e2e',
    verdict: 'uncertain',
    credibility: null,
    confidence_level: null,
    headline: null,
    searched_databases: null,
    pinned: false,
    ...fields,
  };
}

// One Analysis of each status and Verdict, whose readable ids serve as URLs in the tests.
function seed(): Map<string, Row> {
  const rows: Row[] = [
    {
      finishesAt: null,
      analysis: analysis({
        analysis_id: 'pending-investigator',
        source_type: 'text',
        status: 'pending',
        stage: 'investigator',
        created_at: hoursAgo(0.1),
        input_text: 'El ayuno intermitente cura la diabetes tipo 2.',
      }),
    },
    {
      finishesAt: null,
      analysis: analysis({
        analysis_id: 'failed-connection',
        source_type: 'text',
        status: 'failed',
        error_code: 'CONNECTION',
        created_at: hoursAgo(1),
        input_text: 'Beber agua con limón en ayunas elimina las toxinas.',
      }),
    },
    {
      finishesAt: null,
      analysis: analysis({
        analysis_id: 'done-fake',
        source_type: 'text',
        status: 'done',
        created_at: hoursAgo(2),
        completed_at: hoursAgo(1.9),
        input_text:
          'El consumo diario de vitamina C en dosis altas previene por completo el resfriado común.',
        ...FAKE_REPORT,
        title: 'Vitamina C y resfriado común',
      }),
    },
    {
      finishesAt: null,
      analysis: analysis({
        analysis_id: 'done-real',
        source_type: 'url',
        status: 'done',
        created_at: hoursAgo(26),
        completed_at: hoursAgo(25.9),
        input_url: 'https://www.example.org/salud/lavado-de-manos',
        input_text:
          'Lavarse las manos con agua y jabón reduce las infecciones respiratorias.',
        title: 'Lavado de manos e infecciones respiratorias',
        label: 'verdadera',
        confidence: 0.9,
        evidence_coverage: 1,
        verdict: 'real',
        credibility: 90,
        confidence_level: 'high',
        explanation:
          'Los estudios revisados confirman que lavarse las manos reduce las infecciones respiratorias.',
        claims: [
          {
            text: 'Lavarse las manos reduce las infecciones respiratorias.',
            excerpt:
              'Lavarse las manos con agua y jabón reduce las infecciones respiratorias',
            label: 'verdadera',
            confidence: 0.9,
            verdict: 'real',
          },
        ],
        sources: [],
      }),
    },
    {
      finishesAt: null,
      analysis: analysis({
        analysis_id: 'done-uncertain',
        source_type: 'file',
        status: 'done',
        created_at: hoursAgo(240),
        completed_at: hoursAgo(239.9),
        file_filename: 'informe-dieta.pdf',
        input_text: 'La dieta cetogénica mejora la memoria en adultos sanos.',
        title: 'Dieta cetogénica y memoria',
        label: 'incierta',
        confidence: 0.5,
        evidence_coverage: 0,
        verdict: 'uncertain',
        credibility: null,
        confidence_level: 'low',
        explanation:
          'No se encontró evidencia suficiente para confirmar ni refutar la afirmación.',
        claims: [
          {
            text: 'La dieta cetogénica mejora la memoria en adultos sanos.',
            // A claim the extractor gave no locatable excerpt for, so it is not marked in the text.
            excerpt: null,
            label: 'incierta',
            confidence: 0.5,
            verdict: 'uncertain',
          },
        ],
        sources: [],
      }),
    },
    {
      finishesAt: null,
      analysis: analysis({
        analysis_id: 'done-old',
        source_type: 'text',
        status: 'done',
        created_at: hoursAgo(24 * 45),
        completed_at: hoursAgo(24 * 45 - 0.1),
        input_text: 'Caminar a diario reduce el riesgo cardiovascular.',
        title: 'Caminar a diario y riesgo cardiovascular',
        label: 'verdadera',
        confidence: 0.88,
        evidence_coverage: 1,
        verdict: 'real',
        credibility: 88,
        confidence_level: 'high',
        explanation:
          'La evidencia revisada asocia caminar a diario con menos eventos cardiovasculares.',
        claims: [
          {
            text: 'Caminar a diario reduce el riesgo cardiovascular.',
            excerpt: 'Caminar a diario reduce el riesgo cardiovascular',
            label: 'verdadera',
            confidence: 0.88,
            verdict: 'real',
          },
        ],
        sources: [],
      }),
    },
  ];
  return new Map(rows.map(row => [row.analysis.analysis_id, row]));
}

// Fixed all-time figures, with a trend as long as the range asks for and a day without analyses in it.
function dashboardSummary(
  trendDays: number
): Schemas['DashboardSummaryResponse'] {
  const alert = (
    id: string,
    title: string,
    verdict: 'fake' | 'mixed',
    credibility: number | null,
    hours: number
  ) => ({
    id,
    title,
    label: verdict === 'fake' ? 'falsa' : 'parcialmente falsa',
    confidence: 0.8,
    created_at: hoursAgo(hours),
    verdict,
    credibility,
  });
  return {
    status: 'success',
    kpis: {
      total_analyses: 48,
      reliable_rate: 43.8,
      average_credibility: 60,
      week_over_week_delta: 10,
      active_alerts: 20,
      average_evidence_coverage: 80,
    },
    verdict_distribution: { real: 21, uncertain: 7, mixed: 6, fake: 14 },
    trend: Array.from({ length: trendDays }, (_, i) => {
      const total = [3, 4, 0, 2, 5, 1, 4][i % 7];
      return {
        date: hoursAgo(24 * (trendDays - 1 - i)).slice(0, 10),
        total,
        average_credibility: total === 0 ? null : 40 + ((i * 17) % 45),
      };
    }),
    source_breakdown: [
      { source_type: 'text', total: 20, average_credibility: 55 },
      { source_type: 'url', total: 16, average_credibility: 64 },
      { source_type: 'file', total: 12, average_credibility: 61 },
    ],
    domain_breakdown: [
      { domain: 'www.example.org', total: 9, average_credibility: 78 },
      {
        domain: 'noticias-de-salud-y-bienestar.example.org',
        total: 5,
        average_credibility: 31,
      },
      { domain: 'foro.example', total: 2, average_credibility: null },
    ],
    alerts: [
      alert('done-fake', 'Vitamina C y resfriado común', 'fake', 18, 2),
      alert(
        'alert-mixed',
        'Dieta sin gluten en personas sin celiaquía ni sensibilidad al gluten',
        'mixed',
        null,
        30
      ),
      alert('alert-fake', 'Vacunas y autismo en la infancia', 'fake', 14, 50),
    ],
  };
}

let store = seed();
let billing: Billing = { plan: 'pro', used: 0, upgradesAt: null };

// Pro by default, so tests that are not about Plans see the whole app.
function seedBilling(query: URLSearchParams): Billing {
  return {
    plan: query.get('plan') === 'free' ? 'free' : 'pro',
    used: Number(query.get('used') ?? 0),
    upgradesAt: null,
  };
}

function limits(): Schemas['PlanLimits'] {
  if (billing.upgradesAt !== null && Date.now() >= billing.upgradesAt) {
    billing = { ...billing, plan: 'pro', upgradesAt: null };
  }
  return LIMITS[billing.plan];
}

const pendingCount = () => all().filter(a => a.status === 'pending').length;

function remaining(): number {
  return Math.max(
    0,
    limits().analyses_per_month - billing.used - pendingCount()
  );
}

// Same window as history_window, so Free does not see anything older than its last days.
const withinDays = (a: Analysis, days: number) =>
  Date.parse(a.created_at) >= Date.now() - days * 86_400_000;

function isVisible(a: Analysis): boolean {
  const days = limits().history_days;
  return days === null || withinDays(a, days);
}

// Free can only request the History's default query, though paging is allowed.
function usesHistoryTools(query: URLSearchParams): boolean {
  const defaults: Record<string, string> = {
    source_type: 'all',
    verdict: 'all',
    status: 'all',
    date_range: 'all',
    sort: 'recent',
  };
  return (
    !!query.get('search') ||
    Object.entries(defaults).some(
      ([name, value]) => (query.get(name) ?? value) !== value
    )
  );
}

function toCsv(rows: Analysis[]): string {
  const lines = rows
    .filter(a => a.status === 'done')
    .map(a => `${a.analysis_id},${a.verdict},${a.created_at}`);
  return ['analysis_id,verdict,created_at', ...lines].join('\n');
}

// Enqueue like the backend, restarting created_at and erasing the previous result.
function enqueue(previous: Analysis): Row {
  return {
    finishesAt: Date.now() + PIPELINE_MS,
    analysis: analysis({
      analysis_id: previous.analysis_id,
      source_type: previous.source_type,
      status: 'pending',
      created_at: new Date().toISOString(),
      input_text: previous.input_text,
      input_url: previous.input_url,
      file_filename: previous.file_filename,
      share_token: previous.share_token,
    }),
  };
}

// Advance the mock pipeline by the time elapsed since it was enqueued.
function settle(row: Row): Analysis {
  if (row.analysis.status !== 'pending' || row.finishesAt === null) {
    return row.analysis;
  }
  const remaining = row.finishesAt - Date.now();
  if (remaining <= 0) {
    billing.used += 1;
    row.analysis = {
      ...row.analysis,
      ...FAKE_REPORT,
      status: 'done',
      stage: null,
      completed_at: new Date().toISOString(),
    };
    row.finishesAt = null;
    return row.analysis;
  }
  const progress = (PIPELINE_MS - remaining) / PIPELINE_MS;
  const index = Math.min(
    STAGES.length - 1,
    Math.floor(progress * STAGES.length)
  );
  row.analysis = { ...row.analysis, stage: STAGES[index] };
  return row.analysis;
}

const all = () => [...store.values()].map(settle);
const find = (id: string) => {
  const row = store.get(id);
  return row && settle(row);
};

function toListItem(a: Analysis): Schemas['HistoryListItem'] {
  return {
    analysis_id: a.analysis_id,
    source_type: a.source_type,
    origin: a.origin,
    input_text: a.input_text,
    input_url: a.input_url,
    title: a.title,
    label: a.label,
    confidence: a.confidence,
    evidence_coverage: a.evidence_coverage,
    status: a.status,
    error_code: a.error_code,
    created_at: a.created_at,
    file_filename: a.file_filename,
    share_token: a.share_token,
    stage: a.stage,
    pinned: a.pinned,
    verdict: a.verdict,
    credibility: a.credibility,
    confidence_level: a.confidence_level,
  };
}

// Like the backend, only a done Analysis is shared, and every done one has a title.
function toPublicReport(
  a: Analysis & { title: string }
): Schemas['PublicAnalysisReport'] {
  return {
    source_type: a.source_type,
    input_text: a.input_text,
    input_url: a.input_url,
    title: a.title,
    label: a.label,
    confidence: a.confidence,
    evidence_coverage: a.evidence_coverage,
    explanation: a.explanation,
    headline: a.headline,
    summary: a.summary,
    status: a.status,
    created_at: a.created_at,
    completed_at: a.completed_at,
    file_filename: a.file_filename,
    claims: a.claims,
    sources: a.sources,
    searched_databases: a.searched_databases,
    verdict: a.verdict,
    credibility: a.credibility,
    confidence_level: a.confidence_level,
  };
}

// Same semantics as app/db/history_query.py, where the Facet is the query without its Verdict filter.
function searchHistory(query: URLSearchParams): Ok<'/history', 'get'> {
  const filter = (name: string) => query.get(name) ?? 'all';
  const search = (query.get('search') ?? '').toLowerCase();
  const days = DAYS_BY_RANGE[filter('date_range')];
  const base = all().filter(
    a =>
      isVisible(a) &&
      (filter('status') === 'all' || a.status === filter('status')) &&
      (filter('source_type') === 'all' ||
        a.source_type === filter('source_type')) &&
      (!search ||
        [a.title, a.input_text, a.input_url, a.file_filename].some(value =>
          value?.toLowerCase().includes(search)
        )) &&
      (!days || withinDays(a, days)) &&
      (filter('pinned') === 'all' ||
        a.pinned === (filter('pinned') === 'pinned'))
  );
  // Pending and failed rows have no Verdict in the database.
  const verdictOf = (a: Analysis) => (a.status === 'done' ? a.verdict : null);
  const countOf = (verdict: Analysis['verdict']) =>
    base.filter(a => verdictOf(a) === verdict).length;
  const verdict = filter('verdict');
  const matching =
    verdict === 'all' ? base : base.filter(a => verdictOf(a) === verdict);

  const byDate = (a: Analysis, b: Analysis) =>
    Date.parse(b.created_at) - Date.parse(a.created_at);
  const byCredibility = (a: Analysis, b: Analysis) =>
    (b.credibility ?? -1) - (a.credibility ?? -1);
  const comparators: Record<string, (a: Analysis, b: Analysis) => number> = {
    recent: byDate,
    oldest: (a, b) => byDate(b, a),
    credibility_high: byCredibility,
    credibility_low: (a, b) => byCredibility(b, a),
  };
  const sorted = [...matching].sort(
    comparators[query.get('sort') ?? 'recent'] ?? byDate
  );

  const page = Number(query.get('page') ?? 1);
  const pageSize = Number(query.get('page_size') ?? 10);
  return {
    status: 'success',
    items: sorted.slice((page - 1) * pageSize, page * pageSize).map(toListItem),
    count: matching.length,
    page,
    page_size: pageSize,
    verdict_counts: {
      total: base.length,
      real: countOf('real'),
      fake: countOf('fake'),
      mixed: countOf('mixed'),
      uncertain: countOf('uncertain'),
    },
  };
}

// Typed 200 response with the contract operation it mocks.
const ok = <P extends keyof paths, M extends keyof paths[P]>(
  body: Ok<P, M>
): Reply => ({ status: 200, body });

const fail = (status: number, code: ErrorCode): Reply => ({
  status,
  body: {
    detail: { code, message: `Error simulado: ${code}` },
  } satisfies Schemas['ErrorResponse'],
});

async function readJson<T>(req: IncomingMessage): Promise<T> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(chunk as Buffer);
  return JSON.parse(Buffer.concat(chunks).toString('utf8')) as T;
}

// Same rules as find_previous_analysis, comparing links as written since page_key has its own tests.
function findPrevious(
  request: Schemas['AnalysisRequest']
): Schemas['PreviousAnalysis'] | null {
  const found = all()
    .filter(a => a.source_type === request.source_type && isVisible(a))
    .filter(a =>
      request.source_type === 'url'
        ? a.input_url === request.url
        : a.input_text === request.text?.trim()
    )
    .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))
    .find(a => a.status !== 'failed');
  if (!found || found.status === 'failed') return null;
  return {
    analysis_id: found.analysis_id,
    status: found.status,
    created_at: found.created_at,
  };
}

const ROUTES: Route[] = [
  {
    method: 'POST',
    pattern: /^\/__reset$/,
    public: true,
    handle: (_id, _req, url) => {
      store = seed();
      billing = seedBilling(url.searchParams);
      return { status: 204 };
    },
  },
  {
    method: 'GET',
    pattern: /^\/config$/,
    public: true,
    handle: () =>
      ok<'/config', 'get'>({
        max_file_bytes: 10 * 1024 * 1024,
        allowed_file_suffixes: ['.md', '.pdf', '.txt'],
        min_input_text_length: 10,
        max_input_text_length: 10_000,
      }),
  },
  {
    method: 'POST',
    pattern: /^\/analysis$/,
    handle: async (_id, req) => {
      const request = await readJson<Schemas['AnalysisRequest']>(req);
      if (remaining() === 0) return fail(402, 'ALLOWANCE_EXHAUSTED');
      const id = randomUUID();
      store.set(
        id,
        enqueue(
          analysis({
            analysis_id: id,
            source_type: request.source_type,
            status: 'pending',
            created_at: new Date().toISOString(),
            input_text: request.text ?? null,
            input_url: request.url ?? null,
          })
        )
      );
      return ok<'/analysis', 'post'>({ status: 'pending', analysis_id: id });
    },
  },
  {
    method: 'POST',
    pattern: /^\/analysis\/previous$/,
    handle: async (_id, req) =>
      ok<'/analysis/previous', 'post'>({
        previous: findPrevious(await readJson<Schemas['AnalysisRequest']>(req)),
      }),
  },
  {
    method: 'GET',
    pattern: /^\/analysis\/([^/]+)$/,
    handle: id => {
      const found = find(id);
      if (!found) return fail(404, 'ANALYSIS_NOT_FOUND');
      if (!isVisible(found)) return fail(403, 'PLAN_REQUIRED');
      return ok<'/analysis/{analysis_id}', 'get'>(found);
    },
  },
  {
    method: 'DELETE',
    pattern: /^\/analysis\/([^/]+)$/,
    handle: id => {
      if (!store.delete(id)) return fail(404, 'ANALYSIS_NOT_FOUND');
      return ok<'/analysis/{analysis_id}', 'delete'>({
        status: 'deleted',
        analysis_id: id,
      });
    },
  },
  {
    method: 'GET',
    pattern: /^\/analysis\/([^/]+)\/status$/,
    handle: id => {
      const found = find(id);
      if (!found) return fail(404, 'ANALYSIS_NOT_FOUND');
      return ok<'/analysis/{analysis_id}/status', 'get'>({
        status: found.status,
        stage: found.stage,
      });
    },
  },
  {
    method: 'POST',
    pattern: /^\/analysis\/([^/]+)\/retry$/,
    handle: id => {
      const found = find(id);
      if (!found) return fail(404, 'ANALYSIS_NOT_FOUND');
      if (found.status !== 'failed') return fail(409, 'ANALYSIS_NOT_RETRYABLE');
      store.set(id, enqueue(found));
      return ok<'/analysis/{analysis_id}/retry', 'post'>({
        status: 'pending',
        analysis_id: id,
      });
    },
  },
  {
    method: 'POST',
    pattern: /^\/analysis\/([^/]+)\/share$/,
    handle: id => {
      const found = find(id);
      if (!found) return fail(404, 'ANALYSIS_NOT_FOUND');
      if (!limits().share) return fail(403, 'PLAN_REQUIRED');
      if (found.status !== 'done') return fail(409, 'ANALYSIS_NOT_SHAREABLE');
      found.share_token ??= randomBytes(32).toString('base64url');
      return ok<'/analysis/{analysis_id}/share', 'post'>({
        status: 'shared',
        share_token: found.share_token,
      });
    },
  },
  {
    method: 'DELETE',
    pattern: /^\/analysis\/([^/]+)\/share$/,
    handle: id => {
      const found = find(id);
      if (!found) return fail(404, 'ANALYSIS_NOT_FOUND');
      found.share_token = null;
      return ok<'/analysis/{analysis_id}/share', 'delete'>({
        status: 'unshared',
        analysis_id: id,
      });
    },
  },
  {
    method: 'PUT',
    pattern: /^\/analysis\/([^/]+)\/pin$/,
    handle: id => {
      const found = find(id);
      if (!found) return fail(404, 'ANALYSIS_NOT_FOUND');
      found.pinned = true;
      return ok<'/analysis/{analysis_id}/pin', 'put'>({
        status: 'pinned',
        analysis_id: id,
      });
    },
  },
  {
    method: 'DELETE',
    pattern: /^\/analysis\/([^/]+)\/pin$/,
    handle: id => {
      const found = find(id);
      if (!found) return fail(404, 'ANALYSIS_NOT_FOUND');
      found.pinned = false;
      return ok<'/analysis/{analysis_id}/pin', 'delete'>({
        status: 'unpinned',
        analysis_id: id,
      });
    },
  },
  {
    method: 'GET',
    pattern: /^\/history$/,
    handle: (_id, _req, url) => {
      if (!limits().history_tools && usesHistoryTools(url.searchParams))
        return fail(403, 'PLAN_REQUIRED');
      return ok<'/history', 'get'>(searchHistory(url.searchParams));
    },
  },
  {
    method: 'GET',
    pattern: /^\/history\/export$/,
    handle: () => {
      if (!limits().csv_export) return fail(403, 'PLAN_REQUIRED');
      return { status: 200, text: toCsv(all().filter(isVisible)) };
    },
  },
  {
    method: 'GET',
    pattern: /^\/account\/export$/,
    handle: () => ({ status: 200, text: toCsv(all()) }),
  },
  {
    method: 'GET',
    pattern: /^\/dashboard\/summary$/,
    handle: (_id, _req, url) => {
      if (!limits().dashboard) return fail(403, 'PLAN_REQUIRED');
      return ok<'/dashboard/summary', 'get'>(
        dashboardSummary(Number(url.searchParams.get('trend_days') ?? 14))
      );
    },
  },
  {
    method: 'GET',
    pattern: /^\/billing\/plan$/,
    handle: () => {
      const current = limits();
      const isPro = current.name === 'pro';
      const now = new Date();
      return ok<'/billing/plan', 'get'>({
        plan: current.name,
        status: isPro ? 'active' : null,
        interval: isPro ? 'month' : null,
        current_period_end: isPro
          ? new Date(Date.now() + 20 * 86_400_000).toISOString()
          : null,
        cancel_at: null,
        limits: current,
        usage: {
          used: billing.used,
          pending: pendingCount(),
          remaining: remaining(),
          resets_at: new Date(
            Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1)
          ).toISOString(),
        },
      });
    },
  },
  {
    method: 'POST',
    pattern: /^\/billing\/checkout$/,
    handle: () => {
      if (limits().name === 'pro') return fail(409, 'ALREADY_SUBSCRIBED');
      billing.upgradesAt = Date.now() + CHECKOUT_ACTIVATION_MS;
      return ok<'/billing/checkout', 'post'>({
        url: `${WEB_ORIGIN}/app/cuenta?checkout=success`,
      });
    },
  },
  {
    method: 'POST',
    pattern: /^\/billing\/portal$/,
    handle: () => {
      if (limits().name !== 'pro')
        return fail(404, 'BILLING_ACCOUNT_NOT_FOUND');
      return ok<'/billing/portal', 'post'>({
        url: `${WEB_ORIGIN}/app/cuenta?portal=mock`,
      });
    },
  },
  {
    method: 'DELETE',
    pattern: /^\/history$/,
    handle: () => {
      const deleted = store.size;
      store.clear();
      return ok<'/history', 'delete'>({
        status: 'deleted',
        deleted_count: deleted,
      });
    },
  },
  {
    method: 'GET',
    pattern: /^\/history\/pending$/,
    handle: () => {
      const pending = all()
        .filter(a => a.status === 'pending')
        .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
      return ok<'/history/pending', 'get'>({
        count: pending.length,
        newest_analysis_id: pending[0]?.analysis_id ?? null,
      });
    },
  },
  {
    method: 'GET',
    pattern: /^\/shared\/([^/]+)$/,
    public: true,
    handle: token => {
      const found = all().find(
        a => a.share_token === token && a.status === 'done'
      );
      if (!found) return fail(404, 'SHARED_REPORT_NOT_FOUND');
      if (!found.title) {
        console.error(`[mock-api] ${found.analysis_id} done sin título`);
        return fail(500, 'INTERNAL');
      }
      return ok<'/shared/{token}', 'get'>(
        toPublicReport({ ...found, title: found.title })
      );
    },
  },
  {
    method: 'POST',
    pattern: /^\/contact$/,
    public: true,
    handle: () => ok<'/contact', 'post'>({ status: 'sent' }),
  },
];

async function dispatch(req: IncomingMessage, url: URL): Promise<Reply> {
  for (const route of ROUTES) {
    const match = route.pattern.exec(url.pathname);
    if (!match || route.method !== req.method) continue;
    if (!route.public && !req.headers.authorization?.startsWith('Bearer ')) {
      return fail(401, 'UNAUTHENTICATED');
    }
    return route.handle(decodeURIComponent(match[1] ?? ''), req, url);
  }
  console.warn(`[mock-api] Ruta sin simular: ${req.method} ${url.pathname}`);
  return fail(501, 'INTERNAL');
}

createServer(async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', WEB_ORIGIN);
  res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
  res.setHeader(
    'Access-Control-Allow-Methods',
    'GET, POST, PUT, DELETE, OPTIONS'
  );
  if (req.method === 'OPTIONS') {
    res.writeHead(204).end();
    return;
  }
  const reply = await dispatch(
    req,
    new URL(req.url ?? '/', `http://localhost:${PORT}`)
  );
  if (reply.text !== undefined) {
    res
      .writeHead(reply.status, { 'Content-Type': 'text/csv; charset=utf-8' })
      .end(reply.text);
    return;
  }
  if (reply.body === undefined) {
    res.writeHead(reply.status).end();
    return;
  }
  res
    .writeHead(reply.status, { 'Content-Type': 'application/json' })
    .end(JSON.stringify(reply.body));
}).listen(PORT, () => {
  console.log(`[mock-api] Escuchando en http://localhost:${PORT}`);
});
