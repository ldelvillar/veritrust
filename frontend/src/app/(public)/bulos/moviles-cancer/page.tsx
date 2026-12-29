import type { Metadata } from 'next';

import { publicMetadata } from '@/lib/seo';
import MythPage, { Section, Source } from '../_components/MythPage';
import { MYTHS } from '../myths';
import { REPORT } from './report';

export const metadata: Metadata = publicMetadata(MYTHS.movilesCancer);

export default function MovilesCancerPage() {
  return (
    <MythPage
      myth="movilesCancer"
      answer={
        <>
          No hay pruebas de que lo haga. Los estudios más amplios no encuentran
          más tumores cerebrales en quienes usan más el móvil, aunque no pueden
          descartar del todo un efecto muy pequeño o muy tardío.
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
            El texto de arriba añade la revisión encargada por la OMS y la
            clasificación de 2011, que el informe no recoge.
          </p>
        </>
      }
    >
      <Section title="Qué dicen los estudios">
        <p>
          El estudio{' '}
          <Source href="https://doi.org/10.1016/j.envint.2024.108552">
            COSMOS
          </Source>{' '}
          siguió a 264.574 personas de cinco países europeos durante unos siete
          años. Quienes habían hablado más horas por el móvil no tuvieron más
          gliomas, meningiomas ni neuromas acústicos. Tampoco quienes llevaban
          más de 15 años usándolo.
        </p>
        <p>
          Una{' '}
          <Source href="https://doi.org/10.1016/j.envint.2024.108983">
            revisión de 2024
          </Source>
          , encargada por la OMS y con 63 artículos de 22 países, llega a la
          misma conclusión: es probable que usar el móvil no aumente el riesgo
          de tumores cerebrales.
        </p>
      </Section>

      <Section title="Si fuera cierto, se notaría en los registros">
        <p>
          Los móviles pasaron de ser raros a estar en todos los bolsillos. En
          España, los{' '}
          <Source href="https://doi.org/10.1007/s12094-025-03932-y">
            registros de cáncer
          </Source>{' '}
          muestran que los tumores cerebrales malignos en adultos subieron hasta
          1996 y se mantuvieron estables hasta 2015. Los autores atribuyen la
          subida inicial a la mejora del diagnóstico, y avisan de que estos
          datos no descartan un efecto muy débil o muy tardío.
        </p>
      </Section>

      <Section title="Por qué hubo dudas">
        <p>
          En 2011, la agencia del cáncer de la OMS clasificó las ondas de
          radiofrecuencia como{' '}
          <Source href="https://www.iarc.who.int/wp-content/uploads/2018/07/pr208_E.pdf">
            posiblemente cancerígenas
          </Source>
          . Consideró que las pruebas eran limitadas y pidió seguir
          investigando.
        </p>
        <p>
          Un{' '}
          <Source href="https://doi.org/10.1371/journal.pone.0175136">
            metaanálisis de 2017
          </Source>{' '}
          sí encontró más gliomas en quienes llevaban diez años o más con el
          móvil. Sus propios autores advierten de que los datos eran pocos y de
          mala calidad. COSMOS se diseñó para evitar uno de esos problemas:
          preguntó por el uso del móvil antes de que apareciera la enfermedad,
          no después.
        </p>
      </Section>
    </MythPage>
  );
}
