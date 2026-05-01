import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const body = await req.json() as {
    name?: string;
    source?: string;
    keywords?: string[];
    bioMustContain?: string[];
    bioExclude?: string[];
    targetMarkets?: string[];
    isActive?: boolean;
  };

  const updated = await prisma.searchStrategy.update({
    where: { id },
    data: {
      ...(body.name !== undefined && { name: body.name }),
      ...(body.source !== undefined && { source: body.source }),
      ...(body.keywords !== undefined && { keywords: JSON.stringify(body.keywords) }),
      ...(body.bioMustContain !== undefined && { bioMustContain: JSON.stringify(body.bioMustContain) }),
      ...(body.bioExclude !== undefined && { bioExclude: JSON.stringify(body.bioExclude) }),
      ...(body.targetMarkets !== undefined && { targetMarkets: JSON.stringify(body.targetMarkets) }),
      ...(body.isActive !== undefined && { isActive: body.isActive }),
    },
  });

  return NextResponse.json(updated);
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  await prisma.searchStrategy.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
