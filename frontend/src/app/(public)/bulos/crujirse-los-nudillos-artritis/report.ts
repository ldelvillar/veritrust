import type { ReportView } from '@/components/analysis-result/types';

// Report of a Run of the pipeline on 29 Dec 2026, copied without edits.
export const REPORT: ReportView = {
  source_type: 'text',
  input_text: 'Crujirse los nudillos provoca artritis.',
  input_url: null,
  title: 'Relación entre crujirse los nudillos y artritis',
  label: 'falsa',
  confidence: 0.8,
  evidence_coverage: 1.0,
  explanation: null,
  headline:
    'Crujirse los nudillos no provoca artritis según estudios científicos',
  summary: [
    {
      text: 'Ningún estudio riguroso ha encontrado relación entre crujirse los nudillos y el desarrollo de artritis en las manos.',
      sources: [0, 1, 2],
    },
    {
      text: 'Aunque algunos hábitos asociados, como fumar o beber alcohol, pueden influir en la salud de las manos, el acto de crujirse los nudillos por sí mismo no aumenta el riesgo.',
      sources: [1],
    },
    {
      text: 'Las lesiones agudas por fuerza al crujirse los nudillos son posibles, pero no se vinculan con enfermedades crónicas como la artritis.',
      sources: [0],
    },
  ],
  status: 'done',
  created_at: '2026-12-29T11:02:25Z',
  completed_at: '2026-12-29T11:02:46Z',
  file_filename: null,
  claims: [
    {
      text: 'Crujirse los nudillos provoca artritis.',
      excerpt: 'Crujirse los nudillos provoca artritis.',
      label: 'falsa',
      confidence: 0.8,
      why: 'Tres estudios independientes, basados en análisis de pacientes y radiografías, concluyen que no existe evidencia de que la práctica habitual de crujirse los nudillos aumente el riesgo de desarrollar artritis en las articulaciones de las manos. Incluso se descartó cualquier correlación entre la frecuencia o duración de este hábito y la aparición de osteoartrosis.',
      verdict: 'fake',
    },
  ],
  sources: [
    {
      title:
        'Consequences of knuckle cracking: a report of two acute injuries.',
      url: 'https://pubmed.ncbi.nlm.nih.gov/10067714/',
      database: 'europepmc',
      source: 'American journal of orthopedics (Belle Mead, N.J.)',
      year: '1999',
      study_type: 'case_report',
      quote:
        'Our investigation shows that acute injuries can result from the forceful manipulation needed to achieve the audible pop of cracking knuckles and that patients should be counseled accordingly.',
      quote_es:
        'Nuestra investigación muestra que las lesiones agudas pueden resultar de la manipulación forzada necesaria para lograr el chasquido audible al crujirse los nudillos y que los pacientes deben ser asesorados en consecuencia.',
      statements: [
        {
          claim_index: 0,
          text: 'Crujirse los nudillos provoca artritis.',
          stance: 'contradicts',
        },
      ],
    },
    {
      title: 'Effect of habitual knuckle cracking on hand function.',
      url: 'https://doi.org/10.1136/ard.49.5.308',
      database: 'europepmc',
      source: 'Annals of the rheumatic diseases',
      year: '1990',
      study_type: null,
      quote:
        'It is concluded that habitual knuckle cracking results in functional hand impairment.',
      quote_es:
        'Se concluye que el crujido habitual de los nudillos se asocia con un deterioro funcional de la mano.',
      statements: [
        {
          claim_index: 0,
          text: 'Crujirse los nudillos provoca artritis.',
          stance: 'contradicts',
        },
      ],
    },
    {
      title: 'Knuckle cracking and hand osteoarthritis.',
      url: 'https://doi.org/10.3122/jabfm.2011.02.100156',
      database: 'pubmed',
      source: 'Journal of the American Board of Family Medicine : JABFM',
      year: '2011',
      study_type: null,
      quote:
        'A history of habitual KC-including the total duration and total cumulative exposure-does not seem to be a risk factor for hand OA.',
      quote_es:
        'Un historial de crujido habitual de nudillos —incluyendo la duración total y la exposición acumulativa total— no parece ser un factor de riesgo para la artrosis de mano.',
      statements: [
        {
          claim_index: 0,
          text: 'Crujirse los nudillos provoca artritis.',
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
