---
status: accepted
---

# A Claim our services failed to check fails the Run

ADR-0003 made a Claim uncertain when "its Sources or the judge fail", so an Analysis whose judge calls ran out of retries ended done as Dudoso. It used an Allowance unit, counted toward the Dudoso share, and nothing on it said the literature had never been consulted. The judge was the only agent that swallowed its provider's failures, and its parallel calls, up to 8 per Run, are the ones most likely to exceed Mistral's per-second limit. Now a Claim that one of our services failed to check fails the Run, so no unit is used and Retry stays available. That covers a judge call still failing after the client's retries and a searched Claim whose literature sources all failed. The Run fails with CONNECTION when the literature or Mistral could not be reached, or Mistral kept answering 429 or 5xx, which now holds for every agent; a development provider's own errors fail it as INTERNAL. A Dudoso now always comes from the literature, never from our outage.

A judge answer that does not give one Stance per Source still leaves its Claim uncertain, since it is the model's answer rather than an outage. That Claim no longer counts toward Evidence coverage, because what the literature says of it is unknown. Claims left out by the cap of 8 or without a usable query stay uncertain as ADR-0003 says. This amends ADR-0003's rule for failures.

The one exception is quoting the shown Sources (2026-12-03), which runs after the Stances are settled and only adds text to the report: a provider (Mistral, Groq or Ollama) that is unreachable, slow or overloaded there leaves those Sources without a quote, and the Run goes on; a request the provider rejects is our bug and still fails it. Failing it would charge a Retry for words the Verdict never reads.

Since 2027-01-02 the full pipeline does not act on an unusable answer about whom a study was done on when its Claim has no Source among the 12 the report shows. Such a Claim is uncertain either way, so the question is only asked where it bears on a shown Claim, and the judge's answer alone decides whether a hidden one counts toward Evidence coverage. In that rare case the Confidence reads slightly higher than before. The MCP Evidence search, which returns every Source, still checks them all.

## Considered Options

- **Keep the Verdict and record the failures on the row**: rejected. The user still gets a Dudoso and is charged for it, and the Dudoso share still mixes outages with thin literature.
- **Fail the Run only when every Claim failed**: rejected. A burst of judge calls against the rate limit usually fails some of them, which would still end as a silent Dudoso.
- **Also fail on an unusable judge answer**: rejected. The judge already asks again with half the Sources, and a text whose Claim reliably trips the model would never get a Verdict.

## Consequences

- The MCP Evidence search has no Verdict, so it still returns a Claim whose sources all failed, marked as such. A judge provider failure fails that search too, without using a unit.
- The evaluation harness leaves out a sample whose Run fails this way and retries it on resume, as with any failed sample. A row whose judge answer was unusable now scores like any other, since production shows its Claim as uncertain.
