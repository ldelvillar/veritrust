import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createTranslator } from 'next-intl';
import { describe, expect, it } from 'vitest';

import { DATABASE_LABEL } from '@/components/analysis-result/format';

import { DEFAULT_LOCALE, LOCALES, type Locale } from './locales';

type Messages = { [key: string]: string | Messages };

function load(locale: Locale): Messages {
  const path = resolve(process.cwd(), `messages/${locale}.json`);
  return JSON.parse(readFileSync(path, 'utf8'));
}

function flatten(messages: Messages, prefix = ''): Map<string, string> {
  const flat = new Map<string, string>();
  for (const [key, value] of Object.entries(messages)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (typeof value === 'string') flat.set(path, value);
    else for (const [k, v] of flatten(value, path)) flat.set(k, v);
  }
  return flat;
}

// Names of the values and tags a message uses, whatever its wording or plural forms.
function slots(message: string): string[] {
  const values = message.matchAll(/\{\s*(\w+)\s*[,}]/g);
  const tags = message.matchAll(/<(\w+)>/g);
  return [...new Set([...values, ...tags].map(m => m[1]))].sort();
}

const source = flatten(load(DEFAULT_LOCALE));

describe.each(LOCALES)('messages in %s', locale => {
  const messages = load(locale);
  const flat = flatten(messages);

  it('has exactly the Spanish keys, none empty', () => {
    expect([...flat.keys()].sort()).toEqual([...source.keys()].sort());
    expect([...flat].filter(([, text]) => !text.trim())).toEqual([]);
  });

  it('names no source by hand, so they all come from the one list', () => {
    const names = Object.values({ ...DATABASE_LABEL, agency: 'AEMPS' });
    const byHand = [...flat].filter(([, text]) =>
      names.some(name => text.includes(name))
    );
    expect(byHand).toEqual([]);
  });

  it('formats every message with the values the Spanish one takes', () => {
    const errors: string[] = [];
    const t = createTranslator({
      locale,
      messages,
      onError: error => errors.push(error.message),
    });
    for (const [key, text] of source) {
      const values = Object.fromEntries(
        slots(text).map(name => [
          name,
          text.includes(`<${name}>`) ? (chunks: unknown) => String(chunks) : 2,
        ])
      );
      t.markup(key as never, values as never);
    }
    expect(errors).toEqual([]);
  });
});
