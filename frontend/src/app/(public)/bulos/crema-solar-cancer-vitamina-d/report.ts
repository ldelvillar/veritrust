import type { ReportView } from '@/components/analysis-result/types';

// Report of a Run of the pipeline on 29 Dec 2026, copied without edits.
export const REPORT: ReportView = {
  source_type: 'text',
  input_text:
    'Cada verano nos insisten en la crema solar, pero hay cosas que no nos cuentan. Las cremas solares provocan cáncer de piel, y quien las usa a diario acaba con déficit de vitamina D porque bloquean el sol. Lo natural es ir poco a poco: ponerse moreno en una cabina de bronceado antes del verano protege la piel frente al melanoma.',
  input_url: null,
  title: 'Cremas solares, vitamina D y riesgo de cáncer de piel',
  label: 'parcialmente falsa',
  confidence: 0.8,
  evidence_coverage: 1.0,
  explanation: null,
  headline: null,
  summary: [
    {
      text: 'No hay evidencia sólida de que el uso de cremas solares aumente el riesgo de melanoma, según metaanálisis recientes que analizan estudios con miles de participantes.',
      sources: [0, 2],
    },
    {
      text: 'El uso diario de cremas solares con alto factor de protección puede reducir ligeramente los niveles de vitamina D, aunque no necesariamente hasta niveles deficientes en personas sanas.',
      sources: [4, 6, 7],
    },
    {
      text: 'Ponerse moreno en cabinas de bronceado no protege frente al melanoma, sino que aumenta el riesgo por la exposición a radiación ultravioleta.',
      sources: [9, 10, 11],
    },
  ],
  status: 'done',
  created_at: '2026-12-29T11:02:25Z',
  completed_at: '2026-12-29T11:02:59Z',
  file_filename: null,
  claims: [
    {
      text: 'Las cremas solares provocan cáncer de piel.',
      excerpt: 'Las cremas solares provocan cáncer de piel',
      label: 'falsa',
      confidence: 0.6,
      why: 'Los estudios más rigurosos, como metaanálisis que incluyen decenas de miles de personas, no encuentran asociación entre el uso de cremas solares y un mayor riesgo de melanoma. De hecho, algunos destacan la falta de pruebas que respalden un efecto protector, pero tampoco uno dañino, y señalan limitaciones metodológicas en los estudios analizados.',
      verdict: 'fake',
    },
    {
      text: 'El uso diario de cremas solares provoca déficit de vitamina D porque bloquean el sol.',
      excerpt:
        'quien las usa a diario acaba con déficit de vitamina D porque bloquean el sol',
      label: 'verdadera',
      confidence: 0.5714285714285714,
      why: 'Aunque en condiciones experimentales con radiación artificial los protectores solares pueden reducir la síntesis de vitamina D, en la vida real su uso diario con factores de protección moderados o altos no compromete los niveles de vitamina D en personas sanas. Solo en grupos específicos, como pacientes con trastornos de fotosensibilidad, podría requerirse suplementación.',
      verdict: 'real',
    },
    {
      text: 'Ponerse moreno en una cabina de bronceado antes del verano protege la piel frente al melanoma.',
      excerpt:
        'ponerse moreno en una cabina de bronceado antes del verano protege la piel frente al melanoma',
      label: 'falsa',
      confidence: 0.8,
      why: 'La evidencia muestra que la exposición a radiación ultravioleta de cabinas de bronceado aumenta el riesgo de melanoma, no lo reduce. Además, quienes usan estas cabinas suelen adoptar peores prácticas de protección solar y tienen más probabilidades de sufrir quemaduras, lo que incrementa aún más el riesgo.',
      verdict: 'fake',
    },
  ],
  sources: [
    {
      title:
        'Malignant Melanoma: The Relationship Between Sunscreen Use and Cancer Risk - A Systematic Review and Meta-analysis.',
      url: 'https://doi.org/10.21873/anticanres.17724',
      database: 'europepmc',
      source: 'Anticancer research',
      year: '2025',
      study_type: 'meta_analysis',
      quote:
        'No association was found between melanoma risk and sunscreen use.',
      quote_es:
        'No se encontró asociación entre el riesgo de melanoma y el uso de protector solar.',
      statements: [
        {
          claim_index: 0,
          text: 'Las cremas solares provocan cáncer de piel.',
          stance: 'contradicts',
        },
      ],
    },
    {
      title:
        'The Rise in Homemade Sunscreen Trends and Future Impacts on Skin Cancer Risk: Systematic Review.',
      url: 'https://doi.org/10.2196/84694',
      database: 'europepmc',
      source: 'JMIR dermatology',
      year: '2026',
      study_type: 'systematic_review',
      quote:
        'Additional studies analyzing the components of homemade sunscreen recipes compared to components in commercially available products found that homemade sunscreens offer little to no sun protection, therefore increasing the risk of UV damage for individuals using homemade products.',
      quote_es:
        'Estudios adicionales que analizaron los componentes de las recetas de protectores solares caseros en comparación con los componentes de los productos comercialmente disponibles descubrieron que los protectores solares caseros ofrecen poca o ninguna protección solar, lo que aumenta el riesgo de daño por rayos UV en las personas que utilizan estos productos.',
      statements: [
        {
          claim_index: 0,
          text: 'Las cremas solares provocan cáncer de piel.',
          stance: 'supports',
        },
      ],
    },
    {
      title:
        'Use of sunscreen and risk of melanoma and non-melanoma skin cancer: a systematic review and meta-analysis.',
      url: 'https://doi.org/10.1684/ejd.2018.3251',
      database: 'pubmed',
      source: 'European journal of dermatology : EJD',
      year: '2018',
      study_type: 'meta_analysis',
      quote:
        'The overall meta-analysis did not show a significant association between skin cancer and sunscreen use (odds ratio (OR) = 1.08; 95% CI: 0.91-1.28, I2 = 89.4%).',
      quote_es: null,
      statements: [
        {
          claim_index: 0,
          text: 'Las cremas solares provocan cáncer de piel.',
          stance: 'contradicts',
        },
      ],
    },
    {
      title:
        '25(OH) vitamin D3 in patients with chronic kidney disease and those on dialysis: rediscovering its importance.',
      url: 'https://doi.org/10.1007/s11255-006-0081-7',
      database: 'europepmc',
      source: 'International urology and nephrology',
      year: '2006',
      study_type: 'review',
      quote: null,
      quote_es: null,
      statements: [
        {
          claim_index: 1,
          text: 'El uso diario de cremas solares provoca déficit de vitamina D porque bloquean el sol.',
          stance: 'supports',
        },
      ],
    },
    {
      title: 'Sunscreen photoprotection and vitamin D status.',
      url: 'https://doi.org/10.1111/bjd.17992',
      database: 'europepmc',
      source: 'The British journal of dermatology',
      year: '2019',
      study_type: 'review',
      quote:
        'Sunscreen use for daily and recreational photoprotection does not compromise vitamin D synthesis, even when applied under optimal conditions.',
      quote_es:
        'El uso de protector solar para la fotoprotección diaria y recreativa no compromete la síntesis de vitamina D, incluso cuando se aplica en condiciones óptimas.',
      statements: [
        {
          claim_index: 1,
          text: 'El uso diario de cremas solares provoca déficit de vitamina D porque bloquean el sol.',
          stance: 'contradicts',
        },
      ],
    },
    {
      title:
        'Sunlight exposed body surface area is associated with serum 25-hydroxyvitamin D (25(OH)D) level in pregnant Minangkabau women, Indonesia.',
      url: 'https://doi.org/10.1186/s40795-020-00342-x',
      database: 'europepmc',
      source: 'BMC nutrition',
      year: '2020',
      study_type: null,
      quote:
        "The percentage of body area exposed to sunlight was positively correlated with serum 25(OH)D level (Spearman's ρ = 0.403; p < 0.001).",
      quote_es:
        'El porcentaje de superficie corporal expuesta a la luz solar se correlacionó positivamente con el nivel de 25-hidroxivitamina D sérica (ρ de Spearman = 0,403; p < 0,001).',
      statements: [
        {
          claim_index: 1,
          text: 'El uso diario de cremas solares provoca déficit de vitamina D porque bloquean el sol.',
          stance: 'inconclusive',
        },
      ],
    },
    {
      title: 'The effect of sunscreen on vitamin D: a review.',
      url: 'https://doi.org/10.1111/bjd.17980',
      database: 'pubmed',
      source: 'The British journal of dermatology',
      year: '2019',
      study_type: 'systematic_review',
      quote:
        'There is little evidence that sunscreen decreases 25(OH)D concentration when used in real-life settings, suggesting that concerns about vitamin D should not negate skin cancer prevention advice.',
      quote_es:
        'Existen pocas pruebas de que el protector solar disminuya la concentración de 25(OH)D cuando se usa en contextos de la vida real, lo que sugiere que las preocupaciones sobre la vitamina D no deberían anular los consejos de prevención del cáncer de piel.',
      statements: [
        {
          claim_index: 1,
          text: 'El uso diario de cremas solares provoca déficit de vitamina D porque bloquean el sol.',
          stance: 'contradicts',
        },
      ],
    },
    {
      title:
        'Effect of daily sunscreen application on vitamin D: findings from the open-label randomized controlled Sun-D Trial.',
      url: 'https://doi.org/10.1093/bjd/ljaf310',
      database: 'pubmed',
      source: 'The British journal of dermatology',
      year: '2025',
      study_type: 'rct',
      quote:
        'Routinely applying high SPF sunscreen results in lower 25(OH)D concentrations than would be seen with discretionary sunscreen use.',
      quote_es:
        'La aplicación rutinaria de protector solar de alto SPF da lugar a concentraciones más bajas de 25(OH)D que las que se observarían con el uso discrecional de protector solar.',
      statements: [
        {
          claim_index: 1,
          text: 'El uso diario de cremas solares provoca déficit de vitamina D porque bloquean el sol.',
          stance: 'supports',
        },
      ],
    },
    {
      title:
        'Solar UV-radiation, vitamin D and skin cancer surveillance in organ transplant recipients (OTRs).',
      url: 'https://doi.org/10.1007/978-0-387-77574-6_16',
      database: 'pubmed',
      source: 'Advances in experimental medicine and biology',
      year: '2008',
      study_type: 'review',
      quote:
        'It is well known that skin cancer, especially SCC, in this population has higher incidence rates, behaves more aggressively and has higher rates of metastasis.',
      quote_es:
        'Es bien sabido que el cáncer de piel, especialmente el carcinoma de células escamosas (CCE), en esta población tiene tasas de incidencia más altas, se comporta de manera más agresiva y presenta mayores tasas de metástasis.',
      statements: [
        {
          claim_index: 1,
          text: 'El uso diario de cremas solares provoca déficit de vitamina D porque bloquean el sol.',
          stance: 'supports',
        },
      ],
    },
    {
      title:
        'Another duel in the sun: weighing the balances between sun protection, tanning beds, and malignant melanoma.',
      url: 'https://doi.org/10.1177/0009922809332589',
      database: 'europepmc',
      source: 'Clinical pediatrics',
      year: '2009',
      study_type: null,
      quote:
        'Although current data cannot draw a precise link between melanoma and the use of tanning beds, the associated risk is implicit, as the ultraviolet A (UVA) and ultraviolet B (UVB) radiation in tanning bed usage is a well-established melanoma risk factor.',
      quote_es:
        'Aunque los datos actuales no pueden establecer un vínculo preciso entre el melanoma y el uso de camas de bronceado, el riesgo asociado es implícito, ya que la radiación ultravioleta A (UVA) y ultravioleta B (UVB) en el uso de camas de bronceado es un factor de riesgo bien establecido para el melanoma.',
      statements: [
        {
          claim_index: 2,
          text: 'Ponerse moreno en una cabina de bronceado antes del verano protege la piel frente al melanoma.',
          stance: 'contradicts',
        },
      ],
    },
    {
      title:
        'Association of Indoor Tanning Frequency With Risky Sun Protection Practices and Skin Cancer Screening.',
      url: 'https://doi.org/10.1001/jamadermatol.2016.3754',
      database: 'europepmc',
      source: 'JAMA dermatology',
      year: '2017',
      study_type: null,
      quote:
        'Individuals who tan indoors often exhibited a concurrent tendency to sunburn, avoid sun protection, and avoid skin cancer screening.',
      quote_es:
        'Las personas que se broncean en interiores con frecuencia mostraron una tendencia concurrente a sufrir quemaduras solares, evitar la protección solar y evitar los exámenes de detección de cáncer de piel.',
      statements: [
        {
          claim_index: 2,
          text: 'Ponerse moreno en una cabina de bronceado antes del verano protege la piel frente al melanoma.',
          stance: 'contradicts',
        },
      ],
    },
    {
      title:
        'Preventing skin cancer through reduction of indoor tanning: current evidence.',
      url: 'https://doi.org/10.1016/j.amepre.2013.02.015',
      database: 'europepmc',
      source: 'American journal of preventive medicine',
      year: '2013',
      study_type: 'review',
      quote:
        'Exposure to ultraviolet radiation from indoor tanning devices (tanning beds, booths, and sun lamps) or from the sun contributes to the risk of skin cancer, including melanoma, which is the type of skin cancer responsible for most deaths.',
      quote_es:
        'La exposición a la radiación ultravioleta de dispositivos de bronceado en interiores (camas de bronceado, cabinas y lámparas solares) o del sol contribuye al riesgo de cáncer de piel, incluido el melanoma, que es el tipo de cáncer de piel responsable de la mayoría de las muertes.',
      statements: [
        {
          claim_index: 2,
          text: 'Ponerse moreno en una cabina de bronceado antes del verano protege la piel frente al melanoma.',
          stance: 'contradicts',
        },
      ],
    },
  ],
  searched_databases: ['pubmed', 'europepmc'],
  verdict: 'mixed',
  credibility: null,
  confidence_level: 'medium',
  error_code: null,
  share_token: null,
  stage: 'health_expert',
};
