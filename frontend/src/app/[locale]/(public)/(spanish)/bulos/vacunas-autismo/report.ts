import type { ReportView } from '@/components/analysis-result/types';

// Report of a Run of the pipeline on 29 Dec 2026, copied without edits.
export const REPORT: ReportView = {
  source_type: 'text',
  input_text: 'Las vacunas causan autismo en los niños.',
  input_url: null,
  title: 'Relación entre vacunas y autismo',
  label: 'falsa',
  confidence: 0.8333333333333334,
  evidence_coverage: 1.0,
  explanation: null,
  headline: 'Las vacunas no causan autismo en los niños',
  summary: [
    {
      text: 'Un metaanálisis con más de un millón de niños no encontró relación entre vacunas y autismo ni con sus componentes como el mercurio o el timerosal.',
      sources: [3],
    },
    {
      text: 'Un estudio de cohortes en Dinamarca con 657.461 niños confirmó que la vacuna triple vírica (MMR) no aumenta el riesgo de autismo.',
      sources: [4],
    },
    {
      text: 'Revisión sistemática de 21 estudios concluye que no hay evidencia científica que vincule las vacunas con el autismo.',
      sources: [0],
    },
  ],
  status: 'done',
  created_at: '2026-12-29T10:59:25Z',
  completed_at: '2026-12-29T10:59:47Z',
  file_filename: null,
  claims: [
    {
      text: 'Las vacunas causan autismo en los niños.',
      excerpt: 'Las vacunas causan autismo en los niños.',
      label: 'falsa',
      confidence: 0.8333333333333334,
      why: 'La evidencia científica actual, basada en metaanálisis, estudios de cohortes y revisiones sistemáticas, no respalda ninguna asociación entre las vacunas y el desarrollo de autismo. Los datos disponibles muestran que no existe un vínculo causal entre la vacunación y el autismo, incluyendo componentes como el mercurio o el timerosal, ni siquiera en grupos de niños con factores de riesgo.',
      verdict: 'fake',
    },
  ],
  sources: [
    {
      title: 'Does Vaccination Increase the Risk of Autism Spectrum Disorder?',
      url: 'https://doi.org/10.7759/cureus.27921',
      database: 'europepmc',
      source: 'Cureus',
      year: '2022',
      study_type: 'review',
      quote: null,
      quote_es: null,
      statements: [
        {
          claim_index: 0,
          text: 'Las vacunas causan autismo en los niños.',
          stance: 'contradicts',
        },
      ],
    },
    {
      title:
        'Reviewing the association between aluminum adjuvants in the vaccines and autism spectrum disorder.',
      url: 'https://doi.org/10.1016/j.jtemb.2021.126764',
      database: 'europepmc',
      source:
        'Journal of trace elements in medicine and biology : organ of the Society for Minerals and Trace Elements (GMS)',
      year: '2021',
      study_type: 'in_vitro',
      quote:
        'The association between aluminum adjuvants in the vaccines and autism spectrum disorder is suggested by multiple lines of evidence.',
      quote_es:
        'La asociación entre los adyuvantes de aluminio en las vacunas y el trastorno del espectro autista es sugerida por múltiples líneas de evidencia.',
      statements: [
        {
          claim_index: 0,
          text: 'Las vacunas causan autismo en los niños.',
          stance: 'inconclusive',
        },
      ],
    },
    {
      title:
        'Moving past the vaccine/autism controversy - to examine potential vaccine neurological harms.',
      url: 'https://doi.org/10.3233/jrs-200052',
      database: 'europepmc',
      source: 'The International journal of risk & safety in medicine',
      year: '2021',
      study_type: 'review',
      quote:
        'This report shows how scientific sources have used the vaccine/autism controversy to avoid dealing with genuine neurological risks associated with vaccines and summarizes evidence that vaccines, including the MMR, can cause serious neurological disorders.',
      quote_es:
        'Este informe muestra cómo las fuentes científicas han utilizado la controversia sobre la vacuna y el autismo para evitar abordar los riesgos neurológicos genuinos asociados con las vacunas y resume evidencia de que las vacunas, incluyendo la triple vírica (sarampión, paperas y rubéola), pueden causar trastornos neurológicos graves.',
      statements: [
        {
          claim_index: 0,
          text: 'Las vacunas causan autismo en los niños.',
          stance: 'contradicts',
        },
      ],
    },
    {
      title:
        'Vaccines are not associated with autism: an evidence-based meta-analysis of case-control and cohort studies.',
      url: 'https://doi.org/10.1016/j.vaccine.2014.04.085',
      database: 'pubmed',
      source: 'Vaccine',
      year: '2014',
      study_type: 'meta_analysis',
      quote:
        'Findings of this meta-analysis suggest that vaccinations are not associated with the development of autism or autism spectrum disorder.',
      quote_es:
        'Los hallazgos de este metaanálisis sugieren que las vacunas no se asocian con el desarrollo de autismo o trastorno del espectro autista.',
      statements: [
        {
          claim_index: 0,
          text: 'Las vacunas causan autismo en los niños.',
          stance: 'contradicts',
        },
      ],
    },
    {
      title:
        'Measles, Mumps, Rubella Vaccination and Autism: A Nationwide Cohort Study.',
      url: 'https://doi.org/10.7326/m18-2101',
      database: 'pubmed',
      source: 'Annals of internal medicine',
      year: '2019',
      study_type: null,
      quote:
        'The study strongly supports that MMR vaccination does not increase the risk for autism, does not trigger autism in susceptible children, and is not associated with clustering of autism cases after vaccination.',
      quote_es:
        'El estudio apoya firmemente que la vacunación con MMR no aumenta el riesgo de autismo, no desencadena autismo en niños susceptibles y no se asocia con la agrupación de casos de autismo tras la vacunación.',
      statements: [
        {
          claim_index: 0,
          text: 'Las vacunas causan autismo en los niños.',
          stance: 'contradicts',
        },
      ],
    },
  ],
  searched_databases: ['pubmed', 'europepmc'],
  verdict: 'fake',
  credibility: 17,
  confidence_level: 'medium',
  error_code: null,
  share_token: null,
  stage: 'health_expert',
};
