/**
 * Prompt Engine
 * Persona Prompt を context として Extraction / Evaluation を実行する
 */
import { callClaudeJSON } from "./claude";

// ─── 変数展開 ───────────────────────────────────────────────

export function interpolate(template: string, variables: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (_, key) => variables[key] ?? `{${key}}`);
}

// ─── Extraction ──────────────────────────────────────────────

export interface ExtractionInput {
  handle: string;
  displayName: string;
  bio: string;
  location: string;
  followersCount: number;
  followingCount: number;
  tweetCount: number;
  websiteUrl: string;
  recentTweets?: string[];
}

export interface ExtractionResult {
  is_candidate: boolean;
  confidence: number; // 0.0 - 1.0
  signals: string[];  // 判断根拠
  skip_reason?: string;
}

export async function runExtraction(
  personaPrompt: string,
  extractionPrompt: string,
  variables: Record<string, string>,
  input: ExtractionInput
): Promise<ExtractionResult> {
  const systemPrompt = interpolate(
    `${personaPrompt}\n\n---\n\n${extractionPrompt}`,
    variables
  );

  const userMessage = `
以下のXユーザーが起業家候補かどうか判定してください。

handle: @${input.handle}
表示名: ${input.displayName}
bio: ${input.bio || "(空)"}
location: ${input.location || "(不明)"}
フォロワー数: ${input.followersCount}
ツイート数: ${input.tweetCount}
Webサイト: ${input.websiteUrl || "(なし)"}
${input.recentTweets?.length ? `\n最近のツイート:\n${input.recentTweets.map((t) => `- ${t}`).join("\n")}` : ""}

以下のJSON形式で回答してください:
\`\`\`json
{
  "is_candidate": true/false,
  "confidence": 0.0〜1.0,
  "signals": ["根拠1", "根拠2"],
  "skip_reason": "除外の場合のみ理由を記載"
}
\`\`\`
`;

  return callClaudeJSON<ExtractionResult>(systemPrompt, userMessage, 512);
}

// ─── Evaluation ──────────────────────────────────────────────

export interface EvaluationResult {
  entrepreneurship_score: number; // 0-100
  execution_score: number;        // 0-100
  market_score: number;           // 0-100
  overall_score: number;          // 0-100
  evidence: string[];
  red_flags: string[];
  summary: string;
}

export async function runEvaluation(
  personaPrompt: string,
  evaluationPrompt: string,
  variables: Record<string, string>,
  input: ExtractionInput & { extractionSignals: string[] }
): Promise<EvaluationResult> {
  const systemPrompt = interpolate(
    `${personaPrompt}\n\n---\n\n${evaluationPrompt}`,
    variables
  );

  const userMessage = `
以下の起業家候補を詳細に評価してください。

handle: @${input.handle}
bio: ${input.bio || "(空)"}
フォロワー数: ${input.followersCount}
Webサイト: ${input.websiteUrl || "(なし)"}
抽出シグナル: ${input.extractionSignals.join(", ")}
${input.recentTweets?.length ? `\n最近のツイート:\n${input.recentTweets.map((t) => `- ${t}`).join("\n")}` : ""}

以下のJSON形式で回答してください:
\`\`\`json
{
  "entrepreneurship_score": 0〜100,
  "execution_score": 0〜100,
  "market_score": 0〜100,
  "overall_score": 0〜100,
  "evidence": ["根拠1", "根拠2"],
  "red_flags": ["懸念1"],
  "summary": "100字以内の総評"
}
\`\`\`
`;

  return callClaudeJSON<EvaluationResult>(systemPrompt, userMessage, 768);
}
