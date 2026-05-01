export interface SearchStrategyConfig {
  id: string;
  name: string;
  source: string;
  keywords: string[];
  bioMustContain: string[];
  bioExclude: string[];
  targetMarkets: string[];
}

export interface RawProfileData {
  source: string;
  externalId: string;
  rawJson: Record<string, unknown>;
}

export interface Collector {
  source: string;
  collect(strategy: SearchStrategyConfig): Promise<RawProfileData[]>;
}
