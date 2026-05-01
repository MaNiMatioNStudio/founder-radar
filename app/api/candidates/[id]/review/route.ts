import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const body = (await req.json()) as { rating: string; note?: string };

  if (!["great", "good", "meh", "skip"].includes(body.rating)) {
    return NextResponse.json({ error: "Invalid rating" }, { status: 400 });
  }

  const [review] = await prisma.$transaction([
    prisma.review.create({
      data: { candidateId: id, rating: body.rating, note: body.note },
    }),
    prisma.candidate.update({
      where: { id },
      data: { reviewStatus: body.rating },
    }),
  ]);

  return NextResponse.json(review);
}
