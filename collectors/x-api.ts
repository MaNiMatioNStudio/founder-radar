/**
 * X Basic API v2 コレクター
 * 環境変数: X_BEARER_TOKEN (Bearer token from developer.twitter.com)
 *
 * 使用エンドポイント:
 *   GET /2/tweets/search/recent  ... キーワード検索 (最新7日)
 *   expansions=author_id で同時にユーザー情報を取得
 *
 * Basic プランのレート制限:
 *   - Search: 60 req / 15 min (app-level)
 *   - max_results=100 なので1リクエストで最大100ユーザー取得可能
 */

import type { Collector, RawProfileData, SearchStrategyConfig } from "./base";

const SEARCH_URL = "https://api.twitter.com/2/tweets/search/recent";
const DELAY_MS = 1500; // 15分で60req → 余裕を持って1.5秒間隔

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

interface XPublicMetrics {
  followers_count: number;
  following_count: number;
  tweet_count: number;
  listed_count: number;
}

interface XUser {
  id: string;
  name: string;
  username: string;
  description?: string;
  location?: string;
  profile_image_url?: string;
  public_metrics?: XPublicMetrics;
  url?: string;
  entities?: {
    url?: { urls?: { expanded_url?: string }[] };
    description?: { urls?: { expanded_url?: string }[] };
  };
}

interface XTweet {
  id: string;
  author_id: string;
}

interface XSearchResponse {
  data?: XTweet[];
  includes?: { users?: XUser[] };
  meta?: { result_count: number; next_token?: string };
  errors?: { title: string; detail: string }[];
}

export class XApiCollector implements Collector {
  source = "x-api";

  private bearerToken: string;

  constructor() {
    const token = process.env.X_BEARER_TOKEN;
    if (!token) {
      throw new Error(
        "X_BEARER_TOKEN が設定されていません。.env.local に追加してください。"
      );
    }
    this.bearerToken = token;
  }

  async collect(strategy: SearchStrategyConfig): Promise<RawProfileData[]> {
    const results: RawProfileData[] = [];
    const seenUserIds = new Set<string>();

    for (const keyword of strategy.keywords.slice(0, 5)) {
      try {
        const users = await this.searchUsers(keyword);
        console.log(
          `[x-api] keyword="${keyword}" → ${users.length}件のユーザーを取得`
        );

        for (const user of users) {
          if (seenUserIds.has(user.id)) continue;
          seenUserIds.add(user.id);

          results.push({
            source: "x-api",
            externalId: `x_${user.username}`,
            rawJson: {
              id: user.id,
              handle: user.username,
              displayName: user.name,
              bio: user.description ?? "",
              location: user.location ?? "",
              profileUrl: `https://x.com/${user.username}`,
              profileImageUrl: user.profile_image_url ?? "",
              followersCount: user.public_metrics?.followers_count ?? 0,
              followingCount: user.public_metrics?.following_count ?? 0,
              tweetCount: user.public_metrics?.tweet_count ?? 0,
              listedCount: user.public_metrics?.listed_count ?? 0,
              websiteUrl: this.extractWebsiteUrl(user),
              fetchedAt: new Date().toISOString(),
            },
          });
        }
      } catch (err) {
        console.error(`[x-api] keyword="${keyword}" error:`, err);
      }

      await sleep(DELAY_MS);
    }

    return results;
  }

  private async searchUsers(keyword: string): Promise<XUser[]> {
    // lang:ja で日本語ツイートに絞る。-is:retweet でRTを除外
    const query = `${keyword} lang:ja -is:retweet`;

    const params = new URLSearchParams({
      query,
      max_results: "100",
      expansions: "author_id",
      "tweet.fields": "author_id,created_at",
      "user.fields":
        "id,name,username,description,location,profile_image_url,public_metrics,url,entities",
    });

    const res = await fetch(`${SEARCH_URL}?${params}`, {
      headers: {
        Authorization: `Bearer ${this.bearerToken}`,
        "User-Agent": "FounderRadar/1.0",
      },
    });

    if (res.status === 429) {
      console.warn("[x-api] レート制限に到達。60秒待機します...");
      await sleep(60_000);
      return this.searchUsers(keyword);
    }

    if (!res.ok) {
      const text = await res.text();
      throw new Error(`X API ${res.status}: ${text}`);
    }

    const data = (await res.json()) as XSearchResponse;

    if (data.errors?.length) {
      console.warn("[x-api] APIエラー:", data.errors);
    }

    if (!data.data || data.meta?.result_count === 0) {
      return [];
    }

    // author_id でユニークなユーザーを抽出
    const authorIds = new Set(data.data.map((t) => t.author_id));
    const users = (data.includes?.users ?? []).filter((u) =>
      authorIds.has(u.id)
    );

    return users;
  }

  private extractWebsiteUrl(user: XUser): string {
    // プロフィールのURL欄 (t.co展開後)
    const urls = user.entities?.url?.urls;
    if (urls && urls.length > 0 && urls[0].expanded_url) {
      return urls[0].expanded_url;
    }
    return "";
  }
}
