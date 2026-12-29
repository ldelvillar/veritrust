import type { Metadata } from 'next';

import { publicMetadata } from '@/lib/seo';
import MythPage, { Section, Source } from '../_components/MythPage';
import { MYTHS } from '../myths';
import { REPORT } from './report';

export const metadata: Metadata = publicMetadata(MYTHS.vacunasAutismo);

export default function VacunasAutismoPage() {
  return (
    <MythPage
      myth="vacunasAutismo"
      answer={
        <>
          No. Estudios que han seguido a cientos de miles de niños no encuentran
          más autismo entre los vacunados que entre los no vacunados.
        </>
      }
      report={REPORT}
      reportNote={
        <>
          <p>
            Pasamos por VeriTrust la frase «{REPORT.input_text}» el 29 de
            diciembre de 2026. Este es el informe que generó, sin retoques.
          </p>
          <p>
            El informe incluye dos artículos críticos con las vacunas. Uno{' '}
            <Source href="https://doi.org/10.1016/j.jtemb.2021.126764">
              relaciona el aluminio con el autismo
            </Source>
            , y por eso añadimos arriba el estudio danés de 2025, que lo
            comprobó en 1,2 millones de niños. El{' '}
            <Source href="https://doi.org/10.3233/jrs-200052">otro</Source> ve
            muy improbable que las vacunas causen autismo, aunque defiende que
            provocan otros daños neurológicos, algo que esta página no analiza.
            El origen del bulo tampoco aparece en el informe.
          </p>
        </>
      }
    >
      <Section title="Qué dicen los estudios">
        <p>
          Un{' '}
          <Source href="https://doi.org/10.1016/j.vaccine.2014.04.085">
            metaanálisis de 2014
          </Source>{' '}
          reunió cinco estudios de cohortes, con más de 1,2 millones de niños, y
          cinco de casos y controles, con casi 10.000. No halló relación entre
          el autismo y las vacunas, la triple vírica, el timerosal o el
          mercurio.
        </p>
        <p>
          Después, un{' '}
          <Source href="https://doi.org/10.7326/m18-2101">
            estudio danés de 2019
          </Source>{' '}
          siguió a 657.461 niños. Los que habían recibido la triple vírica no
          tuvieron más autismo que los demás, tampoco entre los niños con más
          riesgo de tenerlo.
        </p>
      </Section>

      <Section title="¿Y el aluminio de las vacunas?">
        <p>
          Algunas vacunas llevan una pequeña cantidad de aluminio para que la
          respuesta inmunitaria sea mayor. Un{' '}
          <Source href="https://doi.org/10.7326/annals-25-00997">
            estudio danés de 2025
          </Source>{' '}
          con 1,2 millones de niños comparó a los que habían recibido más y
          menos aluminio en sus vacunas durante los dos primeros años. No
          encontró más casos de ninguno de los 50 trastornos que analizó, entre
          ellos el autismo.
        </p>
      </Section>

      <Section title="De dónde salió la idea">
        <p>
          De un{' '}
          <Source href="https://doi.org/10.1016/s0140-6736(97)11096-0">
            artículo de 1998 en The Lancet
          </Source>{' '}
          sobre 12 niños. Los padres de ocho relacionaban los síntomas con la
          triple vírica. La revista{' '}
          <Source href="https://doi.org/10.1016/s0140-6736(10)60175-4">
            lo retiró en 2010
          </Source>{' '}
          y un año después el BMJ lo calificó de{' '}
          <Source href="https://doi.org/10.1136/bmj.c7452">fraudulento</Source>.
        </p>
      </Section>
    </MythPage>
  );
}
