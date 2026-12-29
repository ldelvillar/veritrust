import PublicButton from '@/components/PublicButton';
import { container, sectionTitleBase } from './container';

export default function Cta() {
  return (
    <section
      id="contacto"
      aria-labelledby="cta-title"
      className="bg-primary py-16 text-white md:py-22"
    >
      <div
        className={`${container} flex flex-wrap items-end justify-between gap-x-16 gap-y-8`}
      >
        <div className="max-w-160">
          <h2 id="cta-title" className={sectionTitleBase}>
            Comprueba tu primer texto
          </h2>
          <p className="mt-4 text-lg leading-relaxed text-white/90">
            Tienes 10 análisis gratis al mes, sin tarjeta. Si lo quieres para tu
            redacción o tu institución, te lo enseñamos en una demo.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <PublicButton href="/demo" variant="light" size="lg">
            Solicitar demo
          </PublicButton>
          <PublicButton href="/app/analisis" variant="outline" size="lg">
            Analizar gratis
          </PublicButton>
        </div>
      </div>
    </section>
  );
}
