"use client";

/**
 * Step 2 (v2.31.0): drop a Periodic Table element specimen into the Lab.
 * Drag from the Periodic Table Lab Measure specimen card onto this window,
 * or paste the payload in the Import box (cross-tab drag does not carry
 * the custom MIME type in every browser). Samples are labelled specimens
 * on the bench — not reacted and not placed inside equipment.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import {
  loadElementSamples,
  parseElementPayload,
  saveElementSamples,
  type ElementSample,
} from "@/lib/elementImport";

const MIME = "application/x-periodic-element+json";

export default function ElementImportPanel() {
  const [samples, setSamples] = useState<ElementSample[]>([]);
  const [dragOver, setDragOver] = useState(false);
  const [open, setOpen] = useState(false);
  const [paste, setPaste] = useState("");
  const [error, setError] = useState<string | null>(null);
  const dragDepth = useRef(0);

  useEffect(() => {
    setSamples(loadElementSamples());
  }, []);

  const add = useCallback((sample: ElementSample | null) => {
    if (!sample) {
      setError("Ye element payload nahi parha gaya. Periodic Table se specimen drag karein ya uska JSON/text paste karein.");
      return false;
    }
    setError(null);
    setSamples((prev) => {
      const next = [sample, ...prev].slice(0, 24);
      saveElementSamples(next);
      return next;
    });
    setOpen(true);
    return true;
  }, []);

  useEffect(() => {
    const onDragEnter = (ev: DragEvent) => {
      if (!ev.dataTransfer) return;
      const types = Array.from(ev.dataTransfer.types);
      if (types.includes(MIME) || types.includes("text/plain")) {
        dragDepth.current += 1;
        setDragOver(true);
      }
    };
    const onDragOver = (ev: DragEvent) => {
      if (!ev.dataTransfer) return;
      const types = Array.from(ev.dataTransfer.types);
      if (types.includes(MIME) || types.includes("text/plain")) {
        ev.preventDefault();
        ev.dataTransfer.dropEffect = "copy";
      }
    };
    const onDragLeave = () => {
      dragDepth.current = Math.max(0, dragDepth.current - 1);
      if (dragDepth.current === 0) setDragOver(false);
    };
    const onDrop = (ev: DragEvent) => {
      dragDepth.current = 0;
      setDragOver(false);
      if (!ev.dataTransfer) return;
      const json = ev.dataTransfer.getData(MIME);
      const text = ev.dataTransfer.getData("text/plain");
      if (!json && !text) return;
      ev.preventDefault();
      add(parseElementPayload(json || text, json ? "drop-json" : "drop-text"));
    };
    window.addEventListener("dragenter", onDragEnter);
    window.addEventListener("dragover", onDragOver);
    window.addEventListener("dragleave", onDragLeave);
    window.addEventListener("drop", onDrop);
    return () => {
      window.removeEventListener("dragenter", onDragEnter);
      window.removeEventListener("dragover", onDragOver);
      window.removeEventListener("dragleave", onDragLeave);
      window.removeEventListener("drop", onDrop);
    };
  }, [add]);

  const remove = (id: string) =>
    setSamples((prev) => {
      const next = prev.filter((s) => s.id !== id);
      saveElementSamples(next);
      return next;
    });

  return (
    <>
      {dragOver && (
        <div className="pointer-events-none fixed inset-3 z-[90] flex items-center justify-center rounded-3xl border-4 border-dashed border-teal-300 bg-teal-400/10">
          <p className="rounded-2xl bg-black/70 px-5 py-3 text-lg font-bold text-teal-100">
            Element yahan chhorein — bench par specimen ban jayega
          </p>
        </div>
      )}
      <div className="fixed bottom-3 left-3 z-[80] w-[min(340px,calc(100vw-24px))] rounded-2xl border border-white/15 bg-[#0d1417]/95 p-3 text-white shadow-2xl backdrop-blur">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          className="flex w-full items-center justify-between text-left font-bold"
        >
          <span>⬇ Import element {samples.length > 0 ? `(${samples.length})` : ""}</span>
          <span aria-hidden>{open ? "▾" : "▸"}</span>
        </button>
        {open && (
          <div className="mt-2 space-y-2 text-sm">
            <p className="text-white/70">
              Periodic Table ke Lab Measure se specimen card yahan drag karein, ya payload paste karein.
              Sample bench par labelled specimen rahega — react nahi hoga, equipment ke andar nahi jayega.
            </p>
            <textarea
              value={paste}
              onChange={(ev) => setPaste(ev.target.value)}
              rows={3}
              placeholder='JSON ya text paste karein, masalan {"schemaVersion":3,...}'
              aria-label="Paste element payload"
              className="w-full rounded-lg border border-white/15 bg-black/40 p-2 font-mono text-xs"
            />
            <button
              type="button"
              onClick={() => {
                const trimmed = paste.trim();
                if (add(parseElementPayload(trimmed, trimmed.startsWith("{") ? "paste-json" : "paste-text"))) setPaste("");
              }}
              className="rounded-lg bg-teal-500 px-3 py-1.5 font-bold text-black hover:bg-teal-400"
            >
              Add sample
            </button>
            {error && <p role="alert" className="text-red-300">{error}</p>}
            <ul className="max-h-56 space-y-2 overflow-auto">
              {samples.map((s) => (
                <li
                  key={s.id}
                  className="rounded-xl border border-white/10 bg-white/5 p-2"
                  style={s.colorHex ? { borderLeft: `4px solid ${s.colorHex}` } : undefined}
                >
                  <div className="flex items-start justify-between gap-2">
                    <strong>
                      {s.symbol} · {s.name}
                      {s.atomicNumber !== null ? ` (Z=${s.atomicNumber})` : ""}
                    </strong>
                    <button type="button" onClick={() => remove(s.id)} aria-label={`Remove ${s.name} sample`} className="text-white/60 hover:text-white">
                      ✕
                    </button>
                  </div>
                  <p className="text-white/75">
                    {s.particleFormula ?? s.symbol} · {s.state}
                    {s.amount !== null && s.unit ? ` · ${s.amount} ${s.unit}` : ""}
                    {s.massGrams !== null ? ` · ${s.massGrams} g` : " · mass unknown"}
                    {s.temperatureK !== null ? ` · ${Math.round(s.temperatureK)} K` : ""}
                    {s.pressureAtm !== null ? ` · ${s.pressureAtm} atm` : ""}
                  </p>
                  {s.hazardNote && <p className="text-amber-200">{s.hazardNote}</p>}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </>
  );
}
