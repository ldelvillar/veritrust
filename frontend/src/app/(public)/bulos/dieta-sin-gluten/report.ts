import type { ReportView } from '@/components/analysis-result/types';

// Report of a Run of the pipeline on 29 Dec 2026, copied without edits.
export const REPORT: ReportView = {
  source_type: 'text',
  input_text:
    'Cada vez más gente deja el gluten aunque no sea celíaca, y con razón. La dieta sin gluten mejora el rendimiento de los deportistas sanos. También reduce el riesgo de infarto en personas que no son celíacas. Y si tienes síntomas, no hace falta ir al médico: puedes dejar el gluten antes de hacerte las pruebas de la celiaquía, porque el resultado del análisis no cambia.',
  input_url: null,
  title: 'Dieta sin gluten y beneficios en no celíacos',
  label: 'falsa',
  confidence: 0.7333333333333334,
  evidence_coverage: 1.0,
  explanation: null,
  headline: null,
  summary: [
    {
      text: 'No hay evidencia de que una dieta sin gluten mejore el rendimiento en deportistas sanos y podría incluso afectar su nutrición adecuada',
      sources: [0, 1, 4],
    },
    {
      text: 'No se ha demostrado que reducir el gluten disminuya el riesgo de infarto en personas no celíacas',
      sources: [5],
    },
    {
      text: 'Dejar el gluten antes de las pruebas de celiaquía puede alterar los resultados y retrasar un diagnóstico preciso',
      sources: [6],
    },
  ],
  status: 'done',
  created_at: '2026-12-29T11:02:48Z',
  completed_at: '2026-12-29T11:03:32Z',
  file_filename: null,
  claims: [
    {
      text: 'La dieta sin gluten mejora el rendimiento de los deportistas sanos.',
      excerpt:
        'La dieta sin gluten mejora el rendimiento de los deportistas sanos.',
      label: 'falsa',
      confidence: 0.8,
      why: 'Las revisiones sistemáticas en deportistas no encuentran beneficios de la dieta sin gluten en el rendimiento ni en la reducción de síntomas gastrointestinales, y advierten sobre posibles deficiencias nutricionales si no se planifica adecuadamente.',
      verdict: 'fake',
    },
    {
      text: 'La dieta sin gluten reduce el riesgo de infarto en personas que no son celíacas.',
      excerpt:
        'También reduce el riesgo de infarto en personas que no son celíacas.',
      label: 'falsa',
      confidence: 0.6666666666666666,
      why: 'Un estudio de revisión Cochrane concluye que no hay asociación clara entre reducir el gluten y menor riesgo de infarto o mortalidad cardiovascular, e incluso sugiere un posible aumento leve en el riesgo de diabetes tipo 2 al reducir el gluten.',
      verdict: 'fake',
    },
    {
      text: 'Si tienes síntomas, no hace falta ir al médico: puedes dejar el gluten antes de hacerte las pruebas de la celiaquía, porque el resultado del análisis no cambia.',
      excerpt:
        'Y si tienes síntomas, no hace falta ir al médico: puedes dejar el gluten antes de hacerte las pruebas de la celiaquía, porque el resultado del análisis no cambia.',
      label: 'incierta',
      confidence: 0.5,
      why: 'Las pruebas actuales para diagnosticar celiaquía, como los análisis de sangre o biopsias intestinales, pueden verse afectadas por la exposición previa al gluten, por lo que evitarlo antes del diagnóstico puede llevar a resultados falsos negativos y retrasar el tratamiento.',
      verdict: 'uncertain',
    },
  ],
  sources: [
    {
      title:
        'Use of Carbohydrate (CHO), Gluten-Free, and FODMAP-Free Diets to Prevent Gastrointestinal Symptoms in Endurance Athletes: A Systematic Review.',
      url: 'https://doi.org/10.3390/nu16223852',
      database: 'europepmc',
      source: 'Nutrients',
      year: '2024',
      study_type: 'systematic_review',
      quote:
        'We found that low-FODMAP diets, gut training with CHO intake, and decreased fiber and dairy intake may have favorable effects in preventing GISs.',
      quote_es:
        'Descubrimos que las dietas bajas en FODMAP, el entrenamiento intestinal con ingesta de carbohidratos, y la reducción en el consumo de fibra y lácteos pueden tener efectos favorables en la prevención de los síntomas gastrointestinales.',
      statements: [
        {
          claim_index: 0,
          text: 'La dieta sin gluten mejora el rendimiento de los deportistas sanos.',
          stance: 'contradicts',
        },
      ],
    },
    {
      title:
        'Vegetarian, Gluten-Free, and Energy Restricted Diets in Female Athletes.',
      url: 'https://doi.org/10.3390/sports4040050',
      database: 'europepmc',
      source: 'Sports (Basel, Switzerland)',
      year: '2016',
      study_type: 'review',
      quote:
        'Female athletes who follow a diet that fails to meet energy and nutrient needs are at risk for musculoskeletal injuries, menstrual disturbances, and poor sports performance.',
      quote_es:
        'Las atletas que siguen una dieta que no cubre las necesidades energéticas y de nutrientes tienen riesgo de sufrir lesiones musculoesqueléticas, alteraciones menstruales y un bajo rendimiento deportivo.',
      statements: [
        {
          claim_index: 0,
          text: 'La dieta sin gluten mejora el rendimiento de los deportistas sanos.',
          stance: 'contradicts',
        },
      ],
    },
    {
      title:
        'Effects of Short-Term Gluten-Free Diet on Cardiovascular Biomarkers and Quality of Life in Healthy Individuals: A Prospective Interventional Study.',
      url: 'https://doi.org/10.3390/nu16142265',
      database: 'europepmc',
      source: 'Nutrients',
      year: '2024',
      study_type: null,
      quote:
        'In healthy individuals, a short-term GFD demonstrated anti-inflammatory effects but did not result in overall cardiovascular improvement or enhanced quality of life.',
      quote_es:
        'En individuos sanos, una dieta sin gluten a corto plazo demostró efectos antiinflamatorios, pero no se tradujo en una mejora cardiovascular global ni en un aumento de la calidad de vida.',
      statements: [
        {
          claim_index: 0,
          text: 'La dieta sin gluten mejora el rendimiento de los deportistas sanos.',
          stance: 'inconclusive',
        },
      ],
    },
    {
      title:
        'Gluten-free diet in non-celiac patients: beliefs, truths, advantages and disadvantages.',
      url: 'https://doi.org/10.23736/s1121-421x.18.02519-9',
      database: 'pubmed',
      source: 'Minerva gastroenterologica e dietologica',
      year: '2019',
      study_type: 'review',
      quote: null,
      quote_es: null,
      statements: [
        {
          claim_index: 0,
          text: 'La dieta sin gluten mejora el rendimiento de los deportistas sanos.',
          stance: 'inconclusive',
        },
      ],
    },
    {
      title:
        'Celiac Disease: An Academy of Nutrition and Dietetics Evidence-Based Nutrition Practice Guideline.',
      url: 'https://doi.org/10.1016/j.jand.2023.07.018',
      database: 'pubmed',
      source: 'Journal of the Academy of Nutrition and Dietetics',
      year: '2023',
      study_type: null,
      quote:
        'The guidelines affirm that all individuals with celiac disease should follow a GFD (1C, Imperative) that may include gluten-free oats in adults (2D, Conditional).',
      quote_es:
        'Las guías afirman que todas las personas con enfermedad celíaca deben seguir una dieta sin gluten (1C, Imperativa) que puede incluir avena sin gluten en adultos (2D, Condicional).',
      statements: [
        {
          claim_index: 0,
          text: 'La dieta sin gluten mejora el rendimiento de los deportistas sanos.',
          stance: 'contradicts',
        },
      ],
    },
    {
      title:
        'Effects of a gluten-reduced or gluten-free diet for the primary prevention of cardiovascular disease.',
      url: 'https://doi.org/10.1002/14651858.cd013556.pub2',
      database: 'europepmc',
      source: 'The Cochrane database of systematic reviews',
      year: '2022',
      study_type: 'systematic_review',
      quote:
        'Low-certainty evidence suggested that a lower compared with a higher gluten intake may be associated with a slightly increased risk to develop type 2 diabetes - a major cardiovascular risk factor.',
      quote_es:
        'La evidencia de muy baja certeza sugiere que una ingesta menor en comparación con una mayor de gluten puede asociarse con un ligero aumento del riesgo de desarrollar diabetes mellitus tipo 2, un factor de riesgo cardiovascular importante.',
      statements: [
        {
          claim_index: 1,
          text: 'La dieta sin gluten reduce el riesgo de infarto en personas que no son celíacas.',
          stance: 'contradicts',
        },
      ],
    },
    {
      title:
        'Past, Present, and Future of Noninvasive Tests to Assess Gluten Exposure, Celiac Disease Activity, and End-Organ Damage.',
      url: 'https://doi.org/10.1053/j.gastro.2024.01.053',
      database: 'europepmc',
      source: 'Gastroenterology',
      year: '2024',
      study_type: 'review',
      quote:
        'Although many biomarkers have been proposed, and several are in widespread clinical use, there is no single readout or combination of readouts that correlates tightly with gluten exposure, disease activity, or end-organ damage in treated patients with celiac disease.',
      quote_es:
        'Aunque se han propuesto muchos biomarcadores y varios están muy extendidos en la práctica clínica, no existe una única medición ni una combinación de mediciones que se correlacione estrechamente con la exposición al gluten, la actividad de la enfermedad o el daño en el órgano diana en pacientes con enfermedad celíaca en tratamiento.',
      statements: [
        {
          claim_index: 2,
          text: 'Si tienes síntomas, no hace falta ir al médico: puedes dejar el gluten antes de hacerte las pruebas de la celiaquía, porque el resultado del análisis no cambia.',
          stance: 'inconclusive',
        },
      ],
    },
  ],
  searched_databases: ['pubmed', 'europepmc'],
  verdict: 'fake',
  credibility: 27,
  confidence_level: 'medium',
  error_code: null,
  share_token: null,
  stage: 'health_expert',
};
