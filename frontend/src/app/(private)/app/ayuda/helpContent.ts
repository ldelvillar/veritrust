import type { getFormatter, getTranslations } from 'next-intl/server';

import { sourceValues } from '@/lib/sources';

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

const CATEGORIES = [
  {
    slug: 'primeros-pasos',
    icon: 'star',
    articles: [
      'mi-primer-analisis',
      'elegir-texto-enlace-archivo',
      'preparar-documentos-largos',
      'analisis-pendiente',
      'estado-de-un-analisis',
      'guardar-resultados-anteriores',
    ],
  },
  {
    slug: 'leer-informe',
    icon: 'report',
    articles: [
      'leer-la-puntuacion',
      'veredicto-verdadera-falsa',
      'nivel-de-confianza',
      'afirmaciones-detectadas',
      'explicacion-recomendaciones',
    ],
  },
  {
    slug: 'fuentes-metodologia',
    icon: 'shield',
    articles: [
      'fuentes-medicas',
      'seleccion-de-evidencia',
      'actualizacion-referencias',
      'limites-metodologicos',
    ],
  },
  {
    slug: 'cuenta-planes',
    icon: 'settings',
    articles: [
      'crear-configurar-cuenta',
      'uso-en-equipo',
      'limites-de-uso',
      'planes-de-pago',
      'analisis-del-mes',
      'cambiar-cancelar-suscripcion',
      'facturas',
      'conectar-asistente-ia',
      'cerrar-cuenta',
    ],
  },
  {
    slug: 'privacidad-datos',
    icon: 'lock',
    articles: ['contenido-retencion', 'eliminar-analisis', 'datos-sensibles'],
  },
  {
    slug: 'solucion-problemas',
    icon: 'warning',
    articles: [
      'analisis-lento',
      'enlace-no-legible',
      'archivo-no-soportado',
      'baja-confianza',
      'falsos-positivos',
      'errores-autenticacion',
      'limite-tamano',
      'contactar-soporte-contexto',
    ],
  },
] as const;

const STEPS = ['content', 'check', 'read'] as const;

const FAQ = [
  { id: 'advice', topic: 'use' },
  { id: 'stored', topic: 'privacy' },
  { id: 'score', topic: 'report' },
  { id: 'time', topic: 'use' },
  { id: 'images', topic: 'use' },
  { id: 'counts', topic: 'report' },
] as const;

const POPULAR = [
  'mi-primer-analisis',
  'leer-la-puntuacion',
  'fuentes-medicas',
] as const;

type HelpTranslator = Awaited<ReturnType<typeof getTranslations<'help'>>>;

const splitTags = (tags: string) => tags.split(',').map(tag => tag.trim());

/** Build the help center's content in the translator's language. */
export function buildHelpContent(
  t: HelpTranslator,
  format: Awaited<ReturnType<typeof getFormatter>>
) {
  const sources = sourceValues(format);
  const categories: HelpCategory[] = CATEGORIES.map(({ slug, icon }) => ({
    slug,
    icon,
    title: t(`category.${slug}.title`),
    desc: t(`category.${slug}.text`, sources),
  }));

  const articles: HelpArticle[] = CATEGORIES.flatMap(category =>
    category.articles.map(id => ({
      id,
      category: t(`category.${category.slug}.title`),
      title: t(`article.${id}.title`),
      summary: t(`article.${id}.text`, sources),
      tags: splitTags(t(`article.${id}.tags`, sources)),
    }))
  );

  const steps: HelpStep[] = STEPS.map((id, index) => ({
    n: String(index + 1),
    title: t(`step.${id}.title`),
    desc: t(`step.${id}.text`),
    tags: splitTags(t(`step.${id}.tags`)),
  }));

  const faq: HelpFaqItem[] = FAQ.map(({ id, topic }) => ({
    cat: t(`topic.${topic}`),
    q: t(`faq.${id}.q`),
    a: t.markup(`faq.${id}.a`, { b: chunks => `<b>${chunks}</b>` }),
  }));

  return {
    categories,
    articles,
    steps,
    faq,
    popular: POPULAR.map(id => t(`article.${id}.title`)),
  };
}
