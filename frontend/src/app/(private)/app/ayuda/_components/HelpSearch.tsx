'use client';

import { useTranslations } from 'next-intl';
import { useMemo, useRef, useState } from 'react';

import ArrowRightIcon from '@/assets/ArrowRight';
import CrossIcon from '@/assets/Cross';
import Magnifier from '@/assets/Magnifier';
import Button from '@/components/Button';

import type { HelpArticle, HelpFaqItem } from '../helpContent';

interface HelpSearchProps {
  articles: HelpArticle[];
  faq: HelpFaqItem[];
  popular: string[];
}

interface SearchRecord {
  id: string;
  kind: 'article' | 'faq';
  title: string;
  category: string;
  summary: string;
  href: string;
  searchable: string;
}

const MAX_RESULTS = 8;

function normalizeSearchText(value: string) {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function stripHtml(value: string) {
  return value.replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ');
}

export default function HelpSearch({
  articles,
  faq,
  popular,
}: HelpSearchProps) {
  const t = useTranslations('helpSearch');
  const tCommon = useTranslations('common');
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  const records = useMemo<SearchRecord[]>(
    () => [
      ...articles.map(article => ({
        id: article.id,
        kind: 'article' as const,
        title: article.title,
        category: article.category,
        summary: article.summary,
        href: `#${article.id}`,
        searchable: normalizeSearchText(
          [
            article.title,
            article.category,
            article.summary,
            ...article.tags,
          ].join(' ')
        ),
      })),
      ...faq.map((item, index) => {
        const summary = stripHtml(item.a);

        return {
          id: `faq-${index}`,
          kind: 'faq' as const,
          title: item.q,
          category: item.cat,
          summary,
          href: '#faq',
          searchable: normalizeSearchText(
            [item.q, item.cat, summary].join(' ')
          ),
        };
      }),
    ],
    [articles, faq]
  );

  const trimmedQuery = query.trim();
  const normalizedTerms = normalizeSearchText(trimmedQuery)
    .split(/\s+/)
    .filter(Boolean);

  const results =
    normalizedTerms.length === 0
      ? []
      : records
          .filter(record =>
            normalizedTerms.every(term => record.searchable.includes(term))
          )
          .slice(0, MAX_RESULTS);

  function focusPopular(term: string) {
    setQuery(term);
    inputRef.current?.focus();
  }

  function navigateToFirstResult() {
    const firstResult = results[0];

    if (!firstResult) {
      return;
    }

    const target = document.getElementById(firstResult.href.slice(1));
    target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    window.history.replaceState(null, '', firstResult.href);
  }

  return (
    <div className="mt-5 max-w-150">
      <form
        onSubmit={event => {
          event.preventDefault();
          navigateToFirstResult();
        }}
        className="flex items-center gap-2 rounded-2xl bg-card px-3 py-2 shadow-[0_14px_34px_rgba(10,43,46,.24)] has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-offset-2 has-[input:focus-visible]:outline-white sm:gap-3 sm:px-4.5"
      >
        <label htmlFor="help-search" className="sr-only">
          {t('searchLabel')}
        </label>
        <Magnifier className="size-4.5 shrink-0 text-faint" />
        <input
          ref={inputRef}
          id="help-search"
          type="text"
          value={query}
          onChange={event => setQuery(event.target.value)}
          placeholder={t('searchPlaceholder')}
          className="min-w-0 flex-1 py-2.5 text-sm text-body outline-none placeholder:text-faint"
        />
        {query.length > 0 && (
          <button
            type="button"
            onClick={() => {
              setQuery('');
              inputRef.current?.focus();
            }}
            aria-label={tCommon('clearSearch')}
            className="grid size-8 shrink-0 place-items-center rounded-lg text-faint transition hover:bg-surface hover:text-accent"
          >
            <CrossIcon className="size-4" />
          </button>
        )}
        <Button type="submit" className="shrink-0">
          <ArrowRightIcon
            width="15"
            height="15"
            strokeWidth="2.2"
            className="hidden sm:block"
          />
          {t('search')}
        </Button>
      </form>

      {trimmedQuery.length > 0 && (
        <div className="mt-3 overflow-hidden rounded-2xl border border-card/70 bg-card text-ink shadow-[0_16px_34px_rgba(10,43,46,.2)]">
          {results.length > 0 ? (
            <div className="max-h-80 overflow-y-auto">
              {results.map(result => (
                <a
                  key={`${result.kind}-${result.id}`}
                  href={result.href}
                  onClick={() => setQuery(result.title)}
                  className="block border-t border-line px-4 py-3.5 text-left transition first:border-t-0 hover:bg-surface-subtle focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
                >
                  <div className="mb-1 flex flex-wrap items-center gap-2">
                    <span className="rounded-lg bg-primary-soft px-2 py-0.5 text-xs font-bold tracking-[0.04em] text-accent uppercase">
                      {t(result.kind === 'article' ? 'kindArticle' : 'kindFaq')}
                    </span>
                    <span className="text-xs font-bold text-muted">
                      {result.category}
                    </span>
                  </div>
                  <div className="text-sm leading-snug font-bold text-ink">
                    {result.title}
                  </div>
                  <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-muted">
                    {result.summary}
                  </p>
                </a>
              ))}
            </div>
          ) : (
            <div className="px-4 py-4 text-sm font-medium text-muted">
              {t('noResults', { query: trimmedQuery })}
            </div>
          )}
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-2.5">
        <span className="text-xs font-bold text-white/85">{t('popular')}</span>
        {popular.map(term => (
          <button
            key={term}
            type="button"
            onClick={() => focusPopular(term)}
            className="rounded-full border border-white/16 bg-white/10 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:border-white/50"
          >
            {term}
          </button>
        ))}
      </div>
    </div>
  );
}
