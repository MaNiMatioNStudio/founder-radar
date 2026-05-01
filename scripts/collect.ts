/**
 * 手動収集スクリプト
 * 実行: npx ts-node --esm scripts/collect.ts [source] [strategyId]
 * 例:   npx ts-node --esm scripts/collect.ts connpass
 */

import { prisma } from "../lib/db";
import { runPipeline } from "../lib/pipeline";
import { ConnpassCollector } from "../collectors/connpass";
import { XScraper } from "../collectors/x-scraper";
import { XApiCollector } from "../collectors/x-api";
import { ConnpassNormalizer } from "../normalizers/connpass";
import { XNormalizer } from "../normalizers/x";
import { XApiNormalizer } from "../normalizers/x-api";
import type { SearchStrategyConfig } from "../collectors/base";

async function main() {
  const [, , sourceArg, strategyIdArg] = process.argv;
  const targetSource = sourceArg ?? "connpass";

  let strategies = await prisma.searchStrategy.findMany({
    where: { isActive: true, source: targetSource },
  });

  if (strategyIdArg) {
    strategies = strategies.filter((s) => s.id === strategyIdArg);
  }

  if (strategies.length === 0) {
    console.log(
      `アクティブな戦略が見つかりません (source=${targetSource})。Strategyページで戦略を作成してください。`
    );
    process.exit(0);
  }

  const collector =
    targetSource === "x-api"
      ? new XApiCollector()
      : targetSource === "x"
        ? new XScraper()
        : new ConnpassCollector();
  const normalizer =
    targetSource === "x-api"
      ? new XApiNormalizer()
      : targetSource === "x"
        ? new XNormalizer()
        : new ConnpassNormalizer();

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

    console.log(`\n[collect] 戦略「${strategy.name}」開始...`);
    const result = await runPipeline(collector, normalizer, config);
    console.log(
      `[collect] 完了: 取得=${result.fetched}, 新規=${result.newCount}, エラー=${result.errors}`
    );
  }

  await prisma.$disconnect();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
