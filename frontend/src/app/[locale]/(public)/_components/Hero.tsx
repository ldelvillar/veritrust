import { useTranslations } from 'next-intl';
import Arrow from '@/assets/Arrow';
import PublicButton from '@/components/PublicButton';
import { container } from './container';

// The two claims of the real Analysis /ejemplo shows, with one of their Sources.
const claims = [
  { n: '01', text: 'claim1', source: 'Frontiers in Immunology 2020' },
  { n: '02', text: 'claim2', source: 'Nutrients 2026' },
] as const;

export default function Hero() {
  const t = useTranslations('home');
  const tExample = useTranslations('homeExample');
  const tVerdict = useTranslations('verdict');

  return (
    <section className="relative overflow-hidden bg-primary py-18.5 pb-24 text-white">
      <div
        className={`${container} relative z-2 grid items-center gap-14 md:grid-cols-[1.05fr_0.95fr]`}
      >
        <div>
          <h1 className="mt-5 mb-5 pr-1 font-display text-display-sm font-normal tracking-[-0.01em] text-white sm:text-display-md md:text-display-lg">
            {t.rich('hero.title', {
              em: chunks => <em className="pr-1 italic">{chunks}</em>,
            })}
          </h1>
          <p className="max-w-140 text-lg leading-relaxed font-normal text-white/90">
            {t('hero.intro')}
          </p>
          <div className="mt-9 mb-6 flex flex-wrap gap-3.5">
            <PublicButton href="/demo" variant="light" size="lg">
              {t('hero.demo')}
            </PublicButton>
            <PublicButton href="/app/analisis" variant="outline" size="lg">
              {t('hero.analyze')} <Arrow className="size-4 rotate-270" />
            </PublicButton>
          </div>
        </div>

        <div className="relative">
          <div
            role="img"
            aria-label={t('imageLabel')}
            className="transform-[rotate(0.6deg)] overflow-hidden rounded-2xl bg-white text-body shadow-[0_24px_60px_rgba(18,33,31,0.16)]"
          >
            <div
              aria-hidden
              className="flex items-center gap-1.75 border-b border-line bg-surface-subtle px-4 py-3.5"
            >
              <i className="size-2.75 rounded-full bg-verdict-fake-soft" />
              <i className="size-2.75 rounded-full bg-verdict-uncertain-soft" />
              <i className="size-2.75 rounded-full bg-verdict-real-soft" />
              <span className="ml-2.5 font-mono text-xs text-faint">
                https://veritrust.es/analizar
              </span>
            </div>
            <div className="px-7 pt-7.5 pb-6.5">
              <div className="flex items-start justify-between gap-5">
                <div>
                  <span className="text-xs font-extrabold tracking-[0.08em] text-verdict-fake-ink uppercase">
                    {tExample('verdict')} · {tVerdict('fake')}
                  </span>
                  <p className="mt-1.5 font-display text-display-sm font-normal tracking-[-0.01em] text-ink">
                    {tExample('low')}
                  </p>
                </div>
                <div className="shrink-0 text-right">
                  <b className="block font-display text-display-lg leading-[0.85] font-normal text-verdict-fake-ink">
                    29
                  </b>
                  <small className="font-mono text-xs tracking-[0.08em] text-faint">
                    / 100
                  </small>
                </div>
              </div>
              <p className="mt-3 max-w-[44ch] text-sm leading-[1.55] text-muted">
                {tExample('contradicted')}
              </p>
              <div className="my-5 h-px bg-line" />
              <div>
                {claims.map(claim => (
                  <div
                    key={claim.n}
                    className="grid grid-cols-[26px_1fr] gap-3 border-t border-line py-3.25 first:border-t-0"
                  >
                    <span className="pt-0.5 font-mono text-xs text-faint">
                      {claim.n}
                    </span>
                    <div>
                      <p className="text-sm leading-[1.4] font-medium text-ink">
                        {tExample(claim.text)}
                      </p>
                      <p className="mt-1.5 flex items-center gap-2 font-mono text-xs tracking-[0.06em] uppercase">
                        <span
                          aria-hidden
                          className="size-1.5 rounded-full bg-verdict-fake"
                        />
                        <span className="mt-1 inline-block text-xs font-extrabold tracking-[0.04em] text-verdict-fake-ink">
                          {tVerdict('fake')}
                        </span>
                        <span className="text-faint">{claim.source}</span>
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
