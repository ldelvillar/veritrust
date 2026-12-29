import type { Metadata } from 'next';

import { publicMetadata } from '@/lib/seo';
import MythPage, { Section, Source } from '../_components/MythPage';
import { MYTHS } from '../myths';
import { REPORT } from './report';

export const metadata: Metadata = publicMetadata(MYTHS.antibioticosGripe);

export default function AntibioticosGripeResfriadoPage() {
  return (
    <MythPage
      myth="antibioticosGripe"
      answer={
        <>
          No. La gripe y el resfriado los causan virus, y los antibióticos
          actúan contra las bacterias. Tomarlos sin necesidad no acelera la
          recuperación y puede tener efectos adversos.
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
            Conviene leerlo con dos matices. Las fuentes que cita sobre la gripe
            tratan sobre todo de cómo se usan los antibióticos, no son ensayos
            que midan si la curan. Y dice que en el resfriado aumentan las
            reacciones adversas en adultos y niños, cuando la revisión Cochrane
            solo vio ese aumento en los adultos.
          </p>
        </>
      }
    >
      <Section title="Qué pasa con el resfriado">
        <p>
          Una{' '}
          <Source href="https://doi.org/10.1002/14651858.cd000247.pub4">
            revisión Cochrane
          </Source>{' '}
          comparó antibióticos y placebo en personas con resfriado. En los seis
          ensayos que pudo combinar, con 1.147 participantes, quienes tomaron
          antibióticos no se curaron más que el resto. Los adultos que los
          tomaron sí tuvieron más efectos adversos. La búsqueda de ensayos de
          esa revisión llega hasta 2013.
        </p>
      </Section>

      <Section title="Qué pasa con la gripe">
        <p>
          También es un virus. El Ministerio de Sanidad recuerda que los
          antibióticos{' '}
          <Source href="https://www.aemps.gob.es/informa/el-ministerio-de-sanidad-recuerda-que-los-antibioticos-no-son-eficaces-contra-virus-como-la-gripe-en-una-campana-con-el-lema-antibioticos-tomatelos-en-serio/">
            no son eficaces contra virus como el de la gripe
          </Source>{' '}
          y que usarlos mal favorece que las bacterias se vuelvan resistentes.
        </p>
      </Section>

      <Section title="Cuándo sí puede hacer falta un antibiótico">
        <p>
          Cuando a la gripe se le suma una infección por bacterias, como algunas
          neumonías. Una{' '}
          <Source href="https://doi.org/10.3390/antibiotics15070654">
            revisión de 2026
          </Source>{' '}
          sobre adultos hospitalizados estimó que alrededor del 19&nbsp;% de los
          ingresados por gripe tenía una infección bacteriana confirmada, aunque
          más de la mitad recibía antibióticos. Sus autores piden cautela,
          porque los estudios son muy distintos entre sí.
        </p>
        <p>
          Esa decisión es del médico. Si los síntomas empeoran, o mejoran y
          luego vuelven con más fuerza, consulta.
        </p>
      </Section>
    </MythPage>
  );
}
