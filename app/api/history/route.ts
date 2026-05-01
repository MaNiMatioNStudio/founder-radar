import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function GET(req: NextRequest) {
  const { searchParams } = req.nextUrl;
  const page = parseInt(searchParams.get("page") ?? "1");
  const limit = parseInt(searchParams.get("limit") ?? "30");

  const [reviews, total] = await Promise.all([
    prisma.review.findMany({
      orderBy: { reviewedAt: "desc" },
      skip: (page - 1) * limit,
      take: limit,
      include: {
        candidate: { select: { id: true, handle: true, displayName: true, source: true } },
      },
    }),
    prisma.review.count(),
  ]);

  return NextResponse.json({ reviews, total, page, limit });
}
