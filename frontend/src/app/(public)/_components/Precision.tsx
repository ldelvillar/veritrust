import { container, sectionSpacing, sectionTitleBase } from './container';

// Held-out set of 14 Oct 2026, recorded in docs/experiments/2026-10.md.
const outcomes = [
  {
    count: 29,
    title: 'Aciertos',
    body: 'El veredicto coincidió con el de los verificadores y las autoridades sanitarias.',
    cell: 'bg-white',
  },
  {
    count: 3,
    title: 'Errores',
    body: 'Tres afirmaciones verdaderas salieron como falsas. Ninguna falsa salió como verdadera.',
    cell: 'bg-verdict-fake',
  },
  {
    count: 18,
    title: 'Dudosos',
    body: 'Sobre todo remedios caseros que la literatura científica no estudia.',
    cell: 'border border-white/45',
  },
];

const cells = outcomes.flatMap(outcome =>
  Array.from({ length: outcome.count }, (_, i) => ({
    key: `${outcome.title}-${i}`,
    className: outcome.cell,
  }))
);

export default function Precision() {
  return (
    <section
      id="precision"
      aria-labelledby="precision-title"
      className={`bg-ink-deep text-white ${sectionSpacing}`}
    >
      <div className={container}>
        <div className="grid gap-x-16 gap-y-5 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
          <h2 id="precision-title" className={`${sectionTitleBase} max-w-150`}>
            Si la evidencia no basta, responde «Dudoso»
          </h2>
          <p className="max-w-130 text-lg leading-relaxed text-white/80">
            En octubre de 2026 lo probamos con 50 afirmaciones de salud ya
            verificadas, que no usamos para ajustar el sistema. Dio un veredicto
            firme en 32 y acertó en 29, el 91 %.
          </p>
        </div>
        <div
          role="img"
          aria-label="De 50 afirmaciones, 29 aciertos, 3 errores y 18 dudosos"
          className="mt-12 grid grid-cols-10 gap-1.5 md:mt-16 md:grid-cols-25 md:gap-2"
        >
          {cells.map(cell => (
            <i
              key={cell.key}
              className={`aspect-square rounded-xs ${cell.className}`}
            />
          ))}
        </div>
        <dl className="mt-10 grid gap-x-16 gap-y-8 md:grid-cols-3">
          {outcomes.map(outcome => (
            <div key={outcome.title}>
              <dt className="flex items-center gap-3">
                <i
                  aria-hidden="true"
                  className={`size-3.5 rounded-xs ${outcome.cell}`}
                />
                <span className="text-lg font-semibold">
                  {outcome.count} {outcome.title.toLowerCase()}
                </span>
              </dt>
              <dd className="mt-2 max-w-90 text-base leading-relaxed text-white/75">
                {outcome.body}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
