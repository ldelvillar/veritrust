import PublicButton from '@/components/PublicButton';

/** Invitation to analyze another claim, shown at the end of the myth pages. */
export default function AnalyzeCta() {
  return (
    <>
      <p className="text-lg text-body">
        ¿Has leído otra afirmación de salud que no te cuadra?
      </p>
      <PublicButton href="/app/analisis" size="lg" className="mt-4">
        Analizar gratis
      </PublicButton>
    </>
  );
}
