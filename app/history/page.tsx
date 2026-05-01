"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

type Review = {
  id: string;
  rating: string;
  note: string | null;
  reviewedAt: string;
  candidate: { id: string; handle: string; displayName: string; source: string };
};

const RATING_LABELS: Record<string, string> = {
  great: "◎ かなり良い",
  good: "○ 良い",
  meh: "△ 微妙",
  skip: "✕ 対象外",
};

const RATING_COLORS: Record<string, string> = {
  great: "bg-emerald-100 text-emerald-700",
  good: "bg-blue-100 text-blue-700",
  meh: "bg-yellow-100 text-yellow-700",
  skip: "bg-red-100 text-red-500",
};

export default function HistoryPage() {
  const [reviews, setReviews] = useState<Review[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const limit = 30;

  useEffect(() => {
    fetch(`/api/history?page=${page}&limit=${limit}`)
      .then((r) => r.json())
      .then((d) => {
        setReviews((d as { reviews: Review[]; total: number }).reviews);
        setTotal((d as { reviews: Review[]; total: number }).total);
      });
  }, [page]);

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-xl font-semibold">Review History</h1>
        <span className="text-sm text-gray-400">{total}件</span>
      </div>

      <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
        {reviews.length === 0 ? (
          <div className="p-8 text-center text-gray-400">レビュー履歴がありません</div>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-gray-500 text-xs uppercase">
              <tr>
                <th className="px-4 py-3 text-left">日時</th>
                <th className="px-4 py-3 text-left">候補者</th>
                <th className="px-4 py-3 text-left w-32">評価</th>
                <th className="px-4 py-3 text-left">メモ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {reviews.map((r) => (
                <tr key={r.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3 text-gray-400 whitespace-nowrap">
                    {new Date(r.reviewedAt).toLocaleString("ja-JP", {
                      month: "numeric",
                      day: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </td>
                  <td className="px-4 py-3">
                    <Link
                      href={`/candidates/${r.candidate.id}`}
                      className="hover:text-blue-600"
                    >
                      <div className="font-medium">{r.candidate.displayName}</div>
                      <div className="text-xs text-gray-400">{r.candidate.handle}</div>
                    </Link>
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`text-xs px-2 py-0.5 rounded ${RATING_COLORS[r.rating] ?? ""}`}
                    >
                      {RATING_LABELS[r.rating] ?? r.rating}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-gray-500">{r.note ?? "-"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {total > limit && (
        <div className="flex gap-2 mt-4 justify-center">
          <button
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page === 1}
            className="text-sm px-3 py-1 border border-gray-200 rounded disabled:opacity-40 hover:bg-gray-50"
          >
            前へ
          </button>
          <span className="text-sm self-center text-gray-500">
            {page} / {Math.ceil(total / limit)}
          </span>
          <button
            onClick={() => setPage((p) => p + 1)}
            disabled={page >= Math.ceil(total / limit)}
            className="text-sm px-3 py-1 border border-gray-200 rounded disabled:opacity-40 hover:bg-gray-50"
          >
            次へ
          </button>
        </div>
      )}
    </div>
  );
}
