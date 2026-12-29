import { container, sectionSpacing, sectionTitle } from './container';

const features = [
  {
    title: 'Cada fuente, junto a su afirmación',
    body: 'El informe enlaza cada artículo a la afirmación que respalda o contradice, para que puedas defenderlo ante un editor o un comité.',
  },
  {
    title: 'Tu contenido es privado',
    body: 'Solo se usa para generar tu informe. No entrena modelos.',
  },
  {
    title: 'Dentro de Claude, ChatGPT y otros asistentes',
    body: 'El servidor MCP permite verificar afirmaciones sin salir de la conversación.',
  },
  {
    title: 'API para tus sistemas',
    body: 'Conecta VeriTrust a tu CMS o a tu flujo de monitorización. Incluida en el plan Institución.',
  },
  {
    title: 'Formación para tu equipo',
    body: 'Te acompañamos en la puesta en marcha y resolvemos las dudas que surjan.',
  },
];

export default function Features() {
  return (
    <section
      id="features"
      aria-labelledby="features-title"
      className={sectionSpacing}
    >
      <div
        className={`${container} grid gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16`}
      >
        <h2 id="features-title" className={`${sectionTitle} max-w-100`}>
          Hecho para el trabajo diario
        </h2>
        <dl className="border-b border-line-strong">
          {features.map(feature => (
            <div
              key={feature.title}
              className="grid gap-x-10 gap-y-1.5 border-t border-line-strong py-5 md:grid-cols-2"
            >
              <dt className="text-lg leading-snug font-semibold text-ink">
                {feature.title}
              </dt>
              <dd className="text-base leading-relaxed text-body">
                {feature.body}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
