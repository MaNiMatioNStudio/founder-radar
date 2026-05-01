import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const candidate = await prisma.candidate.findUnique({
    where: { id },
    include: {
      features: true,
      reviews: { orderBy: { reviewedAt: "desc" } },
      rawProfiles: { orderBy: { fetchedAt: "desc" }, take: 1 },
      strategyHits: { include: { strategy: true }, orderBy: { hitAt: "desc" } },
    },
  });

  if (!candidate) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  return NextResponse.json(candidate);
}
