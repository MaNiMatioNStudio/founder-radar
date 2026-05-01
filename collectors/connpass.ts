import type { Collector, RawProfileData, SearchStrategyConfig } from "./base";

interface ConnpassEvent {
  event_id: number;
  title: string;
  event_url: string;
}

interface ConnpassEventsResponse {
  events: ConnpassEvent[];
}

interface ConnpassParticipant {
  user: {
    nickname: string;
    display_name: string;
    description?: string;
    url?: string;
    image?: string;
  };
}

interface ConnpassParticipantsResponse {
  participants: ConnpassParticipant[];
}

const CONNPASS_API = "https://connpass.com/api/v1";
const DELAY_MS = 2000;

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class ConnpassCollector implements Collector {
  source = "connpass";

  async collect(strategy: SearchStrategyConfig): Promise<RawProfileData[]> {
    const results: RawProfileData[] = [];

    for (const keyword of strategy.keywords.slice(0, 3)) {
      try {
        const events = await this.fetchEvents(keyword);
        for (const event of events.slice(0, 5)) {
          await sleep(DELAY_MS);
          const participants = await this.fetchParticipants(event.event_id);
          for (const p of participants) {
            results.push({
              source: "connpass",
              externalId: `connpass_${p.user.nickname}`,
              rawJson: {
                ...p.user,
                eventId: event.event_id,
                eventTitle: event.title,
                eventUrl: event.event_url,
              },
            });
          }
        }
      } catch (err) {
        console.error(`[connpass] keyword="${keyword}" error:`, err);
      }
      await sleep(DELAY_MS);
    }

    return results;
  }

  private async fetchEvents(keyword: string): Promise<ConnpassEvent[]> {
    const url = `${CONNPASS_API}/event/?keyword=${encodeURIComponent(keyword)}&count=10&order=2`;
    const res = await fetch(url, {
      headers: { "User-Agent": "FounderRadar/1.0 (personal use)" },
    });
    if (!res.ok) throw new Error(`connpass events API ${res.status}`);
    const data = (await res.json()) as ConnpassEventsResponse;
    return data.events ?? [];
  }

  private async fetchParticipants(
    eventId: number
  ): Promise<ConnpassParticipant[]> {
    const url = `${CONNPASS_API}/event/${eventId}/participation/`;
    const res = await fetch(url, {
      headers: { "User-Agent": "FounderRadar/1.0 (personal use)" },
    });
    if (!res.ok) return [];
    const data = (await res.json()) as ConnpassParticipantsResponse;
    return data.participants ?? [];
  }
}
