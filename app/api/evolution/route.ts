import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { generateEvolutionProposal } from "@/lib/evolution";

// POST /api/evolution/run → Evolutionを実行してDraftを作成
export async function POST(req: NextRequest) {
  const body = await req.json() as { promptSetId?: string };

  // 現在のプロンプトセットを取得
  const currentSet = body.promptSetId
    ? await prisma.promptSet.findUnique({
        where: { id: body.promptSetId },
        include: { personaVersion: true, extractionVersion: true, evaluationVersion: true },
      })
    : await prisma.promptSet.findFirst({
        where: { isCurrent: true },
        include: { personaVersion: true, extractionVersion: true, evaluationVersion: true },
      });

  if (!currentSet) {
    return NextResponse.json({ error: "No active prompt set found" }, { status: 400 });
  }

  // 未使用のフィードバックを取得
  const feedbacks = await prisma.promptFeedback.findMany({
    where: { usedForEvolution: false },
    include: {
      candidate: {
        select: {
          handle: true,
          bio: true,
          entrepreneurScore: true,
          executionScore: true,
          marketScore: true,
          extractionSignals: true,
          evaluationEvidence: true,
        },
      },
    },
    orderBy: { createdAt: "desc" },
    take: 50,
  });

  if (feedbacks.length === 0) {
    return NextResponse.json({ error: "フィードバックがありません" }, { status: 400 });
  }

  const feedbackSummaries = feedbacks.map((f) => ({
    id: f.id,
    verdict: f.verdict,
    comment: f.comment,
    candidateHandle: f.candidate.handle,
    candidateBio: f.candidate.bio,
    entrepreneurScore: f.candidate.entrepreneurScore,
    executionScore: f.candidate.executionScore,
    marketScore: f.candidate.marketScore,
    extractionSignals: f.candidate.extractionSignals
      ? (JSON.parse(f.candidate.extractionSignals) as string[])
      : [],
    evaluationEvidence: f.candidate.evaluationEvidence
      ? (JSON.parse(f.candidate.evaluationEvidence) as string[])
      : [],
  }));

  const proposal = await generateEvolutionProposal(
    currentSet.personaVersion.content,
    currentSet.extractionVersion.content,
    currentSet.evaluationVersion.content,
    feedbackSummaries
  );

  const draft = await prisma.evolutionDraft.create({
    data: {
      status: "pending",
      proposedChanges: JSON.stringify(proposal.proposed_changes),
      reasoning: proposal.reasoning,
      newPersonaDraft: proposal.new_persona_draft,
      newExtractionDraft: proposal.new_extraction_draft ?? null,
      newEvaluationDraft: proposal.new_evaluation_draft ?? null,
      baseVersionId: currentSet.personaVersionId,
      feedbackIds: JSON.stringify(feedbacks.map((f) => f.id)),
    },
  });

  return NextResponse.json({ draft, feedbackCount: feedbacks.length }, { status: 201 });
}

// GET /api/evolution → Draft一覧
export async function GET() {
  const drafts = await prisma.evolutionDraft.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      baseVersion: { select: { id: true, type: true, version: true } },
    },
  });
  return NextResponse.json(drafts);
}
