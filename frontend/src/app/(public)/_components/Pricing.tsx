'use client';

import { useAuth } from '@clerk/nextjs';
import { useState } from 'react';
import CheckIcon from '@/assets/Check';
import PublicButton from '@/components/PublicButton';
import { SIGN_UP_URL } from '@/config/auth';
import { FREE_FEATURES, PRO_FEATURES, PRO_PRICE } from '@/config/plans';
import { UPGRADE_HREF } from '@/lib/plan';
import { container } from './container';

type Audience = 'individual' | 'teams';

type Plan = {
  name: string;
  desc: string;
  price: string;
  unit: string;
  note?: string;
  badge?: string;
  intro?: string;
  items: string[];
  // signedOutHref is where a signed-out visitor goes, if not href.
  cta: { label: string; href: string; signedOutHref?: string; soft: boolean };
};

const AUDIENCES: { value: Audience; label: string }[] = [
  { value: 'individual', label: 'Individual' },
  { value: 'teams', label: 'Equipos y empresas' },
];

const PLANS: Record<Audience, Plan[]> = {
  individual: [
    {
      name: 'Gratis',
      desc: 'Para curiosos y primeras verificaciones.',
      price: '0€',
      unit: '/ mes',
      note: 'Sin tarjeta para probar',
      items: FREE_FEATURES,
      cta: { label: 'Empezar con gratis', href: '/app', soft: true },
    },
    {
      name: 'Pro',
      desc: 'Para periodistas y verificadores profesionales.',
      price: PRO_PRICE.month,
      unit: '/ mes',
      note: `o ${PRO_PRICE.year} al año (2 meses gratis)`,
      intro: 'Todo lo de Gratis, y además:',
      items: PRO_FEATURES,
      cta: {
        label: 'Hazte Pro',
        href: UPGRADE_HREF,
        // Signed out, Pro goes through sign-up and comes back to the Plan card to subscribe.
        signedOutHref: `${SIGN_UP_URL}?redirect_url=${encodeURIComponent(UPGRADE_HREF)}`,
        soft: false,
      },
    },
  ],
  teams: [
    {
      name: 'Equipo',
      desc: 'Para redacciones, verificadores y agencias de comunicación.',
      price: '35€',
      unit: '/ persona / mes',
      note: 'o 350€ por persona al año (2 meses gratis)',
      badge: '2-150 usuarios',
      intro: 'Todo lo de Pro, y además:',
      items: [
        '300 análisis al mes por persona, compartidos',
        'Acuerdo de tratamiento de datos',
        'Administración y cobro centralizado',
        'Próximamente: historial y dashboard comunes del equipo',
      ],
      cta: {
        label: 'Acceso anticipado',
        href: '/demo?plan=equipo',
        soft: false,
      },
    },
    {
      name: 'Institución',
      desc: 'Para organizaciones de salud pública e instituciones.',
      price: 'A medida',
      unit: '',
      badge: '+20 usuarios',
      intro: 'Todo lo de Equipo, y además:',
      items: [
        'Volumen de análisis adaptado a tu organización',
        'Acompañamiento en la puesta en marcha',
        'Acceso prioritario a nuevas funcionalidades',
        'Acceso por API con clave propia',
        'Próximamente: SSO, permisos por roles y límites de gasto',
      ],
      cta: { label: 'Hablemos', href: '/demo', soft: true },
    },
  ],
};

export default function Pricing() {
  const [audience, setAudience] = useState<Audience>('individual');
  const { isSignedIn } = useAuth();

  return (
    <section
      id="precios"
      aria-labelledby="pricing-title"
      className="py-24 max-md:py-18"
    >
      <div className={container}>
        <div className="mb-10 flex flex-wrap items-end justify-between gap-x-12 gap-y-7">
          <div className="max-w-160">
            <h2
              id="pricing-title"
              className="font-display text-display-sm font-normal tracking-[-0.005em] text-balance text-ink md:text-display-md"
            >
              Empieza gratis, crece cuando lo necesites
            </h2>
            <p className="mt-4 text-lg leading-relaxed text-body">
              Precios con IVA incluido. El plan Equipo está en acceso
              anticipado: apúntate y te avisamos en cuanto abra.
            </p>
          </div>
          <div
            role="group"
            aria-label="Tipo de cliente"
            className="flex rounded-lg border border-line-strong p-1"
          >
            {AUDIENCES.map(option => {
              const active = audience === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setAudience(option.value)}
                  className={`cursor-pointer rounded-md px-4 py-2 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                    active
                      ? 'bg-primary text-white'
                      : 'text-body hover:text-primary'
                  }`}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
        </div>
        <div className="grid overflow-hidden rounded-xl border border-line-strong bg-white max-md:divide-y max-md:divide-line-strong md:grid-cols-2 md:divide-x md:divide-line-strong">
          {PLANS[audience].map(plan => (
            <article key={plan.name} className="flex flex-col p-6 md:p-10">
              <div className="flex items-baseline justify-between gap-4">
                <h3 className="text-xl font-semibold text-ink">{plan.name}</h3>
                {plan.badge && (
                  <span className="text-sm text-muted">{plan.badge}</span>
                )}
              </div>
              <p className="mt-1.5 text-base text-muted md:min-h-12 xl:min-h-6">
                {plan.desc}
              </p>
              <div className="mt-7 flex flex-wrap items-baseline gap-x-2">
                <b className="font-display text-display-lg font-normal text-ink">
                  {plan.price}
                </b>
                {plan.unit && (
                  <span className="text-base text-muted">{plan.unit}</span>
                )}
              </div>
              <p className="mt-1 mb-6 text-sm text-muted md:min-h-5">
                {plan.note}
              </p>
              <PublicButton
                href={
                  isSignedIn
                    ? plan.cta.href
                    : (plan.cta.signedOutHref ?? plan.cta.href)
                }
                variant={plan.cta.soft ? 'soft' : 'primary'}
                size="card"
                className="w-full"
              >
                {plan.cta.label}
              </PublicButton>
              {plan.intro && (
                <p className="mt-8 text-sm font-semibold text-ink">
                  {plan.intro}
                </p>
              )}
              <ul
                className={`flex flex-col gap-3 ${plan.intro ? 'mt-4' : 'mt-8'}`}
              >
                {plan.items.map(item => (
                  <li
                    key={item}
                    className="flex items-start gap-3 text-base leading-snug text-body"
                  >
                    <CheckIcon className="mt-0.75 size-4 shrink-0 text-primary" />
                    {item}
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
