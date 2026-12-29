import type { ReportView } from '@/components/analysis-result/types';

// Report of a Run of the pipeline on 29 Dec 2026, copied without edits.
export const REPORT: ReportView = {
  source_type: 'text',
  input_text: 'El zumo de arándano rojo cura las infecciones de orina.',
  input_url: null,
  title: 'Zumo de arándano rojo y infecciones de orina',
  label: 'falsa',
  confidence: 0.8571428571428571,
  evidence_coverage: 1.0,
  explanation: null,
  headline: 'El zumo de arándano rojo no cura infecciones de orina',
  summary: [
    {
      text: 'Los estudios revisados muestran que el zumo de arándano rojo reduce el riesgo de infecciones urinarias, pero no las cura.',
      sources: [0, 1, 2, 3, 4],
    },
    {
      text: 'La evidencia respalda su uso principalmente para prevenir infecciones recurrentes, no para tratar episodios agudos.',
      sources: [0, 3, 4],
    },
    {
      text: 'En grupos como mujeres con infecciones frecuentes, niños o personas con riesgo elevado, puede disminuir la incidencia de infecciones.',
      sources: [0, 2, 4],
    },
    {
      text: 'No hay pruebas sólidas de que el zumo de arándano rojo sea efectivo en embarazadas, ancianos institucionalizados o personas con problemas de vaciado vesical.',
      sources: [4],
    },
  ],
  status: 'done',
  created_at: '2026-12-29T11:02:25Z',
  completed_at: '2026-12-29T11:03:01Z',
  file_filename: null,
  claims: [
    {
      text: 'El zumo de arándano rojo cura las infecciones de orina.',
      excerpt: 'El zumo de arándano rojo cura las infecciones de orina.',
      label: 'falsa',
      confidence: 0.8571428571428571,
      why: 'Ninguna de las fuentes revisadas respalda que el zumo de arándano rojo cure infecciones de orina. Los estudios disponibles indican que su efecto se limita a la prevención de nuevos episodios, especialmente en grupos específicos, y con una eficacia moderada y variable según la población.',
      verdict: 'fake',
    },
  ],
  sources: [
    {
      title:
        'Cranberry Juice, Cranberry Tablets, or Liquid Therapies for Urinary Tract Infection: A Systematic Review and Network Meta-analysis.',
      url: 'https://doi.org/10.1016/j.euf.2024.07.002',
      database: 'europepmc',
      source: 'European urology focus',
      year: '2024',
      study_type: 'meta_analysis',
      quote:
        'With moderate to low certainty, the evidence supports the use of cranberry juice for the prevention of UTIs.',
      quote_es:
        'Con una certeza de moderada a baja, la evidencia apoya el uso de jugo de arándano para la prevención de las infecciones del tracto urinario.',
      statements: [
        {
          claim_index: 0,
          text: 'El zumo de arándano rojo cura las infecciones de orina.',
          stance: 'contradicts',
        },
      ],
    },
    {
      title:
        'A Multicenter, Randomized, Placebo-Controlled Study Evaluating the Efficacy of a Combination of Propolis and Cranberry (Vaccinium macrocarpon) (DUAB®) in Preventing Low Urinary Tract Infection Recurrence in Women Complaining of Recurrent Cystitis.',
      url: 'https://doi.org/10.1159/000496695',
      database: 'europepmc',
      source: 'Urologia internationalis',
      year: '2019',
      study_type: 'rct',
      quote:
        'We demonstrate for the first time that cranberry and propolis supplementation significantly reduces the incidence of UTIs during the first 3 months and delays the onset of an episode of cystitis.',
      quote_es:
        'Demostramos por primera vez que la suplementación con arándano y propóleo reduce significativamente la incidencia de infecciones del tracto urinario durante los primeros 3 meses y retrasa el inicio de un episodio de cistitis.',
      statements: [
        {
          claim_index: 0,
          text: 'El zumo de arándano rojo cura las infecciones de orina.',
          stance: 'contradicts',
        },
      ],
    },
    {
      title:
        'The Effect of Cranberry Juice Consumption on the Recurrence of Urinary Tract Infection: Relationship to Baseline Risk Factors.',
      url: 'https://doi.org/10.1080/07315724.2017.1370398',
      database: 'europepmc',
      source: 'Journal of the American College of Nutrition',
      year: '2018',
      study_type: 'rct',
      quote:
        'Results suggest that clinical predictors identify women with low and high risk of clinical UTI recurrence, which may be useful for design of clinical studies evaluating preventive therapies.',
      quote_es:
        'Los resultados sugieren que los predictores clínicos identifican a mujeres con bajo y alto riesgo de recurrencia de ITU clínica, lo que puede ser útil para el diseño de estudios clínicos que evalúen terapias preventivas.',
      statements: [
        {
          claim_index: 0,
          text: 'El zumo de arándano rojo cura las infecciones de orina.',
          stance: 'contradicts',
        },
      ],
    },
    {
      title:
        'The Diagnosis, Treatment, and Prevention of Recurrent Urinary Tract Infection.',
      url: 'https://doi.org/10.3238/arztebl.m2024.0068',
      database: 'pubmed',
      source: 'Deutsches Arzteblatt international',
      year: '2024',
      study_type: 'review',
      quote:
        'Antibiotics are among the most effective preventive measures (risk ratio [RR] 0.15, 95% confidence interval [0.1; 0.3]) but carry a high risk of side effects.',
      quote_es:
        'Los antibióticos están entre las medidas preventivas más efectivas (riesgo relativo [RR] 0.15, intervalo de confianza del 95% [0.1; 0.3]) pero conllevan un alto riesgo de efectos secundarios.',
      statements: [
        {
          claim_index: 0,
          text: 'El zumo de arándano rojo cura las infecciones de orina.',
          stance: 'contradicts',
        },
      ],
    },
    {
      title: 'Cranberries for preventing urinary tract infections.',
      url: 'https://doi.org/10.1002/14651858.cd001321.pub6',
      database: 'pubmed',
      source: 'The Cochrane database of systematic reviews',
      year: '2023',
      study_type: 'systematic_review',
      quote:
        'In moderate certainty evidence, cranberry products reduced the risk of UTIs (6211 participants: RR 0.70, 95% CI 0.58 to 0.84; I² = 69%).',
      quote_es:
        'En una evidencia de certeza moderada, los productos de arándano rojo redujeron el riesgo de infecciones del tracto urinario (6211 participantes: RR 0,70, IC del 95%: 0,58 a 0,84; I² = 69%).',
      statements: [
        {
          claim_index: 0,
          text: 'El zumo de arándano rojo cura las infecciones de orina.',
          stance: 'contradicts',
        },
      ],
    },
  ],
  searched_databases: ['pubmed', 'europepmc'],
  verdict: 'fake',
  credibility: 14,
  confidence_level: 'high',
  error_code: null,
  share_token: null,
  stage: 'health_expert',
};
