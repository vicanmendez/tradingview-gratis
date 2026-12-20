import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/server/db";
import { createSession, isValidEmail, normalizeEmail, verifyPassword } from "@/lib/server/auth";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const email = normalizeEmail(String((body as Record<string, unknown>).email || ""));
    const password = String((body as Record<string, unknown>).password || "");
    if (!isValidEmail(email) || !password) return NextResponse.json({ error: "Credenciales inválidas" }, { status: 400 });
    const db = getDb();
    const user = db.prepare("SELECT id, email, password_hash FROM users WHERE email = ?").get(email) as { id: string; email: string; password_hash: string } | undefined;
    if (!user || !verifyPassword(password, String(user.password_hash))) {
      return NextResponse.json({ error: "Email o contraseña incorrectos" }, { status: 401 });
    }
    await createSession(String(user.id));
    return NextResponse.json({ user: { id: String(user.id), email: String(user.email) } });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Error" }, { status: 500 });
  }
}
