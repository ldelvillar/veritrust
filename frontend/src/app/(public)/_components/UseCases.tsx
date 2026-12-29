import { container, sectionSpacing, sectionTitle } from './container';

const useCases = [
  {
    title: 'Periodistas y verificadores',
    body: 'Comprueba una afirmación de salud antes de publicarla y guarda el informe como respaldo de tu verificación.',
    items: [
      'Informe en PDF con las fuentes citadas',
      'Enlace público para compartirlo',
      'Historial de todo lo analizado',
    ],
  },
  {
    title: 'Salud pública e instituciones',
    body: 'Lleva la verificación a tu gestor de contenidos o a tu sistema de monitorización, y usa los informes en tus campañas.',
    items: [
      'API con clave propia en el plan Institución',
      'Uso desde asistentes de IA (MCP)',
      'Acuerdo de tratamiento de datos',
    ],
  },
];

export default function UseCases() {
  return (
    <section
      id="casos"
      aria-labelledby="use-cases-title"
      className={`bg-surface ${sectionSpacing}`}
    >
      <div className={container}>
        <h2 id="use-cases-title" className={`${sectionTitle} max-w-170`}>
          Para quienes responden de lo que publican
        </h2>
        <div className="mt-12 grid gap-y-12 md:mt-16 md:grid-cols-2 md:divide-x md:divide-line-strong">
          {useCases.map(useCase => (
            <article
              key={useCase.title}
              className="md:first:pr-12 md:last:pl-12 lg:first:pr-16 lg:last:pl-16"
            >
              <h3 className="text-2xl font-semibold tracking-[-0.01em] text-ink">
                {useCase.title}
              </h3>
              <p className="mt-3 max-w-130 text-lg leading-relaxed text-body">
                {useCase.body}
              </p>
              <ul className="mt-6 max-w-130 divide-y divide-line-strong border-y border-line-strong text-base text-ink">
                {useCase.items.map(item => (
                  <li key={item} className="py-3">
                    {item}
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
