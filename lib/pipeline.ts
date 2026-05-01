import { prisma } from "./db";
import { calcScore, DEFAULT_WEIGHTS } from "../scorer/index";
import { runFeedbackLearner } from "../feedback/learner";
import type { Collector, SearchStrategyConfig } from "../collectors/base";
import type { Normalizer } from "../normalizers/base";

const CACHE_TTL_HOURS = 168; // 7日間は再取得しない

export async function runPipeline(
  collector: Collector,
  normalizer: Normalizer,
  strategy: SearchStrategyConfig
): Promise<{ fetched: number; newCount: number; errors: number }> {
  const run = await prisma.collectionRun.create({
    data: { source: collector.source, strategyId: strategy.id },
  });

  let fetched = 0;
  let newCount = 0;
  let errors = 0;

  try {
    const rawProfiles = await collector.collect(strategy);
    fetched = rawProfiles.length;

    const weights = await getWeights();

    for (const raw of rawProfiles) {
      try {
        // キャッシュチェック
        const existing = await prisma.rawProfile.findUnique({
          where: { source_externalId: { source: raw.source, externalId: raw.externalId } },
        });

        if (existing) {
          const ageHours =
            (Date.now() - existing.fetchedAt.getTime()) / (1000 * 60 * 60);
          if (ageHours < CACHE_TTL_HOURS) continue;
        }

        const normalized = normalizer.normalize(raw);
        if (!normalized) continue;

        // Candidate upsert
        const candidate = await prisma.candidate.upsert({
          where: { handle: normalized.handle },
          update: { lastSeenAt: new Date() },
          create: {
            handle: normalized.handle,
            displayName: normalized.displayName,
            bio: normalized.bio,
            profileUrl: normalized.profileUrl,
            avatarUrl: normalized.avatarUrl,
            location: normalized.location,
            source: normalized.source,
          },
        });

        // RawProfile 保存
        await prisma.rawProfile.upsert({
          where: { source_externalId: { source: raw.source, externalId: raw.externalId } },
          update: {
            rawJson: JSON.stringify(raw.rawJson),
            fetchedAt: new Date(),
            candidateId: candidate.id,
          },
          create: {
            source: raw.source,
            externalId: raw.externalId,
            rawJson: JSON.stringify(raw.rawJson),
            candidateId: candidate.id,
          },
        });

        // Features upsert
        for (const [key, value] of Object.entries(normalized.features)) {
          await prisma.candidateFeature.upsert({
            where: { candidateId_key: { candidateId: candidate.id, key } },
            update: { value: String(value) },
            create: { candidateId: candidate.id, key, value: String(value) },
          });
        }

        // スコア計算
        const featureMap = Object.fromEntries(
          Object.entries(normalized.features).map(([k, v]) => [k, Number(v)])
        );
        const score = calcScore(featureMap, weights);

        await prisma.candidate.update({
          where: { id: candidate.id },
          data: { score },
        });

        // Strategy hit 記録
        const alreadyHit = await prisma.strategyHit.findFirst({
          where: { strategyId: strategy.id, candidateId: candidate.id },
        });
        if (!alreadyHit) {
          await prisma.strategyHit.create({
            data: { strategyId: strategy.id, candidateId: candidate.id },
          });
          newCount++;
        }
      } catch (err) {
        console.error("[pipeline] candidate error:", err);
        errors++;
      }
    }

    await prisma.collectionRun.update({
      where: { id: run.id },
      data: { fetchedCount: fetched, newCount, errorCount: errors, finishedAt: new Date(), status: "done" },
    });

    // フィードバック学習（20件区切り）
    const totalReviews = await prisma.review.count();
    if (totalReviews > 0 && totalReviews % 20 === 0) {
      await runFeedbackLearner();
    }
  } catch (err) {
    await prisma.collectionRun.update({
      where: { id: run.id },
      data: { status: "failed", finishedAt: new Date() },
    });
    throw err;
  }

  return { fetched, newCount, errors };
}

async function getWeights(): Promise<Record<string, number>> {
  const rows = await prisma.scoreWeight.findMany();
  const weights = { ...DEFAULT_WEIGHTS };
  for (const row of rows) {
    weights[row.feature] = row.weight;
  }
  return weights;
}
