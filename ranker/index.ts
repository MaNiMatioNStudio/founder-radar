export interface RankedCandidate {
  id: string;
  handle: string;
  displayName: string;
  score: number;
  reviewStatus: string;
  source: string;
}

export function rank(candidates: RankedCandidate[]): RankedCandidate[] {
  return [...candidates].sort((a, b) => b.score - a.score);
}
