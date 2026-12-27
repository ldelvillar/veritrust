# VeriTrust

VeriTrust checks medical text, web pages and documents for misinformation by grounding each medical claim in the biomedical literature and reporting a verdict with its evidence.

## Analysis lifecycle

**Analysis**:
One submission of medical content (text, URL or file) by a user, together with its outcome.
_Avoid_: job, check, request, news item

**Analysis lifecycle**:
The sequence of statuses an Analysis moves through: it starts **pending**, ends **done** or **failed**, and returns to **pending** only through a Retry or a Reanalyze.
_Avoid_: workflow, state machine

**Pending**:
The status of an Analysis whose outcome is not known yet; the content is being prepared or is moving through the pipeline.
_Avoid_: running, in progress, queued

**Done**:
The status of an Analysis that produced a verdict with its report.
_Avoid_: completed, finished, succeeded

**Failed**:
The status of an Analysis that ended without a verdict, carrying the reason as an error code; finding no medical claims, or an Evidence outage, is a failure.
_Avoid_: error, crashed

**Stage**:
The step of the pipeline a pending Analysis is currently in: preparing, extractor, translator, investigator or health expert.
_Avoid_: step, phase

**Run**:
One pass of the pipeline over a pending Analysis, from preparing its content to its verdict or failure; Retry and Reanalyze each start a new Run.
_Avoid_: attempt, execution, job

**Retry**:
Returning a failed Analysis to pending to run it again on the same content.
_Avoid_: rerun, resubmit

**Reanalyze**:
Returning a done Analysis to pending to run it again on the same content, discarding its previous verdict.
_Avoid_: rerun, refresh, retry

**Orphaned analysis**:
A pending Analysis that has outlived the time limit with no work queued or running for it, and is therefore failed.
_Avoid_: stale, stuck, zombie

**Origin**:
Where an Analysis was submitted from: the web app or an MCP client.
_Avoid_: channel, source (a source is a piece of literature)

## Verdict

**Claim**:
One medical assertion taken from an Analysis's content; the unit the literature is searched and judged for.
_Avoid_: statement, assertion

**Source**:
A piece of biomedical literature retrieved for an Analysis.
_Avoid_: hit, article, reference

**Literature source**:
A database the literature is searched in: Europe PMC, PubMed, openFDA or CIMA.
_Avoid_: source (a Source is a piece of literature), provider, index

**Evidence**:
The Sources found for a Claim, each with its Stance.
_Avoid_: hits, results

**Stance**:
Whether a Source supports a Claim, contradicts it, or does not settle it; a study of only animals or laboratory samples never settles a Claim about people.
_Avoid_: position, polarity

**Verdict**:
The conclusion on a Claim (true, false or uncertain) or on a whole Analysis (true, false, partly false or uncertain), decided only from the Stances of the Sources its report shows, and never by the language model. An Analysis's Verdict follows from its Claims' Verdicts.
_Avoid_: label, bucket, prediction

**Partly false**:
The Verdict of an Analysis whose Claims include at least one false and at least one true Claim; a true Claim never offsets a false one.
_Avoid_: misleading, half true, mixed content

**Confidence**:
How strongly the Stances back the Verdict, from 0 to 1, reduced when Evidence coverage is low.
_Avoid_: certainty, probability

**Credibility**:
How likely the content is to be true, from 0 to 100, following from the Verdict and its Confidence; an uncertain or partly false Verdict has none.
_Avoid_: truth score, trust score

**Evidence coverage**:
The share of an Analysis's Claims that the literature was judged to speak to; a Claim the judge could not rule on does not count.
_Avoid_: coverage ratio, recall

**Evidence outage**:
A Run in which our services failed to check a searched Claim, because all its Literature sources failed or the judge could not be reached; the Run fails rather than calling the Claim uncertain.
_Avoid_: sentinel, blackout

## History

**History**:
A user's Analyses, newest first, which they search, filter, sort and export.
_Avoid_: log, archive

**Content type**:
What was submitted for an Analysis: pasted text, a URL or a file.
_Avoid_: source type (a source is literature), input kind

**History query**:
The search text, the filters (Content type, Verdict, status, date range, Pinned) and the sort order that pick and order Analyses from the History.
_Avoid_: filter state, params

**Pinned**:
An Analysis the user keeps at the top of the menu, apart from the recent ones; every Plan can pin and filter its History by it.
_Avoid_: favourite, starred, bookmarked

**Facet**:
For one filter, how many Analyses each of its values would find, keeping every other filter of the History query.
_Avoid_: stats, totals

**Export**:
The done Analyses a History query finds, with their Verdicts, as a file to download.
_Avoid_: dump, download

## Plans

**Plan**:
What a user is entitled to: Free or Pro.
_Avoid_: tier, level, package

**Subscription**:
The paid Stripe agreement that makes a user Pro while it is active or past due.
_Avoid_: membership, license

**Allowance**:
How many done Runs a Plan allows per calendar month, Madrid time.
_Avoid_: quota, credits

**Usage**:
The done Runs and successful evidence searches counted against the Allowance this month; deleting an Analysis never gives its Usage back.
_Avoid_: consumption, spend

**History window**:
How far back a Plan sees its History: 30 days for Free, everything for Pro. Analyses outside it are hidden, never deleted.
_Avoid_: retention
