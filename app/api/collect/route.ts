import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { runPipeline } from "@/lib/pipeline";
import { runPromptPipeline } from "@/lib/prompt-pipeline";
import { ConnpassCollector } from "@/collectors/connpass";
import { XScraper } from "@/collectors/x-scraper";
import { XApiCollector } from "@/collectors/x-api";
import { ConnpassNormalizer } from "@/normalizers/connpass";
import { XNormalizer } from "@/normalizers/x";
import { XApiNormalizer } from "@/normalizers/x-api";
import type { SearchStrategyConfig } from "@/collectors/base";

export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => ({}))) as {
    source?: string;
    strategyId?: string;
    usePromptEngine?: boolean; // プロンプト駆動モード
    promptSetId?: string;
  };

  const source = body.source ?? "connpass";

  // プロンプト駆動モード: X APIで収集後にClaudeで抽出・評価
  if (body.usePromptEngine && source === "x-api") {
    const promptSetId = body.promptSetId
      ?? (await prisma.promptSet.findFirst({ where: { isCurrent: true } }))?.id;

    if (!promptSetId) {
      return NextResponse.json({ error: "アクティブなPromptSetがありません" }, { status: 400 });
    }

    const strategies = await prisma.searchStrategy.findMany({
      where: { isActive: true, source: "x-api" },
    });

    if (strategies.length === 0) {
      return NextResponse.json({ error: "アクティブな戦略がありません" }, { status: 400 });
    }

    const collector = new XApiCollector();
    const allProfiles: Record<string, unknown>[] = [];

    for (const strategy of strategies) {
      const config: SearchStrategyConfig = {
        id: strategy.id,
        name: strategy.name,
        source: strategy.source,
        keywords: JSON.parse(strategy.keywords) as string[],
        bioMustContain: [],
        bioExclude: [],
        targetMarkets: [],
      };
      const rawProfiles = await collector.collect(config);
      for (const raw of rawProfiles) {
        allProfiles.push(raw.rawJson as Record<string, unknown>);
      }
    }

    const result = await runPromptPipeline(
      allProfiles as Parameters<typeof runPromptPipeline>[0],
      promptSetId
    );

    return NextResponse.json({ ok: true, mode: "prompt", promptSetId, ...result });
  }

  const strategies = await prisma.searchStrategy.findMany({
    where: {
      isActive: true,
      source,
      ...(body.strategyId ? { id: body.strategyId } : {}),
    },
  });

  if (strategies.length === 0) {
    return NextResponse.json(
      { error: "アクティブな戦略が見つかりません" },
      { status: 400 }
    );
  }

  const collector =
    source === "x-api"
      ? new XApiCollector()
      : source === "x"
        ? new XScraper()
        : new ConnpassCollector();
  const normalizer =
    source === "x-api"
      ? new XApiNormalizer()
      : source === "x"
        ? new XNormalizer()
        : new ConnpassNormalizer();

  const results = [];
  for (const strategy of strategies) {
    const config: SearchStrategyConfig = {
      id: strategy.id,
      name: strategy.name,
      source: strategy.source,
      keywords: JSON.parse(strategy.keywords) as string[],
      bioMustContain: strategy.bioMustContain
        ? (JSON.parse(strategy.bioMustContain) as string[])
        : [],
      bioExclude: strategy.bioExclude
        ? (JSON.parse(strategy.bioExclude) as string[])
        : [],
      targetMarkets: strategy.targetMarkets
        ? (JSON.parse(strategy.targetMarkets) as string[])
        : [],
    };
    const result = await runPipeline(collector, normalizer, config);
    results.push({ strategy: strategy.name, ...result });
  }

  return NextResponse.json({ ok: true, results });
}
