import { container } from './container';

const databases = [
  { name: 'PubMed', desc: 'Artículos biomédicos de todo el mundo' },
  { name: 'Europe PMC', desc: 'Literatura en ciencias de la vida' },
  { name: 'openFDA', desc: 'Fichas de medicamentos de EE.\u00a0UU.' },
  { name: 'CIMA (AEMPS)', desc: 'Fichas de medicamentos de España' },
];

export default function Sources() {
  return (
    <section aria-label="Fuentes médicas" className="pt-14 md:pt-18">
      <div
        className={`${container} grid gap-x-16 gap-y-7 lg:grid-cols-[minmax(0,3fr)_minmax(0,9fr)]`}
      >
        <p className="max-w-70 text-base leading-snug text-muted">
          Dónde buscamos la evidencia de cada afirmación
        </p>
        <ul className="grid grid-cols-2 gap-x-8 gap-y-6 md:grid-cols-4">
          {databases.map(database => (
            <li key={database.name}>
              <span className="block text-lg font-semibold text-ink">
                {database.name}
              </span>
              <span className="mt-1 block text-sm leading-snug text-muted">
                {database.desc}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
