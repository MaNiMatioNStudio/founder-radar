"use client";

import { useEffect, useState, useCallback } from "react";

type PromptVersion = {
  id: string;
  type: string;
  version: number;
  content: string;
  variables: string | null;
  parentId: string | null;
  status: string;
  createdBy: string;
  changeSummary: string | null;
  createdAt: string;
};

type PromptSet = {
  id: string;
  name: string;
  isCurrent: boolean;
  activatedAt: string | null;
  createdAt: string;
  personaVersion: { id: string; version: number; status: string };
  extractionVersion: { id: string; version: number; status: string };
  evaluationVersion: { id: string; version: number; status: string };
  metrics: { candidatesFound: number; feedbackCount: number; approvalRate: number | null };
};

const TYPE_LABELS: Record<string, string> = {
  persona: "Persona",
  extraction: "Extraction",
  evaluation: "Evaluation",
};

const TYPE_COLORS: Record<string, string> = {
  persona: "bg-purple-100 text-purple-700",
  extraction: "bg-blue-100 text-blue-700",
  evaluation: "bg-green-100 text-green-700",
};

const STATUS_COLORS: Record<string, string> = {
  draft: "text-gray-400",
  active: "text-green-600 font-medium",
  archived: "text-gray-300 line-through",
};

export default function PromptStudioPage() {
  const [versions, setVersions] = useState<PromptVersion[]>([]);
  const [sets, setSets] = useState<PromptSet[]>([]);
  const [selectedType, setSelectedType] = useState<string>("persona");
  const [selectedVersion, setSelectedVersion] = useState<PromptVersion | null>(null);
  const [editing, setEditing] = useState(false);
  const [editorContent, setEditorContent] = useState("");
  const [editorSummary, setEditorSummary] = useState("");
  const [saving, setSaving] = useState(false);
  const [activeTab, setActiveTab] = useState<"editor" | "sets">("editor");

  // New PromptSet form
  const [newSetForm, setNewSetForm] = useState({
    name: "",
    personaVersionId: "",
    extractionVersionId: "",
    evaluationVersionId: "",
  });
  const [creatingSet, setCreatingSet] = useState(false);

  const fetchVersions = useCallback(async () => {
    const res = await fetch(`/api/prompts/versions?type=${selectedType}`);
    const data = await res.json() as PromptVersion[];
    setVersions(data);
    if (data.length > 0 && !selectedVersion) {
      setSelectedVersion(data[0]);
      setEditorContent(data[0].content);
    }
  }, [selectedType, selectedVersion]);

  const fetchSets = useCallback(async () => {
    const res = await fetch("/api/prompts/sets");
    setSets(await res.json() as PromptSet[]);
  }, []);

  useEffect(() => { void fetchVersions(); }, [selectedType]);
  useEffect(() => { void fetchSets(); }, []);

  function selectVersion(v: PromptVersion) {
    setSelectedVersion(v);
    setEditorContent(v.content);
    setEditorSummary("");
    setEditing(false);
  }

  async function saveNewVersion() {
    if (!selectedVersion) return;
    setSaving(true);
    await fetch("/api/prompts/versions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: selectedVersion.type,
        content: editorContent,
        parentId: selectedVersion.id,
        changeSummary: editorSummary || null,
      }),
    });
    setSaving(false);
    setEditing(false);
    setEditorSummary("");
    setSelectedVersion(null);
    await fetchVersions();
  }

  async function activateVersion(id: string) {
    await fetch(`/api/prompts/versions/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "active" }),
    });
    await fetchVersions();
  }

  async function activateSet(id: string) {
    await fetch(`/api/prompts/sets/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isCurrent: true }),
    });
    await fetchSets();
  }

  async function createSet() {
    setCreatingSet(true);
    await fetch("/api/prompts/sets", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(newSetForm),
    });
    setCreatingSet(false);
    setNewSetForm({ name: "", personaVersionId: "", extractionVersionId: "", evaluationVersionId: "" });
    await fetchSets();
  }

  const filteredVersions = versions.filter((v) => v.type === selectedType);

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-xl font-semibold">Prompt Studio</h1>
        <div className="flex gap-2">
          {(["persona", "extraction", "evaluation"] as const).map((t) => (
            <button
              key={t}
              onClick={() => { setSelectedType(t); setSelectedVersion(null); }}
              className={`text-xs px-3 py-1.5 rounded font-medium transition-colors ${
                selectedType === t
                  ? TYPE_COLORS[t]
                  : "bg-gray-100 text-gray-500 hover:bg-gray-200"
              }`}
            >
              {TYPE_LABELS[t]}
            </button>
          ))}
        </div>
      </div>

      <div className="flex gap-2 mb-4 border-b border-gray-200">
        <button
          onClick={() => setActiveTab("editor")}
          className={`text-sm px-4 py-2 border-b-2 transition-colors ${
            activeTab === "editor" ? "border-gray-800 text-gray-900" : "border-transparent text-gray-500"
          }`}
        >
          Editor
        </button>
        <button
          onClick={() => setActiveTab("sets")}
          className={`text-sm px-4 py-2 border-b-2 transition-colors ${
            activeTab === "sets" ? "border-gray-800 text-gray-900" : "border-transparent text-gray-500"
          }`}
        >
          Prompt Sets
        </button>
      </div>

      {activeTab === "editor" && (
        <div className="grid grid-cols-[240px_1fr] gap-4">
          {/* Version list */}
          <div className="bg-white rounded-lg border border-gray-200 overflow-hidden self-start">
            <div className="px-3 py-2 bg-gray-50 text-xs font-medium text-gray-500 uppercase">
              Versions
            </div>
            {filteredVersions.length === 0 ? (
              <div className="p-4 text-xs text-gray-400 text-center">
                バージョンがありません
              </div>
            ) : (
              <div className="divide-y divide-gray-100">
                {filteredVersions.map((v) => (
                  <button
                    key={v.id}
                    onClick={() => selectVersion(v)}
                    className={`w-full text-left px-3 py-2.5 hover:bg-gray-50 transition-colors ${
                      selectedVersion?.id === v.id ? "bg-blue-50" : ""
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-mono">v{v.version}</span>
                      <span className={`text-xs ${STATUS_COLORS[v.status]}`}>
                        {v.status}
                      </span>
                    </div>
                    {v.changeSummary && (
                      <div className="text-xs text-gray-400 mt-0.5 truncate">{v.changeSummary}</div>
                    )}
                    <div className="text-xs text-gray-300 mt-0.5">
                      {v.createdBy === "evolution_engine" ? "🤖" : "👤"}{" "}
                      {new Date(v.createdAt).toLocaleDateString("ja-JP")}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Editor */}
          <div className="bg-white rounded-lg border border-gray-200 p-4">
            {selectedVersion ? (
              <>
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <span className={`text-xs px-2 py-0.5 rounded ${TYPE_COLORS[selectedVersion.type]}`}>
                      {TYPE_LABELS[selectedVersion.type]}
                    </span>
                    <span className="font-mono text-sm">v{selectedVersion.version}</span>
                    <span className={`text-xs ${STATUS_COLORS[selectedVersion.status]}`}>
                      {selectedVersion.status}
                    </span>
                  </div>
                  <div className="flex gap-2">
                    {selectedVersion.status !== "active" && (
                      <button
                        onClick={() => activateVersion(selectedVersion.id)}
                        className="text-xs px-2 py-1 bg-green-100 text-green-700 rounded hover:bg-green-200"
                      >
                        有効化
                      </button>
                    )}
                    {!editing && (
                      <button
                        onClick={() => setEditing(true)}
                        className="text-xs px-2 py-1 bg-gray-100 text-gray-700 rounded hover:bg-gray-200"
                      >
                        編集して新バージョン
                      </button>
                    )}
                  </div>
                </div>

                <textarea
                  value={editorContent}
                  onChange={(e) => setEditorContent(e.target.value)}
                  readOnly={!editing}
                  rows={18}
                  className={`w-full text-sm font-mono border border-gray-200 rounded px-3 py-2 resize-none focus:outline-none focus:ring-1 focus:ring-gray-300 ${
                    editing ? "bg-white" : "bg-gray-50 text-gray-600"
                  }`}
                />

                {editing && (
                  <div className="mt-3 space-y-2">
                    <input
                      value={editorSummary}
                      onChange={(e) => setEditorSummary(e.target.value)}
                      placeholder="変更サマリー（例: 技術系起業家の比重を上げた）"
                      className="w-full text-sm border border-gray-200 rounded px-3 py-2 focus:outline-none focus:ring-1 focus:ring-gray-300"
                    />
                    <div className="flex gap-2">
                      <button
                        onClick={saveNewVersion}
                        disabled={saving}
                        className="text-sm px-4 py-2 bg-gray-800 text-white rounded hover:bg-gray-700 disabled:opacity-50"
                      >
                        {saving ? "保存中..." : "新バージョンとして保存"}
                      </button>
                      <button
                        onClick={() => { setEditing(false); setEditorContent(selectedVersion.content); }}
                        className="text-sm px-4 py-2 border border-gray-200 rounded hover:bg-gray-50"
                      >
                        キャンセル
                      </button>
                    </div>
                  </div>
                )}
              </>
            ) : (
              <div className="flex items-center justify-center h-64 text-gray-400 text-sm">
                左のバージョンを選択してください
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === "sets" && (
        <div className="space-y-4">
          {/* PromptSet一覧 */}
          <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
            <div className="px-4 py-3 bg-gray-50 text-xs font-medium text-gray-500 uppercase flex justify-between">
              <span>Prompt Sets</span>
            </div>
            {sets.length === 0 ? (
              <div className="p-8 text-center text-gray-400 text-sm">
                セットがありません
              </div>
            ) : (
              <table className="w-full text-sm">
                <thead className="text-xs text-gray-500 uppercase">
                  <tr>
                    <th className="px-4 py-2 text-left">名前</th>
                    <th className="px-4 py-2 text-left">Persona</th>
                    <th className="px-4 py-2 text-left">Extraction</th>
                    <th className="px-4 py-2 text-left">Evaluation</th>
                    <th className="px-4 py-2 text-right">候補数</th>
                    <th className="px-4 py-2 text-right">承認率</th>
                    <th className="px-4 py-2 text-right"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {sets.map((s) => (
                    <tr key={s.id} className={s.isCurrent ? "bg-green-50" : "hover:bg-gray-50"}>
                      <td className="px-4 py-3 font-medium">
                        {s.name}
                        {s.isCurrent && (
                          <span className="ml-2 text-xs bg-green-100 text-green-700 px-1.5 py-0.5 rounded">
                            現在有効
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs">v{s.personaVersion.version}</td>
                      <td className="px-4 py-3 font-mono text-xs">v{s.extractionVersion.version}</td>
                      <td className="px-4 py-3 font-mono text-xs">v{s.evaluationVersion.version}</td>
                      <td className="px-4 py-3 text-right font-mono">{s.metrics.candidatesFound}</td>
                      <td className="px-4 py-3 text-right">
                        {s.metrics.approvalRate !== null
                          ? `${s.metrics.approvalRate}%`
                          : <span className="text-gray-300">—</span>}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {!s.isCurrent && (
                          <button
                            onClick={() => activateSet(s.id)}
                            className="text-xs text-blue-500 hover:underline"
                          >
                            有効化
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          {/* 新セット作成フォーム */}
          <div className="bg-white rounded-lg border border-gray-200 p-4">
            <h3 className="text-sm font-medium mb-3">新しいPrompt Setを作成</h3>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-gray-500 mb-1 block">セット名</label>
                <input
                  value={newSetForm.name}
                  onChange={(e) => setNewSetForm({ ...newSetForm, name: e.target.value })}
                  className="w-full text-sm border border-gray-200 rounded px-3 py-2 focus:outline-none focus:ring-1 focus:ring-gray-300"
                  placeholder="v2 tech-founder focus"
                />
              </div>
              <div>
                <label className="text-xs text-gray-500 mb-1 block">Persona Version ID</label>
                <input
                  value={newSetForm.personaVersionId}
                  onChange={(e) => setNewSetForm({ ...newSetForm, personaVersionId: e.target.value })}
                  className="w-full text-sm border border-gray-200 rounded px-3 py-2 focus:outline-none focus:ring-1 focus:ring-gray-300 font-mono"
                  placeholder="cuid..."
                />
              </div>
              <div>
                <label className="text-xs text-gray-500 mb-1 block">Extraction Version ID</label>
                <input
                  value={newSetForm.extractionVersionId}
                  onChange={(e) => setNewSetForm({ ...newSetForm, extractionVersionId: e.target.value })}
                  className="w-full text-sm border border-gray-200 rounded px-3 py-2 focus:outline-none focus:ring-1 focus:ring-gray-300 font-mono"
                  placeholder="cuid..."
                />
              </div>
              <div>
                <label className="text-xs text-gray-500 mb-1 block">Evaluation Version ID</label>
                <input
                  value={newSetForm.evaluationVersionId}
                  onChange={(e) => setNewSetForm({ ...newSetForm, evaluationVersionId: e.target.value })}
                  className="w-full text-sm border border-gray-200 rounded px-3 py-2 focus:outline-none focus:ring-1 focus:ring-gray-300 font-mono"
                  placeholder="cuid..."
                />
              </div>
            </div>
            <div className="mt-3">
              <button
                onClick={createSet}
                disabled={creatingSet || !newSetForm.name || !newSetForm.personaVersionId}
                className="text-sm px-4 py-2 bg-gray-800 text-white rounded hover:bg-gray-700 disabled:opacity-50"
              >
                {creatingSet ? "作成中..." : "作成"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
