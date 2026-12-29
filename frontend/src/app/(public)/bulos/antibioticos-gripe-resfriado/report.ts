import type { ReportView } from '@/components/analysis-result/types';

// Report of a Run of the pipeline on 29 Dec 2026, copied without edits.
export const REPORT: ReportView = {
  source_type: 'text',
  input_text: 'Los antibióticos curan la gripe y el resfriado.',
  input_url: null,
  title: 'Antibióticos y su eficacia contra la gripe y el resfriado',
  label: 'falsa',
  confidence: 0.8333333333333334,
  evidence_coverage: 1.0,
  explanation: null,
  headline: 'Los antibióticos no curan ni la gripe ni el resfriado común',
  summary: [
    {
      text: 'Los antibióticos no tienen ningún efecto sobre la gripe ni el resfriado, enfermedades causadas por virus, según múltiples estudios y revisiones sistemáticas.',
      sources: [0, 1, 2, 3],
    },
    {
      text: 'Su uso en estos casos no solo es ineficaz, sino que aumenta el riesgo de efectos adversos y contribuye al desarrollo de resistencia antimicrobiana.',
      sources: [4, 5, 6, 7],
    },
  ],
  status: 'done',
  created_at: '2026-12-29T10:59:25Z',
  completed_at: '2026-12-29T10:59:49Z',
  file_filename: null,
  claims: [
    {
      text: 'Los antibióticos curan la gripe.',
      excerpt: 'Los antibióticos curan la gripe y el resfriado.',
      label: 'falsa',
      confidence: 0.8333333333333334,
      why: 'La gripe es una infección viral y los antibióticos solo actúan contra bacterias. Diversos estudios y revisiones sistemáticas confirman que su uso en casos de gripe no mejora los síntomas ni acelera la recuperación, además de asociarse a efectos adversos y mayor resistencia antimicrobiana.',
      verdict: 'fake',
    },
    {
      text: 'Los antibióticos curan el resfriado.',
      excerpt: 'Los antibióticos curan la gripe y el resfriado.',
      label: 'falsa',
      confidence: 0.8333333333333334,
      why: 'El resfriado común también es una enfermedad viral y los antibióticos no tienen ningún efecto terapéutico sobre él. Revisiones como la de la Cochrane Database señalan que no reducen la duración ni la gravedad de los síntomas, mientras que aumentan el riesgo de reacciones adversas en adultos y niños.',
      verdict: 'fake',
    },
  ],
  sources: [
    {
      title:
        'Antibiotic Use, Bacterial Co-Infection, and Antimicrobial Resistance in Adults Hospitalized with COVID-19, Influenza, or RSV: A Systematic Review and Meta-Analysis.',
      url: 'https://doi.org/10.3390/antibiotics15070654',
      database: 'europepmc',
      source: 'Antibiotics (Basel, Switzerland)',
      year: '2026',
      study_type: 'review',
      quote:
        'Antibiotic prescribing exceeded confirmed bacterial infection across all viral groups, but estimates require cautious interpretation due to heterogeneity, diagnostic uncertainty, observational evidence, and the absence of low-risk-of-bias studies.',
      quote_es:
        'La prescripción de antibióticos superó la infección bacteriana confirmada en todos los grupos virales, pero las estimaciones requieren una interpretación cautelosa debido a la heterogeneidad, la incertidumbre diagnóstica, la evidencia observacional y la ausencia de estudios con bajo riesgo de sesgo.',
      statements: [
        {
          claim_index: 0,
          text: 'Los antibióticos curan la gripe.',
          stance: 'contradicts',
        },
      ],
    },
    {
      title:
        'Antibiotic Misconceptions and Self-Medication for Influenza and the Common Cold Among Adults Attending an Infectious Diseases Outpatient Clinic in Türkiye: A Cross-Sectional Study.',
      url: 'https://doi.org/10.3390/healthcare14234224',
      database: 'europepmc',
      source: 'Healthcare (Basel, Switzerland)',
      year: '2026',
      study_type: null,
      quote:
        'Overall, 53.6% believed that antibiotics are effective against influenza and the common cold and 55.6% that antibiotics speed recovery from a cold; 66.6% held at least one misconception, and 11.6% reported taking antibiotics for these symptoms without a prescription.',
      quote_es:
        'En total, el 53,6 % creía que los antibióticos son eficaces contra la gripe y el resfriado común y el 55,6 % que los antibióticos aceleran la recuperación de un resfriado; el 66,6 % tenía al menos una idea errónea y el 11,6 % refirió haber tomado antibióticos para estos síntomas sin receta.',
      statements: [
        {
          claim_index: 0,
          text: 'Los antibióticos curan la gripe.',
          stance: 'contradicts',
        },
      ],
    },
    {
      title:
        'Antibiotic prescription patterns and determinants for influenza-like illness in selected tertiary hospitals in Bangladesh: A WHO AWaRe classification-based analysis.',
      url: 'https://doi.org/10.1371/journal.pgph.0007648',
      database: 'europepmc',
      source: 'PLOS global public health',
      year: '2026',
      study_type: null,
      quote:
        'A substantial proportion of patients with ILI received antibiotics, with a notable increase in Watch group antibiotics.',
      quote_es:
        'Una proporción sustancial de pacientes con ILI recibió antibióticos, con un aumento notable de antibióticos del grupo Watch.',
      statements: [
        {
          claim_index: 0,
          text: 'Los antibióticos curan la gripe.',
          stance: 'contradicts',
        },
      ],
    },
    {
      title: 'Management of Fever in Infants and Young Children.',
      url: 'https://pubmed.ncbi.nlm.nih.gov/32538597/',
      database: 'pubmed',
      source: 'American family physician',
      year: '2020',
      study_type: null,
      quote:
        'Urinary tract infections are the most common serious bacterial infection in children younger than three years, so evaluation for such infections should be performed in those with unexplained fever.',
      quote_es:
        'Las infecciones del tracto urinario son la infección bacteriana grave más común en niños menores de tres años, por lo que se debe realizar una evaluación para descartar dichas infecciones en aquellos con fiebre sin causa aparente.',
      statements: [
        {
          claim_index: 0,
          text: 'Los antibióticos curan la gripe.',
          stance: 'contradicts',
        },
      ],
    },
    {
      title: 'Antibiotics for the common cold and acute purulent rhinitis.',
      url: 'https://doi.org/10.1002/14651858.cd000247.pub4',
      database: 'europepmc',
      source: 'The Cochrane database of systematic reviews',
      year: '2025',
      study_type: 'meta_analysis',
      quote:
        'There is no evidence of benefit from antibiotics for the common cold or for persisting acute purulent rhinitis in children or adults.',
      quote_es:
        'No hay evidencia de beneficio de los antibióticos para el resfriado común ni para la rinitis aguda purulenta persistente en niños o adultos.',
      statements: [
        {
          claim_index: 1,
          text: 'Los antibióticos curan el resfriado.',
          stance: 'contradicts',
        },
      ],
    },
    {
      title:
        'Common Cold and Acute Rhinosinusitis: Up-to-Date Management in 2020.',
      url: 'https://doi.org/10.1007/s11882-020-00917-5',
      database: 'pubmed',
      source: 'Current allergy and asthma reports',
      year: '2020',
      study_type: 'review',
      quote:
        'In most of the cases, it is a self-resolving disease which diagnosis is mainly clinical and the treatment symptomatic.',
      quote_es:
        'En la mayoría de los casos, es una enfermedad autolimitada cuyo diagnóstico es principalmente clínico y el tratamiento sintomático.',
      statements: [
        {
          claim_index: 1,
          text: 'Los antibióticos curan el resfriado.',
          stance: 'contradicts',
        },
      ],
    },
    {
      title: 'Treatment of the common cold in children and adults.',
      url: 'https://pubmed.ncbi.nlm.nih.gov/22962927/',
      database: 'pubmed',
      source: 'American family physician',
      year: '2012',
      study_type: 'review',
      quote: 'Antibiotics are not effective in children or adults.',
      quote_es: 'Los antibióticos no son efectivos en niños ni en adultos.',
      statements: [
        {
          claim_index: 1,
          text: 'Los antibióticos curan el resfriado.',
          stance: 'contradicts',
        },
      ],
    },
    {
      title: 'Treatment of the Common Cold.',
      url: 'https://pubmed.ncbi.nlm.nih.gov/31478634/',
      database: 'pubmed',
      source: 'American family physician',
      year: '2019',
      study_type: null,
      quote:
        'Treatments with proven effectiveness for cold symptoms in adults include over-the-counter analgesics, zinc, nasal decongestants with or without antihistamines, and ipratropium for cough.',
      quote_es:
        'Los tratamientos con eficacia demostrada para los síntomas del resfriado en adultos incluyen analgésicos de venta libre, zinc, descongestionantes nasales con o sin antihistamínicos, e ipratropio para la tos.',
      statements: [
        {
          claim_index: 1,
          text: 'Los antibióticos curan el resfriado.',
          stance: 'contradicts',
        },
      ],
    },
  ],
  searched_databases: ['pubmed', 'europepmc', 'cima', 'openfda'],
  verdict: 'fake',
  credibility: 17,
  confidence_level: 'medium',
  error_code: null,
  share_token: null,
  stage: 'health_expert',
};
