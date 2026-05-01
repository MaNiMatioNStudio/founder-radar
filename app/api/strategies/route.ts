import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function GET() {
  const strategies = await prisma.searchStrategy.findMany({
    orderBy: { createdAt: "desc" },
    include: { _count: { select: { hits: true } } },
  });
  return NextResponse.json(strategies);
}

export async function POST(req: NextRequest) {
  const body = await req.json() as {
    name: string;
    source: string;
    keywords: string[];
    bioMustContain?: string[];
    bioExclude?: string[];
    targetMarkets?: string[];
  };

  const strategy = await prisma.searchStrategy.create({
    data: {
      name: body.name,
      source: body.source,
      keywords: JSON.stringify(body.keywords ?? []),
      bioMustContain: JSON.stringify(body.bioMustContain ?? []),
      bioExclude: JSON.stringify(body.bioExclude ?? []),
      targetMarkets: JSON.stringify(body.targetMarkets ?? []),
    },
  });

  return NextResponse.json(strategy, { status: 201 });
}
