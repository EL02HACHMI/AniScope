# Worth It Score

The Worth It Score is a 0 to 100 composite recommendation. It does not replace
source ratings or the seven review criteria. The detail page keeps those inputs
visible so the composite can be audited.

The hero's optional [AniWorth's take](EDITORIAL_TAKE.md) is editorial prose based
on cited reviews. Its text and citations never enter the score or verdict calculation.

## Active signals

| Signal | Weight | Current source |
| --- | ---: | --- |
| Adjusted quality | 40% | Bayesian public rating blended with the supported seven criterion review score |
| Rating confidence | 20% | 95% Wilson lower bound for the share of distribution votes at 7 out of 10 or higher |
| Audience consistency | 15% | Weighted spread of the public rating distribution |
| Episode retention | 15% | Completion and steepest relative episode drop when real viewing points exist |
| Personal fit | 10% | Browser local ratings with recent ratings weighted by `exp(-days / 180)` |

Unavailable signals stay `null`. They are not converted to zero. The composite
renormalizes over available weights and reports the original weight coverage.
`Watch` follows the composite score: 75 or above. Coverage and sample size no
longer veto the verdict; they qualify it. A `Watch` built on thin evidence says
so in its explanation and is flagged as provisional, while the visible coverage
keeps reporting how much of the model is active.

## Bayesian rating

The rating uses:

```text
BA = (v / (v + m)) × R + (m / (v + m)) × C
```

`R` is the source rating, `v` is the source vote count, `m` defaults to 100 and
`C` must be a real catalogue wide mean. Configure the source snapshot with:

```text
WORTH_GLOBAL_MEAN=
WORTH_GLOBAL_MEAN_SAMPLE_SIZE=
WORTH_TRUST_THRESHOLD=100
```

AniWorth deliberately leaves Bayesian adjustment inactive when no documented
catalogue mean is configured. It never substitutes a guessed prior.

## Retention contract

Retention accepts positive viewer counts keyed by episode. At least three
points are required. The score is 60% completion and 40% resilience against
the steepest relative drop. The response also exposes the final transition
drop so a finale cliff remains visible.

No provider currently supplies AniWorth with episode viewing progress. The UI
therefore marks this signal unavailable until real, consented first party
events exist.

## Personalization and recommendations

Personal fit runs only in the browser from the local anime passport. At least
three ratings that share a genre with the current anime are required. The
current anime is excluded from its own fit score.

Collaborative filtering is not active. Jaccard fan overlap should be the first
implementation after AniWorth has a sufficiently large consented user set.
Matrix factorization belongs after the interaction matrix is dense enough to
evaluate offline without manufacturing recommendations.

## Time respect layer

The detail page also exposes decision signals that do not alter the composite
unless their underlying data exists:

- Total investment uses only catalogue episode count and duration. The feature
  film comparison uses a disclosed 120 minute benchmark.
- Time to hook badges require the same phrase pattern in at least three unique,
  usable and spoiler safe reviews. Tied or ambiguous samples stay unverified.
- Pacing is the existing review grounded pacing criterion. It is never presented
  as a filler count.
- Ending indicators require at least three spoiler safe reviews to support a
  satisfying ending, cliffhanger or original ending signal.
- Rating maturity can identify an early window or an older large sample, but it
  does not claim hype decay or historical stability without dated snapshots.
- Filler uses per-episode filler and recap flags from a maintained episode
  source when that source responds. When it does not, the card states that the
  episode guide is pending rather than claiming zero filler.
- An unrecognised hook appears as the sourced pacing signal instead of an
  unsupported "instant hook" claim. The card never invents an opening verdict.

Polarization comes from the real score distribution. The index normalizes its
weighted standard deviation, while the Highly divided label additionally needs
at least 18% of votes in both the high and low tails.
