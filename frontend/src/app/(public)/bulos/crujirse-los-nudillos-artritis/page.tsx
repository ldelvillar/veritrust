import type { Metadata } from 'next';

import { publicMetadata } from '@/lib/seo';
import MythPage, { Section, Source } from '../_components/MythPage';
import { MYTHS } from '../myths';
import { REPORT } from './report';

export const metadata: Metadata = publicMetadata(MYTHS.nudillosArtritis);

export default function CrujirseLosNudillosArtritisPage() {
  return (
    <MythPage
      myth="nudillosArtritis"
      answer={
        <>
          No parece. Los pocos estudios que lo han comprobado no encuentran más
          artritis en quienes se crujen los nudillos.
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
            El informe no menciona la hinchazón ni la pérdida de fuerza del
            estudio de 1990, que el texto de arriba añade.
          </p>
        </>
      }
    >
      <Section title="Qué dicen los estudios">
        <p>
          Un{' '}
          <Source href="https://doi.org/10.3122/jabfm.2011.02.100156">
            estudio de 2011
          </Source>{' '}
          comparó radiografías de las manos de 215 personas de entre 50 y 89
          años. Tenía artrosis el 18,1&nbsp;% de quienes se crujían los nudillos
          y el 21,5&nbsp;% de quienes no. Tampoco influía cuántos años llevaran
          haciéndolo ni con qué frecuencia.
        </p>
        <p>
          Otro{' '}
          <Source href="https://doi.org/10.1136/ard.49.5.308">
            estudio de 1990
          </Source>
          , con 300 personas de 45 años o más, tampoco vio más artritis.
        </p>
      </Section>

      <Section title="¿Entonces es inofensivo?">
        <p>
          No está tan claro. En el estudio de 1990, quienes se crujían los
          nudillos tenían más a menudo las manos hinchadas y menos fuerza al
          agarrar. El estudio no demuestra que el hábito fuera la causa, pero
          conviene saberlo.
        </p>
        <p>
          También se han descrito{' '}
          <Source href="https://pubmed.ncbi.nlm.nih.gov/10067714/">
            dos lesiones agudas
          </Source>{' '}
          por forzar los dedos al crujirlos. Son casos sueltos.
        </p>
      </Section>

      <Section title="Qué queda por aclarar">
        <p>
          Son estudios pequeños que miran a las personas en un solo momento, sin
          seguirlas durante años. Sirven para descartar un efecto grande, no uno
          pequeño.
        </p>
        <p>
          Si tienes dolor, hinchazón o rigidez en los dedos, consulta a un
          médico, te los crujas o no.
        </p>
      </Section>
    </MythPage>
  );
}
