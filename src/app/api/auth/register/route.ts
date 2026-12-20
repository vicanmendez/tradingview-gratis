import { NextRequest, NextResponse } from "next/server";
import { getDb, uid } from "@/lib/server/db";
import { createSession, hashPassword, isValidEmail, isValidPassword, normalizeEmail } from "@/lib/server/auth";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const email = normalizeEmail(String((body as Record<string, unknown>).email || ""));
    const password = String((body as Record<string, unknown>).password || "");
    if (!isValidEmail(email)) return NextResponse.json({ error: "Email inválido" }, { status: 400 });
    if (!isValidPassword(password)) return NextResponse.json({ error: "La contraseña debe tener al menos 8 caracteres" }, { status: 400 });
    const db = getDb();
    const exists = db.prepare("SELECT id FROM users WHERE email = ?").get(email) as { id: string } | undefined;
    if (exists) return NextResponse.json({ error: "Ese email ya está registrado" }, { status: 409 });
    const id = uid();
    db.prepare("INSERT INTO users (id, email, password_hash, created_at) VALUES (?, ?, ?, ?)").run(id, email, hashPassword(password), Date.now());
    await createSession(id);
    return NextResponse.json({ user: { id, email } });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Error" }, { status: 500 });
  }
}
