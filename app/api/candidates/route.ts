import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function GET(req: NextRequest) {
  const { searchParams } = req.nextUrl;
  const page = parseInt(searchParams.get("page") ?? "1");
  const limit = parseInt(searchParams.get("limit") ?? "20");
  const sort = searchParams.get("sort") ?? "score";
  const order = (searchParams.get("order") ?? "desc") as "asc" | "desc";
  const status = searchParams.get("status") ?? "";
  const source = searchParams.get("source") ?? "";

  const where = {
    ...(status ? { reviewStatus: status } : {}),
    ...(source ? { source } : {}),
  };

  const [candidates, total] = await Promise.all([
    prisma.candidate.findMany({
      where,
      orderBy: { [sort]: order },
      skip: (page - 1) * limit,
      take: limit,
      include: { features: true, _count: { select: { reviews: true } } },
    }),
    prisma.candidate.count({ where }),
  ]);

  return NextResponse.json({ candidates, total, page, limit });
}
