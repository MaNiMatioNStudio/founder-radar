import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";

// PATCH /api/prompts/sets/:id  (activate)
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = await req.json() as { isCurrent?: boolean };

  if (body.isCurrent) {
    await prisma.promptSet.updateMany({ data: { isCurrent: false } });
  }

  const updated = await prisma.promptSet.update({
    where: { id },
    data: {
      ...body,
      ...(body.isCurrent ? { activatedAt: new Date() } : {}),
    },
  });

  return NextResponse.json(updated);
}
