import type { NumberedEvidence } from '@/lib/evidence';
import ClaimCard from './ClaimCard';
import SourcesCard from './SourcesCard';

const FLAT_SOURCES_CAPTION =
  'Literatura biomédica recuperada de nuestras fuentes para contrastar el análisis. La confianza del veredicto se ajusta según cuántas afirmaciones encuentran literatura relacionada en estas fuentes.';

export default function ClaimsEvidence({
  evidence,
  anchored,
}: {
  evidence: NumberedEvidence;
  // Claims marked in «Texto analizado», whose cards link back to the text.
  anchored: Set<number>;
}) {
  const { groups, unmatched, references } = evidence;
  const hasEvidence = references.length > 0;

  // Defensive case where Sources without claims become a flat list, losing nothing.
  if (groups.length === 0) {
    return hasEvidence ? (
      <SourcesCard
        sources={unmatched}
        title="Fuentes"
        caption={FLAT_SOURCES_CAPTION}
      />
    ) : null;
  }

  return (
    <section aria-labelledby="claims-heading" className="flex flex-col gap-5">
      <div>
        <h2
          id="claims-heading"
          className="text-xl font-bold tracking-tight text-ink"
        >
          Afirmación por afirmación
        </h2>
        <p className="mt-1 text-sm text-muted">
          {hasEvidence
            ? 'Qué dice el texto, qué dice la literatura y de dónde sale cada conclusión.'
            : 'Cada afirmación verificable se evalúa por separado.'}
        </p>
      </div>

      {groups.map((group, index) => (
        <ClaimCard
          key={index}
          claim={group.claim}
          claimIndex={index}
          sources={group.sources}
          // Analyses from before the investigator have no Sources, so do not claim "no Evidence" for a search that never ran.
          showEvidence={hasEvidence}
          inText={anchored.has(index)}
        />
      ))}

      {unmatched.length > 0 && (
        <SourcesCard
          sources={unmatched}
          title="Otras fuentes relacionadas"
          caption="Fuentes recuperadas para el conjunto del texto que no se han asignado a una afirmación concreta."
        />
      )}
    </section>
  );
}
