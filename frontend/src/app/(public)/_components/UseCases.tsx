import BuildingIcon from '@/assets/Building';
import CheckIcon from '@/assets/Check';
import NewspaperIcon from '@/assets/Newspaper';
import { container } from './container';

const useCases = [
  {
    title: 'Periodistas y verificadores',
    body: 'Comprueba afirmaciones de salud antes de publicar y obtén un informe con fuentes citadas que respalda tu fact-check.',
    items: [
      'Verificación en minutos, no en horas',
      'Informe exportable como evidencia',
      'Historial de todo lo analizado',
    ],
    Icon: NewspaperIcon,
  },
  {
    title: 'Salud pública e instituciones',
    body: 'Integra VeriTrust por API en tu CMS o flujo de monitorización y exporta informes para tus campañas.',
    items: [
      'API con clave propia (plan Institución)',
      'Uso desde asistentes de IA (MCP)',
      'Acuerdos de tratamiento de datos',
    ],
    Icon: BuildingIcon,
  },
];

export default function UseCases() {
  return (
    <section id="casos" className="bg-surface py-24 max-md:py-18">
      <div className={container}>
        <div className="mx-auto mb-14 max-w-170 text-center">
          <span className="text-sm font-extrabold tracking-[0.12em] text-primary uppercase">
            Casos de uso
          </span>
          <h2 className="my-4 font-display text-display-sm font-normal tracking-[-0.005em] text-ink md:text-display-md">
            Hecho para quienes combaten la desinformación
          </h2>
          <p className="text-lg leading-relaxed text-muted">
            Desde redacciones hasta organismos de salud pública, VeriTrust
            acelera la verificación sin renunciar al rigor.
          </p>
        </div>
        <div className="grid gap-6 md:grid-cols-2">
          {useCases.map(uc => (
            <article
              key={uc.title}
              className="rounded-2xl border border-line bg-white p-8.5"
            >
              <div className="mb-5 grid size-12.5 place-items-center rounded-xl bg-primary-soft text-primary">
                <uc.Icon className="size-6" />
              </div>
              <h3 className="mb-3 text-2xl font-semibold text-ink">
                {uc.title}
              </h3>
              <p className="mb-4.5 text-sm leading-relaxed text-muted">
                {uc.body}
              </p>
              <ul className="flex flex-col gap-2.5">
                {uc.items.map(item => (
                  <li
                    key={item}
                    className="flex items-center gap-2.5 text-sm font-medium text-body"
                  >
                    <CheckIcon className="size-4.25 shrink-0 text-verdict-real-ink" />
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
