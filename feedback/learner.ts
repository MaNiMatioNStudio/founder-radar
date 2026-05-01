import { prisma } from "../lib/db";
import { DEFAULT_WEIGHTS } from "../scorer/index";

const POSITIVE_RATINGS = ["great", "good"];
const NEGATIVE_RATINGS = ["meh", "skip"];
const MIN_REVIEWS_TO_LEARN = 20;
const MAX_DELTA = 0.1; // 1回の調整の最大変動率

export async function runFeedbackLearner(): Promise<void> {
  const totalReviews = await prisma.review.count();
  if (totalReviews < MIN_REVIEWS_TO_LEARN) {
    console.log(
      `[learner] レビュー数が${totalReviews}件 (最低${MIN_REVIEWS_TO_LEARN}件必要)`
    );
    return;
  }

  const currentWeights = await getWeights();

  const positiveFeatureAvgs = await calcFeatureAvgs(POSITIVE_RATINGS);
  const negativeFeatureAvgs = await calcFeatureAvgs(NEGATIVE_RATINGS);

  const newWeights: Record<string, number> = { ...currentWeights };

  for (const key of Object.keys(currentWeights)) {
    const posAvg = positiveFeatureAvgs[key] ?? 0;
    const negAvg = negativeFeatureAvgs[key] ?? 0;

    if (posAvg > negAvg) {
      newWeights[key] = currentWeights[key] * (1 + MAX_DELTA);
    } else if (negAvg > posAvg) {
      newWeights[key] = currentWeights[key] * (1 - MAX_DELTA);
    }

    // 最低0.5、最大50でクリッピング
    newWeights[key] = Math.min(50, Math.max(0.5, newWeights[key]));
  }

  for (const [feature, weight] of Object.entries(newWeights)) {
    await prisma.scoreWeight.upsert({
      where: { feature },
      update: { weight },
      create: { feature, weight },
    });
  }

  console.log("[learner] 重みを更新しました:", newWeights);
}

async function getWeights(): Promise<Record<string, number>> {
  const rows = await prisma.scoreWeight.findMany();
  const weights = { ...DEFAULT_WEIGHTS };
  for (const row of rows) {
    weights[row.feature] = row.weight;
  }
  return weights;
}

async function calcFeatureAvgs(
  ratings: string[]
): Promise<Record<string, number>> {
  const reviews = await prisma.review.findMany({
    where: { rating: { in: ratings } },
    include: { candidate: { include: { features: true } } },
  });

  if (reviews.length === 0) return {};

  const sums: Record<string, number> = {};
  const counts: Record<string, number> = {};

  for (const review of reviews) {
    for (const feature of review.candidate.features) {
      const val = parseFloat(feature.value);
      if (isNaN(val)) continue;
      sums[feature.key] = (sums[feature.key] ?? 0) + val;
      counts[feature.key] = (counts[feature.key] ?? 0) + 1;
    }
  }

  const avgs: Record<string, number> = {};
  for (const key of Object.keys(sums)) {
    avgs[key] = sums[key] / counts[key];
  }
  return avgs;
}
