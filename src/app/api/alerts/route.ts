import { NextRequest, NextResponse } from "next/server";
import { getDb, uid } from "@/lib/server/db";
import { getCurrentUser } from "@/lib/server/auth";
import { parseAssetId, ALL_STATIC_ASSETS } from "@/lib/market/assets";

function bad(msg: string, status = 400) {
  return NextResponse.json({ error: msg }, { status });
}

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return bad("No autenticado", 401);
  const db = getDb();
  const alerts = db.prepare("SELECT * FROM alerts WHERE user_id = ? ORDER BY created_at DESC LIMIT 200").all(user.id);
  const notifications = db.prepare("SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 50").all(user.id);
  return NextResponse.json({ alerts, notifications });
}

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return bad("No autenticado", 401);
  const body = await req.json().catch(() => ({} as Record<string, unknown>)) as Record<string, unknown>;
  const assetId = String(body.assetId || "");
  const parsed = parseAssetId(assetId);
  if (!parsed) return bad("Activo inválido");
  const asset = ALL_STATIC_ASSETS.find((a) => a.id === `${parsed.provider.toUpperCase()}:${parsed.symbol}`);
  const symbol = asset?.symbol || parsed.symbol;
  const kind = String(body.kind || "");
  if (!["price_above", "price_below", "pct_change_24h"].includes(kind)) return bad("Tipo de alerta inválido");
  const target = Number(body.target);
  if (!Number.isFinite(target)) return bad("Valor objetivo inválido");
  const emailEnabled = body.emailEnabled !== false;
  const inAppEnabled = body.inAppEnabled !== false;
  const db = getDb();
  const id = uid();
  db.prepare(`INSERT INTO alerts (id,user_id,asset_id,symbol,kind,target,enabled,email_enabled,in_app_enabled,last_triggered_at,last_price,created_at)
    VALUES (?,?,?,?,?,?,1,?,?,NULL,NULL,?)`).run(id, user.id, `${parsed.provider.toUpperCase()}:${parsed.symbol}`, symbol, kind, target, emailEnabled ? 1 : 0, inAppEnabled ? 1 : 0, Date.now());
  const alert = db.prepare("SELECT * FROM alerts WHERE id = ?").get(id);
  return NextResponse.json({ alert });
}

export async function DELETE(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return bad("No autenticado", 401);
  const id = String(new URL(req.url).searchParams.get("id") || "");
  if (!id) return bad("Falta id");
  getDb().prepare("DELETE FROM alerts WHERE id = ? AND user_id = ?").run(id, user.id);
  return NextResponse.json({ ok: true });
}

export async function PATCH(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return bad("No autenticado", 401);
  const body = await req.json().catch(() => ({} as Record<string, unknown>)) as Record<string, unknown>;
  const id = String(body.id || "");
  if (!id) return bad("Falta id");
  const db = getDb();
  if (typeof body.enabled === "boolean") {
    db.prepare("UPDATE alerts SET enabled = ? WHERE id = ? AND user_id = ?").run(body.enabled ? 1 : 0, id, user.id);
  }
  if (body.markSeen === true) {
    db.prepare("UPDATE notifications SET seen = 1 WHERE user_id = ?").run(user.id);
  }
  return NextResponse.json({ ok: true });
}
