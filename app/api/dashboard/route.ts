import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function GET() {
  const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

  const [
    totalCandidates,
    weeklyNew,
    reviewCounts,
    recentRuns,
    strategies,
  ] = await Promise.all([
    prisma.candidate.count(),
    prisma.candidate.count({ where: { firstSeenAt: { gte: weekAgo } } }),
    prisma.review.groupBy({ by: ["rating"], _count: { rating: true } }),
    prisma.collectionRun.findMany({
      where: { startedAt: { gte: weekAgo } },
      orderBy: { startedAt: "desc" },
      take: 30,
    }),
    prisma.searchStrategy.findMany({
      include: { _count: { select: { hits: true } } },
    }),
  ]);

  const reviewDist = Object.fromEntries(
    reviewCounts.map((r) => [r.rating, r._count.rating])
  );

  const totalFetched = recentRuns.reduce((s, r) => s + r.fetchedCount, 0);
  const totalNew = recentRuns.reduce((s, r) => s + r.newCount, 0);

  const strategyStats = strategies.map((s) => ({
    id: s.id,
    name: s.name,
    source: s.source,
    hitCount: s._count.hits,
  }));

  return NextResponse.json({
    totalCandidates,
    weeklyNew,
    weeklyFetched: totalFetched,
    reviewDist,
    strategyStats,
    recentRuns: recentRuns.slice(0, 10),
    totalNew,
  });
}
