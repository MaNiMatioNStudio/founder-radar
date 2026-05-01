/**
 * Prompt-driven Pipeline
 * X APIで取得した生データをClaude Extraction → Evaluation で処理する
 */
import { prisma } from "./db";
import { runExtraction, runEvaluation } from "./prompt-engine";
import type { ExtractionInput } from "./prompt-engine";

export interface PromptPipelineResult {
  total: number;
  extracted: number;
  evaluated: number;
  skipped: number;
  errors: number;
}

interface XRawProfile {
  handle: string;
  displayName: string;
  bio: string;
  location: string;
  followersCount: number;
  followingCount: number;
  tweetCount: number;
  websiteUrl: string;
  profileUrl: string;
  profileImageUrl: string;
}

export async function runPromptPipeline(
  rawProfiles: XRawProfile[],
  promptSetId: string
): Promise<PromptPipelineResult> {
  const promptSet = await prisma.promptSet.findUnique({
    where: { id: promptSetId },
    include: { personaVersion: true, extractionVersion: true, evaluationVersion: true },
  });

  if (!promptSet) throw new Error(`PromptSet ${promptSetId} not found`);

  const variables: Record<string, string> = promptSet.personaVersion.variables
    ? (JSON.parse(promptSet.personaVersion.variables) as Record<string, string>)
    : {};

  const result: PromptPipelineResult = {
    total: rawProfiles.length,
    extracted: 0,
    evaluated: 0,
    skipped: 0,
    errors: 0,
  };

  // Phase 1: Extraction (全件)
  const extractedCandidates: Array<{ profile: XRawProfile; candidateId: string; signals: string[] }> = [];

  for (const profile of rawProfiles) {
    try {
      const input: ExtractionInput = {
        handle: profile.handle,
        displayName: profile.displayName,
        bio: profile.bio,
        location: profile.location,
        followersCount: profile.followersCount,
        followingCount: profile.followingCount,
        tweetCount: profile.tweetCount,
        websiteUrl: profile.websiteUrl,
      };

      const extraction = await runExtraction(
        promptSet.personaVersion.content,
        promptSet.extractionVersion.content,
        variables,
        input
      );

      // Candidateを保存（upsert）
      const candidate = await prisma.candidate.upsert({
        where: { handle: profile.handle },
        update: {
          lastSeenAt: new Date(),
          extractionSignals: JSON.stringify(extraction.signals),
          extractionConfidence: extraction.confidence,
          promptSetId,
        },
        create: {
          handle: profile.handle,
          displayName: profile.displayName,
          bio: profile.bio,
          profileUrl: profile.profileUrl,
          avatarUrl: profile.profileImageUrl,
          location: profile.location,
          source: "x-api",
          extractionSignals: JSON.stringify(extraction.signals),
          extractionConfidence: extraction.confidence,
          promptSetId,
          // is_candidateがfalseでも記録だけする（score=0で除外）
          score: extraction.is_candidate ? extraction.confidence * 100 : 0,
        },
      });

      if (extraction.is_candidate) {
        result.extracted++;
        extractedCandidates.push({
          profile,
          candidateId: candidate.id,
          signals: extraction.signals,
        });
      } else {
        result.skipped++;
      }
    } catch (err) {
      console.error(`[prompt-pipeline] extraction error @${profile.handle}:`, err);
      result.errors++;
    }

    // レートリミット対策: 0.5秒待機
    await sleep(500);
  }

  // Phase 2: Evaluation (上位30%のみ)
  const topN = Math.max(1, Math.ceil(extractedCandidates.length * 0.3));
  const toEvaluate = extractedCandidates.slice(0, topN);

  for (const { profile, candidateId, signals } of toEvaluate) {
    try {
      const input: ExtractionInput & { extractionSignals: string[] } = {
        handle: profile.handle,
        displayName: profile.displayName,
        bio: profile.bio,
        location: profile.location,
        followersCount: profile.followersCount,
        followingCount: profile.followingCount,
        tweetCount: profile.tweetCount,
        websiteUrl: profile.websiteUrl,
        extractionSignals: signals,
      };

      const evaluation = await runEvaluation(
        promptSet.personaVersion.content,
        promptSet.evaluationVersion.content,
        variables,
        input
      );

      await prisma.candidate.update({
        where: { id: candidateId },
        data: {
          score: evaluation.overall_score,
          entrepreneurScore: evaluation.entrepreneurship_score,
          executionScore: evaluation.execution_score,
          marketScore: evaluation.market_score,
          evaluationEvidence: JSON.stringify(evaluation.evidence),
          evaluationRedFlags: JSON.stringify(evaluation.red_flags),
        },
      });

      result.evaluated++;
    } catch (err) {
      console.error(`[prompt-pipeline] evaluation error @${profile.handle}:`, err);
      result.errors++;
    }

    await sleep(500);
  }

  return result;
}

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}
