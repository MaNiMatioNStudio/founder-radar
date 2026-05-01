import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";

// POST /api/candidates/:id/feedback
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = await req.json() as {
    verdict: "good" | "bad" | "unsure";
    comment?: string;
  };

  const candidate = await prisma.candidate.findUnique({ where: { id } });
  if (!candidate) return NextResponse.json({ error: "Not found" }, { status: 404 });

  // 現在のpromptSetIdを取得
  const currentSet = await prisma.promptSet.findFirst({ where: { isCurrent: true } });

  const feedback = await prisma.promptFeedback.create({
    data: {
      candidateId: id,
      verdict: body.verdict,
      comment: body.comment ?? null,
      promptSetId: candidate.promptSetId ?? currentSet?.id ?? null,
    },
  });

  return NextResponse.json(feedback, { status: 201 });
}

// GET /api/candidates/:id/feedback
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const feedbacks = await prisma.promptFeedback.findMany({
    where: { candidateId: id },
    orderBy: { createdAt: "desc" },
  });
  return NextResponse.json(feedbacks);
}
