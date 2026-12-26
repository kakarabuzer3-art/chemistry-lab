"use client";

// Stage 3 PROTOTYPE (local experiment, not shipped): Periodic/Chemicals
// panel -> tray -> beaker. 5 chemicals + water helper. Drag or Add button;
// tray amount must be set before drop; wrong unit is blocked with reason.
import { useEffect, useMemo, useRef, useState } from "react";

type Chem = {
  id: string; name: string; formula: string; tab: "Acids" | "Bases" | "Chemicals";
  state: "liquid" | "solid" | "gas"; unit: "mL" | "g" | "mol";
  species?: string; gasSpecId?: string; molarMass?: number;
  concOptions?: number[]; defaultAmount: number; note: string; hazard?: string;
};
const CHEMS: Chem[] = [
  { id: "hcl", name: "Hydrochloric acid", formula: "HCl", tab: "Acids", state: "liquid", unit: "mL", species: "hcl", concOptions: [0.1, 1], defaultAmount: 25, note: "Strong acid · liquid, measured in mL", hazard: "Corrosive — waft only" },
  { id: "acetic", name: "Acetic acid (vinegar acid)", formula: "CH₃COOH", tab: "Acids", state: "liquid", unit: "mL", species: "acetic", concOptions: [0.1, 1], defaultAmount: 25, note: "Weak acid, Ka 1.8×10⁻⁵ · liquid, mL" },
  { id: "naoh-pellets", name: "Sodium hydroxide pellets — SOLID", formula: "NaOH (s)", tab: "Bases", state: "solid", unit: "g", species: "naoh", molarMass: 40.0, defaultAmount: 0.4, note: "Solid pellets · measured in grams, not mL", hazard: "Caustic — dissolving heats water" },
  { id: "nacl", name: "Sodium chloride — SOLID", formula: "NaCl (s)", tab: "Chemicals", state: "solid", unit: "g", species: "nacl", molarMass: 58.44, defaultAmount: 5, note: "White crystals · neutral, grams" },
  { id: "oxygen", name: "Oxygen gas", formula: "O₂ (g)", tab: "Chemicals", state: "gas", unit: "mol", gasSpecId: "gas:oxygen", defaultAmount: 0.01, note: "Gas · mol (0.010 mol ≈ 0.24 L at room temp)" },
  { id: "water", name: "Water", formula: "H₂O", tab: "Chemicals", state: "liquid", unit: "mL", defaultAmount: 100, note: "Liquid · mL (helper for dissolving solids)" },
];
type TrayItem = { key: number; chem: Chem; amount: number; conc: number | null };

// Periodic Table entry id -> Lab chemical id (v2.49.2: amount/conc from
// the chemical's View Detail pick/drop settings ride along).
// Keep in sync with LAB_SUPPORTED in the periodic-table repo
// (src/lib/labChemical.ts). Anything not listed has no Lab reaction yet
// and is answered honestly, never faked.
const PERIODIC_ID_MAP: Record<string, string> = {
  "hydrochloric-acid": "hcl",
  "acetic-acid": "acetic",
  "sodium-hydroxide": "naoh-pellets",
  "sodium-chloride": "nacl",
  oxygen: "oxygen",
  water: "water",
};
export const PERIODIC_CHEMICAL_MIME = "application/x-periodic-chemical+json";

/** Resolve a Periodic entry id (or a direct Lab id) to a Lab chemical. */
function resolveIncoming(rawId: string): Chem | null {
  const labId = PERIODIC_ID_MAP[rawId] ?? rawId;
  return CHEMS.find(c => c.id === labId) ?? null;
}
declare global { interface Window { __labPanelDose?: (a: object) => any; __labPanelState?: () => any } }

export default function PeriodicPanelPrototype() {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState("All");
  const [query, setQuery] = useState("");
  const [tray, setTray] = useState<TrayItem[]>([]);
  const [msg, setMsg] = useState("");
  const [result, setResult] = useState("");
  const [highlightId, setHighlightId] = useState<string | null>(null);
  const incomingDone = useRef(false);
  const amounts = useRef<Record<string, string>>({});
  const units = useRef<Record<string, string>>({});
  const concs = useRef<Record<string, string>>({});
  const [, force] = useState(0);
  const keyRef = useRef(1);

  const visible = useMemo(() => CHEMS.filter(c =>
    (tab === "All" || c.tab === tab) &&
    (c.name + c.formula).toLowerCase().includes(query.toLowerCase())), [tab, query]);

  function addToTray(chem: Chem) {
    const amount = Number(amounts.current[chem.id] ?? chem.defaultAmount);
    const unit = units.current[chem.id] ?? chem.unit;
    if (unit !== chem.unit) {
      setMsg(`Blocked: ${chem.name} is ${chem.state} — measure in ${chem.unit}, not ${unit}.`);
      return;
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      setMsg(`Blocked: set an amount for ${chem.name} first — tray drop needs amount.`);
      return;
    }
    const conc = chem.concOptions ? Number(concs.current[chem.id] ?? chem.concOptions[0]) : null;
    setTray(t => [...t, { key: keyRef.current++, chem, amount, conc }]);
    setMsg(`${chem.name} added to tray: ${amount} ${chem.unit}${conc ? ` · ${conc} M` : ""}`);
  }

  // A chemical sent/dragged from the Periodic Table: open the panel, put
  // it in the tray with its default amount and highlight its card.
  // Unsupported chemicals get an honest message — no fake reaction.
  function receiveIncoming(
    rawId: string,
    displayName?: string,
    opts?: { amount?: number; conc?: number },
  ) {
    const clean = rawId.trim().toLowerCase().slice(0, 80);
    if (!clean) return;
    setOpen(true);
    const chem = resolveIncoming(clean);
    if (!chem) {
      const label = (displayName ?? clean.replace(/-/g, " ")).slice(0, 80);
      setHighlightId(null);
      setMsg(`“${label}” arrived from the Periodic Table, but its Lab reaction is not built yet — nothing was added, no fake result. Supported now: HCl, acetic acid, NaOH pellets, NaCl, oxygen, water.`);
      return;
    }
    // Amount/concentration chosen in Periodic View Detail win, after
    // honest validation: amount must be a real positive number and
    // concentration must be one the Lab really offers.
    const amount =
      opts?.amount !== undefined && Number.isFinite(opts.amount) && opts.amount > 0
        ? opts.amount
        : chem.defaultAmount;
    const conc = chem.concOptions
      ? (opts?.conc !== undefined && chem.concOptions.includes(opts.conc)
          ? opts.conc
          : chem.concOptions[0])
      : null;
    setTray(t => [...t, { key: keyRef.current++, chem, amount, conc }]);
    setHighlightId(chem.id);
    setTab("All"); setQuery("");
    setMsg(`${chem.name} sent from Periodic Table — in your tray: ${amount} ${chem.unit}${conc ? ` · ${conc} M` : ""}. Check the amount, then Drop to ${chem.state === "gas" ? "gas chamber" : "beaker"}.`);
  }

  // Deep link from Periodic: ?fresh=1&chemical=<periodic-entry-id>
  useEffect(() => {
    if (incomingDone.current) return;
    incomingDone.current = true;
    const params = new URLSearchParams(window.location.search);
    const param = params.get("chemical");
    if (param) {
      const amountParam = params.get("amount");
      const concParam = params.get("conc");
      receiveIncoming(param, undefined, {
        amount: amountParam !== null ? Number(amountParam) : undefined,
        conc: concParam !== null ? Number(concParam) : undefined,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function dropItem(item: TrayItem) {
    const { chem, amount, conc } = item;
    if (!amount || amount <= 0) { setMsg("Blocked: tray amount is missing."); return; }
    const dose = window.__labPanelDose;
    if (!dose) { setMsg("Lab engine still loading — wait, then drop again."); return; }
    let moles = 0, volumeMl = 0;
    if (chem.state === "liquid") { volumeMl = amount; moles = (conc ?? 0) * amount / 1000; }
    else if (chem.state === "solid") { moles = amount / (chem.molarMass ?? 1); }
    else { moles = amount; }
    const r = dose({ species: chem.species ?? null, moles, volumeMl, gasSpecId: chem.gasSpecId ?? null });
    if (r?.ok) {
      setTray(t => t.filter(x => x.key !== item.key));
      const text = chem.state === "gas"
        ? `${chem.name}: ${amount} mol → ${r.id} gas chamber (${r.specId}, ${Number(r.gasMoles).toFixed(3)} mol)`
        : `${chem.name} → ${r.id}: volume ${r.volumeMl} mL · pH ${Number(r.pH).toFixed(2)} · ${r.label}`;
      setResult(text); setMsg("Dropped into beaker.");
    } else setMsg(`Drop failed: ${r?.error ?? "unknown"}`);
  }

  // Drag tray item onto the 3D scene = drop into beaker.
  useEffect(() => {
    const scene = document.getElementById("scene");
    if (!scene) return;
    const over = (e: DragEvent) => {
      if (e.dataTransfer?.types.includes("application/x-lab-tray") ||
          e.dataTransfer?.types.includes(PERIODIC_CHEMICAL_MIME)) e.preventDefault();
    };
    const drop = (e: DragEvent) => {
      // Chemical dragged straight from the Periodic Table onto the Lab.
      const raw = e.dataTransfer?.getData(PERIODIC_CHEMICAL_MIME);
      if (raw) {
        e.preventDefault();
        try {
          const payload = JSON.parse(raw) as { id?: string; name?: string; amount?: number; concentration?: number };
          if (payload.id) receiveIncoming(payload.id, payload.name, { amount: payload.amount, conc: payload.concentration });
        } catch { setMsg("That dropped chemical could not be read — try Send to Lab instead."); }
        return;
      }
      const k = e.dataTransfer?.getData("application/x-lab-tray");
      if (!k) return;
      e.preventDefault();
      setTray(t => { const it = t.find(x => x.key === Number(k)); if (it) setTimeout(() => dropItem(it), 0); return t; });
    };
    scene.addEventListener("dragover", over); scene.addEventListener("drop", drop);
    return () => { scene.removeEventListener("dragover", over); scene.removeEventListener("drop", drop); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const btn = "min-h-11 rounded-full px-3 text-[13px] font-bold cursor-pointer";
  return (
    <>
      {!open && <button type="button" data-testid="periodic-panel-btn" aria-expanded={open}
        onClick={() => setOpen(o => !o)}
        className={btn}
        style={{ position: "fixed", left: 12, top: 56, zIndex: 46, background: "rgba(8,30,28,.94)", color: "#e7f5ef", border: "1px solid rgba(216,185,120,.8)" }}>
        ⚗ Periodic / Chemicals
      </button>}
      {open && (
        <aside data-testid="periodic-panel" aria-label="Periodic chemicals panel (prototype)"
          onDragOver={e => { if (e.dataTransfer.types.includes(PERIODIC_CHEMICAL_MIME)) e.preventDefault(); }}
          onDrop={e => {
            const raw = e.dataTransfer.getData(PERIODIC_CHEMICAL_MIME);
            if (!raw) return;
            e.preventDefault();
            try {
              const payload = JSON.parse(raw) as { id?: string; name?: string; amount?: number; concentration?: number };
              if (payload.id) receiveIncoming(payload.id, payload.name, { amount: payload.amount, conc: payload.concentration });
            } catch { setMsg("That dropped chemical could not be read — try Send to Lab instead."); }
          }}
          style={{ position: "fixed", left: 0, top: 0, bottom: 0, width: "min(400px, 50vw)", zIndex: 39, background: "rgba(6,26,24,.97)", color: "#e7f5ef", borderRight: "1px solid rgba(216,185,120,.6)", overflowY: "auto", padding: 12, font: "13px/1.45 system-ui" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 100 }}>
            <strong>Periodic / Chemicals</strong>
            <button type="button" aria-label="Close panel" className={btn} onClick={() => setOpen(false)}
              style={{ background: "rgba(255,255,255,.1)", color: "#fff", border: "1px solid rgba(255,255,255,.3)" }}>✕</button>
          </div>
          <p style={{ opacity: .85 }}>Prototype: pick → tray → beaker. Lab stays visible beside this half panel.</p>
          {msg && <p data-testid="panel-msg" role="status" style={{ margin: "8px 0", border: "1px solid rgba(45,212,191,.6)", borderRadius: 10, padding: "8px 10px", background: "rgba(45,212,191,.12)" }}>{msg}</p>}
          {result && <p data-testid="panel-result" style={{ margin: "6px 0", fontWeight: 800 }}>{result}</p>}
          <input aria-label="Search chemicals" placeholder="Search HCl, NaOH, oxygen…"
            value={query} onChange={e => setQuery(e.target.value)}
            style={{ width: "100%", minHeight: 44, borderRadius: 10, padding: "0 10px", color: "#12312c", background: "#fff", marginBottom: 8 }} />
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 10 }}>
            {["All", "Acids", "Bases", "Chemicals"].map(t => (
              <button key={t} type="button" className={btn} onClick={() => setTab(t)}
                style={{ background: tab === t ? "#d8b978" : "rgba(255,255,255,.1)", color: tab === t ? "#12312c" : "#fff", border: "1px solid rgba(255,255,255,.25)" }}>{t}</button>
            ))}
          </div>
          {visible.map(chem => (
            <article key={chem.id} data-testid={`chem-${chem.id}`} draggable
              data-highlighted={highlightId === chem.id || undefined}
              onDragStart={e => e.dataTransfer.setData("application/x-lab-chem", chem.id)}
              style={{ border: highlightId === chem.id ? "2px solid #2dd4bf" : "1px solid rgba(255,255,255,.2)", borderRadius: 14, padding: 10, marginBottom: 10, background: highlightId === chem.id ? "rgba(45,212,191,.16)" : "rgba(255,255,255,.05)", boxShadow: highlightId === chem.id ? "0 0 0 3px rgba(45,212,191,.35)" : undefined }}>
              <strong>{chem.name}</strong> <span>{chem.formula}</span>
              {highlightId === chem.id && <span data-testid="incoming-badge" style={{ marginLeft: 6, background: "#2dd4bf", color: "#12312c", borderRadius: 999, padding: "1px 8px", fontWeight: 800 }}>Sent from Periodic ✓ in tray</span>}
              <div>{chem.state.toUpperCase()} · {chem.note}</div>
              {chem.hazard && <div style={{ color: "#fca5a5" }}>⚠ {chem.hazard}</div>}
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center", marginTop: 8 }}>
                <input aria-label={`${chem.name} amount`} type="number" step="any" min="0"
                  defaultValue={chem.defaultAmount}
                  onChange={e => { amounts.current[chem.id] = e.target.value; }}
                  style={{ width: 76, minHeight: 44, borderRadius: 10, padding: "0 8px", color: "#12312c", background: "#fff" }} />
                <select aria-label={`${chem.name} unit`} defaultValue={chem.unit}
                  onChange={e => { units.current[chem.id] = e.target.value; force(x => x + 1); }}
                  style={{ minHeight: 44, borderRadius: 10, color: "#12312c", background: "#fff" }}>
                  {["mL", "g", "mol"].map(u => <option key={u} value={u}>{u}</option>)}
                </select>
                {chem.concOptions && (
                  <select aria-label={`${chem.name} concentration`} defaultValue={chem.concOptions[0]}
                    onChange={e => { concs.current[chem.id] = e.target.value; }}
                    style={{ minHeight: 44, borderRadius: 10, color: "#12312c", background: "#fff" }}>
                    {chem.concOptions.map(c => <option key={c} value={c}>{c} M</option>)}
                  </select>
                )}
                <button type="button" className={btn} onClick={() => addToTray(chem)}
                  style={{ background: "#d8b978", color: "#12312c", border: 0 }}>Add to tray</button>
              </div>
              <div style={{ opacity: .75 }}>Drag card to tray, or tap Add to tray.</div>
            </article>
          ))}
          <section data-testid="tray" aria-label="Tray"
            onDragOver={e => { if (e.dataTransfer.types.includes("application/x-lab-chem")) e.preventDefault(); }}
            onDrop={e => { const id = e.dataTransfer.getData("application/x-lab-chem"); const c = CHEMS.find(x => x.id === id); if (c) addToTray(c); }}
            style={{ border: "2px dashed rgba(216,185,120,.7)", borderRadius: 14, padding: 10, marginTop: 6 }}>
            <strong>Tray ({tray.length})</strong>
            {tray.length === 0 && <div>Empty — drag a chemical here or tap Add to tray.</div>}
            {tray.map(item => (
              <div key={item.key} draggable data-testid="tray-item"
                onDragStart={e => e.dataTransfer.setData("application/x-lab-tray", String(item.key))}
                style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center", marginTop: 8, borderRadius: 10, padding: highlightId === item.chem.id ? "6px 8px" : undefined, background: highlightId === item.chem.id ? "rgba(45,212,191,.16)" : undefined, outline: highlightId === item.chem.id ? "1px solid #2dd4bf" : undefined }}>
                <span>{item.chem.formula}: {item.amount} {item.chem.unit}{item.conc ? ` · ${item.conc} M` : ""}</span>
                <button type="button" className={btn} onClick={() => dropItem(item)}
                  style={{ background: "#2dd4bf", color: "#12312c", border: 0 }}>
                  {item.chem.state === "gas" ? "Drop to gas chamber" : "Drop to beaker"}
                </button>
                <button type="button" className={btn} aria-label={`Remove ${item.chem.name} from tray`}
                  onClick={() => setTray(t => t.filter(x => x.key !== item.key))}
                  style={{ background: "rgba(255,255,255,.1)", color: "#fff", border: "1px solid rgba(255,255,255,.3)" }}>Remove</button>
              </div>
            ))}
            {tray.length > 0 && (
              <button type="button" className={btn} onClick={() => setTray([])}
                style={{ marginTop: 8, background: "rgba(127,29,29,.9)", color: "#fff", border: 0 }}>Clear tray</button>
            )}
            <div style={{ opacity: .8, marginTop: 6 }}>Or drag a tray item onto the Lab scene.</div>
          </section>
        </aside>
      )}
    </>
  );
}
