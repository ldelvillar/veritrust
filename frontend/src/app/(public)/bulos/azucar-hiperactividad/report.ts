import type { ReportView } from '@/components/analysis-result/types';

// Report of a Run of the pipeline on 29 Dec 2026, copied without edits.
export const REPORT: ReportView = {
  source_type: 'text',
  input_text:
    'El azúcar provoca hiperactividad en los niños: después de comer dulces, los niños se ponen nerviosos y les cuesta más prestar atención.',
  input_url: null,
  title: 'Relación entre azúcar y hiperactividad en niños',
  label: 'falsa',
  confidence: 0.8,
  evidence_coverage: 1.0,
  explanation: null,
  headline:
    'El azúcar no provoca hiperactividad en los niños según estudios controlados',
  summary: [
    {
      text: 'Los estudios controlados no han encontrado que el azúcar aumente la hiperactividad ni la agresividad en niños, incluso con dosis altas y en contextos específicos.',
      sources: [1, 4],
    },
    {
      text: 'Algunas revisiones observacionales sugieren una posible asociación entre bebidas azucaradas y síntomas de TDAH, pero con evidencia limitada y heterogénea.',
      sources: [0, 3],
    },
    {
      text: 'Otros estudios no hallan relación entre el consumo total de azúcar y el desarrollo de TDAH en niños.',
      sources: [2],
    },
  ],
  status: 'done',
  created_at: '2026-12-29T10:44:29Z',
  completed_at: '2026-12-29T10:44:55Z',
  file_filename: null,
  claims: [
    {
      text: 'El azúcar provoca hiperactividad en los niños.',
      excerpt:
        'El azúcar provoca hiperactividad en los niños: después de comer dulces, los niños se ponen nerviosos y les cuesta más prestar atención.',
      label: 'falsa',
      confidence: 0.8,
      why: 'Los ensayos controlados con placebo, como el de Pediatrics (1991) y el meta-análisis de JAMA, no detectaron efectos del azúcar en la hiperactividad ni en la agresividad de los niños, incluso cuando se combinó con desayunos altos en carbohidratos. Además, el meta-análisis de JAMA concluye que el azúcar no afecta el comportamiento ni el rendimiento cognitivo infantil, descartando un efecto generalizado.',
      verdict: 'fake',
    },
  ],
  sources: [
    {
      title:
        'Sugar-sweetened beverage consumption and attention-deficit/hyperactivity disorder symptoms in children and adolescents: a systematic review and meta-analysis of observational studies.',
      url: 'https://doi.org/10.3389/fnut.2026.1858738',
      database: 'europepmc',
      source: 'Frontiers in nutrition',
      year: '2026',
      study_type: 'systematic_review',
      quote:
        'This systematic review and meta-analysis suggests that higher consumption of sugar-sweetened beverages is associated with an increased likelihood of ADHD or related symptoms in children and adolescents.',
      quote_es:
        'Esta revisión sistemática y metaanálisis sugiere que un mayor consumo de bebidas azucaradas se asocia con una mayor probabilidad de presentar TDAH o síntomas relacionados en niños y adolescentes.',
      statements: [
        {
          claim_index: 0,
          text: 'El azúcar provoca hiperactividad en los niños.',
          stance: 'inconclusive',
        },
      ],
    },
    {
      title:
        'Effects of sugar on aggressive and inattentive behavior in children with attention deficit disorder with hyperactivity and normal children.',
      url: 'https://doi.org/10.1542/peds.88.5.960',
      database: 'europepmc',
      source: 'Pediatrics',
      year: '1991',
      study_type: 'clinical_trial',
      quote:
        'Although the children with attention deficit disorder with hyperactivity were significantly more aggressive than the control subjects, there were no significant effects of sugar or either placebo on the aggressive behavior of either group.',
      quote_es:
        'Aunque los niños con trastorno por déficit de atención con hiperactividad fueron significativamente más agresivos que los sujetos control, no hubo efectos significativos del azúcar ni de ninguno de los placebos en el comportamiento agresivo de ninguno de los grupos.',
      statements: [
        {
          claim_index: 0,
          text: 'El azúcar provoca hiperactividad en los niños.',
          stance: 'contradicts',
        },
      ],
    },
    {
      title:
        'Correlation between attention deficit hyperactivity disorder and sugar consumption, quality of diet, and dietary behavior in school children.',
      url: 'https://doi.org/10.4162/nrp.2011.5.3.236',
      database: 'europepmc',
      source: 'Nutrition research and practice',
      year: '2011',
      study_type: null,
      quote:
        'In conclusion, children who consumed less sugar from fruit snacks or whose vitamin C intake was less than RI was at increased risks for ADHD (P < 0.05).',
      quote_es:
        'En conclusión, los niños que consumían menos azúcar de frutas o cuya ingesta de vitamina C era inferior a la ingesta recomendada (RI) presentaban un mayor riesgo de desarrollar TDAH (P < 0,05).',
      statements: [
        {
          claim_index: 0,
          text: 'El azúcar provoca hiperactividad en los niños.',
          stance: 'contradicts',
        },
      ],
    },
    {
      title:
        'Sugar consumption, sugar sweetened beverages and Attention Deficit Hyperactivity Disorder: A systematic review and meta-analysis.',
      url: 'https://doi.org/10.1016/j.ctim.2020.102512',
      database: 'pubmed',
      source: 'Complementary therapies in medicine',
      year: '2020',
      study_type: 'meta_analysis',
      quote:
        'The association between sugar and soft drink consumption and the risk of ADHD symptoms were provided based on the random-effects model (pooled effect size: 1.22, 95%CI: 1.04-1.42, P = 0.01) (I² = 81.9%, P heterogeneity< 0.0001).',
      quote_es:
        'La asociación entre el consumo de azúcar y bebidas azucaradas y el riesgo de síntomas de TDAH se proporcionó con base en el modelo de efectos aleatorios (tamaño del efecto agrupado: 1.22, IC 95%: 1.04-1.42, P = 0.01) (I² = 81.9%, P de heterogeneidad < 0.0001).',
      statements: [
        {
          claim_index: 0,
          text: 'El azúcar provoca hiperactividad en los niños.',
          stance: 'inconclusive',
        },
      ],
    },
    {
      title:
        'The effect of sugar on behavior or cognition in children. A meta-analysis.',
      url: 'https://doi.org/10.1001/jama.1995.03530200053037',
      database: 'pubmed',
      source: 'JAMA',
      year: null,
      study_type: 'meta_analysis',
      quote:
        'The meta-analytic synthesis of the studies to date found that sugar does not affect the behavior or cognitive performance of children.',
      quote_es:
        'La síntesis meta-analítica de los estudios realizados hasta la fecha encontró que el azúcar no afecta el comportamiento ni el rendimiento cognitivo de los niños.',
      statements: [
        {
          claim_index: 0,
          text: 'El azúcar provoca hiperactividad en los niños.',
          stance: 'contradicts',
        },
      ],
    },
  ],
  searched_databases: ['pubmed', 'europepmc'],
  verdict: 'fake',
  credibility: 20,
  confidence_level: 'medium',
  error_code: null,
  share_token: null,
  stage: 'health_expert',
};
