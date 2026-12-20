"use client";

import { useEffect, useState } from "react";
import { Bell, LogIn, LogOut, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useChartStore } from "@/lib/store/chart-store";

type UserInfo = { id: string; email: string } | null;
type AlertRow = { id: string; asset_id: string; symbol: string; kind: string; target: number; enabled: number; email_enabled: number; in_app_enabled: number };
type Notif = { id: string; message: string; seen: number; created_at: number };

export function AuthAlertsDialog() {
  const open = useChartStore((s) => s.alertsOpen);
  const setOpen = useChartStore((s) => s.setAlertsOpen);
  const assetId = useChartStore((s) => s.assetId);
  const symbol = useChartStore((s) => s.symbol);
  const [user, setUser] = useState<UserInfo>(null);
  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [alerts, setAlerts] = useState<AlertRow[]>([]);
  const [notifs, setNotifs] = useState<Notif[]>([]);
  const [kind, setKind] = useState("price_above");
  const [target, setTarget] = useState("");
  const [toast, setToast] = useState<string | null>(null);

  async function refresh() {
    const me = await fetch("/api/auth/me", { cache: "no-store" }).then((r) => r.json()).catch(() => ({ user: null }));
    setUser(me.user ?? null);
    if (me.user) {
      const data = await fetch("/api/alerts", { cache: "no-store" }).then((r) => r.json()).catch(() => null);
      if (data) { setAlerts(data.alerts ?? []); setNotifs(data.notifications ?? []); }
    } else {
      setAlerts([]); setNotifs([]);
    }
  }

  useEffect(() => { void refresh(); }, []);
  useEffect(() => { if (open) void refresh(); }, [open]);

  // Poll for alert checks when logged in (background while app is open)
  useEffect(() => {
    if (!user) return;
    const run = async () => {
      const res = await fetch("/api/alerts/check", { method: "POST" }).then((r) => r.json()).catch(() => null);
      if (res?.notifications?.length) {
        setNotifs((prev) => {
          const seen = new Set(prev.map((n) => n.id));
          const merged = [...(res.notifications as Notif[]).filter((n) => !seen.has(n.id)), ...prev];
          return merged.slice(0, 50);
        });
        const first = (res.notifications as Notif[])[0];
        if (first?.message) {
          setToast(first.message);
          window.setTimeout(() => setToast(null), 8000);
        }
        for (const n of res.notifications as Notif[]) {
          try { console.info("[alert]", n.message); } catch {}
        }
      }
    };
    void run();
    const id = window.setInterval(run, 60000);
    return () => window.clearInterval(id);
  }, [user?.id]);

  async function submitAuth() {
    setMsg(null);
    const url = mode === "login" ? "/api/auth/login" : "/api/auth/register";
    const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, password }) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) { setMsg((data as { error?: string }).error || "Error"); return; }
    setPassword("");
    setMsg(mode === "login" ? "Sesión iniciada." : "Cuenta creada.");
    await refresh();
  }

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null); setAlerts([]); setNotifs([]); setMsg("Sesión cerrada.");
  }

  async function createAlert() {
    setMsg(null);
    const t = Number(target);
    if (!Number.isFinite(t)) { setMsg("Ingresá un valor numérico."); return; }
    const res = await fetch("/api/alerts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ assetId, kind, target: t, emailEnabled: true, inAppEnabled: true }) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) { setMsg((data as { error?: string }).error || "Error creando alerta"); return; }
    setTarget(""); setMsg("Alerta creada.");
    await refresh();
  }

  async function removeAlert(id: string) {
    await fetch(`/api/alerts?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    await refresh();
  }

  async function markSeen() {
    await fetch("/api/alerts", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: "_", markSeen: true }) });
    setNotifs((n) => n.map((x) => ({ ...x, seen: 1 })));
  }

  const unseen = notifs.filter((n) => !n.seen).length;

  return (
    <>
      {toast && (
        <div className="fixed bottom-4 right-4 z-[100] max-w-sm rounded border border-tv-blue/50 bg-tv-panel px-3 py-2 text-xs text-tv-text shadow-lg">
          <div className="mb-1 font-medium text-tv-blue">Alerta</div>
          <div>{toast}</div>
        </div>
      )}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-2xl border-tv-border bg-tv-panel text-tv-text">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-sm"><Bell className="h-4 w-4" /> Cuenta y alertas</DialogTitle>
          </DialogHeader>

          {!user ? (
            <div className="space-y-3">
              <p className="text-[11px] text-tv-text-muted">Creá una cuenta local para guardar seguimiento y recibir alertas por email o en la app.</p>
              <div className="flex gap-2 text-xs">
                <button className={`rounded px-2 py-1 ${mode==="login"?"bg-tv-blue/20 text-tv-blue":"text-tv-text-muted"}`} onClick={() => setMode("login")}>Iniciar sesión</button>
                <button className={`rounded px-2 py-1 ${mode==="register"?"bg-tv-blue/20 text-tv-blue":"text-tv-text-muted"}`} onClick={() => setMode("register")}>Crear cuenta</button>
              </div>
              <Input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email" className="h-8 border-tv-border bg-tv-bg text-xs" />
              <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Contraseña (mín. 8)" className="h-8 border-tv-border bg-tv-bg text-xs" />
              <Button size="sm" onClick={submitAuth} className="bg-tv-blue text-white hover:bg-tv-blue/90"><LogIn className="mr-1 h-3.5 w-3.5" />{mode==="login"?"Entrar":"Crear cuenta"}</Button>
              {msg && <div className="text-[11px] text-tv-text-muted">{msg}</div>}
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="text-[11px] text-tv-text-muted"><User className="mr-1 inline h-3 w-3" />{user.email}</div>
                <Button size="sm" variant="ghost" onClick={logout} className="text-xs"><LogOut className="mr-1 h-3.5 w-3.5" />Salir</Button>
              </div>

              <div className="space-y-2 rounded border border-tv-border p-3">
                <div className="text-[11px] font-medium">Nueva alerta para {symbol} ({assetId})</div>
                <div className="flex flex-wrap gap-2">
                  <select value={kind} onChange={(e) => setKind(e.target.value)} className="h-8 rounded border border-tv-border bg-tv-bg px-2 text-xs text-tv-text">
                    <option value="price_above">Precio cruza arriba de</option>
                    <option value="price_below">Precio cruza abajo de</option>
                    <option value="pct_change_24h">Cambio % 24h (umbral)</option>
                  </select>
                  <Input value={target} onChange={(e) => setTarget(e.target.value)} placeholder={kind === "pct_change_24h" ? "Ej: 5 o -5" : "Ej: 70000"} className="h-8 w-40 border-tv-border bg-tv-bg text-xs" />
                  <Button size="sm" onClick={createAlert} className="bg-tv-blue text-white hover:bg-tv-blue/90">Crear alerta</Button>
                </div>
                <div className="text-[10px] text-tv-text-dim">Se evalúan mientras la app está abierta (poll cada 60s). Email requiere <code>BREVO_API_KEY</code> + <code>BREVO_SENDER_EMAIL</code> (o SMTP) en <code>.env</code>. También se guardan como notificación in-app.</div>
              </div>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <div>
                  <div className="mb-2 text-[11px] font-medium">Mis alertas</div>
                  <div className="max-h-48 space-y-1 overflow-auto">
                    {alerts.length === 0 ? <div className="text-[11px] text-tv-text-dim">Sin alertas.</div> : alerts.map((a) => (
                      <div key={a.id} className="flex items-center justify-between gap-2 rounded border border-tv-border px-2 py-1 text-[11px]">
                        <span className="min-w-0 truncate">{a.symbol} · {a.kind} · {a.target}</span>
                        <button onClick={() => removeAlert(a.id)} className="shrink-0 text-tv-red hover:underline">Eliminar</button>
                      </div>
                    ))}
                  </div>
                </div>
                <div>
                  <div className="mb-2 flex items-center justify-between text-[11px] font-medium">Notificaciones {unseen > 0 && <span className="text-tv-blue">({unseen} nuevas)</span>} {unseen > 0 && <button onClick={markSeen} className="text-tv-text-dim hover:text-tv-text">Marcar vistas</button>}</div>
                  <div className="max-h-48 space-y-1 overflow-auto">
                    {notifs.length === 0 ? <div className="text-[11px] text-tv-text-dim">Sin notificaciones.</div> : notifs.map((n) => (
                      <div key={n.id} className={`rounded border px-2 py-1 text-[11px] ${n.seen ? "border-tv-border text-tv-text-muted" : "border-tv-blue/40 text-tv-text"}`}>{n.message}</div>
                    ))}
                  </div>
                </div>
              </div>
              {msg && <div className="text-[11px] text-tv-text-muted">{msg}</div>}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
