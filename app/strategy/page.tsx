"use client";

import { useEffect, useState } from "react";

type Strategy = {
  id: string;
  name: string;
  source: string;
  keywords: string;
  bioMustContain: string | null;
  bioExclude: string | null;
  targetMarkets: string | null;
  isActive: boolean;
  _count: { hits: number };
};

const EMPTY_FORM = {
  name: "",
  source: "connpass",
  keywords: "",
  bioMustContain: "",
  bioExclude: "",
  targetMarkets: "",
};

function parseJsonArray(s: string | null | undefined): string {
  if (!s) return "";
  try {
    return (JSON.parse(s) as string[]).join("\n");
  } catch {
    return s;
  }
}

function toJsonArray(s: string): string[] {
  return s
    .split("\n")
    .map((x) => x.trim())
    .filter(Boolean);
}

export default function StrategyPage() {
  const [strategies, setStrategies] = useState<Strategy[]>([]);
  const [editing, setEditing] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [loading, setLoading] = useState(false);

  async function fetchStrategies() {
    const res = await fetch("/api/strategies");
    setStrategies(await res.json() as Strategy[]);
  }

  useEffect(() => { fetchStrategies(); }, []);

  function startNew() {
    setEditing("new");
    setForm(EMPTY_FORM);
  }

  function startEdit(s: Strategy) {
    setEditing(s.id);
    setForm({
      name: s.name,
      source: s.source,
      keywords: parseJsonArray(s.keywords),
      bioMustContain: parseJsonArray(s.bioMustContain),
      bioExclude: parseJsonArray(s.bioExclude),
      targetMarkets: parseJsonArray(s.targetMarkets),
    });
  }

  async function save() {
    setLoading(true);
    const body = {
      name: form.name,
      source: form.source,
      keywords: toJsonArray(form.keywords),
      bioMustContain: toJsonArray(form.bioMustContain),
      bioExclude: toJsonArray(form.bioExclude),
      targetMarkets: toJsonArray(form.targetMarkets),
    };

    if (editing === "new") {
      await fetch("/api/strategies", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
    } else {
      await fetch(`/api/strategies/${editing}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
    }
    setEditing(null);
    setLoading(false);
    fetchStrategies();
  }

  async function toggleActive(s: Strategy) {
    await fetch(`/api/strategies/${s.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !s.isActive }),
    });
    fetchStrategies();
  }

  async function deleteStrategy(id: string) {
    if (!confirm("削除しますか？")) return;
    await fetch(`/api/strategies/${id}`, { method: "DELETE" });
    fetchStrategies();
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-xl font-semibold">Search Strategy Console</h1>
        <button
          onClick={startNew}
          className="text-sm px-3 py-1.5 bg-gray-800 text-white rounded hover:bg-gray-700"
        >
          + 新規追加
        </button>
      </div>

      {/* 戦略一覧 */}
      <div className="bg-white rounded-lg border border-gray-200 overflow-hidden mb-6">
        {strategies.length === 0 ? (
          <div className="p-8 text-center text-gray-400">
            戦略がありません。「新規追加」から作成してください。
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-gray-500 text-xs uppercase">
              <tr>
                <th className="px-4 py-3 text-left">名前</th>
                <th className="px-4 py-3 text-left w-24">ソース</th>
                <th className="px-4 py-3 text-left w-16">ヒット数</th>
                <th className="px-4 py-3 text-left w-16">有効</th>
                <th className="px-4 py-3 text-right w-24">操作</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {strategies.map((s) => (
                <tr key={s.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3 font-medium">{s.name}</td>
                  <td className="px-4 py-3 text-gray-500">{s.source}</td>
                  <td className="px-4 py-3 font-mono">{s._count.hits}</td>
                  <td className="px-4 py-3">
                    <button
                      onClick={() => toggleActive(s)}
                      className={`text-xs px-2 py-0.5 rounded ${
                        s.isActive
                          ? "bg-green-100 text-green-700"
                          : "bg-gray-100 text-gray-500"
                      }`}
                    >
                      {s.isActive ? "有効" : "無効"}
                    </button>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      onClick={() => startEdit(s)}
                      className="text-xs text-blue-500 hover:underline mr-3"
                    >
                      編集
                    </button>
                    <button
                      onClick={() => deleteStrategy(s.id)}
                      className="text-xs text-red-400 hover:underline"
                    >
                      削除
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* 編集フォーム */}
      {editing && (
        <div className="bg-white rounded-lg border border-gray-200 p-6">
          <h2 className="font-medium mb-4">
            {editing === "new" ? "新規戦略" : "戦略を編集"}
          </h2>
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-xs text-gray-500 mb-1 block">名前</label>
                <input
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full text-sm border border-gray-200 rounded px-3 py-2 focus:outline-none focus:ring-1 focus:ring-gray-300"
                  placeholder="AIスタートアップ"
                />
              </div>
              <div>
                <label className="text-xs text-gray-500 mb-1 block">ソース</label>
                <select
                  value={form.source}
                  onChange={(e) => setForm({ ...form, source: e.target.value })}
                  className="w-full text-sm border border-gray-200 rounded px-3 py-2"
                >
                  <option value="connpass">Connpass</option>
                  <option value="x">X</option>
                </select>
              </div>
            </div>

            <div>
              <label className="text-xs text-gray-500 mb-1 block">
                キーワード (1行1語)
              </label>
              <textarea
                value={form.keywords}
                onChange={(e) => setForm({ ...form, keywords: e.target.value })}
                rows={4}
                className="w-full text-sm border border-gray-200 rounded px-3 py-2 resize-none focus:outline-none focus:ring-1 focus:ring-gray-300 font-mono"
                placeholder="スタートアップ&#10;プロダクト&#10;個人開発"
              />
            </div>

            <div className="grid grid-cols-3 gap-4">
              <div>
                <label className="text-xs text-gray-500 mb-1 block">
                  bio必須キーワード
                </label>
                <textarea
                  value={form.bioMustContain}
                  onChange={(e) => setForm({ ...form, bioMustContain: e.target.value })}
                  rows={3}
                  className="w-full text-sm border border-gray-200 rounded px-3 py-2 resize-none focus:outline-none focus:ring-1 focus:ring-gray-300 font-mono"
                  placeholder="エンジニア&#10;開発"
                />
              </div>
              <div>
                <label className="text-xs text-gray-500 mb-1 block">
                  bio除外キーワード
                </label>
                <textarea
                  value={form.bioExclude}
                  onChange={(e) => setForm({ ...form, bioExclude: e.target.value })}
                  rows={3}
                  className="w-full text-sm border border-gray-200 rounded px-3 py-2 resize-none focus:outline-none focus:ring-1 focus:ring-gray-300 font-mono"
                  placeholder="採用&#10;エージェント"
                />
              </div>
              <div>
                <label className="text-xs text-gray-500 mb-1 block">
                  対象市場
                </label>
                <textarea
                  value={form.targetMarkets}
                  onChange={(e) => setForm({ ...form, targetMarkets: e.target.value })}
                  rows={3}
                  className="w-full text-sm border border-gray-200 rounded px-3 py-2 resize-none focus:outline-none focus:ring-1 focus:ring-gray-300 font-mono"
                  placeholder="SaaS&#10;AI&#10;FinTech"
                />
              </div>
            </div>

            <div className="flex gap-2 pt-2">
              <button
                onClick={save}
                disabled={loading || !form.name}
                className="text-sm px-4 py-2 bg-gray-800 text-white rounded hover:bg-gray-700 disabled:opacity-50"
              >
                {loading ? "保存中..." : "保存"}
              </button>
              <button
                onClick={() => setEditing(null)}
                className="text-sm px-4 py-2 border border-gray-200 rounded hover:bg-gray-50"
              >
                キャンセル
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
