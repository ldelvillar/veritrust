import type { ReportView } from '@/components/analysis-result/types';

// Report of a Run of the pipeline on 29 Dec 2026, copied without edits.
export const REPORT: ReportView = {
  source_type: 'text',
  input_text: 'Usar el teléfono móvil provoca cáncer cerebral.',
  input_url: null,
  title: 'Uso del teléfono móvil y riesgo de cáncer cerebral',
  label: 'falsa',
  confidence: 0.8333333333333334,
  evidence_coverage: 1.0,
  explanation: null,
  headline: 'El uso de móviles no aumenta el riesgo de cáncer cerebral',
  summary: [
    {
      text: 'Estudios en España, Nueva Zelanda y los países nórdicos muestran que el aumento de tumores cerebrales no coincide con el uso masivo de teléfonos móviles.',
      sources: [0, 1, 2],
    },
    {
      text: 'Una cohorte prospectiva con más de 260.000 personas no encontró relación entre el tiempo de uso de móviles y la aparición de glioma, meningioma o neuroma acústico.',
      sources: [3],
    },
    {
      text: 'Una revisión sistemática sugiere un posible vínculo con glioma de bajo grado en uso ipsilateral prolongado, pero advierte que la calidad de la evidencia es baja y se necesitan más estudios.',
      sources: [4],
    },
  ],
  status: 'done',
  created_at: '2026-12-29T10:59:25Z',
  completed_at: '2026-12-29T10:59:43Z',
  file_filename: null,
  claims: [
    {
      text: 'Usar el teléfono móvil provoca cáncer cerebral.',
      excerpt: 'Usar el teléfono móvil provoca cáncer cerebral.',
      label: 'falsa',
      confidence: 0.8333333333333334,
      why: 'Las fuentes 1, 2, 3 y 4 analizan datos de incidencia de tumores cerebrales en periodos con aumento exponencial del uso de móviles y no encuentran evidencia de que este uso aumente el riesgo. La fuente 5, aunque sugiere una asociación débil en casos específicos, reconoce que la calidad de los estudios es limitada y que se requieren investigaciones más robustas para confirmarlo.',
      verdict: 'fake',
    },
  ],
  sources: [
    {
      title:
        'Trends in the incidence of brain cancer and the use of mobile phones: analysis of the Spanish Network of Cancer Registries (REDECAN).',
      url: 'https://doi.org/10.1007/s12094-025-03932-y',
      database: 'europepmc',
      source:
        'Clinical & translational oncology : official publication of the Federation of Spanish Oncology Societies and of the National Cancer Institute of Mexico',
      year: '2025',
      study_type: null,
      quote:
        'The present findings do not support a possible relationship between the use of mobile phones and the incidence of malignant brain tumours.',
      quote_es:
        'Los hallazgos actuales no apoyan una posible relación entre el uso de teléfonos móviles y la incidencia de tumores cerebrales malignos.',
      statements: [
        {
          claim_index: 0,
          text: 'Usar el teléfono móvil provoca cáncer cerebral.',
          stance: 'contradicts',
        },
      ],
    },
    {
      title:
        'Trends in brain cancers (glioma) in New Zealand from 1995 to 2020, with reference to mobile phone use.',
      url: 'https://doi.org/10.1016/j.canep.2022.102234',
      database: 'europepmc',
      source: 'Cancer epidemiology',
      year: '2022',
      study_type: null,
      quote:
        'There is no indication of any increase related to the use of mobile phones.',
      quote_es:
        'No hay indicación de ningún aumento relacionado con el uso de teléfonos móviles.',
      statements: [
        {
          claim_index: 0,
          text: 'Usar el teléfono móvil provoca cáncer cerebral.',
          stance: 'contradicts',
        },
      ],
    },
    {
      title:
        'Time trends in mobile phone use and glioma incidence among males in the Nordic Countries, 1979-2016.',
      url: 'https://doi.org/10.1016/j.envint.2022.107487',
      database: 'europepmc',
      source: 'Environment international',
      year: '2022',
      study_type: null,
      quote:
        'This study confirms and reinforces the conclusions that no changes in glioma incidence in the Nordic countries have occurred that are consistent with a substantial risk attributable to mobile phone use.',
      quote_es:
        'Este estudio confirma y refuerza las conclusiones de que no se han producido cambios en la incidencia de glioma en los países nórdicos que sean compatibles con un riesgo sustancial atribuible al uso de teléfonos móviles.',
      statements: [
        {
          claim_index: 0,
          text: 'Usar el teléfono móvil provoca cáncer cerebral.',
          stance: 'contradicts',
        },
      ],
    },
    {
      title:
        'Mobile phone use and brain tumour risk - COSMOS, a prospective cohort study.',
      url: 'https://doi.org/10.1016/j.envint.2024.108552',
      database: 'pubmed',
      source: 'Environment international',
      year: '2024',
      study_type: null,
      quote:
        'Our findings suggest that the cumulative amount of mobile phone use is not associated with the risk of developing glioma, meningioma, or acoustic neuroma.',
      quote_es:
        'Nuestros hallazgos sugieren que la cantidad acumulada de uso de teléfono móvil no se asocia con el riesgo de desarrollar glioma, meningioma o neuroma acústico.',
      statements: [
        {
          claim_index: 0,
          text: 'Usar el teléfono móvil provoca cáncer cerebral.',
          stance: 'contradicts',
        },
      ],
    },
    {
      title:
        'Mobile phone use and glioma risk: A systematic review and meta-analysis.',
      url: 'https://doi.org/10.1371/journal.pone.0175136',
      database: 'pubmed',
      source: 'PloS one',
      year: '2017',
      study_type: 'meta_analysis',
      quote:
        'Our results suggest that long-term mobile phone use may be associated with an increased risk of glioma.',
      quote_es:
        'Nuestros resultados sugieren que el uso prolongado del teléfono móvil puede asociarse con un mayor riesgo de glioma.',
      statements: [
        {
          claim_index: 0,
          text: 'Usar el teléfono móvil provoca cáncer cerebral.',
          stance: 'inconclusive',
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
