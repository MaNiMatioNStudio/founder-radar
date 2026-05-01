import { PrismaClient } from "@prisma/client";
import { calcScore, DEFAULT_WEIGHTS } from "../scorer/index";

const prisma = new PrismaClient();

const MOCK_CANDIDATES = [
  {
    handle: "x_taro_dev",
    displayName: "田中太郎",
    bio: "元メガベンチャーCTO。SaaSプロダクトを個人開発中。TypeScript/React/Go。起業準備中。",
    source: "x",
    profileUrl: "https://x.com/taro_dev",
    features: { tech_keyword_count: 4, founder_keyword_hit: 1, hackathon_count: 2, has_github: 1, recent_post_count: 8, market_match: 1, bio_exclude_hit: 0 },
  },
  {
    handle: "connpass_hanako_ai",
    displayName: "鈴木花子",
    bio: "AIエンジニア。LLMを使った業務自動化プロダクトを開発。スタートアップ志望。",
    source: "connpass",
    profileUrl: "https://connpass.com/user/hanako_ai/",
    features: { tech_keyword_count: 3, founder_keyword_hit: 1, hackathon_count: 3, has_github: 0, recent_post_count: 5, market_match: 1, bio_exclude_hit: 0 },
  },
  {
    handle: "x_kenji_builder",
    displayName: "伊藤健司",
    bio: "フルスタックエンジニア。個人開発でSaaS立ち上げ。共同創業者募集中。",
    source: "x",
    profileUrl: "https://x.com/kenji_builder",
    features: { tech_keyword_count: 2, founder_keyword_hit: 1, hackathon_count: 1, has_github: 1, recent_post_count: 3, market_match: 0, bio_exclude_hit: 0 },
  },
  {
    handle: "connpass_yuki_mobile",
    displayName: "山田勇気",
    bio: "iOSエンジニア5年目。個人アプリを複数リリース。FinTech領域で事業を作りたい。",
    source: "connpass",
    profileUrl: "https://connpass.com/user/yuki_mobile/",
    features: { tech_keyword_count: 2, founder_keyword_hit: 1, hackathon_count: 2, has_github: 1, recent_post_count: 2, market_match: 1, bio_exclude_hit: 0 },
  },
  {
    handle: "x_sales_recruiter",
    displayName: "佐藤営業",
    bio: "採用エージェント。転職支援10年。マーケティング支援も承ります。",
    source: "x",
    profileUrl: "https://x.com/sales_recruiter",
    features: { tech_keyword_count: 0, founder_keyword_hit: 0, hackathon_count: 0, has_github: 0, recent_post_count: 1, market_match: 0, bio_exclude_hit: 1 },
  },
];

const MOCK_STRATEGY = {
  name: "サンプル: AIスタートアップ",
  source: "connpass",
  keywords: JSON.stringify(["スタートアップ", "AI", "個人開発"]),
  bioMustContain: JSON.stringify(["エンジニア", "開発"]),
  bioExclude: JSON.stringify(["採用", "エージェント"]),
  targetMarkets: JSON.stringify(["SaaS", "AI", "FinTech"]),
};

async function main() {
  console.log("Seeding...");

  const strategy = await prisma.searchStrategy.upsert({
    where: { id: "seed-strategy-1" },
    update: {},
    create: { id: "seed-strategy-1", ...MOCK_STRATEGY },
  });

  for (const mock of MOCK_CANDIDATES) {
    const score = calcScore(
      mock.features as Record<string, number>,
      DEFAULT_WEIGHTS
    );

    const candidate = await prisma.candidate.upsert({
      where: { handle: mock.handle },
      update: { score },
      create: {
        handle: mock.handle,
        displayName: mock.displayName,
        bio: mock.bio,
        source: mock.source,
        profileUrl: mock.profileUrl,
        score,
      },
    });

    for (const [key, value] of Object.entries(mock.features)) {
      await prisma.candidateFeature.upsert({
        where: { candidateId_key: { candidateId: candidate.id, key } },
        update: { value: String(value) },
        create: { candidateId: candidate.id, key, value: String(value) },
      });
    }

    const existingHit = await prisma.strategyHit.findFirst({
      where: { strategyId: strategy.id, candidateId: candidate.id },
    });
    if (!existingHit) {
      await prisma.strategyHit.create({
        data: { strategyId: strategy.id, candidateId: candidate.id },
      });
    }
  }

  console.log(`Seeded ${MOCK_CANDIDATES.length} candidates.`);
  await prisma.$disconnect();
}

main().catch((e) => { console.error(e); process.exit(1); });
