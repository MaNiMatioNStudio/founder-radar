"use client";

import { useEffect, useState, use } from "react";
import Link from "next/link";

type Feature = { key: string; value: string };
type Review = { id: string; rating: string; note: string | null; reviewedAt: string };
type StrategyHit = { hitAt: string; strategy: { name: string; source: string } };
type Candidate = {
  id: string;
  handle: string;
  displayName: string;
  bio: string | null;
  profileUrl: string | null;
  avatarUrl: string | null;
  location: string | null;
  source: string;
  score: number;
  reviewStatus: string;
  features: Feature[];
  reviews: Review[];
  strategyHits: StrategyHit[];
};

const FEATURE_LABELS: Record<string, string> = {
  tech_keyword_count: "技術キーワード数",
  founder_keyword_hit: "起業家キーワード",
  hackathon_count: "ハッカソン参加数",
  has_github: "GitHub有り",
  recent_post_count: "最近の投稿数",
  market_match: "市場マッチ",
  bio_exclude_hit: "除外条件ヒット",
};

const RATINGS = [
  { value: "great", label: "◎ かなり良い", color: "bg-emerald-100 text-emerald-700 hover:bg-emerald-200" },
  { value: "good", label: "○ 良い", color: "bg-blue-100 text-blue-700 hover:bg-blue-200" },
  { value: "meh", label: "△ 微妙", color: "bg-yellow-100 text-yellow-700 hover:bg-yellow-200" },
  { value: "skip", label: "✕ 対象外", color: "bg-red-100 text-red-700 hover:bg-red-200" },
] as const;

export default function CandidateDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const [candidate, setCandidate] = useState<Candidate | null>(null);
  const [note, setNote] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetch(`/api/candidates/${id}`)
      .then((r) => r.json())
      .then((d) => { setCandidate(d as Candidate); setLoading(false); })
      .catch(() => setLoading(false));
  }, [id]);

  async function submitReview(rating: string) {
    if (!candidate) return;
    setSubmitting(true);
    await fetch(`/api/candidates/${id}/review`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ rating, note: note || undefined }),
    });
    const res = await fetch(`/api/candidates/${id}`);
    setCandidate(await res.json() as Candidate);
    setNote("");
    setSubmitting(false);
  }

  if (loading) return <div className="text-gray-400 p-8 text-center">読み込み中...</div>;
  if (!candidate) return <div className="text-gray-400 p-8 text-center">候補が見つかりません</div>;

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2 text-sm text-gray-400">
        <Link href="/inbox" className="hover:text-gray-600">← Inbox</Link>
      </div>

      {/* プロフィール */}
      <div className="bg-white rounded-lg border border-gray-200 p-6">
        <div className="flex items-start gap-4">
          {candidate.avatarUrl ? (
            <img src={candidate.avatarUrl} alt="" className="w-16 h-16 rounded-full bg-gray-100" />
          ) : (
            <div className="w-16 h-16 rounded-full bg-gray-200 flex items-center justify-center text-2xl text-gray-400">
              {candidate.displayName[0]}
            </div>
          )}
          <div className="flex-1 min-w-0">
            <h1 className="text-xl font-semibold">{candidate.displayName}</h1>
            <div className="text-sm text-gray-400 mt-0.5">
              {candidate.handle}
              {candidate.location && ` · ${candidate.location}`}
              {" · "}
              <span className="capitalize">{candidate.source}</span>
            </div>
            {candidate.bio && (
              <p className="mt-3 text-sm text-gray-700 leading-relaxed">{candidate.bio}</p>
            )}
            {candidate.profileUrl && (
              <a
                href={candidate.profileUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-block mt-2 text-sm text-blue-500 hover:underline"
              >
                プロフィールを開く →
              </a>
            )}
          </div>
          <div className="text-right">
            <div className="text-3xl font-bold font-mono">{Math.round(candidate.score)}</div>
            <div className="text-xs text-gray-400 mt-1">スコア</div>
          </div>
        </div>
      </div>

      {/* スコア詳細 */}
      <div className="bg-white rounded-lg border border-gray-200 p-6">
        <h2 className="font-medium mb-4">スコア詳細</h2>
        <div className="space-y-2">
          {candidate.features.map((f) => (
            <div key={f.key} className="flex items-center justify-between text-sm">
              <span className="text-gray-600">{FEATURE_LABELS[f.key] ?? f.key}</span>
              <span className="font-mono font-medium">{f.value}</span>
            </div>
          ))}
          {candidate.features.length === 0 && (
            <p className="text-sm text-gray-400">特徴量データなし</p>
          )}
        </div>
      </div>

      {/* 発見経路 */}
      {candidate.strategyHits.length > 0 && (
        <div className="bg-white rounded-lg border border-gray-200 p-6">
          <h2 className="font-medium mb-3">発見経路</h2>
          <div className="space-y-2">
            {candidate.strategyHits.map((hit, i) => (
              <div key={i} className="text-sm flex items-center justify-between">
                <span className="text-gray-700">
                  戦略:「{hit.strategy.name}」({hit.strategy.source})
                </span>
                <span className="text-gray-400">
                  {new Date(hit.hitAt).toLocaleDateString("ja-JP")}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* レビュー入力 */}
      <div className="bg-white rounded-lg border border-gray-200 p-6">
        <h2 className="font-medium mb-4">レビュー</h2>
        <textarea
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="メモ (任意)"
          rows={2}
          className="w-full text-sm border border-gray-200 rounded px-3 py-2 mb-3 resize-none focus:outline-none focus:ring-1 focus:ring-gray-300"
        />
        <div className="flex gap-2">
          {RATINGS.map((r) => (
            <button
              key={r.value}
              onClick={() => submitReview(r.value)}
              disabled={submitting}
              className={`px-4 py-2 rounded text-sm font-medium transition-colors ${r.color} ${
                candidate.reviewStatus === r.value ? "ring-2 ring-current ring-offset-1" : ""
              } disabled:opacity-50`}
            >
              {r.label}
            </button>
          ))}
        </div>
      </div>

      {/* レビュー履歴 */}
      {candidate.reviews.length > 0 && (
        <div className="bg-white rounded-lg border border-gray-200 p-6">
          <h2 className="font-medium mb-4">レビュー履歴</h2>
          <div className="space-y-3">
            {candidate.reviews.map((r) => (
              <div key={r.id} className="text-sm flex items-start justify-between gap-4">
                <div>
                  <span className="font-medium">{r.rating}</span>
                  {r.note && <span className="text-gray-500 ml-2">「{r.note}」</span>}
                </div>
                <span className="text-gray-400 shrink-0">
                  {new Date(r.reviewedAt).toLocaleDateString("ja-JP")}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
