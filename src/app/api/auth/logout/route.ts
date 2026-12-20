import { NextResponse } from "next/server";
import { clearSession, getCurrentUser } from "@/lib/server/auth";

export async function POST() {
  await clearSession();
  return NextResponse.json({ ok: true });
}

export async function GET() {
  const user = await getCurrentUser();
  return NextResponse.json({ user });
}
