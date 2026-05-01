import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";

// GET /api/prompts/versions/:id
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const version = await prisma.promptVersion.findUnique({
    where: { id },
    include: {
      parent: { select: { id: true, version: true, changeSummary: true } },
      children: { select: { id: true, version: true, changeSummary: true, status: true } },
    },
  });
  if (!version) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json(version);
}

// PATCH /api/prompts/versions/:id
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = await req.json() as {
    status?: string;
    content?: string;
    changeSummary?: string;
  };

  // activeにする場合は同じtypeの他をarchivedに
  if (body.status === "active") {
    const target = await prisma.promptVersion.findUnique({ where: { id } });
    if (target) {
      await prisma.promptVersion.updateMany({
        where: { type: target.type, status: "active" },
        data: { status: "archived" },
      });
    }
  }

  const updated = await prisma.promptVersion.update({
    where: { id },
    data: body,
  });

  return NextResponse.json(updated);
}
