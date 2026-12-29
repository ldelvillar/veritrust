import type { Metadata } from 'next';

import { publicMetadata } from '@/lib/seo';
import MythPage, { Section, Source } from '../_components/MythPage';
import { MYTHS } from '../myths';
import { REPORT } from './report';

export const metadata: Metadata = publicMetadata(MYTHS.azucarHiperactividad);

export default function AzucarHiperactividadPage() {
  return (
    <MythPage
      myth="azucarHiperactividad"
      answer={
        <>
          No, según los ensayos controlados. Cuando ni los niños ni sus padres
          saben si han tomado azúcar o un edulcorante, no se observan
          diferencias en su comportamiento.
        </>
      }
      report={REPORT}
      reportNote={
        <p>
          Pasamos por VeriTrust la frase «{REPORT.input_text}» el 29 de
          diciembre de 2026. Este es el informe que generó, sin retoques. El
          texto de arriba añade el experimento de 1994, la recomendación de la
          OMS y matices de los estudios que el informe no recoge.
        </p>
      }
    >
      <Section title="Qué dicen los ensayos">
        <p>
          Un{' '}
          <Source href="https://doi.org/10.1001/jama.1995.03530200053037">
            metaanálisis publicado en JAMA en 1995
          </Source>{' '}
          reunió 23 estudios en los que los niños tomaban una cantidad conocida
          de azúcar o un placebo con edulcorante, sin que ellos, sus padres ni
          los investigadores supieran cuál. No encontró efectos en el
          comportamiento ni en el rendimiento cognitivo. Sus autores no
          descartan un efecto pequeño, o limitado a algunos niños.
        </p>
        <p>
          Un{' '}
          <Source href="https://doi.org/10.1542/peds.88.5.960">
            ensayo de 1991 en Pediatrics
          </Source>
          , con 17 niños con TDAH y 9 sin él, tampoco vio cambios en la
          agresividad. Sí midió más falta de atención en los niños con TDAH
          después del azúcar, un resultado que los propios autores consideran de
          importancia clínica dudosa y pendiente de confirmar.
        </p>
      </Section>

      <Section title="Por qué parece que sí">
        <p>
          En un{' '}
          <Source href="https://doi.org/10.1007/BF02168088">
            experimento de 1994
          </Source>
          , a un grupo de madres que consideraban a sus hijos sensibles al
          azúcar se les dijo que el niño acababa de tomar una gran cantidad. Era
          mentira: todos los niños habían tomado un placebo. Aun así, esas
          madres los describieron como más hiperactivos que las del grupo al que
          se le dijo la verdad.
        </p>
        <p>
          Los autores del metaanálisis de JAMA apuntan a lo mismo: pesan las
          expectativas de los padres y la coincidencia. Un cumpleaños, por
          ejemplo, junta dulces con juegos, ruido y otros niños.
        </p>
      </Section>

      <Section title="Qué queda por aclarar">
        <p>
          Dos revisiones de estudios observacionales, de{' '}
          <Source href="https://doi.org/10.1016/j.ctim.2020.102512">
            2020
          </Source>{' '}
          y{' '}
          <Source href="https://doi.org/10.3389/fnut.2026.1858738">2026</Source>
          , asocian un mayor consumo de bebidas azucaradas con más síntomas de
          TDAH. Ese tipo de estudio no demuestra que el azúcar sea la causa, y
          sus autores piden más investigación para comprobarlo.
        </p>
      </Section>

      <Section title="¿Entonces pueden tomar todo el azúcar que quieran?">
        <p>
          No. Que no provoque hiperactividad no lo hace saludable. La OMS
          recomienda que los azúcares libres aporten{' '}
          <Source href="https://www.aesan.gob.es/AECOSAN/web/nutricion/ampliacion/reduccion_azucares_anadidos.htm">
            menos del 10&nbsp;% de las calorías diarias
          </Source>
          , también en los niños.
        </p>
      </Section>
    </MythPage>
  );
}
