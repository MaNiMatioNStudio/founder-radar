"use client";

import { useEffect, useState, useCallback } from "react";

type EvolutionDraft = {
  id: string;
  status: string;
  proposedChanges: string; // JSON
  reasoning: string;
  newPersonaDraft: string;
  newExtractionDraft: string | null;
  newEvaluationDraft: string | null;
  baseVersionId: string;
  feedbackIds: string; // JSON
  createdAt: string;
  reviewedAt: string | null;
  reviewNote: string | null;
  baseVersion: { id: string; type: string; version: number };
};

const STATUS_COLORS: Record<string, string> = {
  pending: "bg-yellow-100 text-yellow-700",
  approved: "bg-green-100 text-green-700",
  rejected: "bg-red-100 text-red-700",
};

export default function EvolutionPage() {
  const [drafts, setDrafts] = useState<EvolutionDraft[]>([]);
  const [running, setRunning] = useState(false);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [editedPersona, setEditedPersona] = useState<Record<string, string>>({});
  const [reviewNote, setReviewNote] = useState<Record<string, string>>({});
  const [reviewing, setReviewing] = useState<string | null>(null);
  const [feedbackCount, setFeedbackCount] = useState<number | null>(null);

  const fetchDrafts = useCallback(async () => {
    const res = await fetch("/api/evolution");
    setDrafts(await res.json() as EvolutionDraft[]);
  }, []);

  useEffect(() => { void fetchDrafts(); }, [fetchDrafts]);

  async function runEvolution() {
    setRunning(true);
    const res = await fetch("/api/evolution", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    const data = await res.json() as { feedbackCount?: number; error?: string };
    setRunning(false);
    if (data.error) {
      alert(data.error);
      return;
    }
    setFeedbackCount(data.feedbackCount ?? null);
    await fetchDrafts();
  }

  async function review(draftId: string, action: "approve" | "reject") {
    setReviewing(draftId);
    await fetch(`/api/evolution/${draftId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action,
        reviewNote: reviewNote[draftId] ?? null,
        editedPersonaDraft: editedPersona[draftId] ?? undefined,
      }),
    });
    setReviewing(null);
    await fetchDrafts();
  }

  const pendingDrafts = drafts.filter((d) => d.status === "pending");
  const pastDrafts = drafts.filter((d) => d.status !== "pending");

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-semibold">Prompt Evolution</h1>
          <p className="text-sm text-gray-500 mt-1">
            フィードバックをもとにPersona Promptを改善します
          </p>
        </div>
        <button
          onClick={runEvolution}
          disabled={running}
          className="px-4 py-2 bg-purple-600 text-white text-sm rounded hover:bg-purple-700 disabled:opacity-50 font-medium"
        >
          {running ? "Evolution 実行中..." : "▶ Evolution 実行"}
        </button>
      </div>

      {feedbackCount !== null && (
        <div className="mb-4 p-3 bg-blue-50 border border-blue-200 rounded text-sm text-blue-700">
          {feedbackCount}件のフィードバックをもとにドラフトを生成しました
        </div>
      )}

      {/* 承認待ちドラフト */}
      {pendingDrafts.length > 0 && (
        <div className="mb-8">
          <h2 className="text-sm font-medium text-gray-700 mb-3 uppercase tracking-wide">
            承認待ちドラフト ({pendingDrafts.length})
          </h2>
          <div className="space-y-4">
            {pendingDrafts.map((draft) => {
              const changes = JSON.parse(draft.proposedChanges) as string[];
              const feedbackCount = (JSON.parse(draft.feedbackIds) as string[]).length;
              const isExpanded = expanded === draft.id;

              return (
                <div key={draft.id} className="bg-white rounded-lg border border-yellow-200 overflow-hidden">
                  <div className="p-4">
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-2">
                          <span className={`text-xs px-2 py-0.5 rounded ${STATUS_COLORS[draft.status]}`}>
                            {draft.status}
                          </span>
                          <span className="text-xs text-gray-400">
                            base: Persona v{draft.baseVersion.version}
                          </span>
                          <span className="text-xs text-gray-400">
                            フィードバック {feedbackCount}件から生成
                          </span>
                        </div>

                        <div className="mb-3">
                          <div className="text-xs text-gray-500 mb-1 font-medium">変更点</div>
                          <ul className="text-sm space-y-1">
                            {changes.map((c, i) => (
                              <li key={i} className="flex items-start gap-1.5">
                                <span className="text-green-500 mt-0.5">+</span>
                                <span>{c}</span>
                              </li>
                            ))}
                          </ul>
                        </div>

                        <div className="mb-3">
                          <div className="text-xs text-gray-500 mb-1 font-medium">変更理由</div>
                          <p className="text-sm text-gray-600">{draft.reasoning}</p>
                        </div>
                      </div>
                    </div>

                    <button
                      onClick={() => setExpanded(isExpanded ? null : draft.id)}
                      className="text-xs text-blue-500 hover:underline mb-3"
                    >
                      {isExpanded ? "プロンプトを折りたたむ" : "新しいPersona Promptを表示・編集"}
                    </button>

                    {isExpanded && (
                      <div className="mb-3">
                        <div className="text-xs text-gray-500 mb-1 font-medium">
                          新しいPersona Prompt（編集可能）
                        </div>
                        <textarea
                          value={editedPersona[draft.id] ?? draft.newPersonaDraft}
                          onChange={(e) =>
                            setEditedPersona({ ...editedPersona, [draft.id]: e.target.value })
                          }
                          rows={12}
                          className="w-full text-sm font-mono border border-gray-200 rounded px-3 py-2 resize-none focus:outline-none focus:ring-1 focus:ring-gray-300"
                        />
                      </div>
                    )}

                    <div className="flex items-center gap-2 mt-3">
                      <input
                        value={reviewNote[draft.id] ?? ""}
                        onChange={(e) => setReviewNote({ ...reviewNote, [draft.id]: e.target.value })}
                        placeholder="レビューメモ（任意）"
                        className="flex-1 text-sm border border-gray-200 rounded px-3 py-2 focus:outline-none focus:ring-1 focus:ring-gray-300"
                      />
                      <button
                        onClick={() => review(draft.id, "approve")}
                        disabled={reviewing === draft.id}
                        className="px-4 py-2 bg-green-600 text-white text-sm rounded hover:bg-green-700 disabled:opacity-50"
                      >
                        承認して適用
                      </button>
                      <button
                        onClick={() => review(draft.id, "reject")}
                        disabled={reviewing === draft.id}
                        className="px-4 py-2 border border-red-200 text-red-600 text-sm rounded hover:bg-red-50 disabled:opacity-50"
                      >
                        却下
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 過去のDraft履歴 */}
      {pastDrafts.length > 0 && (
        <div>
          <h2 className="text-sm font-medium text-gray-700 mb-3 uppercase tracking-wide">
            履歴 ({pastDrafts.length})
          </h2>
          <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 text-xs text-gray-500 uppercase">
                <tr>
                  <th className="px-4 py-2 text-left">日時</th>
                  <th className="px-4 py-2 text-left">Base</th>
                  <th className="px-4 py-2 text-left">変更点</th>
                  <th className="px-4 py-2 text-left">ステータス</th>
                  <th className="px-4 py-2 text-left">メモ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {pastDrafts.map((d) => {
                  const changes = JSON.parse(d.proposedChanges) as string[];
                  return (
                    <tr key={d.id} className="hover:bg-gray-50">
                      <td className="px-4 py-3 text-xs text-gray-500">
                        {new Date(d.createdAt).toLocaleDateString("ja-JP")}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs">
                        Persona v{d.baseVersion.version}
                      </td>
                      <td className="px-4 py-3 text-xs text-gray-600">
                        {changes[0]}{changes.length > 1 ? ` +${changes.length - 1}` : ""}
                      </td>
                      <td className="px-4 py-3">
                        <span className={`text-xs px-2 py-0.5 rounded ${STATUS_COLORS[d.status]}`}>
                          {d.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs text-gray-400">{d.reviewNote ?? "—"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {drafts.length === 0 && (
        <div className="bg-white rounded-lg border border-gray-200 p-12 text-center">
          <div className="text-gray-400 text-sm mb-2">Evolutionドラフトがありません</div>
          <div className="text-gray-300 text-xs">
            候補にフィードバックを付けてから「▶ Evolution 実行」を押してください
          </div>
        </div>
      )}
    </div>
  );
}
