import { useTranslations } from 'next-intl';
import type { NumberedEvidence } from '@/lib/evidence';
import ClaimCard from './ClaimCard';
import SourcesCard from './SourcesCard';

export default function ClaimsEvidence({
  evidence,
  anchored,
  searched,
}: {
  evidence: NumberedEvidence;
  // Whether the Analysis records which databases it searched, which older analyses do not.
  searched: boolean;
  // Claims marked in «Texto analizado», whose cards link back to the text.
  anchored: Set<number>;
}) {
  const t = useTranslations('report');
  const { groups, unmatched, references } = evidence;
  const hasEvidence = references.length > 0;
  // Analyses from before the investigator have no Sources, so do not claim "no Sources" for a search that never ran.
  const sourcesKnown = hasEvidence || searched;

  // Defensive case where Sources without claims become a flat list, losing nothing.
  if (groups.length === 0) {
    return hasEvidence ? (
      <SourcesCard
        sources={unmatched}
        title={t('sources')}
        caption={t('sourcesCaption')}
      />
    ) : null;
  }

  return (
    <section aria-labelledby="claims-heading" className="flex flex-col gap-5">
      <div className="print:break-after-avoid">
        <h2
          id="claims-heading"
          className="text-xl font-bold tracking-tight text-ink"
        >
          {t('claimByClaim')}
        </h2>
        <p className="mt-1 text-sm text-muted">
          {hasEvidence ? t('claimsWithEvidence') : t('claimsAlone')}
        </p>
      </div>

      {groups.map((group, index) => (
        <ClaimCard
          key={index}
          claim={group.claim}
          claimIndex={index}
          sources={group.sources}
          sourcesKnown={sourcesKnown}
          inText={anchored.has(index)}
        />
      ))}

      {unmatched.length > 0 && (
        <SourcesCard
          sources={unmatched}
          title={t('otherSources')}
          caption={t('otherSourcesCaption')}
        />
      )}
    </section>
  );
}
