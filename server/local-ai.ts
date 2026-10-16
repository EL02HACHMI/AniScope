import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import type { FeatureExtractionPipeline } from "@huggingface/transformers";
import type { Analysis } from "./ai.js";
import type {
  AffinityRequest,
  AffinityResult,
} from "../src/shared/affinity.js";
import type { Anime, Review } from "../src/shared/types.js";
import { AppError } from "./lib.js";

export const LOCAL_AI_MODEL = "Xenova/paraphrase-multilingual-MiniLM-L12-v2";
export const LOCAL_AI_REVISION = "2c4055b12046f11709e9df2c122e59ffbdc2f900";
export const LOCAL_AI_CACHE = resolve(process.cwd(), ".local", "ai-models");
export const LOCAL_AI_METHOD = "semantic-extractive-v1";
type Language = "fr" | "en" | "ar";
type Candidate = { review: Review; text: string; vector?: number[] };
let extractor: Promise<FeatureExtractionPipeline> | undefined;
let queue: Promise<unknown> = Promise.resolve();
let waiting = 0;
const embeddings = new Map<string, { value: number[]; expires: number }>();
const hash = (input: unknown) =>
  createHash("sha256").update(JSON.stringify(input)).digest("hex");
const clamp = (value: number) => Math.max(0, Math.min(1, value));
const cosine = (a: number[], b: number[]) =>
  a.reduce((total, value, i) => total + value * b[i], 0);

export function localAIAvailable() {
  return existsSync(
    resolve(
      LOCAL_AI_CACHE,
      LOCAL_AI_MODEL,
      LOCAL_AI_REVISION,
      "onnx",
      "model_quantized.onnx",
    ),
  );
}

async function loadModel(download = false) {
  if (!extractor) {
    extractor = (async () => {
      const { pipeline } = await import("@huggingface/transformers");
      const instance = await pipeline("feature-extraction", LOCAL_AI_MODEL, {
        dtype: "q8",
        device: "cpu",
        revision: LOCAL_AI_REVISION,
        cache_dir: LOCAL_AI_CACHE,
        local_files_only: !download,
        session_options: {
          intraOpNumThreads: 2,
          interOpNumThreads: 1,
          executionMode: "sequential",
        },
      });
      return instance;
    })().catch((error: unknown) => {
      extractor = undefined;
      throw error;
    });
  }
  try {
    return await extractor;
  } catch {
    throw new AppError(
      503,
      "Modèle IA local indisponible. Exécutez npm run ai:prepare sur le serveur.",
      "AI_LOCAL_UNAVAILABLE",
    );
  }
}

async function encode(texts: string[], download = false): Promise<number[][]> {
  const values: number[][] = [];
  const missing: { index: number; text: string; key: string }[] = [];
  for (const [index, text] of texts.entries()) {
    const key = hash(text);
    const cached = embeddings.get(key);
    if (cached && cached.expires > Date.now()) values[index] = cached.value;
    else missing.push({ index, text, key });
  }
  if (!missing.length) return values;
  if (waiting >= 8)
    throw new AppError(
      429,
      "Budget ou concurrence IA atteint. Réessayez plus tard.",
      "AI_BUDGET",
    );
  waiting++;
  const operation = queue
    .catch(() => undefined)
    .then(async () => {
      const model = await loadModel(download);
      for (let offset = 0; offset < missing.length; offset += 8) {
        const batch = missing.slice(offset, offset + 8);
        const output = await model(
          batch.map((item) => item.text),
          { pooling: "mean", normalize: true },
        );
        const rows = output.tolist() as number[][];
        if (
          rows.length !== batch.length ||
          rows.some(
            (row) => row.length !== 384 || row.some((v) => !Number.isFinite(v)),
          )
        )
          throw new Error("Invalid local embedding dimensions");
        for (const [index, item] of batch.entries()) {
          values[item.index] = rows[index];
          if (embeddings.size >= 600)
            embeddings.delete(embeddings.keys().next().value!);
          embeddings.set(item.key, {
            value: rows[index],
            expires: Date.now() + 10 * 60 * 1000,
          });
        }
      }
      return values;
    });
  queue = operation;
  try {
    return await operation;
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new AppError(
      503,
      "Le calcul IA local a échoué. Réessayez plus tard.",
      "AI_LOCAL_UNAVAILABLE",
    );
  } finally {
    waiting--;
  }
}

export async function prepareLocalAI() {
  const started = Date.now();
  const vectors = await encode(
    [
      "An action anime with complex characters.",
      "Un anime d’action avec des personnages complexes.",
      "أنمي أكشن بشخصيات معقدة.",
    ],
    true,
  );
  return {
    model: LOCAL_AI_MODEL,
    revision: LOCAL_AI_REVISION,
    method: LOCAL_AI_METHOD,
    device: "cpu",
    dimensions: vectors[0].length,
    languages: ["en", "fr", "ar"],
    cosineEnglishFrench: cosine(vectors[0], vectors[1]),
    cosineEnglishArabic: cosine(vectors[0], vectors[2]),
    elapsedMs: Date.now() - started,
    checkedAt: new Date().toISOString(),
  };
}

function usableReviews(reviews: Review[]) {
  const sample = reviews
    .filter((r) => r.text && r.text.trim().length >= 30)
    .slice(0, 20);
  if (sample.length < 3)
    throw new AppError(
      422,
      `Échantillon insuffisant : ${sample.length}/3 avis exploitables. Un avis n’est pas une preuve de visionnage.`,
      "INSUFFICIENT_SAMPLE",
    );
  return sample;
}

function candidates(reviews: Review[]): Candidate[] {
  return reviews.flatMap((review) => {
    const normalized = review.text!.replace(/<[^>]*>/g, " ").replace(/\r/g, "");
    const parts = normalized
      .slice(0, 2400)
      .split(/(?<=[.!?。؟])\s+|\n+/u)
      .map((text) => text.replace(/\s+/g, " ").trim())
      .filter((text) => text.length >= 25)
      .slice(0, 3);
    if (!parts.length) parts.push(normalized.replace(/\s+/g, " ").trim());
    return parts.map((text) => ({ review, text: text.slice(0, 340) }));
  });
}

function excerpt(text: string) {
  const cut =
    text.length <= 120 ? text : text.slice(0, 119).replace(/\s+\S*$/, "") + "…";
  return `« ${cut} »`;
}

function centroid(vectors: number[][]) {
  const mean = vectors[0].map(
    (_, i) =>
      vectors.reduce((total, vector) => total + vector[i], 0) / vectors.length,
  );
  const norm = Math.hypot(...mean);
  return mean.map((value) => value / (norm || 1));
}

function chooseDistinct(
  items: Candidate[],
  rank: (item: Candidate) => number,
  count: number,
) {
  const chosen: Candidate[] = [];
  for (const item of [...items].sort((a, b) => rank(b) - rank(a))) {
    if (chosen.some((previous) => previous.review.id === item.review.id))
      continue;
    chosen.push(item);
    if (chosen.length === count) break;
  }
  return chosen;
}

const originalExcerpt = {
  fr: "Extrait original sélectionné par proximité sémantique",
  en: "Original excerpt selected by semantic similarity",
  ar: "مقتطف أصلي اختير بناءً على التشابه الدلالي",
};

export async function analyzeLocally(
  reviews: Review[],
  language: Language = "fr",
): Promise<Analysis> {
  const sample = usableReviews(reviews);
  const items = candidates(sample);
  const vectors = await encode(items.map((item) => item.text));
  items.forEach((item, i) => (item.vector = vectors[i]));
  const centre = centroid(vectors);
  const rank = (item: Candidate) => cosine(item.vector!, centre);
  const sourcePositive = sample.filter(
    (r) => r.sentimentOrigin === "source" && r.sentiment === "positive",
  );
  const sourceNegative = sample.filter(
    (r) => r.sentimentOrigin === "source" && r.sentiment === "negative",
  );
  const sourceMixed = sample.filter(
    (r) => r.sentimentOrigin === "source" && r.sentiment === "mixed",
  );
  const category = (rows: Review[], count: number) =>
    chooseDistinct(
      items.filter((item) => rows.some((r) => r.id === item.review.id)),
      rank,
      count,
    ).map((item) => ({
      text: `${originalExcerpt[language]} : ${excerpt(item.text)}`,
      reviewIds: [item.review.id],
    }));
  const summary = {
    fr: `Analyse locale extractive de ${sample.length} avis. Un modèle multilingue sélectionne les extraits les plus représentatifs ; les textes originaux ne sont ni traduits ni réécrits. Recommandations indiquées par la source : ${sourcePositive.length} favorables, ${sourceMixed.length} mitigées et ${sourceNegative.length} défavorables. Les autres avis ne sont pas classés. Ces catégories ne sont pas des classifications IA. Cet échantillon ne représente pas tout le public.`,
    en: `Local extractive analysis of ${sample.length} reviews. A multilingual model selects representative excerpts; original texts are neither translated nor rewritten. Source recommendation labels: ${sourcePositive.length} positive, ${sourceMixed.length} mixed and ${sourceNegative.length} negative. Other reviews remain unclassified. These labels are not AI classifications. This sample does not represent the whole audience.`,
    ar: `تحليل استخراجي محلي لعدد ${sample.length} من الآراء. يختار نموذج متعدد اللغات مقتطفات ممثلة، دون ترجمة النصوص الأصلية أو إعادة كتابتها. تصنيفات التوصية التي قدمها المصدر: ${sourcePositive.length} إيجابي، ${sourceMixed.length} مختلط و${sourceNegative.length} سلبي. تبقى الآراء الأخرى دون تصنيف. هذه التصنيفات ليست من إنشاء الذكاء الاصطناعي، والعينة لا تمثل الجمهور كله.`,
  }[language];
  return {
    summary,
    positive: category(sourcePositive, 2),
    negative: category(sourceNegative, 2),
    themes: category(sample, 3),
    disagreements: [],
    classifications: [],
    model: `local:${LOCAL_AI_MODEL}:${LOCAL_AI_METHOD}:${language}`,
    analyzedAt: new Date().toISOString(),
    sampleSize: sample.length,
    sources: [...new Set(sample.map((review) => review.provider))],
    inputHash: hash({
      method: LOCAL_AI_METHOD,
      model: LOCAL_AI_REVISION,
      language,
      reviews: sample.map((r) => [
        r.id,
        r.text,
        r.sentiment,
        r.sentimentOrigin,
      ]),
    }),
  };
}

// Separating explicit avoidances prevents matching "I hate horror" as a positive horror preference.
export function splitPreferences(text: string) {
  const negative =
    /(?:^(?:pas|not|(?:i\s+)?dislike)\s+|je\s+(?:n['’]\s*)?(?:aime|apprécie)\s+pas|je\s+déteste|je\s+deteste|(?:j['’])?évite|evite|sans|i\s+(?:don['’]?t|do\s+not)\s+like|i\s+hate|avoid|without|لا\s+(?:أحب|احب)|أكره|اكره|بدون|تجنب)/iu;
  const parts = text
    .split(/[,;.!?\n]|\bmais\b|\bbut\b|\sولكن\s/iu)
    .map((s) => s.trim())
    .filter(Boolean);
  const likes: string[] = [];
  const avoid: string[] = [];
  for (const part of parts) {
    const match = negative.exec(part);
    if (match) {
      const before = part.slice(0, match.index).trim();
      const after = part.slice(match.index + match[0].length).trim();
      if (before.length >= 4) likes.push(before);
      if (after.length >= 2) avoid.push(after);
    } else likes.push(part);
  }
  return {
    likes: likes.join(". ").slice(0, 500),
    avoid: avoid.join(". ").slice(0, 400),
  };
}

export async function estimateLocalAffinity(
  anime: Anime,
  reviews: Review[],
  input: AffinityRequest,
): Promise<AffinityResult> {
  const sample = usableReviews(reviews);
  const items = candidates(sample);
  const preferences = splitPreferences(input.preferences);
  const metadata = [
    anime.genres.join(", "),
    ...anime.synopsis.split(/(?<=[.!?])\s+/u).slice(0, 2),
  ]
    .map((text) => text.trim().slice(0, 340))
    .filter(Boolean);
  const texts = [
    preferences.likes || "Personal preferences",
    preferences.avoid || "No avoided topic specified",
    ...metadata,
    ...items.map((item) => item.text),
  ];
  const vectors = await encode(texts);
  const liked = vectors[0];
  const avoided = vectors[1];
  const metadataVectors = vectors.slice(2, 2 + metadata.length);
  items.forEach(
    (item, index) => (item.vector = vectors[2 + metadata.length + index]),
  );
  const nearest = chooseDistinct(
    items,
    (item) => cosine(item.vector!, liked),
    3,
  );
  const metadataSimilarity = metadataVectors.length
    ? Math.max(...metadataVectors.map((vector) => clamp(cosine(liked, vector))))
    : 0;
  const reviewSimilarity =
    nearest.reduce(
      (total, item) => total + clamp(cosine(liked, item.vector!)),
      0,
    ) / nearest.length;
  const avoidance = preferences.avoid
    ? Math.max(
        ...[...metadataVectors, ...items.map((item) => item.vector!)].map(
          (vector) => clamp(cosine(avoided, vector)),
        ),
      )
    : 0;
  // Explicit, uncalibrated similarity index. It is not a predicted viewing or enjoyment probability.
  const percentage = Math.round(
    100 *
      clamp(
        (preferences.likes
          ? 0.4 * metadataSimilarity + 0.6 * reviewSimilarity
          : 0.5) -
          0.35 * avoidance,
      ),
  );
  const language = input.language;
  const explanation = {
    fr: `Indice sémantique local, pas une probabilité de visionnage ou de satisfaction : 40 % de rapprochement avec le synopsis et les genres, 60 % avec trois extraits d'avis, puis une pénalité allant jusqu'à 35 points pour les éléments explicitement à éviter. Les explications suivent un modèle de texte et citent des extraits originaux. Le modèle peut mal comprendre les négations, l'humour ou des goûts complexes. ${preferences.likes ? "" : "Aucun goût positif détecté : le calcul part d'un repère neutre de 50 points. "}Les ${sample.length} avis analysés ne représentent pas tout le public.`,
    en: `Local semantic index, not a probability of watching or enjoying: 40% similarity to the synopsis and genres, 60% to three review excerpts, then a penalty of up to 35 points for explicitly avoided topics. Explanations use templates and cite original excerpts. The model may misunderstand negation, humour or complex preferences. ${preferences.likes ? "" : "No positive preference detected: the calculation starts from a neutral 50-point reference. "}The ${sample.length} sampled reviews do not represent the whole audience.`,
    ar: `مؤشر دلالي محلي وليس احتمالًا للمشاهدة أو الإعجاب: 40٪ للتشابه مع الملخص والأنواع، و60٪ مع ثلاثة مقتطفات من الآراء، ثم خصم يصل إلى 35 نقطة للمواضيع المطلوب تجنبها صراحةً. التوضيحات نصوص قالبية تستشهد بمقتطفات أصلية. قد يسيء النموذج فهم النفي أو الفكاهة أو الأذواق المعقدة. ${preferences.likes ? "" : "لم يُكتشف تفضيل إيجابي، لذا يبدأ الحساب من مرجع محايد قدره 50 نقطة. "}العينة المؤلفة من ${sample.length} آراء لا تمثل الجمهور كله.`,
  }[language];
  const reasons = nearest.slice(0, 2).map((item) => ({
    text: `${originalExcerpt[language]} : ${excerpt(item.text)}`,
    reviewIds: [item.review.id],
  }));
  const cautionCandidates = preferences.avoid
    ? chooseDistinct(items, (item) => cosine(item.vector!, avoided), 1)
    : chooseDistinct(
        items.filter(
          (item) =>
            item.review.sentimentOrigin === "source" &&
            item.review.sentiment === "negative",
        ),
        (item) => cosine(item.vector!, liked),
        1,
      );
  const cautionLabel = preferences.avoid
    ? {
        fr: "Passage le plus proche des éléments à éviter ; cela ne prouve pas qu'ils sont présents",
        en: "Closest passage to avoided topics; this does not prove they are present",
        ar: "المقطع الأقرب للمواضيع المطلوب تجنبها، وهذا لا يثبت وجودها",
      }[language]
    : {
        fr: "Réserve : cet avis porte une recommandation défavorable de la source",
        en: "Caution: this review has a negative recommendation label from its source",
        ar: "تنبيه: يحمل هذا الرأي تصنيف توصية سلبيًا من المصدر",
      }[language];
  const cautions = cautionCandidates.map((item) => ({
    text: `${cautionLabel} : ${excerpt(item.text)}`,
    reviewIds: [item.review.id],
  }));
  const used = new Set(
    [...reasons, ...cautions].flatMap((finding) => finding.reviewIds),
  );
  return {
    percentage,
    explanation,
    reasons,
    cautions,
    model: `local:${LOCAL_AI_MODEL}:${LOCAL_AI_METHOD}:${language}`,
    analyzedAt: new Date().toISOString(),
    sampleSize: sample.length,
    evidence: sample
      .filter((review) => used.has(review.id))
      .map((review) => ({
        id: review.id,
        author: review.author,
        source: review.provider,
        url: review.url,
      })),
  };
}
