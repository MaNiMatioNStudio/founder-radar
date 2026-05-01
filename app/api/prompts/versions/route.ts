import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";

// GET /api/prompts/versions?type=persona
export async function GET(req: NextRequest) {
  const type = req.nextUrl.searchParams.get("type") ?? undefined;

  const versions = await prisma.promptVersion.findMany({
    where: type ? { type } : undefined,
    orderBy: [{ type: "asc" }, { version: "desc" }],
    include: {
      _count: { select: { setsAsPersona: true, setsAsExtraction: true, setsAsEvaluation: true } },
    },
  });

  return NextResponse.json(versions);
}

// POST /api/prompts/versions
export async function POST(req: NextRequest) {
  const body = await req.json() as {
    type: string;
    content: string;
    variables?: Record<string, string>;
    parentId?: string;
    changeSummary?: string;
    createdBy?: string;
  };

  // 同じtypeの最新versionを取得して+1
  const latest = await prisma.promptVersion.findFirst({
    where: { type: body.type },
    orderBy: { version: "desc" },
  });

  const newVersion = await prisma.promptVersion.create({
    data: {
      type: body.type,
      version: (latest?.version ?? 0) + 1,
      content: body.content,
      variables: body.variables ? JSON.stringify(body.variables) : null,
      parentId: body.parentId ?? null,
      changeSummary: body.changeSummary ?? null,
      createdBy: body.createdBy ?? "human",
      status: "draft",
    },
  });

  return NextResponse.json(newVersion, { status: 201 });
}
