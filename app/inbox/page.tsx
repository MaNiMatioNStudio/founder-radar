"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";

type Candidate = {
  id: string;
  handle: string;
  displayName: string;
  bio: string | null;
  source: string;
  score: number;
  reviewStatus: string;
  avatarUrl: string | null;
  // Prompt-driven scores
  entrepreneurScore: number | null;
  executionScore: number | null;
  marketScore: number | null;
  evaluationEvidence: string | null;
  evaluationRedFlags: string | null;
  extractionSignals: string | null;
  extractionConfidence: number | null;
  promptSetId: string | null;
  _count: { reviews: number };
};

const RATINGS = [
  { value: "great", label: "◎", title: "かなり良い", color: "bg-emerald-100 text-emerald-700 hover:bg-emerald-200" },
  { value: "good", label: "○", title: "良い", color: "bg-blue-100 text-blue-700 hover:bg-blue-200" },
  { value: "meh", label: "△", title: "微妙", color: "bg-yellow-100 text-yellow-700 hover:bg-yellow-200" },
  { value: "skip", label: "✕", title: "対象外", color: "bg-red-100 text-red-700 hover:bg-red-200" },
] as const;

const STATUS_COLORS: Record<string, string> = {
  pending: "text-gray-500",
  great: "text-emerald-600 font-medium",
  good: "text-blue-600 font-medium",
  meh: "text-yellow-600 font-medium",
  skip: "text-red-400 line-through",
};

const VERDICTS = [
  { value: "good", label: "良い候補", color: "bg-green-100 text-green-700 hover:bg-green-200" },
  { value: "bad", label: "違う", color: "bg-red-100 text-red-700 hover:bg-red-200" },
  { value: "unsure", label: "要観察", color: "bg-gray-100 text-gray-600 hover:bg-gray-200" },
] as const;

function ScoreBar({ value, max = 100 }: { value: number | null; max?: number }) {
  if (value === null) return <span className="text-gray-300 text-xs">—</span>;
  const pct = (value / max) * 100;
  const color = pct >= 70 ? "bg-green-400" : pct >= 40 ? "bg-yellow-400" : "bg-red-300";
  return (
    <div className="flex items-center gap-1.5">
      <div className="w-16 bg-gray-100 rounded-full h-1.5">
        <div className={`h-1.5 rounded-full ${color}`} style={{ width: `${pct}%` }} />
      </div>
      <span className="text-xs font-mono">{value}</span>
    </div>
  );
}

export default function InboxPage() {
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState("");
  const [source, setSource] = useState("");
  const [loading, setLoading] = useState(false);
  const [collecting, setCollecting] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState<string | null>(null);
  const [feedbackComment, setFeedbackComment] = useState("");
  const [submittingFeedback, setSubmittingFeedback] = useState(false);

  const fetchCandidates = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams({
      page: String(page),
      limit: "20",
      sort: "score",
      order: "desc",
      ...(status ? { status } : {}),
      ...(source ? { source } : {}),
    });
    const res = await fetch(`/api/candidates?${params}`);
    const data = await res.json() as { candidates: Candidate[]; total: number };
    setCandidates(data.candidates);
    setTotal(data.total);
    setLoading(false);
  }, [page, status, source]);

  useEffect(() => { void fetchCandidates(); }, [fetchCandidates]);

  async function review(candidateId: string, rating: string) {
    await fetch(`/api/candidates/${candidateId}/review`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ rating }),
    });
    void fetchCandidates();
  }

  async function submitFeedback(candidateId: string, verdict: string) {
    setSubmittingFeedback(true);
    await fetch(`/api/candidates/${candidateId}/feedback`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ verdict, comment: feedbackComment || undefined }),
    });
    setSubmittingFeedback(false);
    setFeedbackOpen(null);
    setFeedbackComment("");
  }

  async function triggerCollect(src: string, usePromptEngine = false) {
    setCollecting(true);
    await fetch("/api/collect", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ source: src, usePromptEngine }),
    });
    setCollecting(false);
    void fetchCandidates();
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-xl font-semibold">Candidate Inbox</h1>
        <div className="flex gap-2">
          <button
            onClick={() => triggerCollect("x-api", false)}
            disabled={collecting}
            className="text-sm px-3 py-1.5 bg-gray-800 text-white rounded hover:bg-gray-700 disabled:opacity-50"
          >
            {collecting ? "収集中..." : "X API 収集"}
          </button>
          <button
            onClick={() => triggerCollect("x-api", true)}
            disabled={collecting}
            className="text-sm px-3 py-1.5 bg-purple-600 text-white rounded hover:bg-purple-700 disabled:opacity-50"
          >
            {collecting ? "収集中..." : "✦ Prompt収集"}
          </button>
        </div>
      </div>

      {/* フィルター */}
      <div className="flex gap-3 mb-4">
        <select
          value={status}
          onChange={(e) => { setStatus(e.target.value); setPage(1); }}
          className="text-sm border border-gray-200 rounded px-2 py-1"
        >
          <option value="">全ステータス</option>
          <option value="pending">未レビュー</option>
          <option value="great">◎ かなり良い</option>
          <option value="good">○ 良い</option>
          <option value="meh">△ 微妙</option>
          <option value="skip">✕ 対象外</option>
        </select>
        <select
          value={source}
          onChange={(e) => { setSource(e.target.value); setPage(1); }}
          className="text-sm border border-gray-200 rounded px-2 py-1"
        >
          <option value="">全ソース</option>
          <option value="x-api">X API</option>
          <option value="connpass">Connpass</option>
        </select>
        <span className="text-sm text-gray-500 self-center">{total}件</span>
      </div>

      {/* 候補一覧 */}
      <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-gray-400">読み込み中...</div>
        ) : candidates.length === 0 ? (
          <div className="p-8 text-center text-gray-400">
            候補がありません。「Prompt収集」を実行してください。
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-gray-500 text-xs uppercase">
              <tr>
                <th className="px-4 py-3 text-left">候補者</th>
                <th className="px-4 py-3 text-left w-32">スコア</th>
                <th className="px-4 py-3 text-left w-24">起業確度</th>
                <th className="px-4 py-3 text-left w-24">実行力</th>
                <th className="px-4 py-3 text-left w-24">市場性</th>
                <th className="px-4 py-3 text-left w-20">ステータス</th>
                <th className="px-4 py-3 text-right w-56">アクション</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {candidates.map((c) => (
                <>
                  <tr key={c.id} className="hover:bg-gray-50 transition-colors">
                    <td className="px-4 py-3">
                      <Link href={`/candidates/${c.id}`} className="flex items-center gap-3 group">
                        {c.avatarUrl ? (
                          <img src={c.avatarUrl} alt="" className="w-8 h-8 rounded-full bg-gray-200" />
                        ) : (
                          <div className="w-8 h-8 rounded-full bg-gray-200 flex items-center justify-center text-gray-400 text-xs">
                            {c.displayName[0]}
                          </div>
                        )}
                        <div>
                          <div className="font-medium text-gray-900 group-hover:text-blue-600">
                            {c.displayName}
                          </div>
                          <div className="text-gray-400 text-xs">@{c.handle}</div>
                          {c.extractionSignals && (
                            <div className="text-xs text-purple-500 mt-0.5 truncate max-w-[200px]">
                              {(JSON.parse(c.extractionSignals) as string[]).slice(0, 2).join(" · ")}
                            </div>
                          )}
                        </div>
                      </Link>
                    </td>
                    <td className="px-4 py-3 font-mono font-medium">{Math.round(c.score)}</td>
                    <td className="px-4 py-3"><ScoreBar value={c.entrepreneurScore} /></td>
                    <td className="px-4 py-3"><ScoreBar value={c.executionScore} /></td>
                    <td className="px-4 py-3"><ScoreBar value={c.marketScore} /></td>
                    <td className={`px-4 py-3 text-xs ${STATUS_COLORS[c.reviewStatus] ?? ""}`}>
                      {c.reviewStatus === "pending" ? "未レビュー" : c.reviewStatus}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex gap-1 justify-end items-center">
                        {/* レビュー */}
                        {RATINGS.map((r) => (
                          <button
                            key={r.value}
                            onClick={() => review(c.id, r.value)}
                            title={r.title}
                            className={`px-1.5 py-0.5 rounded text-xs font-medium transition-colors ${r.color} ${
                              c.reviewStatus === r.value ? "ring-2 ring-offset-1 ring-current" : ""
                            }`}
                          >
                            {r.label}
                          </button>
                        ))}
                        <div className="w-px h-4 bg-gray-200 mx-1" />
                        {/* Feedbackボタン */}
                        <button
                          onClick={() => setFeedbackOpen(feedbackOpen === c.id ? null : c.id)}
                          className="text-xs px-2 py-0.5 rounded bg-purple-100 text-purple-700 hover:bg-purple-200"
                          title="Evolutionフィードバック"
                        >
                          FB
                        </button>
                      </div>
                    </td>
                  </tr>
                  {/* Feedbackパネル */}
                  {feedbackOpen === c.id && (
                    <tr key={`${c.id}-feedback`}>
                      <td colSpan={7} className="px-4 py-3 bg-purple-50 border-t border-purple-100">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xs text-purple-600 font-medium">
                            Evolution フィードバック:
                          </span>
                          {VERDICTS.map((v) => (
                            <button
                              key={v.value}
                              onClick={() => submitFeedback(c.id, v.value)}
                              disabled={submittingFeedback}
                              className={`text-xs px-3 py-1 rounded ${v.color} disabled:opacity-50`}
                            >
                              {v.label}
                            </button>
                          ))}
                          <input
                            value={feedbackComment}
                            onChange={(e) => setFeedbackComment(e.target.value)}
                            placeholder="コメント（任意）: こういう人を増やしたい / 何が違ったか..."
                            className="flex-1 text-xs border border-purple-200 rounded px-3 py-1 focus:outline-none focus:ring-1 focus:ring-purple-300 min-w-[200px]"
                            onKeyDown={(e) => {
                              if (e.key === "Enter" && feedbackComment) {
                                void submitFeedback(c.id, "unsure");
                              }
                            }}
                          />
                        </div>
                      </td>
                    </tr>
                  )}
                </>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* ページネーション */}
      {total > 20 && (
        <div className="flex gap-2 mt-4 justify-center">
          <button
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page === 1}
            className="text-sm px-3 py-1 border border-gray-200 rounded disabled:opacity-40 hover:bg-gray-50"
          >
            前へ
          </button>
          <span className="text-sm self-center text-gray-500">
            {page} / {Math.ceil(total / 20)}
          </span>
          <button
            onClick={() => setPage((p) => p + 1)}
            disabled={page >= Math.ceil(total / 20)}
            className="text-sm px-3 py-1 border border-gray-200 rounded disabled:opacity-40 hover:bg-gray-50"
          >
            次へ
          </button>
        </div>
      )}
    </div>
  );
}
