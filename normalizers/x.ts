import type { RawProfileData } from "../collectors/base";
import type { Normalizer, NormalizedCandidate } from "./base";
import {
  TECH_KEYWORDS,
  FOUNDER_KEYWORDS,
  EXCLUDE_KEYWORDS,
} from "../scorer/keywords";

// 日本語文字 (ひらがな・カタカナ・漢字) が含まれるか
function hasJapanese(text: string): boolean {
  return /[\u3040-\u30ff\u4e00-\u9fff]/.test(text);
}

export class XNormalizer implements Normalizer {
  source = "x";

  normalize(raw: RawProfileData): NormalizedCandidate | null {
    const d = raw.rawJson as {
      handle?: string;
      displayName?: string;
      bio?: string;
      location?: string;
      profileUrl?: string;
      avatarUrl?: string;
    };

    if (!d.handle) return null;

    const bio = d.bio ?? "";
    const displayName = d.displayName ?? d.handle;

    // bioが空またはbio+名前が両方英語のみ → 日本人起業家候補でない可能性が高い
    if (bio.length < 10) {
      console.log(`[x-normalizer] @${d.handle} スキップ: bio短すぎ (${bio.length}文字)`);
      return null;
    }
    if (!hasJapanese(bio) && !hasJapanese(displayName)) {
      console.log(`[x-normalizer] @${d.handle} スキップ: 日本語bioなし`);
      return null;
    }

    const techCount = TECH_KEYWORDS.filter((kw) =>
      bio.toLowerCase().includes(kw)
    ).length;
    const founderHit = FOUNDER_KEYWORDS.some((kw) =>
      bio.toLowerCase().includes(kw)
    );
    const excludeHit = EXCLUDE_KEYWORDS.some((kw) =>
      bio.toLowerCase().includes(kw)
    );
    const hasGithub = bio.toLowerCase().includes("github");

    return {
      handle: `x_${d.handle}`,
      displayName,
      bio,
      profileUrl: d.profileUrl ?? `https://x.com/${d.handle}`,
      avatarUrl: d.avatarUrl ?? "",
      location: d.location ?? "",
      source: "x",
      features: {
        tech_keyword_count: techCount,
        founder_keyword_hit: founderHit ? 1 : 0,
        hackathon_count: 0,
        has_github: hasGithub ? 1 : 0,
        bio_exclude_hit: excludeHit ? 1 : 0,
        recent_post_count: 0,
        market_match: 0,
      },
    };
  }
}
