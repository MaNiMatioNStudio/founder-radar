import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";

// GET /api/prompts/sets
export async function GET() {
  const sets = await prisma.promptSet.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      personaVersion:    { select: { id: true, version: true, status: true } },
      extractionVersion: { select: { id: true, version: true, status: true } },
      evaluationVersion: { select: { id: true, version: true, status: true } },
      _count: { select: { candidates: true } },
    },
  });

  // 各セットの承認率を計算
  const setsWithStats = await Promise.all(
    sets.map(async (s) => {
      const feedbacks = await prisma.promptFeedback.findMany({
        where: { promptSetId: s.id },
        select: { verdict: true },
      });
      const total = feedbacks.length;
      const good = feedbacks.filter((f) => f.verdict === "good").length;
      return {
        ...s,
        metrics: {
          candidatesFound: s._count.candidates,
          feedbackCount: total,
          approvalRate: total > 0 ? Math.round((good / total) * 100) : null,
        },
      };
    })
  );

  return NextResponse.json(setsWithStats);
}

// POST /api/prompts/sets
export async function POST(req: NextRequest) {
  const body = await req.json() as {
    name: string;
    personaVersionId: string;
    extractionVersionId: string;
    evaluationVersionId: string;
    activate?: boolean;
  };

  if (body.activate) {
    await prisma.promptSet.updateMany({ data: { isCurrent: false } });
  }

  const set = await prisma.promptSet.create({
    data: {
      name: body.name,
      personaVersionId: body.personaVersionId,
      extractionVersionId: body.extractionVersionId,
      evaluationVersionId: body.evaluationVersionId,
      isCurrent: body.activate ?? false,
      activatedAt: body.activate ? new Date() : null,
    },
  });

  return NextResponse.json(set, { status: 201 });
}
