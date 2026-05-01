import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";

// PATCH /api/evolution/:id  approve | reject | edit
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = await req.json() as {
    action: "approve" | "reject";
    reviewNote?: string;
    // 承認時に上書き編集できる
    editedPersonaDraft?: string;
    editedExtractionDraft?: string;
    editedEvaluationDraft?: string;
  };

  const draft = await prisma.evolutionDraft.findUnique({ where: { id } });
  if (!draft) return NextResponse.json({ error: "Not found" }, { status: 404 });

  if (body.action === "reject") {
    await prisma.evolutionDraft.update({
      where: { id },
      data: { status: "rejected", reviewedAt: new Date(), reviewNote: body.reviewNote ?? null },
    });
    return NextResponse.json({ status: "rejected" });
  }

  // 承認: 新しいPromptVersionを作成 → 新PromptSetを作成して有効化
  const personaContent = body.editedPersonaDraft ?? draft.newPersonaDraft;
  const extractionContent = body.editedExtractionDraft ?? draft.newExtractionDraft;
  const evaluationContent = body.editedEvaluationDraft ?? draft.newEvaluationDraft;

  const baseVersion = await prisma.promptVersion.findUnique({ where: { id: draft.baseVersionId } });
  if (!baseVersion) return NextResponse.json({ error: "Base version not found" }, { status: 400 });

  // 現在のPromptSetを取得
  const currentSet = await prisma.promptSet.findFirst({
    where: { isCurrent: true },
    include: { extractionVersion: true, evaluationVersion: true },
  });

  // Persona新バージョン作成
  const personaLatest = await prisma.promptVersion.findFirst({
    where: { type: "persona" },
    orderBy: { version: "desc" },
  });
  const newPersona = await prisma.promptVersion.create({
    data: {
      type: "persona",
      version: (personaLatest?.version ?? 0) + 1,
      content: personaContent,
      parentId: draft.baseVersionId,
      changeSummary: `Evolution: ${(JSON.parse(draft.proposedChanges) as string[]).join(", ")}`,
      createdBy: "evolution_engine",
      triggerFeedbackIds: draft.feedbackIds,
      status: "active",
    },
  });

  // Extraction / Evaluation（変更あれば新バージョン、なければ現行を継続）
  let extractionVersionId = currentSet?.extractionVersionId ?? "";
  let evaluationVersionId = currentSet?.evaluationVersionId ?? "";

  if (extractionContent && currentSet) {
    const extLatest = await prisma.promptVersion.findFirst({
      where: { type: "extraction" },
      orderBy: { version: "desc" },
    });
    const newExtraction = await prisma.promptVersion.create({
      data: {
        type: "extraction",
        version: (extLatest?.version ?? 0) + 1,
        content: extractionContent,
        parentId: currentSet.extractionVersionId,
        changeSummary: "Evolution自動更新",
        createdBy: "evolution_engine",
        status: "active",
      },
    });
    extractionVersionId = newExtraction.id;
  }

  if (evaluationContent && currentSet) {
    const evalLatest = await prisma.promptVersion.findFirst({
      where: { type: "evaluation" },
      orderBy: { version: "desc" },
    });
    const newEvaluation = await prisma.promptVersion.create({
      data: {
        type: "evaluation",
        version: (evalLatest?.version ?? 0) + 1,
        content: evaluationContent,
        parentId: currentSet.evaluationVersionId,
        changeSummary: "Evolution自動更新",
        createdBy: "evolution_engine",
        status: "active",
      },
    });
    evaluationVersionId = newEvaluation.id;
  }

  if (!extractionVersionId || !evaluationVersionId) {
    return NextResponse.json({ error: "No current prompt set to base on" }, { status: 400 });
  }

  // 旧セットを非アクティブ化
  await prisma.promptSet.updateMany({ data: { isCurrent: false } });

  // 新PromptSet作成
  const newSet = await prisma.promptSet.create({
    data: {
      name: `Evolution v${newPersona.version}`,
      personaVersionId: newPersona.id,
      extractionVersionId,
      evaluationVersionId,
      isCurrent: true,
      activatedAt: new Date(),
    },
  });

  // フィードバックを使用済みにマーク
  const feedbackIds = JSON.parse(draft.feedbackIds) as string[];
  await prisma.promptFeedback.updateMany({
    where: { id: { in: feedbackIds } },
    data: { usedForEvolution: true },
  });

  // Draftを承認済みに更新
  await prisma.evolutionDraft.update({
    where: { id },
    data: { status: "approved", reviewedAt: new Date(), reviewNote: body.reviewNote ?? null },
  });

  return NextResponse.json({ status: "approved", newSet, newPersonaVersion: newPersona });
}
