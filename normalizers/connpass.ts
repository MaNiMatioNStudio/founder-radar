import type { RawProfileData } from "../collectors/base";
import type { Normalizer, NormalizedCandidate } from "./base";
import {
  TECH_KEYWORDS,
  FOUNDER_KEYWORDS,
  EXCLUDE_KEYWORDS,
} from "../scorer/keywords";

export class ConnpassNormalizer implements Normalizer {
  source = "connpass";

  normalize(raw: RawProfileData): NormalizedCandidate | null {
    const d = raw.rawJson as {
      nickname?: string;
      display_name?: string;
      description?: string;
      url?: string;
      image?: string;
      eventTitle?: string;
    };

    const handle = d.nickname;
    if (!handle) return null;

    const bio = d.description ?? "";

    const techCount = TECH_KEYWORDS.filter((kw) =>
      bio.toLowerCase().includes(kw)
    ).length;
    const founderHit = FOUNDER_KEYWORDS.some((kw) =>
      bio.toLowerCase().includes(kw)
    );
    const excludeHit = EXCLUDE_KEYWORDS.some((kw) =>
      bio.toLowerCase().includes(kw)
    );
    const hasGithub =
      (d.url ?? "").includes("github") || bio.includes("github");
    const hackathonCount = 1; // connpass経由なので最低1

    return {
      handle: `connpass_${handle}`,
      displayName: d.display_name ?? handle,
      bio,
      profileUrl: d.url ?? `https://connpass.com/user/${handle}/`,
      avatarUrl: d.image ?? "",
      location: "",
      source: "connpass",
      features: {
        tech_keyword_count: techCount,
        founder_keyword_hit: founderHit ? 1 : 0,
        hackathon_count: hackathonCount,
        has_github: hasGithub ? 1 : 0,
        bio_exclude_hit: excludeHit ? 1 : 0,
        recent_post_count: 0,
        market_match: 0,
      },
    };
  }
}
