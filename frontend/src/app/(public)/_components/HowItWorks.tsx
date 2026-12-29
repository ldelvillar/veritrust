import type { ReactNode } from 'react';
import {
  DATABASE_LABEL,
  getStanceInfo,
  VERDICT_LABEL,
} from '@/components/analysis-result/format';
import { SAMPLE_REPORT } from '../_data/sampleReport';
import { container, sectionSpacing, sectionTitle } from './container';

const { claims, sources } = SAMPLE_REPORT;

const label = 'text-sm text-muted';

/** First claim as the extractor writes it, with the query it is searched by. */
function Extraction() {
  return (
    <dl className="grid gap-5">
      <div>
        <dt className={label}>Afirmación</dt>
        <dd className="mt-1 text-lg leading-snug text-ink">{claims[0].text}</dd>
      </div>
      <div>
        <dt className={label}>Consulta</dt>
        <dd className="mt-1 font-mono text-sm leading-relaxed text-body">
          vitamin C AND (common cold OR cold prevention) AND high dose
        </dd>
      </div>
    </dl>
  );
}

function Translation() {
  return (
    <dl className="grid gap-5 md:grid-cols-2 md:gap-10">
      <div>
        <dt className={label}>Español</dt>
        <dd className="mt-1 text-lg leading-snug text-ink">{claims[0].text}</dd>
      </div>
      <div>
        <dt className={label}>Inglés</dt>
        <dd lang="en" className="mt-1 text-lg leading-snug text-ink">
          Daily consumption of high doses of vitamin C completely prevents the
          common cold.
        </dd>
      </div>
    </dl>
  );
}

function Evidence() {
  return (
    <div>
      <p className={label}>
        12 resultados, 8 descartados por tratar de otro tema, {sources.length}{' '}
        fuentes
      </p>
      <ul className="mt-3 divide-y divide-line border-y border-line">
        {sources.map(source => {
          const stance = getStanceInfo(source.statements[0].stance);
          return (
            <li
              key={source.title}
              className="grid gap-x-8 gap-y-1.5 py-3.5 md:grid-cols-[minmax(0,1fr)_8.5rem]"
            >
              <span>
                <span
                  lang="en"
                  className="block text-base leading-snug text-ink"
                >
                  {source.title}
                </span>
                <span className={`mt-1 block ${label}`}>
                  {DATABASE_LABEL[source.database]}, {source.year}
                </span>
              </span>
              {stance && (
                <span className="flex items-center gap-2 self-start text-sm leading-6 font-semibold text-body">
                  <i
                    aria-hidden="true"
                    className={`size-2 rounded-full ${stance.dot}`}
                  />
                  {stance.text}
                </span>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function Verdict() {
  return (
    <table className="w-full text-left text-base text-ink">
      <thead>
        <tr className={label}>
          <th scope="col" className="pb-3 font-normal">
            Afirmación
          </th>
          <th scope="col" className="pb-3 pl-6 text-right font-normal">
            Probabilidad de ser falsa
          </th>
        </tr>
      </thead>
      <tbody>
        {claims.map(claim => (
          <tr key={claim.text} className="border-t border-line align-top">
            <td className="py-3.5 leading-snug first-letter:uppercase">
              {claim.excerpt}
            </td>
            <td className="py-3.5 pl-6 text-right tabular-nums">
              {Math.round(claim.confidence * 100)} %
            </td>
          </tr>
        ))}
        <tr className="border-t border-ink align-baseline">
          <th scope="row" className="pt-4 font-semibold">
            Credibilidad del texto
            <span className="mt-1 block text-sm font-normal text-muted">
              100 menos la media de las dos, 71
            </span>
          </th>
          <td className="pt-4 pl-6 text-right font-semibold text-verdict-fake-ink">
            <span className="font-display text-display-md font-normal">
              {SAMPLE_REPORT.credibility}
            </span>{' '}
            {VERDICT_LABEL.fake}
          </td>
        </tr>
      </tbody>
    </table>
  );
}

const steps: { title: string; body: string; result: ReactNode }[] = [
  {
    title: 'Extrae las afirmaciones',
    body: 'Un agente lee el contenido, separa cada afirmación médica en una frase completa y escribe la consulta con la que se buscará.',
    result: <Extraction />,
  },
  {
    title: 'Las traduce sin corregirlas',
    body: 'Casi toda la literatura biomédica está en inglés, así que cada afirmación se traduce tal como está escrita, con sus errores.',
    result: <Translation />,
  },
  {
    title: 'Busca y juzga la evidencia',
    body: 'Consulta PubMed y Europe PMC, y también openFDA y CIMA si se nombra un fármaco. Descarta los resultados de otro tema y anota si cada fuente respalda o contradice la afirmación.',
    result: <Evidence />,
  },
  {
    title: 'Decide con una regla fija',
    body: 'Una regla fija convierte las posturas que la IA anotó en cada fuente en el veredicto y la puntuación. Después, un agente experto en salud explica el resultado.',
    result: <Verdict />,
  },
];

export default function HowItWorks() {
  return (
    <section
      id="como-funciona"
      aria-labelledby="how-title"
      className={sectionSpacing}
    >
      <div className={container}>
        <h2 id="how-title" className={sectionTitle}>
          Cómo se analizó ese texto, paso a paso
        </h2>
        <p className="mt-4 max-w-150 text-lg leading-relaxed text-body">
          Cuatro agentes de IA trabajan en cadena. Junto a cada paso, lo que
          produjo con el texto sobre la vitamina C.
        </p>
        <ol className="mt-12 md:mt-16">
          {steps.map((step, i) => (
            <li
              key={step.title}
              className="grid gap-x-16 gap-y-7 border-t border-line-strong py-9 md:py-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]"
            >
              <div className="flex gap-5">
                <span
                  aria-hidden="true"
                  className="w-6 shrink-0 font-display text-4xl leading-none text-primary"
                >
                  {i + 1}
                </span>
                <div>
                  <h3 className="text-xl leading-snug font-semibold text-ink">
                    {step.title}
                  </h3>
                  <p className="mt-2.5 max-w-105 text-base leading-relaxed text-body">
                    {step.body}
                  </p>
                </div>
              </div>
              <div className="max-lg:pl-11">{step.result}</div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
