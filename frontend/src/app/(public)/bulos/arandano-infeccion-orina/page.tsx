import type { Metadata } from 'next';

import { publicMetadata } from '@/lib/seo';
import MythPage, { Section, Source } from '../_components/MythPage';
import { MYTHS } from '../myths';
import { REPORT } from './report';

export const metadata: Metadata = publicMetadata(MYTHS.arandanoCistitis);

export default function ArandanoInfeccionOrinaPage() {
  return (
    <MythPage
      myth="arandanoCistitis"
      answer={
        <>
          No hay pruebas de que la cure. Lo que sí tiene respaldo es otra cosa:
          tomar arándano rojo puede reducir el riesgo de nuevas infecciones en
          algunas personas.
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
            El informe marca la frase como falsa y se apoya en estudios de
            prevención. El matiz que añade el texto de arriba es que la curación
            no se ha puesto a prueba en ensayos válidos. También añadimos cuándo
            consultar.
          </p>
        </>
      }
    >
      <Section title="Curar una infección">
        <p>
          Una{' '}
          <Source href="https://doi.org/10.1002/14651858.cd001322.pub2">
            revisión Cochrane de 2023
          </Source>{' '}
          buscó ensayos que probaran el arándano rojo como tratamiento de la
          infección de orina. No encontró ninguno válido, así que no hay una
          base fiable para decir que funciona.
        </p>
      </Section>

      <Section title="Prevenir las siguientes">
        <p>
          Aquí hay más datos.{' '}
          <Source href="https://doi.org/10.1002/14651858.cd001321.pub6">
            Otra revisión Cochrane de 2023
          </Source>
          , con 50 estudios y 8.857 participantes, apoya usarlo para reducir el
          riesgo en mujeres con infecciones repetidas, en niños y en personas
          propensas a tenerlas después de una intervención médica.
        </p>
        <p>
          No vio beneficio en personas mayores, en embarazadas ni en quienes no
          vacían bien la vejiga. Tampoco pudo aclarar si funciona mejor el zumo
          o las pastillas, ni qué dosis hace falta.
        </p>
      </Section>

      <Section title="Si ya tienes síntomas">
        <p>
          Consulta a un médico en lugar de esperar a que el zumo haga efecto.
          Según{' '}
          <Source href="https://medlineplus.gov/spanish/ency/article/000521.htm">
            MedlinePlus
          </Source>
          , lo habitual es tratarla con antibióticos para evitar que llegue a
          los riñones. Si tienes fiebre, escalofríos, vómitos o dolor en la
          espalda o el costado, pide atención cuanto antes, porque pueden ser
          señales de una infección de riñón.
        </p>
      </Section>
    </MythPage>
  );
}
