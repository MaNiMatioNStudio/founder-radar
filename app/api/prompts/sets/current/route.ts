import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

// GET /api/prompts/sets/current
export async function GET() {
  const current = await prisma.promptSet.findFirst({
    where: { isCurrent: true },
    include: {
      personaVersion:    true,
      extractionVersion: true,
      evaluationVersion: true,
    },
  });
  if (!current) return NextResponse.json({ error: "No active prompt set" }, { status: 404 });
  return NextResponse.json(current);
}
