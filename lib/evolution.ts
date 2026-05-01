/**
 * Evolution Engine
 * フィードバックをもとに Persona Prompt の改善案を生成する
 */
import { callClaudeJSON } from "./claude";

export interface FeedbackSummary {
  id: string;
  verdict: string;
  comment: string | null;
  candidateHandle: string;
  candidateBio: string | null;
  entrepreneurScore: number | null;
  executionScore: number | null;
  marketScore: number | null;
  extractionSignals: string[];
  evaluationEvidence: string[];
}

export interface EvolutionProposal {
  proposed_changes: string[];
  reasoning: string;
  risk_assessment: string;
  new_persona_draft: string;
  new_extraction_draft?: string;
  new_evaluation_draft?: string;
}

const EVOLUTION_SYSTEM_PROMPT = `あなたは、プロンプトエンジニアリングの専門家です。
起業家発掘システムのPersona Promptを改善することが仕事です。

改善の原則:
1. 人間がOKにした候補の共通特徴を強化する
2. 人間がNGにした候補のパターンを除外条件として追加する
3. 変更は最小限かつ明確にする
4. 改善理由を具体的に示す
5. 過度な変更は精度を下げるリスクがあるため避ける`;

export async function generateEvolutionProposal(
  currentPersonaPrompt: string,
  currentExtractionPrompt: string,
  currentEvaluationPrompt: string,
  feedbacks: FeedbackSummary[]
): Promise<EvolutionProposal> {
  const goodCandidates = feedbacks.filter((f) => f.verdict === "good");
  const badCandidates = feedbacks.filter((f) => f.verdict === "bad");
  const comments = feedbacks.filter((f) => f.comment).map((f) => f.comment);

  const userMessage = `
## 現在のPersona Prompt
\`\`\`
${currentPersonaPrompt}
\`\`\`

## 現在のExtraction Prompt（参考）
\`\`\`
${currentExtractionPrompt}
\`\`\`

## 現在のEvaluation Prompt（参考）
\`\`\`
${currentEvaluationPrompt}
\`\`\`

## フィードバックデータ (${feedbacks.length}件)

### 良い候補 (${goodCandidates.length}件)
${goodCandidates.map((f) => `- @${f.candidateHandle}: bio="${f.candidateBio ?? ""}" signals=[${f.extractionSignals.join(", ")}]`).join("\n") || "(なし)"}

### 悪い候補 (${badCandidates.length}件)
${badCandidates.map((f) => `- @${f.candidateHandle}: bio="${f.candidateBio ?? ""}" signals=[${f.extractionSignals.join(", ")}]`).join("\n") || "(なし)"}

### 自由コメント
${comments.map((c) => `- ${c}`).join("\n") || "(なし)"}

---

上記フィードバックをもとに、Persona Promptの改善案を以下のJSON形式で提案してください:
\`\`\`json
{
  "proposed_changes": ["変更点1", "変更点2"],
  "reasoning": "変更理由の説明",
  "risk_assessment": "この変更によるリスクや注意点",
  "new_persona_draft": "改善後のPersona Promptの全文",
  "new_extraction_draft": "Extraction Promptの変更が必要な場合のみ全文（不要ならnull）",
  "new_evaluation_draft": "Evaluation Promptの変更が必要な場合のみ全文（不要ならnull）"
}
\`\`\`
`;

  return callClaudeJSON<EvolutionProposal>(EVOLUTION_SYSTEM_PROMPT, userMessage, 2048);
}
