import type { RawProfileData } from "../collectors/base";
import type { Normalizer, NormalizedCandidate } from "./base";
import {
  TECH_KEYWORDS,
  FOUNDER_KEYWORDS,
  EXCLUDE_KEYWORDS,
} from "../scorer/keywords";

function hasJapanese(text: string): boolean {
  return /[\u3040-\u30ff\u4e00-\u9fff]/.test(text);
}

export class XApiNormalizer implements Normalizer {
  source = "x-api";

  normalize(raw: RawProfileData): NormalizedCandidate | null {
    const d = raw.rawJson as {
      handle?: string;
      displayName?: string;
      bio?: string;
      location?: string;
      profileUrl?: string;
      profileImageUrl?: string;
      followersCount?: number;
      followingCount?: number;
      tweetCount?: number;
      listedCount?: number;
      websiteUrl?: string;
    };

    if (!d.handle) return null;

    const bio = d.bio ?? "";
    const displayName = d.displayName ?? d.handle;

    if (bio.length < 10) {
      console.log(
        `[x-api-normalizer] @${d.handle} スキップ: bio短すぎ (${bio.length}文字)`
      );
      return null;
    }
    if (!hasJapanese(bio) && !hasJapanese(displayName)) {
      console.log(
        `[x-api-normalizer] @${d.handle} スキップ: 日本語bioなし`
      );
      return null;
    }

    const bioLower = bio.toLowerCase();
    const techCount = TECH_KEYWORDS.filter((kw) =>
      bioLower.includes(kw)
    ).length;
    const founderHit = FOUNDER_KEYWORDS.some((kw) => bioLower.includes(kw));
    const excludeHit = EXCLUDE_KEYWORDS.some((kw) => bioLower.includes(kw));
    const hasGithub =
      bioLower.includes("github") ||
      (d.websiteUrl ?? "").toLowerCase().includes("github");

    // ツイート数を recent_post_count の代理指標として使用
    // 10で割ってスコアラーの重みと合わせる
    const recentPostScore = Math.min((d.tweetCount ?? 0) / 1000, 10);

    return {
      handle: `x_${d.handle}`,
      displayName,
      bio,
      profileUrl: d.profileUrl ?? `https://x.com/${d.handle}`,
      avatarUrl: d.profileImageUrl ?? "",
      location: d.location ?? "",
      source: "x-api",
      features: {
        tech_keyword_count: techCount,
        founder_keyword_hit: founderHit ? 1 : 0,
        hackathon_count: 0,
        has_github: hasGithub ? 1 : 0,
        bio_exclude_hit: excludeHit ? 1 : 0,
        recent_post_count: recentPostScore,
        market_match: 0,
        followers_count: d.followersCount ?? 0,
        listed_count: d.listedCount ?? 0,
      },
    };
  }
}
