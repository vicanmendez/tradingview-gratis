import { NextResponse } from "next/server";
import { getDb, uid } from "@/lib/server/db";
import { getCurrentUser } from "@/lib/server/auth";
import { fetchTickers24h } from "@/lib/binance/rest";
import { fetchYahooQuote } from "@/lib/market/yahoo";
import { parseAssetId } from "@/lib/market/assets";
import { sendAlertEmail } from "@/lib/server/email";

type AlertRow = {
  id: string; user_id: string; asset_id: string; symbol: string; kind: string; target: number;
  enabled: number; email_enabled: number; in_app_enabled: number; last_triggered_at: number | null;
};

export async function POST() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "No autenticado" }, { status: 401 });
  const db = getDb();
  const alerts = db.prepare("SELECT * FROM alerts WHERE user_id = ? AND enabled = 1").all(user.id) as AlertRow[];
  if (alerts.length === 0) return NextResponse.json({ ok: true, triggered: 0 });

  const byAsset = new Map<string, AlertRow[]>();
  for (const a of alerts) {
    const arr = byAsset.get(a.asset_id) || [];
    arr.push(a);
    byAsset.set(a.asset_id, arr);
  }

  let triggered = 0;
  const now = Date.now();
  const cooldownMs = 30 * 60 * 1000;

  for (const [assetId, list] of byAsset.entries()) {
    const parsed = parseAssetId(assetId);
    if (!parsed) continue;
    let price: number | null = null;
    let pct24h: number | null = null;
    try {
      if (parsed.provider === "binance") {
        const q = await fetchTickers24h([parsed.symbol]);
        if (q[0]) { price = q[0].lastPrice; pct24h = q[0].priceChangePercent; }
      } else {
        const q = await fetchYahooQuote(parsed.symbol);
        if (q) { price = q.lastPrice; pct24h = q.changePercent; }
      }
    } catch {
      continue;
    }
    if (price == null || !Number.isFinite(price)) continue;

    for (const a of list) {
      if (a.last_triggered_at && now - Number(a.last_triggered_at) < cooldownMs) continue;
      let hit = false;
      let msg = "";
      if (a.kind === "price_above" && price >= a.target) { hit = true; msg = `${a.symbol} cruzó arriba de ${a.target}. Precio actual: ${price}.`; }
      if (a.kind === "price_below" && price <= a.target) { hit = true; msg = `${a.symbol} cruzó abajo de ${a.target}. Precio actual: ${price}.`; }
      if (a.kind === "pct_change_24h" && pct24h != null && Math.abs(pct24h) >= Math.abs(a.target)) {
        if (a.target >= 0 ? pct24h >= a.target : pct24h <= a.target) { hit = true; msg = `${a.symbol} movió ${pct24h.toFixed(2)}% en 24h (objetivo ${a.target}%).`; }
      }
      if (!hit) continue;

      triggered++;
      db.prepare("UPDATE alerts SET last_triggered_at = ?, last_price = ? WHERE id = ?").run(now, price, a.id);
      if (a.in_app_enabled) {
        db.prepare("INSERT INTO notifications (id,user_id,alert_id,message,seen,created_at) VALUES (?,?,?,?,0,?)")
          .run(uid(), user.id, a.id, msg, now);
      }
      if (a.email_enabled) {
        const row = db.prepare("SELECT email FROM users WHERE id = ?").get(user.id) as { email: string } | undefined;
        if (row?.email) {
          await sendAlertEmail({ to: String(row.email), subject: `Alerta: ${a.symbol}`, text: msg }).catch(() => {});
        }
      }
    }
  }

  const notifications = db.prepare("SELECT * FROM notifications WHERE user_id = ? AND seen = 0 ORDER BY created_at DESC LIMIT 20").all(user.id);
  return NextResponse.json({ ok: true, triggered, notifications });
}
