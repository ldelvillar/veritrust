# Pipeline experiment log

A log of what has been tried, negative results included, so dead ends are not repeated.
This README summarises the current state; the dated entries, one file per month, keep
the reasoning. A new entry goes at the end of the current month's file and, if it
changes the state, is reflected here. Entries are written in English from October 2026;
earlier months stay in Spanish. Label strings the harness prints and stores (`verdadera`,
`falsa`, `incierta`, `parcialmente falsa`, «sin afirmaciones», «juez caído») are kept
as-is.

Since August 2026 the clean measure is the gold set `data/gold_es.jsonl` via
`evaluation/evaluate_pipeline.py --partition gold`. HealthVer, the public dataset of that
month, was removed in December 2026 (see «HealthVer removed» in
[2026-12.md](2026-12.md)), and **the BERT classifier is no longer part of the pipeline**
(see «Retirada del clasificador BERT» in [2026-08.md](2026-08.md)). Since 2026-10-12 the
harness lives in `evaluation/`; earlier entries cite `ml/`, its path at the time.

## How to measure

Each checkpoint row stores in `evidence` the raw results of every search.
`--replay-evidence <ckpt>` serves those searches from the recording, failed ones
included. A query the LLM paraphrased replays the sample's most similar recorded
query in the same source when they share at least half their words
(`REPLAY_MIN_QUERY_OVERLAP`); only a query with no such match goes live:

```bash
uv run --directory backend --extra evaluation python -m evaluation.evaluate_pipeline --partition gold --limit 100 --checkpoint results/base.jsonl
uv run --directory backend --extra evaluation python -m evaluation.evaluate_pipeline --partition gold --limit 100 --checkpoint results/variante.jsonl --replay-evidence results/base.jsonl
```

- **Changes to the judge or the verdict rule**: even at temperature 0 the extractor
  rewrites queries slightly between runs (only 45% repeated exactly on #144), which the
  similarity match absorbs: 94% of that run's searches replay with it.
- **Changes to the extractor or translator**: a query that changed a lot goes live, but
  one that kept half its words still replays the old query's Evidence, so to measure
  what a query change retrieves, run both arms without `--replay-evidence`. The report
  line `Evidencia : N/M búsquedas reproducidas` says how many were replayed; if few
  were, the comparison is not paired on Evidence.
- **Long texts do not repeat**: on articles the extractor on Mistral returns different
  Claims at temperature 0, so a rerun of the same config replays only about a third of
  the searches (2026-11-06, extractor v6, in [2026-11.md](2026-11.md)). Pin the Claims
  too, with `--replay-claims`.
- **It does not pin the judge**: with the Evidence frozen, the variation left between
  runs is the LLM's own, which is part of what is being measured. On articles it changes 6
  of 23 Verdicts across three runs (2026-12-28 in [2026-12.md](2026-12.md)), so one run per
  version cannot show a small gain there.

Checkpoints from before 2026-09-22 store no raw Evidence and cannot serve as a baseline.

Each row also stores in `claims` what the extractor and translator gave each Claim (text,
excerpt, translation, query and drug). `--replay-claims <ckpt>` starts every recorded
sample at the investigator with those Claims, so the queries are the recorded ones and
`--replay-evidence` finds them all:

```bash
uv run --directory backend --extra evaluation python -m evaluation.evaluate_pipeline --data <articles JSONL> --limit 46 --checkpoint results/articles_base.jsonl
uv run --directory backend --extra evaluation python -m evaluation.evaluate_pipeline --data <articles JSONL> --limit 46 --checkpoint results/articles_variant.jsonl --replay-claims results/articles_base.jsonl --replay-evidence results/articles_base.jsonl
```

- Use it for changes to the search (without `--replay-evidence`), the judge or the verdict
  rule. It cannot measure the extractor or the translator: compare several fresh runs of
  each version instead.
- It refuses a recording made with another provider, or another model or prompt version of
  the extractor or translator. Only the version is compared, so bump it when a prompt's
  text changes. A change to the extractor's answer schema has no version and is not caught.
- The report line `Afirmaciones : N/M muestras` says how many samples replayed their
  Claims; the rest, missing from the recording, were extracted live. `duration_seconds`
  leaves out the claims step on a replayed sample.
- Checkpoints from before 2026-12-28 store no `claims` and have to be recorded again.

A `--data` set labels each `claim` with `0` (true), `1` (false) or a Verdict's own name:
`verdadera`, `incierta`, `parcialmente falsa` or `falsa`. Any other label stops the run
before its first call. With more than true and false:

- The report adds a table of expected against obtained labels and the count of exact ones.
- Accuracy, precision and recall ask whether a text with something false (`falsa` or
  `parcialmente falsa`) was flagged as either, and coverage counts firm Verdicts. Texts
  labelled `incierta` stay out of these four, and a firm Verdict on one is listed as an error.
- `--limit` is split evenly between the labels present, so to take a whole uneven set, pass
  its largest label's count times the number of labels.

To compare **only the judge**, `evaluation.evaluate_judge` re-judges the Claims and
candidate Sources of a pipeline checkpoint, without extractor or translator: it only
loads the judge model. It takes the single-Claim samples labelled true or false (with several Claims, the row
does not say which searches belong to which) and picks provider and model from the environment,
like the pipeline:

```bash
OLLAMA_JUDGE_MODEL=gemma4:12b uv run --directory backend --extra evaluation python -m evaluation.evaluate_judge --cases results/base.jsonl --checkpoint results/judge_gemma4.jsonl
```

`--minutes N` stops starting new cases after that time; the run resumes later.

To compare judge prompts or models in Langfuse, add `--langfuse-run <name>`. Each
labelled Claim is one item of the `judge-stances-by-claim-es` dataset and one judge call
with all its recorded candidates. Only the hand-labelled Sources are scored, always with
`data/judge_stances_es.jsonl`, and cases without a labelled Source stay out of the
experiment. `--cases` may hold only one recording of each sample and labelled Claim.
Upload the dataset first, and again whenever the labels change, which also calls for a
new run name. If the log says traces or scores
could not be sent to Langfuse, repeat the run under a new name, since a resume does not
send them again:

```bash
uv run --directory backend --extra evaluation python -m evaluation.upload_datasets judge-stances-by-claim-es
uv run --directory backend --extra evaluation python -m evaluation.evaluate_judge --cases results/base.jsonl --checkpoint results/judge_v8.jsonl --langfuse-run judge-v8
```

## Do not retry

- **Tuning the claim-only classifier** (another base model, more epochs, more margin
  tuning): four architectures converge at ~87–89%. The ceiling comes from the task
  (classifying truthfulness without Evidence learns style, not truth), not the
  architecture. Details in [2026-07-bert-pubhealth.md](2026-07-bert-pubhealth.md).
- **Folding `mixture` into `falsa`**, or any relabelling that contaminates a class.
- **Asking the extractor for a query of central concepts with synonyms** (v8): no accuracy
  gain, and side effects on `drug_term` and on which Claims are extracted; see 2026-12-25 in [2026-12.md](2026-12.md).
- **A new extractor field after `claims`**: Mistral nests it inside the `claims` array,
  failing the whole answer or dropping Claims. Put any new field before `claims`; see
  2026-12-02 in [2026-12.md](2026-12.md).
- **Judging an article only on the main Claims a call picks**: with a guard for serious
  health Claims it changes almost nothing; without it, it calls nearly as many uncertain
  articles `verdadera` as true ones. See 2026-12-28 in [2026-12.md](2026-12.md).
- **Retraining BERT on HealthVer and putting it back in the pipeline**: two independent
  paired tests (p = 0.0127 and p = 0.0013) say it is redundant, and on its own it scores
  42.31% against 60.6% for a constant predictor. The ceiling is the task's, not the
  training's. Since 2026-09-01 the code is no longer in the tree: it would first have to
  be recovered from `a95e318`, which is friction in the right direction.
- **Asking the judge for more than its Stance** (a quote, a finding for display): its
  answer decides the Verdict and changes with it (fewer false Claims caught, three
  called true), and the extra text was no more faithful. Display text comes from a
  separate call after the Verdict; see 2026-12-03 in [2026-12.md](2026-12.md).
- **Asking a model to copy a quote word for word**: only 61% of its copies matched the
  abstract, and a copied span can be clipped into the opposite claim. Number the
  sentences and ask for the number; see 2026-12-03 in [2026-12.md](2026-12.md).
- **Removing the translator**: it did not only feed the classifier. `investigator.py`
  stops retrieval if `translated_statements` is empty; without the translator there is
  no Evidence and without Evidence there is no Verdict.
- **Treating absence of Evidence as falsehood**: it scores well on a set full of
  well-known hoaxes and produces "fever is false". Any rule that rewards the
  literature's silence is measuring PubMed's coverage, not truthfulness.
- **Pushing the judge towards `contradicts` by prompt**: v4 achieved it and the split was
  4 right and 4 wrong (p = 0.42). On a Claim the literature does not address, more
  decisiveness is more chance, not more signal. See the 2026-09-01 section in
  [2026-09.md](2026-09.md).
- **Judging one Source per call**: with `llama3.2` it is more decisive, but calls more
  false Claims `verdadera` (25 against 22 of 95 on the same Evidence) and costs one call
  per Source. See the 2026-09-30 section in [2026-09.md](2026-09.md).
- **Asking again whether each Source against a Claim really refutes it**: a second call
  after the judge, able only to turn `falsa` into `incierta`, loses 5–6 of the 37 false
  texts caught on gold and fixes 2 of 8 articles. With v8, v8b and v8c, the fourth try at
  loose matching by prompt; see 2026-12-28 in [2026-12.md](2026-12.md).
- **`llama3` (8B) as judge**: more decisive in the same wrong direction; 30 of 33 firm
  false Claims come out `verdadera`. A bigger model from the same family is not the way
  out.
- **Reasoning fields before `stances`**: `claim_analysis` sinks `contradicts` on false
  Claims from 85 to 51 and breaks verdadera→falsa = 0. Stating the thesis in the positive
  primes topical matching. With `mistral-small`, the judge labels better without a
  preamble.
- **Growing the gold set with more hand-written hoaxes**: ~15 of every 100 fall into the
  coverage blind spot and would only repeat the same ceiling with slightly narrower
  error bars (SE 4.7 → 3.3 when doubling n). If more rows are written, make them a
  **held-out** set: extractor v4, judge v3 and translator v3 were tuned looking at this
  set, so the 71 is partly in-sample.
- **Requiring two contradicting Sources before a Claim is false**: on gold every false
  Verdict resting on one `contradicts` was right, and recall on false falls from 36 to 22
  of 50. A count cannot separate a loose Source from a sound one. See 2026-11-06 in
  [2026-11.md](2026-11.md).
- **A fact-check source (Google Fact Check Tools) for retrieval**: on real wellness pages
  it states the exact point of 3 of 143 Claims; fact-checks rate overstated versions of
  what pages claim, so a semantic index over them would not help. See 2026-11-11 in
  [2026-11.md](2026-11.md).

## Next steps

Reordered after the v6 and v7 runs of 2026-09-01, which exhausted the judge as a lever
through prompting and through scaffolding:

1. **Retrieval coverage for popular-science hoaxes** — the largest bucket and the only
   one left with a clear mechanism: ~15/100 Claims with no Stance at all because PubMed
   and Europe PMC do not index refutations of popular beliefs (carrots and myopia, wet
   hair and colds, 10% of the brain). It needs a source that does cover them — Cochrane
   plain language summaries, MedlinePlus, NHS Health A–Z — not a prompt. It is
   architecture work, not text work. MedlinePlus is ruled out: 2 of 11 such Claims
   get an on-point page, none of the false ones (2026-11-11 in [2026-11.md](2026-11.md)).
   Fact-check sources are ruled out too: they match 3 of 143 Claims on real wellness
   pages, since they rate the overstatement and the pages hedge (same file).

   Risk to declare before picking a source: a _fact-checking_ API (Google Fact Check
   Tools, used in `ml/evaluation/evaluate_factcheck.py` until it was deleted) indexes
   exactly the **well-known** hoaxes the gold set is made of. Pointing one at the other
   inflates accuracy for a reason that does not transfer to new misinformation; it is
   the same kind of error as PubHealth's style separability. If that route is taken, the
   held-out set must exist before measuring it.

2. **Judge model capacity** — resolved in code: on false Claims, `llama3.2` gives
   1.3–1.7 `supports` per `contradicts` and `llama3` (8B) 6.0, and the 2026-10-01
   screening ([2026-10.md](2026-10.md)) gives 0.05 with `ministral-3:14b` on Ollama,
   which is now the default judge (`ollama_judge_model`). Deployment remains: it needs a
   16 GB GPU and a redone memory budget (see [docs/deploy/ops.md](../deploy/ops.md)).
3. **Held-out set of ~50 rows** — not for precision, but to measure how much of the 71
   transfers out of sample. Written once, stored, and looked at only once. A
   prerequisite for point 1 if the chosen source is a _fact-checking_ one.
4. **Judge polarity on refuting Sources** — on the production config, 4 of 5
   falsa→verdadera are Sources that refute the Claim marked `supports`, mostly on negated
   Claims, and «vaccines cause autism» comes out `verdadera` (2026-10-13 in
   [2026-10.md](2026-10.md)). Not a decisiveness prompt; measure a fix on a set built for
   it.
5. **Which Claims the extractor keeps from an article** — on 23 real articles it takes 13
   per article, so 17 exceed the 8-Claim cap and none can be `verdadera`, and 8 of 14
   news articles come out `parcialmente falsa` on study-specific Claims matched to
   off-point Sources (2026-11-06 in [2026-11.md](2026-11.md)). Measure on that set.
   A first try (extractor v6, keep the 8 central Claims) removed the cap but could not be
   told from noise: two runs of the same config differ on 5 of 23 article Verdicts.
   `--replay-claims` pins the Claims for changes after the extractor, but a change to the
   extractor itself still needs several runs per version.

## No longer levers

The decision band and threshold (flat sweep within noise at n=100), the judge prompt with
`mistral-small` (v4, p = 0.42; with `llama3.2` it is a lever, see 2026-09-25 in
[2026-09.md](2026-09.md)), the judge's generation order (v7, p = 0.052 against) and
growing the gold set with more hoaxes of the same kind.

## Known ceiling

With the current sources, ~15 of the gold set's 50 false Claims are not verifiable, so
the reachable maximum is around 85/100, not 100.

## Index

[2026-07-bert-pubhealth.md](2026-07-bert-pubhealth.md) — BERT classifier on PubHealth,
closed era:

- Improvement history: 3 classes, no lowercasing, the real learning rate → 87.9% firm
- 2026-07-14 Base-model bake-off — BioBERT won
- 2026-07-14 Renormalising fake_prob — partial improvement
- 2026-07-15 Blending fake_prob with the Evidence's Stance — neutral
- 2026-07-15 Sweep of the global verdict band — the current band is already optimal
- 2026-07-15 «Sin afirmaciones» is domain filtering, not an extractor failure
- 2026-07-15 Medical-only sampling — an honest baseline, and it is worse
- 2026-07-15 Diagnosis: BioBERT reads register, not content

[2026-08.md](2026-08.md):

- 2026-08-30 Dataset replaced: PubHealth → HealthVer
- 2026-08-31 Hand-written gold set
- 2026-08-30/31 Prompts: judge v3 (polarity) and extractor v4 (scope)
- 2026-08-31 BERT classifier removed — two paired tests
- 2026-08-31 Absence of Evidence is not proof of falsehood
- 2026-08-31 Diagnosis: the bottleneck is the judge, not retrieval
- 2026-08-31 Threshold at the neutral point — correct, but no longer buys anything
- 2026-08-31 The translator was correcting the misinformation — translator v3

[2026-09.md](2026-09.md):

- 2026-09-01 Judge v4: forcing the judge to commit — rejected
- 2026-09-01 Reasoning before labelling (`claim_analysis`) — rejected
- 2026-09-01 BERT code deleted
- 2026-09-22 Recorded Evidence for paired comparisons
- 2026-09-25 Judge v5 and translator v4: prompt-injection markers — adopted
- 2026-09-30 Judge v6 with one field per Source; extractor and translator v5 — adopted

[2026-10.md](2026-10.md):

- 2026-10-01 Judge-only screening — Ministral 14B, local candidate
- 2026-10-12 Analysis Verdict from Claim Verdicts: `parcialmente falsa` — adopted
- 2026-10-13 Full pipeline on Mistral pay-as-you-go, the production config — 70/100, flat
- 2026-10-14 Explainer v6: grounded in the abstracts — adopted

[2026-11.md](2026-11.md):

- 2026-11-06 Multi-Claim articles: the Source cap, the 8-Claim cap and false Claims in sound articles
- 2026-11-06 Two contradicting Sources before a false Claim — rejected
- 2026-11-06 Extractor v6: the 8 central Claims of an article — not adopted
- 2026-11-11 Gold misses by cause, and MedlinePlus for hoaxes — MedlinePlus rejected
- 2026-11-11 Fact Check Tools on real articles — rejected

[2026-12.md](2026-12.md):

- 2026-12-02 Extractor v6: an Analysis title in the same answer — adopted, title first
- 2026-12-03 Judge v8 (quote, then finding, in the judge's answer) — rejected
- 2026-12-03 A separate quoting step for the shown Sources — superseded
- 2026-12-03 Quoting by numbered sentence (`source_quotes` v3) — adopted, its finding superseded by a translation
- 2026-12-11 Translating the quoted sentence (`source_quotes` v4, v5) — adopted
- 2026-12-22 HealthVer removed
- 2026-12-25 openFDA only for Claims that name a drug — adopted
- 2026-12-25 Extractor v8 (a query of central concepts) and Europe PMC term grouping — query rejected, grouping adopted
- 2026-12-26 Europe PMC: picking the best of 100 papers — adopted in its second version
- 2026-12-28 Judging an article on its main Claims — rejected
- 2026-12-28 Extractor wording for headlines and reported Claims — misses its bar by one, not adopted
- 2026-12-29 Verdicts under the new extractor wording — passes its bar on tuning articles, not adopted yet
- 2026-12-28 Article runs with recorded Claims and Evidence — Claims repeat, Verdicts still do not
- 2026-12-28 A second reading of the Sources against a Claim — rejected
