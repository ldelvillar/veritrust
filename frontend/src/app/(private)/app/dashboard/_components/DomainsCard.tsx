import { useTranslations } from 'next-intl';
import DashboardCard from './DashboardCard';
import type { DashboardPayload } from './types';

export default function DomainsCard({
  items,
}: {
  items: DashboardPayload['domain_breakdown'];
}) {
  const t = useTranslations('dashboard');

  return (
    <DashboardCard title={t('domains')}>
      {items.length === 0 ? (
        <p className="px-5 pb-5 text-sm font-medium text-muted">
          {t('noDomains')}
        </p>
      ) : (
        <div className="px-5 pb-3">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-xs text-muted">
                <th scope="col" className="pb-1 text-left font-medium">
                  {t('domain')}
                </th>
                <th scope="col" className="pb-1 pl-3 text-right font-medium">
                  {t('domainAnalyses')}
                </th>
                <th scope="col" className="pb-1 pl-3 text-right font-medium">
                  {t('credibility')}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {items.map(({ domain, total, average_credibility }) => (
                <tr key={domain}>
                  <td className="w-full max-w-0 truncate py-2.5 font-semibold text-body">
                    <span title={domain}>{domain}</span>
                  </td>
                  <td className="text-right font-bold text-ink tabular-nums">
                    {total}
                  </td>
                  <td className="text-right font-bold text-ink tabular-nums">
                    {average_credibility === null ? (
                      <span
                        className="font-medium text-faint"
                        title={t('noDomainScore')}
                      >
                        —
                      </span>
                    ) : (
                      `${Math.round(average_credibility)}%`
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </DashboardCard>
  );
}
