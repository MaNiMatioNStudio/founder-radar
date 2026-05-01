"use client";

import { useEffect, useState } from "react";

type DashboardData = {
  totalCandidates: number;
  weeklyNew: number;
  weeklyFetched: number;
  reviewDist: Record<string, number>;
  strategyStats: { id: string; name: string; source: string; hitCount: number }[];
  recentRuns: {
    id: string;
    source: string;
    fetchedCount: number;
    newCount: number;
    status: string;
    startedAt: string;
  }[];
};

const REVIEW_LABELS: Record<string, string> = {
  great: "◎ かなり良い",
  good: "○ 良い",
  meh: "△ 微妙",
  skip: "✕ 対象外",
};

const REVIEW_COLORS: Record<string, string> = {
  great: "bg-emerald-100 text-emerald-700",
  good: "bg-blue-100 text-blue-700",
  meh: "bg-yellow-100 text-yellow-700",
  skip: "bg-red-100 text-red-500",
};

export default function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);

  useEffect(() => {
    fetch("/api/dashboard")
      .then((r) => r.json())
      .then((d) => setData(d as DashboardData));
  }, []);

  if (!data) return <div className="text-gray-400 p-8 text-center">読み込み中...</div>;

  const totalReviews = Object.values(data.reviewDist).reduce((s, n) => s + n, 0);

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-semibold">Dashboard</h1>

      {/* サマリーカード */}
      <div className="grid grid-cols-3 gap-4">
        {[
          { label: "総候補数", value: data.totalCandidates },
          { label: "今週の新規候補", value: data.weeklyNew },
          { label: "今週の取得件数", value: data.weeklyFetched },
        ].map((item) => (
          <div
            key={item.label}
            className="bg-white rounded-lg border border-gray-200 p-5"
          >
            <div className="text-3xl font-bold font-mono">{item.value}</div>
            <div className="text-sm text-gray-500 mt-1">{item.label}</div>
          </div>
        ))}
      </div>

      {/* レビュー分布 */}
      <div className="bg-white rounded-lg border border-gray-200 p-6">
        <h2 className="font-medium mb-4">レビュー分布 (計 {totalReviews}件)</h2>
        {totalReviews === 0 ? (
          <p className="text-sm text-gray-400">レビューはまだありません</p>
        ) : (
          <div className="flex flex-wrap gap-3">
            {Object.entries(REVIEW_LABELS).map(([key, label]) => {
              const count = data.reviewDist[key] ?? 0;
              const pct = totalReviews > 0 ? Math.round((count / totalReviews) * 100) : 0;
              return (
                <div
                  key={key}
                  className={`flex items-center gap-2 px-3 py-2 rounded ${REVIEW_COLORS[key]}`}
                >
                  <span className="text-sm font-medium">{label}</span>
                  <span className="text-lg font-bold font-mono">{count}</span>
                  <span className="text-xs opacity-70">({pct}%)</span>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 戦略別ヒット数 */}
      <div className="bg-white rounded-lg border border-gray-200 p-6">
        <h2 className="font-medium mb-4">戦略別ヒット数</h2>
        {data.strategyStats.length === 0 ? (
          <p className="text-sm text-gray-400">戦略がまだありません</p>
        ) : (
          <table className="w-full text-sm">
            <thead className="text-gray-500 text-xs uppercase">
              <tr>
                <th className="text-left pb-2">戦略名</th>
                <th className="text-left pb-2">ソース</th>
                <th className="text-right pb-2">ヒット数</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {data.strategyStats.map((s) => (
                <tr key={s.id}>
                  <td className="py-2 font-medium">{s.name}</td>
                  <td className="py-2 text-gray-500">{s.source}</td>
                  <td className="py-2 text-right font-mono">{s.hitCount}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* 直近の収集ラン */}
      <div className="bg-white rounded-lg border border-gray-200 p-6">
        <h2 className="font-medium mb-4">直近の収集ラン</h2>
        {data.recentRuns.length === 0 ? (
          <p className="text-sm text-gray-400">収集履歴がありません</p>
        ) : (
          <table className="w-full text-sm">
            <thead className="text-gray-500 text-xs uppercase">
              <tr>
                <th className="text-left pb-2">日時</th>
                <th className="text-left pb-2">ソース</th>
                <th className="text-right pb-2">取得</th>
                <th className="text-right pb-2">新規</th>
                <th className="text-left pb-2 pl-4">ステータス</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {data.recentRuns.map((r) => (
                <tr key={r.id}>
                  <td className="py-2 text-gray-500">
                    {new Date(r.startedAt).toLocaleString("ja-JP", {
                      month: "numeric",
                      day: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </td>
                  <td className="py-2">{r.source}</td>
                  <td className="py-2 text-right font-mono">{r.fetchedCount}</td>
                  <td className="py-2 text-right font-mono">{r.newCount}</td>
                  <td className="py-2 pl-4">
                    <span
                      className={`text-xs px-2 py-0.5 rounded ${
                        r.status === "done"
                          ? "bg-green-100 text-green-700"
                          : r.status === "failed"
                          ? "bg-red-100 text-red-600"
                          : "bg-yellow-100 text-yellow-700"
                      }`}
                    >
                      {r.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
