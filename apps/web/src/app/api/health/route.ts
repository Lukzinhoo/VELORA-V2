import { NextResponse } from "next/server";
import { getPrisma } from "@/lib/database/prisma";

export async function GET() {
  try {
    const prisma = getPrisma();

    await prisma.$queryRaw`SELECT 1`;

    return NextResponse.json(
      {
        application: "VELORA",
        status: "online",
        database: "connected",
      },
      {
        headers: {
          "Cache-Control": "no-store",
        },
      },
    );
  } catch {
    return NextResponse.json(
      {
        application: "VELORA",
        status: "unavailable",
        database: "disconnected",
      },
      {
        status: 503,
        headers: {
          "Cache-Control": "no-store",
        },
      },
    );
  }
}