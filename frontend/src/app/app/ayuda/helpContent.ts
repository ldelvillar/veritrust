export type HelpCategoryIconName =
  'star' | 'report' | 'shield' | 'settings' | 'lock' | 'warning';

export interface HelpCategory {
  slug: string;
  title: string;
  desc: string;
  icon: HelpCategoryIconName;
}

export interface HelpStep {
  n: string;
  title: string;
  desc: string;
  tags: string[];
}

export interface HelpFaqItem {
  cat: string;
  q: string;
  a: string;
}

export interface HelpArticle {
  id: string;
  category: string;
  title: string;
  summary: string;
  tags: string[];
}

export const CATEGORIES = [
  {
    slug: 'primeros-pasos',
    title: 'Primeros pasos',
    desc: 'Lanza tu primer análisis en menos de un minuto.',
    icon: 'star',
  },
  {
    slug: 'leer-informe',
    title: 'Cómo leer un informe',
    desc: 'Puntuación, afirmaciones, veredictos y fuentes.',
    icon: 'report',
  },
  {
    slug: 'fuentes-metodologia',
    title: 'Fuentes y metodología',
    desc: 'PubMed, Europe PMC, openFDA y CIMA: cómo verificamos cada dato.',
    icon: 'shield',
  },
  {
    slug: 'cuenta-planes',
    title: 'Cuenta y planes',
    desc: 'Tu cuenta, límites de uso y planes.',
    icon: 'settings',
  },
  {
    slug: 'privacidad-datos',
    title: 'Privacidad y datos',
    desc: 'Cómo tratamos y protegemos tu contenido.',
    icon: 'lock',
  },
  {
    slug: 'solucion-problemas',
    title: 'Solución de problemas',
    desc: 'Errores frecuentes y cómo resolverlos.',
    icon: 'warning',
  },
] satisfies HelpCategory[];

export const STEPS = [
  {
    n: '1',
    title: 'Aporta el contenido',
    desc: 'Pega un texto, introduce un enlace o sube un documento (PDF, TXT o MD). El extractor leerá su contenido.',
    tags: ['Texto', 'Enlace', 'Archivo'],
  },
  {
    n: '2',
    title: 'Los agentes verifican',
    desc: 'El Extractor aísla las afirmaciones, el Traductor normaliza la terminología clínica, el Investigador busca evidencia biomédica y valora cada fuente, y el Experto explica el veredicto.',
    tags: ['Extractor', 'Traductor', 'Investigador', 'Experto'],
  },
  {
    n: '3',
    title: 'Lee tu informe',
    desc: 'Recibe una puntuación de credibilidad explicada, afirmación por afirmación y con sus fuentes citadas.',
    tags: ['Puntuación', 'Afirmaciones', 'Fuentes'],
  },
] satisfies HelpStep[];

export const FAQ = [
  {
    cat: 'Uso',
    q: '¿VeriTrust sustituye el consejo médico?',
    a: 'No. VeriTrust es una herramienta de verificación orientativa que evalúa la credibilidad de la información. <b>No sustituye</b> el diagnóstico ni el consejo de un profesional sanitario.',
  },
  {
    cat: 'Privacidad',
    q: '¿Se guarda el contenido que analizo?',
    a: 'Sí: se guarda en tu historial hasta que lo eliminas, y <b>no se usa para entrenar modelos</b>. Puedes eliminar un análisis desde «Análisis anteriores», o toda tu actividad desde «Cuenta y plan».',
  },
  {
    cat: 'Informe',
    q: '¿Cómo se calcula la puntuación de credibilidad?',
    a: 'Cada afirmación se contrasta con la literatura biomédica: las fuentes que la respaldan o la contradicen deciden su veredicto. La puntuación de 0 a 100 sale del veredicto del análisis y de su confianza (cerca de 100, verdadero; cerca de 0, falso) y se modera cuando la evidencia es escasa. Los análisis dudosos o parcialmente falsos no tienen puntuación: en su lugar, el informe cuenta cuántas afirmaciones son falsas o no se han podido confirmar.',
  },
  {
    cat: 'Uso',
    q: '¿Cuánto tarda un análisis?',
    a: 'Un análisis suele tardar menos de un minuto. Los textos largos con muchas afirmaciones, o los que esperan en cola detrás de otros análisis, pueden tardar unos minutos.',
  },
  {
    cat: 'Uso',
    q: '¿Puedo analizar imágenes o capturas?',
    a: 'Todavía no admitimos imágenes ni capturas como archivo. Los formatos válidos son <b>PDF, TXT y MD</b> (hasta 10 MB); si tienes una captura, copia el texto y pégalo directamente.',
  },
  {
    cat: 'Informe',
    q: '¿Qué significa el recuento de fuentes de cada afirmación?',
    a: 'Cada afirmación muestra cuántas de sus fuentes están en contra, a favor o no son concluyentes; las que no se han podido valorar aparecen como «sin valorar». Las fuentes a favor y en contra deciden su veredicto; las demás no cuentan. Si una afirmación queda dudosa porque no tenemos fuentes sobre ella, sus fuentes no son concluyentes o se contradicen, el informe lo indica.',
  },
] satisfies HelpFaqItem[];

export const POPULAR = [
  'Mi primer análisis',
  'Leer la puntuación',
  'Fuentes médicas',
];

export const ARTICLES = [
  {
    id: 'mi-primer-analisis',
    category: 'Primeros pasos',
    title: 'Mi primer análisis',
    summary:
      'Pega una afirmación médica, añade un enlace o carga un documento, revisa que el contenido sea legible y lanza el análisis desde la vista principal.',
    tags: ['Inicio', 'Texto', 'Enlace'],
  },
  {
    id: 'elegir-texto-enlace-archivo',
    category: 'Primeros pasos',
    title: 'Elegir entre texto, enlace o archivo',
    summary:
      'Usa texto pegado para mensajes cortos, enlaces para artículos públicos y archivos cuando necesites analizar documentos completos.',
    tags: ['Texto', 'URL', 'Archivo'],
  },
  {
    id: 'preparar-documentos-largos',
    category: 'Primeros pasos',
    title: 'Preparar documentos largos',
    summary:
      'Se analizan los primeros 10.000 caracteres y se buscan fuentes para hasta 8 afirmaciones por análisis: divide los informes extensos por secciones y evita mezclar varios temas médicos en una sola solicitud.',
    tags: ['PDF', 'TXT', 'Formato'],
  },
  {
    id: 'analisis-pendiente',
    category: 'Primeros pasos',
    title: 'Qué ocurre mientras el análisis está pendiente',
    summary:
      'El análisis queda en cola mientras los agentes extraen afirmaciones, normalizan el lenguaje y contrastan la evidencia antes de guardar el resultado.',
    tags: ['Pendiente', 'Cola', 'Proceso'],
  },
  {
    id: 'estado-de-un-analisis',
    category: 'Primeros pasos',
    title: 'Interpretar el estado de un análisis',
    summary:
      'Pendiente indica que el trabajo sigue activo, completado muestra el informe final y fallido señala que conviene revisar el contenido o reintentarlo.',
    tags: ['Estado', 'Informe', 'Error'],
  },
  {
    id: 'guardar-resultados-anteriores',
    category: 'Primeros pasos',
    title: 'Guardar y revisar resultados anteriores',
    summary:
      'Consulta el historial para recuperar análisis previos, filtrar por origen, ordenar por puntuación y eliminar entradas que ya no necesitas.',
    tags: ['Historial', 'Filtros', 'Eliminar'],
  },
  {
    id: 'leer-la-puntuacion',
    category: 'Cómo leer un informe',
    title: 'Leer la puntuación',
    summary:
      'La puntuación resume la credibilidad del contenido en una escala de 0 a 100 y debe leerse junto con el veredicto de cada afirmación y sus fuentes. Los informes dudosos o parcialmente falsos no tienen puntuación: muestran cuántas afirmaciones son falsas o están sin confirmar.',
    tags: ['Puntuación', 'Credibilidad', 'Informe'],
  },
  {
    id: 'veredicto-verdadera-falsa',
    category: 'Cómo leer un informe',
    title: 'Entender el veredicto verdadera o falsa',
    summary:
      'El veredicto marca la dirección principal de la evidencia disponible; si el texto mezcla afirmaciones falsas con otras respaldadas, es «parcialmente falso». Revisa «En resumen» y el «Por qué» de cada afirmación cuando haya matices.',
    tags: ['Veredicto', 'Evidencia', 'Contexto'],
  },
  {
    id: 'nivel-de-confianza',
    category: 'Cómo leer un informe',
    title: 'Fuentes de cada afirmación',
    summary:
      'Cada afirmación muestra cuántas de sus fuentes están en contra, a favor, no son concluyentes o están sin valorar, y cada fuente indica su tipo de estudio; la cobertura de evidencia del informe dice cuántas afirmaciones tienen fuentes. Ni el recuento ni la cobertura miden la calidad de cada estudio ni la gravedad médica.',
    tags: ['Fuentes', 'Tipo de estudio', 'Riesgo'],
  },
  {
    id: 'afirmaciones-detectadas',
    category: 'Cómo leer un informe',
    title: 'Afirmaciones detectadas',
    summary:
      'Cada afirmación se revisa por separado para distinguir datos verificables, opiniones, recomendaciones generales y frases sin contenido médico comprobable.',
    tags: ['Afirmaciones', 'Extractor', 'Detalle'],
  },
  {
    id: 'explicacion-recomendaciones',
    category: 'Cómo leer un informe',
    title: 'En resumen y por qué',
    summary:
      '«En resumen» recoge en pocas frases lo que dicen las fuentes, con el número de cada una para abrir su referencia, y el «Por qué» de cada afirmación explica su veredicto.',
    tags: ['Resumen', 'Fuentes', 'Explicación'],
  },
  {
    id: 'fuentes-medicas',
    category: 'Fuentes y metodología',
    title: 'Fuentes médicas',
    summary:
      'Cada afirmación se busca en PubMed y Europe PMC, y también en openFDA y CIMA (AEMPS) cuando nombra un medicamento. El informe enlaza cada fuente para que puedas leerla.',
    tags: ['PubMed', 'Europe PMC', 'openFDA', 'CIMA'],
  },
  {
    id: 'seleccion-de-evidencia',
    category: 'Fuentes y metodología',
    title: 'Cómo seleccionamos evidencia',
    summary:
      'Por cada afirmación se recuperan hasta 3 resultados de cada fuente; un modelo de IA valora si cada uno la respalda, la contradice o no es concluyente, y descarta los que no tratan de ella. Una regla fija decide el veredicto con esas posturas, sin ponderar la calidad de cada estudio; si la evidencia no basta, el veredicto es «Dudoso». Un texto solo sale «Verdadero» si todas sus afirmaciones lo son: si alguna no se pudo verificar, el texto sale «Dudoso».',
    tags: ['Metodología', 'Evidencia', 'Veredicto'],
  },
  {
    id: 'actualizacion-referencias',
    category: 'Fuentes y metodología',
    title: 'Actualización de referencias',
    summary:
      'Los resultados pueden cambiar cuando aparecen nuevas guías o estudios; repite el análisis si el contenido depende de evidencia muy reciente.',
    tags: ['Actualización', 'Guías', 'Estudios'],
  },
  {
    id: 'limites-metodologicos',
    category: 'Fuentes y metodología',
    title: 'Límites metodológicos',
    summary:
      'La herramienta no diagnostica ni sustituye la atención médica. Puede equivocarse, sobre todo con afirmaciones formuladas en negativo, y responde «Dudoso» cuando la literatura científica no trata el tema, como ocurre con muchos mitos populares.',
    tags: ['Límites', 'Diagnóstico', 'Contexto'],
  },
  {
    id: 'crear-configurar-cuenta',
    category: 'Cuenta y planes',
    title: 'Crear y configurar cuenta',
    summary:
      'Regístrate y verifica tu correo. Tus análisis y tu historial quedan asociados a tu cuenta y solo tú puedes verlos, salvo los que compartas con un enlace público.',
    tags: ['Cuenta', 'Perfil', 'Acceso'],
  },
  {
    id: 'uso-en-equipo',
    category: 'Cuenta y planes',
    title: 'Usar VeriTrust en equipo',
    summary:
      'Las cuentas de equipo aún no están disponibles: cada persona usa su propia cuenta y su propio historial. Si quieres probar VeriTrust con tu redacción, pulsa «Agendar demo».',
    tags: ['Equipo', 'Cuenta', 'Demo'],
  },
  {
    id: 'limites-de-uso',
    category: 'Cuenta y planes',
    title: 'Límites de uso',
    summary:
      'Puedes lanzar hasta 5 análisis por minuto; si superas el límite, espera un momento y vuelve a intentarlo. Los textos pegados admiten hasta 3.000 caracteres en el plan Gratis y 10.000 en Pro, y de un enlace se analizan esos mismos primeros caracteres. Los archivos, solo en Pro, admiten hasta 10 MB.',
    tags: ['Límites', 'Uso', 'Tamaño'],
  },
  {
    id: 'planes-de-pago',
    category: 'Cuenta y planes',
    title: 'Planes de pago',
    summary:
      'El plan Gratis incluye 10 análisis al mes de texto y enlaces y un historial de 30 días. Pro cuesta 29 € al mes o 290 € al año, IVA incluido, y añade 300 análisis al mes, archivos, historial completo con dashboard, PDF, CSV, enlaces públicos y MCP. Suscríbete desde «Cuenta y plan». El plan Equipo sigue en acceso anticipado.',
    tags: ['Plan', 'Pro', 'Equipo'],
  },
  {
    id: 'analisis-del-mes',
    category: 'Cuenta y planes',
    title: 'Análisis del mes',
    summary:
      'Cuenta cada análisis que termina bien, también cada «Volver a analizar». Los fallidos no cuentan, y reintentar uno fallido solo cuenta si termina bien. El contador se renueva el día 1 de cada mes a las 00:00, hora de Madrid, y lo ves en el menú lateral.',
    tags: ['Plan', 'Límites', 'Renovación'],
  },
  {
    id: 'cambiar-cancelar-suscripcion',
    category: 'Cuenta y planes',
    title: 'Cambiar o cancelar la suscripción',
    summary:
      'En «Cuenta y plan», pulsa «Gestionar suscripción» para abrir el portal de pagos: cambia entre pago mensual y anual, actualiza tu tarjeta o cancela. Si cancelas, mantienes Pro hasta el final del periodo pagado y después pasas al plan Gratis sin perder ningún análisis.',
    tags: ['Suscripción', 'Cancelar', 'Pago'],
  },
  {
    id: 'facturas',
    category: 'Cuenta y planes',
    title: 'Facturas',
    summary:
      'Cada pago genera una factura con el IVA desglosado. Descárgalas desde el portal de pagos («Cuenta y plan» › «Gestionar suscripción»). Si indicaste tu NIF al suscribirte, aparece en la factura.',
    tags: ['Facturas', 'IVA', 'NIF'],
  },
  {
    id: 'conectar-asistente-ia',
    category: 'Cuenta y planes',
    title: 'Conectar tu asistente de IA (MCP)',
    summary:
      'Con el plan Pro puedes usar VeriTrust desde Claude, ChatGPT, Claude Code, Cursor, Grok o Gemini. En «Cuenta y plan», la tarjeta «Conecta tu asistente de IA» muestra la dirección del servidor y los pasos de cada asistente. Cada verificación o búsqueda de evidencia cuenta como un análisis de tu cuota mensual, y las verificaciones aparecen en tu historial.',
    tags: ['MCP', 'Pro', 'Asistentes'],
  },
  {
    id: 'cerrar-cuenta',
    category: 'Cuenta y planes',
    title: 'Cerrar cuenta',
    summary:
      'Descarga lo que quieras conservar con «Exportar todos mis datos», en «Cuenta y plan». Después abre el menú de tu perfil, entra en la gestión de la cuenta y elimínala: se borran tus análisis, valoraciones y datos de uso, y se cancela tu suscripción de Pro si la tienes. No necesitas escribirnos.',
    tags: ['Cuenta', 'Cierre', 'Datos'],
  },
  {
    id: 'contenido-retencion',
    category: 'Privacidad y datos',
    title: 'Contenido analizado y retención',
    summary:
      'Para generar el informe, el contenido se envía a nuestro proveedor de IA (Mistral AI), que no lo usa para entrenar modelos; a PubMed, Europe PMC, openFDA y CIMA solo llegan los términos de búsqueda de cada afirmación. El análisis se conserva en tu historial hasta que lo eliminas.',
    tags: ['Retención', 'Historial', 'Privacidad'],
  },
  {
    id: 'eliminar-analisis',
    category: 'Privacidad y datos',
    title: 'Eliminar análisis',
    summary:
      'Desde el historial puedes borrar análisis que ya no necesites; confirma la acción solo cuando no vayas a reutilizar ese resultado.',
    tags: ['Eliminar', 'Historial', 'Datos'],
  },
  {
    id: 'datos-sensibles',
    category: 'Privacidad y datos',
    title: 'Protección de datos sensibles',
    summary:
      'Evita incluir identificadores personales innecesarios y anonimiza casos clínicos antes de analizarlos cuando trabajes con datos sensibles.',
    tags: ['Anonimización', 'Datos', 'Seguridad'],
  },
  {
    id: 'analisis-lento',
    category: 'Solución de problemas',
    title: 'El análisis tarda más de lo esperado',
    summary:
      'Los textos extensos, documentos con muchas afirmaciones o picos de cola pueden retrasar el resultado; espera unos minutos antes de reintentar.',
    tags: ['Pendiente', 'Tiempo', 'Cola'],
  },
  {
    id: 'enlace-no-legible',
    category: 'Solución de problemas',
    title: 'No se puede leer un enlace',
    summary:
      'Algunos sitios bloquean la extracción o requieren sesión; copia el texto relevante o sube un documento si el enlace no se procesa.',
    tags: ['URL', 'Extracción', 'Acceso'],
  },
  {
    id: 'archivo-no-soportado',
    category: 'Solución de problemas',
    title: 'Archivo no soportado',
    summary:
      'Comprueba que el archivo sea PDF, TXT o MD y que no supere el tamaño máximo permitido antes de volver a cargarlo.',
    tags: ['Archivo', 'Formato', 'Carga'],
  },
  {
    id: 'baja-confianza',
    category: 'Solución de problemas',
    title: 'Afirmaciones dudosas',
    summary:
      'Una afirmación queda dudosa cuando no tenemos fuentes sobre ella o sus fuentes no son concluyentes o se contradicen; suele pasar con afirmaciones vagas o temas muy recientes. Añade contexto y repite el análisis.',
    tags: ['Dudoso', 'Evidencia', 'Contexto'],
  },
  {
    id: 'falsos-positivos',
    category: 'Solución de problemas',
    title: 'Falsos positivos',
    summary:
      'Si una afirmación correcta aparece marcada como falsa, revisa si faltaba contexto, había ironía o el texto mezclaba varias afirmaciones distintas.',
    tags: ['Veredicto', 'Contexto', 'Revisión'],
  },
  {
    id: 'errores-autenticacion',
    category: 'Solución de problemas',
    title: 'Errores de autenticación',
    summary:
      'Cierra sesión, vuelve a entrar y confirma que tu cuenta sigue activa si el panel muestra errores al cargar datos protegidos.',
    tags: ['Acceso', 'Sesión', 'Cuenta'],
  },
  {
    id: 'limite-tamano',
    category: 'Solución de problemas',
    title: 'Límite de tamaño',
    summary:
      'Reduce el contenido a las secciones relevantes o divide el documento si aparece un error relacionado con tamaño, longitud o carga.',
    tags: ['Límite', 'Documento', 'Carga'],
  },
  {
    id: 'contactar-soporte-contexto',
    category: 'Solución de problemas',
    title: 'Contactar soporte con contexto',
    summary:
      'Incluye el tipo de contenido, la hora aproximada, el estado mostrado y el mensaje de error para que soporte pueda investigar con rapidez.',
    tags: ['Soporte', 'Error', 'Contexto'],
  },
] satisfies HelpArticle[];
