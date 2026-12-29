import type { Metadata } from 'next';

import { publicMetadata } from '@/lib/seo';
import MythPage, { Section, Source } from '../_components/MythPage';
import { MYTHS } from '../myths';
import { REPORT } from './report';

export const metadata: Metadata = publicMetadata(MYTHS.cremaSolar);

export default function CremaSolarCancerVitaminaDPage() {
  return (
    <MythPage
      myth="cremaSolar"
      answer={
        <>
          No causa cáncer de piel. Usarla a diario sí puede bajar algo la
          vitamina D, y eso se puede compensar. Lo que aumenta el riesgo de
          melanoma son las cabinas de bronceado.
        </>
      }
      report={REPORT}
      reportNote={
        <>
          <p>
            Escribimos un texto de prueba con las tres afirmaciones y lo pasamos
            por VeriTrust el 29 de diciembre de 2026. Este es el informe que
            generó, sin retoques.
          </p>
          <p>
            En la primera afirmación, el informe cuenta como favorable una
            revisión de 2026 que en realidad trata de cremas caseras. Lo que
            dice es que protegen poco, no que la crema solar provoque cáncer.
          </p>
          <p>
            En la vitamina D el informe no es coherente: marca la afirmación
            como verdadera, pero su explicación dice que el uso diario no
            compromete los niveles en personas sanas. El ensayo de 2025, que
            también cita, apunta a un punto intermedio, y es lo que contamos
            arriba. El ensayo australiano y el análisis de las cabinas no
            aparecen en el informe.
          </p>
        </>
      }
    >
      <Section title="«Las cremas solares provocan cáncer de piel»">
        <p>
          Un{' '}
          <Source href="https://doi.org/10.1684/ejd.2018.3251">
            metaanálisis de 2018
          </Source>{' '}
          con 29 estudios y más de 313.000 participantes no encontró relación
          entre usar crema solar y tener más cáncer de piel. En los estudios que
          solo observan a la gente tampoco se ve con claridad que proteja, quizá
          porque quien más crema usa suele ser quien más se expone al sol.
        </p>
        <p>
          La mejor prueba viene de un{' '}
          <Source href="https://doi.org/10.1200/jco.2010.28.7078">
            ensayo australiano
          </Source>{' '}
          que repartió al azar a 1.621 personas. Diez años después de terminar,
          hubo 11 melanomas en el grupo que usaba crema a diario y 22 en el que
          la usaba cuando quería. Son pocos casos y la diferencia queda en el
          límite de lo concluyente.
        </p>
      </Section>

      <Section title="«Quien las usa a diario acaba con déficit de vitamina D»">
        <p>
          Tiene parte de verdad. En un{' '}
          <Source href="https://doi.org/10.1093/bjd/ljaf310">
            ensayo de 2025
          </Source>{' '}
          con 639 adultos australianos, un año de crema con factor 50+ dejó los
          niveles algo más bajos. Tenía déficit el 45,7&nbsp;% de quienes la
          usaban a diario, frente al 36,9&nbsp;% del otro grupo.
        </p>
        <p>
          Es decir, el riesgo sube, pero la mayoría no acaba con déficit y
          muchos lo tienen sin usar crema. Los autores no proponen dejarla, sino
          valorar un suplemento. Si te preocupa, coméntalo con tu médico.
        </p>
      </Section>

      <Section title="«Broncearse en cabina protege frente al melanoma»">
        <p>
          Es al revés. Un{' '}
          <Source href="https://doi.org/10.1136/bmj.e4757">
            análisis de 27 estudios
          </Source>{' '}
          asoció haber usado cabinas de bronceado con un 20&nbsp;% más de riesgo
          de melanoma, y el riesgo crecía con el número de sesiones y al empezar
          joven.
        </p>
      </Section>
    </MythPage>
  );
}
