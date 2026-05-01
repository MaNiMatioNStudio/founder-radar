import { chromium } from "playwright";
import type { Collector, RawProfileData, SearchStrategyConfig } from "./base";

const DELAY_MS = 3500;
// ナビ・システム系のハンドルを除外
const SYSTEM_HANDLES = new Set([
  "search", "explore", "home", "notifications", "messages",
  "settings", "i", "intent", "hashtag", "compose",
]);

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class XScraper implements Collector {
  source = "x";

  async collect(strategy: SearchStrategyConfig): Promise<RawProfileData[]> {
    const results: RawProfileData[] = [];
    const seenHandles = new Set<string>();
    const browser = await chromium.launch({ headless: true });

    try {
      const context = await browser.newContext({
        userAgent:
          "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        locale: "ja-JP",
      });
      const page = await context.newPage();

      for (const keyword of strategy.keywords.slice(0, 2)) {
        try {
          // ユーザー検索ではなくツイート検索 → 実際に投稿している日本語ユーザーを拾う
          const searchUrl = `https://x.com/search?q=${encodeURIComponent(
            keyword + " lang:ja"
          )}&src=typed_query`;
          await page.goto(searchUrl, { waitUntil: "domcontentloaded", timeout: 20000 });
          await sleep(DELAY_MS);

          // ツイートの投稿者リンクを抽出 (data-testid="User-Name" の中のリンク)
          const handles = await page.evaluate((sysHandles: string[]) => {
            const anchors = Array.from(
              document.querySelectorAll('[data-testid="User-Name"] a[href^="/"]')
            ) as HTMLAnchorElement[];

            return anchors
              .map((a) => {
                const parts = a.pathname.replace(/^\//, "").split("/");
                return parts[0];
              })
              .filter(
                (h) =>
                  h &&
                  h.length > 0 &&
                  !h.startsWith("@") &&
                  !h.includes("?") &&
                  !sysHandles.includes(h.toLowerCase())
              );
          }, Array.from(SYSTEM_HANDLES));

          const uniqueHandles = [...new Set(handles)].slice(0, 8);
          console.log(`[x-scraper] keyword="${keyword}" → ${uniqueHandles.length}件のハンドルを発見`);

          for (const handle of uniqueHandles) {
            if (seenHandles.has(handle)) continue;
            seenHandles.add(handle);

            await sleep(DELAY_MS);
            const profile = await this.scrapeProfile(page, handle);
            if (profile) {
              console.log(`[x-scraper] @${handle} → 取得成功 bio="${String(profile.bio).slice(0, 30)}..."`);
              results.push({
                source: "x",
                externalId: `x_${handle}`,
                rawJson: profile,
              });
            } else {
              console.log(`[x-scraper] @${handle} → スキップ (プロフィール取得失敗)`);
            }
          }
        } catch (err) {
          console.error(`[x-scraper] keyword="${keyword}" error:`, err);
        }
        await sleep(DELAY_MS * 2);
      }
    } finally {
      await browser.close();
    }

    return results;
  }

  private async scrapeProfile(
    page: import("playwright").Page,
    handle: string
  ): Promise<Record<string, unknown> | null> {
    try {
      const res = await page.goto(`https://x.com/${handle}`, {
        waitUntil: "domcontentloaded",
        timeout: 15000,
      });

      // 404やリダイレクト先がsuspended等の場合はスキップ
      if (!res || res.status() === 404) return null;

      await sleep(2000);

      return await page.evaluate((h) => {
        // UserName が存在しない = アカウントが存在しない or suspended
        const userNameEl = document.querySelector('[data-testid="UserName"]');
        if (!userNameEl) return null;

        const bio =
          document.querySelector('[data-testid="UserDescription"]')
            ?.textContent?.trim() ?? "";
        const displayName =
          userNameEl.querySelector("span")?.textContent?.trim() ?? h;
        const location =
          document.querySelector('[data-testid="UserLocation"]')
            ?.textContent?.trim() ?? "";
        const avatarImg = document.querySelector(
          'img[src*="profile_images"]'
        ) as HTMLImageElement | null;

        return {
          handle: h,
          displayName,
          bio,
          location,
          profileUrl: `https://x.com/${h}`,
          avatarUrl: avatarImg?.src ?? "",
          scrapedAt: new Date().toISOString(),
        };
      }, handle);
    } catch {
      return null;
    }
  }
}
