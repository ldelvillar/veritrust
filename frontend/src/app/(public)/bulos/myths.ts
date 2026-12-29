export interface Myth {
  /** Path from the root, such as `/bulos/vacunas-autismo`. */
  path: string;
  title: string;
  description: string;
  /** Short name in the breadcrumb and in links from other pages. */
  name: string;
  /** Day it was published, as YYYY-MM-DD. */
  published: string;
}

/** The page that lists every myth. */
export const MYTHS_PAGE = {
  path: '/bulos',
  title: 'Bulos de salud, comprobados con estudios',
  description:
    'Vacunas y autismo, antibióticos y gripe, móviles y cáncer: qué dicen los estudios sobre afirmaciones de salud comunes, con el informe de VeriTrust de cada una.',
  name: 'Bulos de salud',
};

export const MYTHS = {
  vacunasAutismo: {
    path: '/bulos/vacunas-autismo',
    title: '¿Las vacunas causan autismo?',
    description:
      'No. Estudios con más de un millón de niños no encuentran relación entre las vacunas y el autismo. De dónde salió la idea y qué se sabe del aluminio.',
    name: 'Vacunas y autismo',
    published: '2026-12-29',
  },
  antibioticosGripe: {
    path: '/bulos/antibioticos-gripe-resfriado',
    title: '¿Los antibióticos curan la gripe o el resfriado?',
    description:
      'No. La gripe y el resfriado los causan virus, y los antibióticos actúan contra bacterias. Qué dicen los ensayos y cuándo sí puede hacer falta uno.',
    name: 'Antibióticos, gripe y resfriado',
    published: '2026-12-29',
  },
  movilesCancer: {
    path: '/bulos/moviles-cancer',
    title: '¿El móvil provoca cáncer cerebral?',
    description:
      'Los estudios más amplios no encuentran más tumores cerebrales en quienes usan el móvil. Qué se ha medido, por qué hubo dudas y qué falta por saber.',
    name: 'Móviles y cáncer cerebral',
    published: '2026-12-29',
  },
  arandanoCistitis: {
    path: '/bulos/arandano-infeccion-orina',
    title: '¿El arándano rojo cura la infección de orina?',
    description:
      'No hay ensayos que muestren que el arándano rojo cure una infección de orina. Sí puede ayudar a prevenirlas en algunas personas: en cuáles y en cuáles no.',
    name: 'Arándano rojo e infección de orina',
    published: '2026-12-29',
  },
  nudillosArtritis: {
    path: '/bulos/crujirse-los-nudillos-artritis',
    title: '¿Crujirse los nudillos provoca artritis?',
    description:
      'Los estudios que han comparado a quienes se crujen los nudillos con quienes no lo hacen no encuentran más artritis. Qué se midió y qué queda en duda.',
    name: 'Crujirse los nudillos y artritis',
    published: '2026-12-29',
  },
  cremaSolar: {
    path: '/bulos/crema-solar-cancer-vitamina-d',
    title: 'Crema solar: ¿causa cáncer o falta de vitamina D?',
    description:
      'La crema solar no se asocia con más cáncer de piel, aunque usarla a diario puede bajar algo la vitamina D. Y broncearse en cabina no protege del melanoma.',
    name: 'Crema solar, cáncer y vitamina D',
    published: '2026-12-29',
  },
  dietaSinGluten: {
    path: '/bulos/dieta-sin-gluten',
    title: 'Dieta sin gluten sin ser celíaco: ¿sirve de algo?',
    description:
      'Sin celiaquía, dejar el gluten no mejora el rendimiento deportivo ni reduce el riesgo de infarto. Y dejarlo antes de las pruebas puede falsear el resultado.',
    name: 'Dieta sin gluten sin ser celíaco',
    published: '2026-12-29',
  },
  azucarHiperactividad: {
    path: '/bulos/azucar-hiperactividad',
    title: '¿El azúcar provoca hiperactividad en los niños?',
    description:
      'Los ensayos controlados no encuentran que el azúcar vuelva hiperactivos a los niños. Qué dicen los estudios, por qué lo parece y qué queda por aclarar.',
    name: 'Azúcar e hiperactividad',
    published: '2026-12-29',
  },
} satisfies Record<string, Myth>;
