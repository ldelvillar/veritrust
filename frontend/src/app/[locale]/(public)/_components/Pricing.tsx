'use client';

import { useTranslations } from 'next-intl';
import { useAuth } from '@clerk/nextjs';
import { useState } from 'react';
import CheckIcon from '@/assets/Check';
import PublicButton from '@/components/PublicButton';
import { signUpThen } from '@/config/auth';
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

const AUDIENCES = ['individual', 'teams'] as const;

const TEAM_PRICE = { month: '35€', year: '350€' };

function usePlans(audience: Audience): Plan[] {
  const t = useTranslations('homeClient.pricing');
  const tName = useTranslations('planName');
  const tFeatures = useTranslations('planFeatures');

  if (audience === 'individual') {
    return [
      {
        name: tName('free'),
        desc: t('freeDesc'),
        price: '0€',
        unit: t('perMonth'),
        note: t('freeNote'),
        items: FREE_FEATURES.map(key => tFeatures(`free.${key}`)),
        cta: { label: t('freeCta'), href: '/app', soft: true },
      },
      {
        name: tName('pro'),
        desc: t('proDesc'),
        price: PRO_PRICE.month,
        unit: t('perMonth'),
        note: t('proNote', { price: PRO_PRICE.year }),
        intro: t('proIntro'),
        items: PRO_FEATURES.map(key => tFeatures(`pro.${key}`)),
        cta: {
          label: t('proCta'),
          href: UPGRADE_HREF,
          // Signed out, Pro goes through sign-up and comes back to the Plan card to subscribe.
          signedOutHref: signUpThen(UPGRADE_HREF),
          soft: false,
        },
      },
    ];
  }

  return [
    {
      name: t('team.name'),
      desc: t('team.desc'),
      price: TEAM_PRICE.month,
      unit: t('perPerson'),
      note: t('team.note', { price: TEAM_PRICE.year }),
      badge: t('team.badge'),
      intro: t('team.intro'),
      items: [
        t('team.item1'),
        t('team.item2'),
        t('team.item3'),
        t('team.item4'),
      ],
      cta: { label: t('team.cta'), href: '/demo?plan=equipo', soft: false },
    },
    {
      name: t('institution.name'),
      desc: t('institution.desc'),
      price: t('institution.price'),
      unit: '',
      badge: t('institution.badge'),
      intro: t('institution.intro'),
      items: [
        t('institution.item1'),
        t('institution.item2'),
        t('institution.item3'),
        t('institution.item4'),
        t('institution.item5'),
      ],
      cta: { label: t('institution.cta'), href: '/demo', soft: true },
    },
  ];
}

export default function Pricing() {
  const t = useTranslations('homeClient.pricing');
  const [audience, setAudience] = useState<Audience>('individual');
  const { isSignedIn } = useAuth();
  const plans = usePlans(audience);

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
              {t('title')}
            </h2>
            <p className="mt-4 text-lg leading-relaxed text-body">
              {t('intro')}
            </p>
          </div>
          <div
            role="group"
            aria-label={t('audience')}
            className="flex rounded-lg border border-line-strong p-1"
          >
            {AUDIENCES.map(option => {
              const active = audience === option;
              return (
                <button
                  key={option}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setAudience(option)}
                  className={`cursor-pointer rounded-md px-4 py-2 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                    active
                      ? 'bg-primary text-white'
                      : 'text-body hover:text-primary'
                  }`}
                >
                  {t(option)}
                </button>
              );
            })}
          </div>
        </div>
        <div className="grid overflow-hidden rounded-xl border border-line-strong bg-white max-md:divide-y max-md:divide-line-strong md:grid-cols-2 md:divide-x md:divide-line-strong">
          {plans.map(plan => (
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
