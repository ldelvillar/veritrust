import type { Metadata } from 'next';

import DocumentIcon from '@/assets/Document';
import AnalysisResult from '@/components/AnalysisResult';
import PublicButton from '@/components/PublicButton';
import { SAMPLE_REPORT } from '../_data/sampleReport';

export const metadata: Metadata = {
  title: 'Informe de ejemplo',
  description:
    'Análisis real de VeriTrust sobre un texto de prueba, para ver cómo se presenta un informe de credibilidad.',
};

export default function EjemploPage() {
  return (
    <section className="mx-auto flex w-full max-w-7xl flex-1 flex-col px-4 py-8 md:px-6 lg:py-10">
      <div className="mx-auto mb-6 flex w-full max-w-4xl flex-wrap items-center justify-between gap-3 rounded-2xl border border-primary/15 bg-primary/8 px-5 py-4">
        <p className="flex items-center gap-2.5 text-sm font-semibold text-body">
          <DocumentIcon
            className="size-4.5 shrink-0 text-primary"
            aria-hidden
          />
          <span>
            Este es un <b className="font-bold text-ink">análisis real</b> de
            VeriTrust sobre un texto de prueba, hecho el 14 de octubre de 2026;
            su resumen y sus explicaciones están adaptados del informe original.
          </span>
        </p>
        <PublicButton href="/app/analisis" className="shrink-0">
          Analizar mi contenido
        </PublicButton>
      </div>

      <AnalysisResult result={SAMPLE_REPORT} isPublic={true} />
    </section>
  );
}
