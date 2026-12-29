import type { Metadata } from 'next';

import { publicMetadata } from '@/lib/seo';
import MythPage, { Section, Source } from '../_components/MythPage';
import { MYTHS } from '../myths';
import { REPORT } from './report';

export const metadata: Metadata = publicMetadata(MYTHS.dietaSinGluten);

export default function DietaSinGlutenPage() {
  return (
    <MythPage
      myth="dietaSinGluten"
      answer={
        <>
          Para quien no es celíaco, los estudios no encuentran que mejore el
          rendimiento deportivo ni que evite infartos. Y si sospechas que lo
          eres, no dejes el gluten antes de hacerte las pruebas.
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
            Sobre las pruebas de la celiaquía, el informe se queda en «Dudoso»
            porque solo encontró una fuente y no era concluyente. Su explicación
            sí avisa de que dejar el gluten puede dar un falso negativo, y la
            guía NICE lo deja claro. El ensayo con ciclistas y el estudio del
            BMJ tampoco aparecen en el informe.
          </p>
        </>
      }
    >
      <Section title="«Mejora el rendimiento de los deportistas»">
        <p>
          Un{' '}
          <Source href="https://doi.org/10.1249/mss.0000000000000699">
            ensayo de 2015
          </Source>{' '}
          lo probó con 13 ciclistas de competición que no eran celíacos.
          Siguieron una semana de dieta con gluten y otra sin él, sin saber cuál
          era cuál. Rindieron igual, y tampoco cambiaron las molestias
          digestivas ni el bienestar. Es un ensayo pequeño y corto.
        </p>
      </Section>

      <Section title="«Reduce el riesgo de infarto»">
        <p>
          Un{' '}
          <Source href="https://doi.org/10.1136/bmj.j1892">
            estudio en el BMJ
          </Source>{' '}
          siguió a unas 110.000 personas sin celiaquía durante 26 años. Comer
          más o menos gluten no se asoció con su riesgo de enfermedad coronaria.
          Los autores avisan de que evitarlo puede llevar a comer menos cereales
          integrales, que sí son beneficiosos.
        </p>
        <p>
          Una{' '}
          <Source href="https://doi.org/10.1002/14651858.cd013556.pub2">
            revisión Cochrane de 2022
          </Source>{' '}
          tampoco ve un beneficio claro, aunque considera que las pruebas son de
          baja calidad.
        </p>
      </Section>

      <Section title="«Puedes dejar el gluten antes de las pruebas»">
        <p>
          No lo hagas. El análisis busca la reacción del cuerpo al gluten, y si
          dejas de comerlo puede salir normal aunque seas celíaco.
        </p>
        <p>
          La{' '}
          <Source href="https://www.nice.org.uk/guidance/ng20/chapter/Recommendations">
            guía británica NICE
          </Source>{' '}
          indica que las pruebas solo son fiables si se sigue comiendo gluten:
          en más de una comida al día durante al menos seis semanas antes.
          También pide no empezar la dieta hasta que un especialista confirme el
          diagnóstico. Si ya lo has dejado, díselo a tu médico antes del
          análisis.
        </p>
      </Section>
    </MythPage>
  );
}
