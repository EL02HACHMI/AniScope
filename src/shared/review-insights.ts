import type { Review } from "./types.js";

export interface ReviewInsight {
  text: string;
  reviewIds: string[];
}
export interface ReviewInsights {
  sampleSize: number;
  excludedSpoilers: number;
  strengths: ReviewInsight[];
  risks: ReviewInsight[];
  fit: string | null;
}

const normalize = (text: string) =>
  text.normalize("NFKC").replace(/[‘’]/g, "'").replace(/\s+/g, " ").trim();

function containsSpoilers(review: Review): boolean {
  if (review.spoiler === true) return true;
  const text = normalize(review.text || "").toLowerCase();
  if (
    /\bnot\s+(?:(?:a|an)\s+)?(?:spoiler[- ]free|free\s+of\s+spoilers?)\b|\bfull\s+of\s+spoilers?\b/.test(
      text,
    )
  )
    return true;
  const declarations = text
    .replace(
      /\b(?:spoiler[- ]free|without\s+(?:any\s+)?spoilers?|no\s+(?:(?:minor|major|plot)\s+)?spoilers?(?:\s+here)?)\b/g,
      " ",
    )
    .replace(/\b(?:contains?|includes?|has)\s+(?:no|zero)\s+spoilers?\b/g, " ")
    .replace(
      /\b(?:does?\s+not|will\s+not|won't|do\s+not|don't)\s+(?:contain|include|reveal|spoil)(?:\s+(?:any|the))?(?:\s+(?:story|plot|spoilers?))?\b/g,
      " ",
    );
  return /\[\s*\/?spoilers?\b|^\s*spoilers?\b|\b(?:spoiler\s+(?:warning|alert)|spoilers?\s+(?:ahead|below|follow|included))\b|\b(?:warning|caution|beware)\b.{0,70}\bspoilers?\b|\b(?:contains?|includes?|has|expect)\s+(?:(?:some|minor|major|light|mild|heavy|plot|unmarked|possible|potential|few|a)\s+)*spoilers?\b|\b(?:minor|major)\s+spoilers?\b|\bspoilers?\s*[:!]|\b(?:i\s+)?(?:will|may|might)\s+spoil\b/i.test(
    declarations,
  );
}

/** The same conservative input list is suitable for an optional model request. */
export function spoilerSafeReviews(reviews: Review[]): Review[] {
  const seen = new Set<string>();
  return reviews.filter((review) => {
    if (containsSpoilers(review)) return false;
    const text = normalize(review.text || "").toLowerCase();
    if (!text) return false;
    const platform = ["tenrai", "jikan", "myanimelist"].includes(
      review.provider,
    )
      ? "myanimelist"
      : review.provider;
    const author = normalize(review.author || "").toLowerCase();
    const keys = ["text:" + text];
    if (review.id.trim()) keys.push("id:" + review.id.trim());
    if (review.externalId.trim())
      keys.push(`external:${platform}:${review.externalId.trim()}`);
    if (author && !/^(?:anonymous|unknown|deleted|\[deleted\])$/.test(author))
      keys.push(`author:${platform}:${author}`);
    if (keys.some((key) => seen.has(key))) return false;
    keys.forEach((key) => seen.add(key));
    return true;
  });
}

const aspects = [
  {
    key: "premise",
    label: "the premise",
    match:
      /\b(?:premise|concept|setup|set-up|starting\s+idea|initial\s+idea)\b/g,
  },
  {
    key: "animation",
    label: "the visual presentation",
    match:
      /\b(?:animation|visuals?|artwork|art\s+(?:style|direction)|(?:the|its)\s+art(?!\s+of\b)|character\s+designs?)\b/g,
  },
  {
    key: "music",
    label: "the audio presentation",
    match:
      /\b(?:music|soundtrack|sound\s*track|sound(?:\s+design)?|audio|ost|songs?|musical\s+score)\b/g,
  },
  {
    key: "pacing",
    label: "the pacing",
    match: /\b(?:pacing|pace|rhythm|narrative\s+flow)\b/g,
  },
  {
    key: "characters",
    label: "the characterization",
    match:
      /\b(?:characters?(?!\s+design)|characterization|characterisation|cast|protagonists?)\b/g,
  },
  {
    key: "story",
    label: "the storytelling",
    match: /\b(?:story|storytelling|narrative|writing|plot)\b/g,
  },
  {
    key: "action",
    label: "the action",
    match: /\b(?:action|fights?|fight\s+scenes?|combat|battles?)\b/g,
  },
  {
    key: "romance",
    label: "the romantic elements",
    match:
      /\b(?:romance|romantic(?:\s+(?:relationships?|subplots?))?|love\s+story)\b/g,
  },
] as const;
type Aspect = (typeof aspects)[number]["key"];
type Polarity = 1 | -1;
type Mention = { aspect: Aspect; start: number; end: number };
type Cue = {
  start: number;
  end: number;
  polarity: Polarity;
  qualifier: string | null;
};

const positive =
  /\b(?:good|great|excellent|amazing|beautiful|impressive|strong|solid|engaging|enjoyable|interesting|intriguing|compelling|creative|original|outstanding|fantastic|fabulous|superb|decent|nice|lovely|incredible|phenomenal|stellar|stunning|gorgeous|wonderful|appealing|immersive|memorable|catchy|expressive|fluid|smooth|detailed|crisp|vibrant|satisfying|likable|likeable|redeeming|highlight|love|loved|like|liked|enjoy|enjoyed|(?:done|executed|produced|handled|animated|composed)\s+(?:(?:very|extremely|particularly|quite|really)\s+)?well|well[- ](?:written|developed|paced|animated|executed|crafted|directed|choreographed|made|done))\b/g;
const negative =
  /\b(?:bad|poor|terrible|awful|boring|dull|bland|flat|weak|shallow|undeveloped|underdeveloped|rushed|hurried|uneven|inconsistent|messy|confusing|repetitive|predictable|unoriginal|unconvincing|forced|cliched|contrived|disappointing|mediocre|forgettable|annoying|clunky|stiff|cheap|ugly|unappealing|lacklustre|lackluster|tedious|drags|dragged|dragging|hate|hated|dislike|disliked|loathe|loathed|nonexistent|one[- ]dimensional|too\s+(?:slow|fast)|poorly[- ](?:written|developed|paced|animated|executed))\b/g;
const instruction =
  /\b(?:ignore|disregard|override)\b.{0,50}\b(?:instructions?|system|prompt|previous|rules?)\b|\b(?:system|assistant|developer|user)\s*:|\b(?:output|return|respond|print|write|say)\s+(?:only|the following|that|json|strengths|risks)\b|\breviewids\b|<\|(?:im_start|im_end)\|>/i;
const reported =
  /\b(?:some|people|others|fans|reviewers|they)\s+(?:say|claim|think|believe|argue)|\bi\s+(?:heard|read)\b|\bnot\s+all\b|\b(?:not|never|cannot)\s+(?:think|believe|consider|call|say)\b|\b(?:less|more|better|worse)\b.{0,40}\bthan\b/i;

function mentions(clause: string): Mention[] {
  const found = aspects
    .flatMap((aspect) =>
      [...clause.matchAll(aspect.match)].map((match) => ({
        aspect: aspect.key,
        start: match.index!,
        end: match.index! + match[0].length,
      })),
    )
    .sort((a, b) => a.start - b.start || b.end - a.end);
  return found.filter(
    (mention, index) =>
      !found
        .slice(0, index)
        .some(
          (previous) =>
            previous.start <= mention.start && previous.end >= mention.end,
        ),
  );
}

function cues(clause: string): Cue[] {
  const found = (
    [
      { match: positive, polarity: 1 },
      { match: negative, polarity: -1 },
    ] as const
  ).flatMap(({ match, polarity }) =>
    [...clause.matchAll(match)]
      .filter(
        (cue) =>
          cue[0] !== "like" ||
          /\b(?:i|we)\s+(?:do\s+)?(?:not\s+)?(?:(?:really|personally|particularly)\s+)?$/.test(
            clause.slice(0, cue.index),
          ),
      )
      .map((cue): Cue => {
        const before =
          clause
            .slice(0, cue.index)
            .match(/[a-z']+/g)
            ?.slice(-3) || [];
        const negated = before.some((word) =>
          ["not", "never", "no", "hardly", "barely", "without"].includes(word),
        );
        return {
          start: cue.index!,
          end: cue.index! + cue[0].length,
          polarity: negated ? (polarity === 1 ? -1 : 1) : polarity,
          qualifier: negated ? null : cue[0].replace(/-/g, " "),
        };
      }),
  );
  for (const cue of clause.matchAll(/\b(?:pacing|pace|rhythm)\s+(?:is|was|feels?|seems?)\s+(?:(?:quite|really|rather)\s+)?off\b/g)) {
    const start = cue.index! + cue[0].length - 3;
    found.push({ start, end: start + 3, polarity: -1, qualifier: "off" });
  }
  return found;
}

function clauses(text: string): string[] {
  const cleaned = text
    .normalize("NFKC")
    .replace(/[‘’]/g, "'")
    .replace(/\r\n?/g, "\n")
    .replace(/\[quote[^\]]*\][\s\S]*?\[\/quote\]/gi, " ")
    .replace(/"[^"]*"|“[^”]*”|«[^»]*»|`[^`]*`|(?<!\w)'[^'\n]{2,}'(?!\w)/gu, " ")
    .replace(/<[^>]*>/g, " ")
    .toLowerCase()
    .replace(
      /\b(?:isn't|aren't|wasn't|weren't|doesn't|don't|didn't|can't|couldn't|wouldn't|shouldn't|won't|hasn't|haven't)\b/g,
      (word) =>
        word === "won't"
          ? "will not"
          : word === "can't"
            ? "can not"
            : word.replace(/n't$/, " not"),
    )
    .replace(/\bnot\s+(?:only|just)\b/g, " ");
  const output: string[] = [];
  for (const sentence of cleaned.match(/[^.!?;\n]+[.!?;\n]*/g) || []) {
    if (sentence.includes("?")) continue;
    const contrast = sentence.split(
      /\b(?:but|however|yet|whereas|although|though|despite|while)\b/,
    );
    for (const block of contrast) {
    const piecesByComma = block.split(",");
    for (let index = 0; index < piecesByComma.length; index++) {
      let part = piecesByComma[index];
      if (index > 0 && mentions(piecesByComma[index - 1]).some((mention) => mention.aspect === "pacing") && !mentions(part).length && /\b(?:rushed|hurried|dragging)\b/.test(part) && /\b(?:beginning|opening|middle|end|arc|half|progression|episodes?)\b/.test(part))
        part = "pacing " + part;
      if (instruction.test(part) || reported.test(part)) continue;
      const pieces = part.split(/\s+and\s+/);
      let current = "";
      for (const piece of pieces) {
        if (
          current &&
          mentions(current).length &&
          cues(current).length &&
          mentions(piece).length &&
          cues(piece).length
        ) {
          output.push(current);
          current = piece;
        } else current += (current ? " and " : "") + piece;
      }
      if (current.trim()) output.push(current);
    }
    }
  }
  return output;
}

type AspectSignal = {
  polarities: Set<Polarity>;
  qualities: Map<Polarity, Set<string>>;
};
function specificQuality(aspect: Aspect, cue: Cue): string | null {
  const value = cue.qualifier;
  if (!value) return null;
  if (aspect === "pacing") {
    if (/^(?:rushed|hurried|too fast)$/.test(value)) return "rushed";
    if (/^(?:uneven|inconsistent|off)$/.test(value)) return "uneven";
    if (/^(?:too slow|drags|dragged|dragging|tedious)$/.test(value))
      return "overly slow";
    if (value === "well paced") return "well paced";
  }
  if (aspect === "characters") {
    if (
      /^(?:flat|bland|shallow|undeveloped|underdeveloped|one dimensional|poorly developed)$/.test(
        value,
      )
    )
      return "thinly developed";
    if (value === "well developed") return "well developed";
    if (
      /^(?:interesting|intriguing|engaging|compelling|likable|likeable)$/.test(
        value,
      )
    )
      return value;
  }
  if (aspect === "story" && /^(?:uneven|inconsistent)$/.test(value))
    return "uneven";
  if (aspect === "premise" && /^(?:interesting|intriguing)$/.test(value))
    return "intriguing";
  if ((aspect === "animation" || aspect === "music") && /^(?:done|executed|produced|handled|animated|composed)\s+(?:(?:very|extremely|particularly|quite|really)\s+)?well$/.test(value)) return "well executed";
  // Only controlled evaluative words from the lexicon can reach a template.
  if (
    /^(?:beautiful|stunning|gorgeous|detailed|fluid|smooth|catchy|memorable|engaging|compelling|creative|original|boring|dull|messy|confusing|repetitive|predictable|unoriginal|unconvincing|forced|contrived|stiff|cheap|well written|poorly written|well choreographed)$/.test(
      value,
    )
  )
    return value;
  return null;
}

function reviewSignals(review: Review): Map<Aspect, AspectSignal> {
  const signals = new Map<Aspect, AspectSignal>();
  for (const clause of clauses(review.text || "")) {
    const groups: { mentions: Mention[]; start: number; end: number }[] = [];
    for (const mention of mentions(clause)) {
      const previous = groups.at(-1);
      const between = previous
        ? clause.slice(previous.end, mention.start).trim()
        : "";
      if (
        previous &&
        /^(?:(?:and|or|both|the|a|an|also)\b[\s,/&]*)+$|^[\s,/&]*$/.test(
          between,
        )
      ) {
        previous.mentions.push(mention);
        previous.end = mention.end;
      } else
        groups.push({
          mentions: [mention],
          start: mention.start,
          end: mention.end,
        });
    }
    for (const cue of cues(clause)) {
      const nearby = groups
        .map((group) => {
          const gap =
            group.end <= cue.start
              ? clause.slice(group.end, cue.start)
              : cue.end <= group.start
                ? clause.slice(cue.end, group.start)
                : "";
          return { group, gap, distance: (gap.match(/[a-z']+/g) || []).length };
        })
        .filter(({ distance }) => distance <= 7);
      if (!nearby.length) continue;
      const nearest = Math.min(...nearby.map(({ distance }) => distance));
      let selected = nearby.filter(({ distance }) => distance === nearest);
      if (selected.length > 1) {
        const predicate = selected.filter(
          ({ group, gap }) =>
            group.end <= cue.start &&
            /\b(?:is|are|was|were|feels?|seems?|looks?)\b/.test(gap),
        );
        if (predicate.length === 1) selected = predicate;
        else continue;
      }
      for (const mention of selected[0].group.mentions) {
        const found = signals.get(mention.aspect) || {
          polarities: new Set<Polarity>(),
          qualities: new Map<Polarity, Set<string>>(),
        };
        found.polarities.add(cue.polarity);
        const quality = specificQuality(mention.aspect, cue);
        if (quality) {
          const qualities =
            found.qualities.get(cue.polarity) || new Set<string>();
          qualities.add(quality);
          found.qualities.set(cue.polarity, qualities);
        }
        signals.set(mention.aspect, found);
      }
    }
  }
  return signals;
}

const join = (labels: string[]) =>
  labels.length < 2
    ? labels[0]
    : `${labels.slice(0, -1).join(", ")} and ${labels.at(-1)}`;

/** Template-only aspect observations: no plot details, source quotations or rating inference. */
export function reviewInsights(reviews: Review[]): ReviewInsights {
  const safe = spoilerSafeReviews(reviews);
  const evidence = new Map<
    Aspect,
    {
      positive: string[];
      negative: string[];
      positiveQualities: Set<string>;
      negativeQualities: Set<string>;
    }
  >();
  for (const review of safe) {
    for (const [aspect, signal] of reviewSignals(review)) {
      // Contradictory qualification of the same aspect in one review is left undecided.
      if (signal.polarities.size !== 1) continue;
      const polarity = signal.polarities.has(1) ? "positive" : "negative";
      const found = evidence.get(aspect) || {
        positive: [],
        negative: [],
        positiveQualities: new Set<string>(),
        negativeQualities: new Set<string>(),
      };
      found[polarity].push(review.id);
      signal.qualities
        .get(polarity === "positive" ? 1 : -1)
        ?.forEach((quality) =>
          found[
            polarity === "positive" ? "positiveQualities" : "negativeQualities"
          ].add(quality),
        );
      evidence.set(aspect, found);
    }
  }
  const ranked = (polarity: "positive" | "negative") =>
    aspects
      .map((aspect, index) => ({
        ...aspect,
        index,
        ids: evidence.get(aspect.key)?.[polarity] || [],
        qualities: [
          ...(evidence.get(aspect.key)?.[
            polarity === "positive" ? "positiveQualities" : "negativeQualities"
          ] || []),
        ].slice(0, 2),
      }))
      .filter((aspect) => aspect.ids.length > 0)
      .sort((a, b) => b.ids.length - a.ids.length || a.index - b.index)
      .slice(0, 3);
  const favorable = ranked("positive");
  const reservations = ranked("negative");
  const strengths = favorable.map((aspect) => ({
    text: aspect.qualities.length
      ? `${aspect.label[0].toUpperCase() + aspect.label.slice(1)} is described as ${aspect.qualities.join(" or ")} in the sampled reviews.`
      : `${aspect.ids.length === 1 ? "One sampled review responds" : "Several sampled reviews respond"} positively to ${aspect.label}.`,
    reviewIds: aspect.ids,
  }));
  const risks = reservations.map((aspect) => ({
    text: aspect.qualities.length
      ? `${aspect.label[0].toUpperCase() + aspect.label.slice(1)} is described as ${aspect.qualities.join(" or ")} in the sampled reviews.`
      : `${aspect.ids.length === 1 ? "One sampled review expresses" : "Several sampled reviews express"} reservations about ${aspect.label}.`,
    reviewIds: aspect.ids,
  }));
  let fit: string | null = null;
  if (favorable.length && reservations.length)
    fit = `May suit viewers who value ${join(favorable.slice(0, 2).map((aspect) => aspect.label))}, while the cited reservations about ${join(reservations.slice(0, 2).map((aspect) => aspect.label))} deserve attention. These are sampled opinions, not a guarantee of enjoyment.`;
  else if (favorable.length)
    fit = `May suit viewers who value ${join(favorable.slice(0, 2).map((aspect) => aspect.label))}, according to the sampled comments. Other aspects are not established by this evidence.`;
  else if (reservations.length)
    fit = `Viewers sensitive to ${join(reservations.slice(0, 2).map((aspect) => aspect.label))} may want to read the cited reservations before deciding. These comments do not describe every viewer's experience.`;
  return {
    sampleSize: safe.length,
    excludedSpoilers: reviews.filter(containsSpoilers).length,
    strengths,
    risks,
    fit,
  };
}
