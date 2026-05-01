export const DEFAULT_WEIGHTS: Record<string, number> = {
  tech_keyword_count: 5.0,
  founder_keyword_hit: 10.0,
  hackathon_count: 8.0,
  has_github: 10.0,
  recent_post_count: 3.0,
  market_match: 15.0,
};

export function calcScore(
  features: Record<string, number>,
  weights: Record<string, number>
): number {
  if ((features["bio_exclude_hit"] ?? 0) > 0) return 0;

  let score = 0;
  for (const [key, w] of Object.entries(weights)) {
    if (key === "market_match") continue;
    score += (features[key] ?? 0) * w;
  }

  const marketMatch = features["market_match"] ?? 0;
  if (marketMatch > 0) {
    score *= 1 + (weights["market_match"] ?? 15) / 100;
  }

  return Math.round(Math.max(0, score));
}
