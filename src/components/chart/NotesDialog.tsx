"use client";

import { useState } from "react";
import { Trash2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useChartStore } from "@/lib/store/chart-store";

function fmtDate(ts: number): string {
  try {
    return new Date(ts).toLocaleString("es-AR", {
      dateStyle: "short",
      timeStyle: "short",
    });
  } catch {
    return "";
  }
}

export function NotesDialog() {
  const open = useChartStore((s) => s.notesOpen);
  const setOpen = useChartStore((s) => s.setNotesOpen);
  const notes = useChartStore((s) => s.notes);
  const assetId = useChartStore((s) => s.assetId);
  const addNote = useChartStore((s) => s.addNote);
  const removeNote = useChartStore((s) => s.removeNote);
  const [draft, setDraft] = useState("");
  const [showAll, setShowAll] = useState(false);

  const visible = showAll ? notes : notes.filter((n) => n.assetId === assetId);
  const ordered = [...visible].sort((a, b) => b.createdAt - a.createdAt);

  function submit() {
    const text = draft.trim();
    if (!text) return;
    addNote(assetId, text);
    setDraft("");
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="max-w-lg border-tv-border bg-tv-panel text-tv-text">
        <DialogHeader>
          <DialogTitle className="text-sm">Notas</DialogTitle>
        </DialogHeader>

        <div className="space-y-3">
          <p className="text-[11px] text-tv-text-muted">
            Guardá anotaciones sobre el activo. Se almacenan localmente en este navegador.
          </p>

          <div className="space-y-2">
            <textarea
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={`Escribí una nota para ${assetId}...`}
              maxLength={280}
              rows={3}
              className="w-full resize-none rounded border border-tv-border bg-tv-bg px-2 py-2 text-xs text-tv-text placeholder:text-tv-text-dim focus:border-tv-blue focus:outline-none"
            />
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] text-tv-text-dim">{draft.trim().length}/280</span>
              <Button
                size="sm"
                onClick={submit}
                disabled={!draft.trim()}
                className="h-7 bg-tv-blue text-white hover:bg-tv-blue/90"
              >
                Agregar nota
              </Button>
            </div>
          </div>

          <div className="flex items-center justify-between border-t border-tv-border pt-2">
            <span className="text-[11px] font-medium text-tv-text-muted">
              {showAll ? "Todas las notas" : `Notas de ${assetId}`}
            </span>
            <button
              onClick={() => setShowAll((v) => !v)}
              className="text-[11px] text-tv-blue hover:underline"
            >
              {showAll ? "Ver solo este activo" : "Ver todas"}
            </button>
          </div>

          <div className="max-h-64 space-y-2 overflow-auto pr-1">
            {ordered.length === 0 ? (
              <div className="rounded border border-dashed border-tv-border px-3 py-4 text-center text-[11px] text-tv-text-dim">
                No hay notas todavía.
              </div>
            ) : (
              ordered.map((note) => (
                <div key={note.id} className="rounded border border-tv-border bg-tv-bg/40 px-2.5 py-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-[10px] text-tv-text-dim">
                        <span className="font-medium text-tv-text-muted">{note.assetId}</span>
                        <span>{fmtDate(note.createdAt)}</span>
                      </div>
                      <p className="mt-1 whitespace-pre-wrap break-words text-xs text-tv-text">{note.text}</p>
                    </div>
                    <button
                      onClick={() => removeNote(note.id)}
                      className="shrink-0 rounded p-1 text-tv-text-dim hover:bg-tv-panel-hover hover:text-tv-red"
                      aria-label="Eliminar nota"
                      title="Eliminar nota"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
