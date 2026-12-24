import { GAS_CHAMBER_ELEMENTS, GAS_CHAMBER_GASES } from "./gas-chamber-data";

export type BalanceUnitId =
  | "g"
  | "kg"
  | "mg"
  | "ug"
  | "cg"
  | "dg"
  | "t"
  | "mol"
  | "mmol"
  | "umol"
  | "molecules"
  | "N"
  | "mN"
  | "dyn"
  | "u"
  | "ct"
  | "gr"
  | "oz"
  | "ozt"
  | "lb";

export interface BalanceUnitDef {
  id: BalanceUnitId;
  symbol: string;
  name: string;
  category: "Metric Mass" | "Chemical Amount" | "Weight Force" | "Atomic & Imperial";
  formulaNote: string;
}

export const BALANCE_UNITS: readonly BalanceUnitDef[] = Object.freeze([
  { id: "g", symbol: "g", name: "Gram", category: "Metric Mass", formulaNote: "m (g)" },
  { id: "kg", symbol: "kg", name: "Kilogram (SI)", category: "Metric Mass", formulaNote: "m_kg = m_g / 1000" },
  { id: "mg", symbol: "mg", name: "Milligram", category: "Metric Mass", formulaNote: "m_mg = m_g × 1000" },
  { id: "ug", symbol: "µg", name: "Microgram", category: "Metric Mass", formulaNote: "m_µg = m_g × 10⁶" },
  { id: "cg", symbol: "cg", name: "Centigram", category: "Metric Mass", formulaNote: "m_cg = m_g × 100" },
  { id: "dg", symbol: "dg", name: "Decigram", category: "Metric Mass", formulaNote: "m_dg = m_g × 10" },
  { id: "t", symbol: "t", name: "Metric Tonne", category: "Metric Mass", formulaNote: "m_t = m_g / 10⁶" },
  { id: "mol", symbol: "mol", name: "Moles (SI)", category: "Chemical Amount", formulaNote: "n = m_g / M" },
  { id: "mmol", symbol: "mmol", name: "Millimoles", category: "Chemical Amount", formulaNote: "mmol = (m_g / M) × 10³" },
  { id: "umol", symbol: "µmol", name: "Micromoles", category: "Chemical Amount", formulaNote: "µmol = (m_g / M) × 10⁶" },
  { id: "molecules", symbol: "part.", name: "Molecules / Atoms", category: "Chemical Amount", formulaNote: "N = n × Nₐ (6.022×10²³)" },
  { id: "N", symbol: "N", name: "Newton (Weight)", category: "Weight Force", formulaNote: "W = m_kg × 9.80665 m/s²" },
  { id: "mN", symbol: "mN", name: "Millinewton", category: "Weight Force", formulaNote: "W_mN = m_kg × 9806.65" },
  { id: "dyn", symbol: "dyn", name: "Dyne (CGS)", category: "Weight Force", formulaNote: "F = m_g × 980.665" },
  { id: "u", symbol: "Da", name: "Dalton / AMU (u)", category: "Atomic & Imperial", formulaNote: "u = m_g × 6.02214×10²³" },
  { id: "ct", symbol: "ct", name: "Metric Carat", category: "Atomic & Imperial", formulaNote: "ct = m_g × 5" },
  { id: "gr", symbol: "gr", name: "Grain", category: "Atomic & Imperial", formulaNote: "gr = m_g × 15.43236" },
  { id: "oz", symbol: "oz", name: "Ounce (Avdp.)", category: "Atomic & Imperial", formulaNote: "oz = m_g / 28.3495" },
  { id: "ozt", symbol: "ozt", name: "Troy Ounce", category: "Atomic & Imperial", formulaNote: "ozt = m_g / 31.1035" },
  { id: "lb", symbol: "lb", name: "Pound (Avdp.)", category: "Atomic & Imperial", formulaNote: "lb = m_g / 453.5924" },
]);

export interface BalanceSubstancePreset {
  id: string;
  formula: string;
  name: string;
  molarMassG: number;
  densityGml: number;
  category: "Solvent & Reagent" | "Acid / Base" | "Salt / Crystal" | "Organic" | "Lab Gas" | "Element";
}

export const BALANCE_SUBSTANCES: readonly BalanceSubstancePreset[] = Object.freeze([
  { id: "sub:h2o", formula: "H2O", name: "Water (Pure Distilled)", molarMassG: 18.015, densityGml: 0.998, category: "Solvent & Reagent" },
  { id: "sub:ch3coch3", formula: "C3H6O", name: "Acetone", molarMassG: 58.08, densityGml: 0.784, category: "Organic" },
  { id: "sub:ch3cooh", formula: "CH3COOH", name: "Acetic Acid (Glacial)", molarMassG: 60.052, densityGml: 1.049, category: "Acid / Base" },
  { id: "sub:nh3", formula: "NH3", name: "Ammonia (Aqueous)", molarMassG: 17.031, densityGml: 0.9, category: "Acid / Base" },
  { id: "sub:c6h6", formula: "C6H6", name: "Benzene", molarMassG: 78.114, densityGml: 0.876, category: "Organic" },
  { id: "sub:caco3", formula: "CaCO3", name: "Calcium Carbonate", molarMassG: 100.087, densityGml: 2.71, category: "Salt / Crystal" },
  { id: "sub:caoh2", formula: "Ca(OH)2", name: "Calcium Hydroxide", molarMassG: 74.093, densityGml: 2.21, category: "Acid / Base" },
  { id: "sub:cuso4", formula: "CuSO4", name: "Copper(II) Sulfate (Anhyd.)", molarMassG: 159.609, densityGml: 3.6, category: "Salt / Crystal" },
  { id: "sub:cuso4_5h2o", formula: "CuSO4.5H2O", name: "Copper(II) Sulfate·5H₂O", molarMassG: 249.685, densityGml: 2.286, category: "Salt / Crystal" },
  { id: "sub:c2h5oh", formula: "C2H5OH", name: "Ethanol (Absolute)", molarMassG: 46.069, densityGml: 0.789, category: "Organic" },
  { id: "sub:c6h12o6", formula: "C6H12O6", name: "D-Glucose", molarMassG: 180.156, densityGml: 1.54, category: "Organic" },
  { id: "sub:hcl", formula: "HCl", name: "Hydrochloric Acid", molarMassG: 36.461, densityGml: 1.18, category: "Acid / Base" },
  { id: "sub:h2o2", formula: "H2O2", name: "Hydrogen Peroxide", molarMassG: 34.015, densityGml: 1.45, category: "Solvent & Reagent" },
  { id: "sub:ch3oh", formula: "CH3OH", name: "Methanol", molarMassG: 32.042, densityGml: 0.792, category: "Organic" },
  { id: "sub:hno3", formula: "HNO3", name: "Nitric Acid", molarMassG: 63.012, densityGml: 1.51, category: "Acid / Base" },
  { id: "sub:kmno4", formula: "KMnO4", name: "Potassium Permanganate", molarMassG: 158.034, densityGml: 2.7, category: "Salt / Crystal" },
  { id: "sub:agno3", formula: "AgNO3", name: "Silver Nitrate", molarMassG: 169.873, densityGml: 4.35, category: "Salt / Crystal" },
  { id: "sub:nacl", formula: "NaCl", name: "Sodium Chloride", molarMassG: 58.443, densityGml: 2.165, category: "Salt / Crystal" },
  { id: "sub:naoh", formula: "NaOH", name: "Sodium Hydroxide", molarMassG: 39.997, densityGml: 2.13, category: "Acid / Base" },
  { id: "sub:h2so4", formula: "H2SO4", name: "Sulfuric Acid (Conc.)", molarMassG: 98.079, densityGml: 1.84, category: "Acid / Base" },
  { id: "sub:urea", formula: "CO(NH2)2", name: "Urea", molarMassG: 60.056, densityGml: 1.32, category: "Organic" },
  ...GAS_CHAMBER_GASES.map((g) => ({
    id: g.id,
    formula: g.symbol,
    name: g.name,
    molarMassG: g.molarMassG,
    densityGml: Number(((g.molarMassG / 24.16) * 0.001).toFixed(6)),
    category: "Lab Gas" as const,
  })),
  ...GAS_CHAMBER_ELEMENTS.map((el) => ({
    id: el.id,
    formula: el.symbol,
    name: `${el.name} (Z=${el.z ?? "?"})`,
    molarMassG: el.molarMassG,
    densityGml: 1.0,
    category: "Element" as const,
  })),
]);

const ATOMIC_MASS_MAP: Record<string, number> = (() => {
  const map: Record<string, number> = {};
  for (const el of GAS_CHAMBER_ELEMENTS) {
    map[el.symbol] = el.molarMassG;
  }
  return map;
})();

const AVOGADRO = 6.02214076e23;
const STD_GRAVITY = 9.80665;

export interface ParsedFormulaResult {
  valid: boolean;
  formula: string;
  molarMassG: number;
  atomCounts: Record<string, number>;
  error?: string;
}

function parseFormulaSegment(segment: string): { valid: boolean; counts: Record<string, number>; error?: string } {
  const stack: Array<Record<string, number>> = [{}];
  let i = 0;
  const len = segment.length;

  while (i < len) {
    const ch = segment[i];
    if (ch === "(" || ch === "[") {
      stack.push({});
      i++;
    } else if (ch === ")" || ch === "]") {
      if (stack.length <= 1) {
        return { valid: false, counts: {}, error: "Unmatched closing bracket" };
      }
      i++;
      let numStr = "";
      while (i < len && /\d/.test(segment[i])) {
        numStr += segment[i];
        i++;
      }
      const mult = numStr ? parseInt(numStr, 10) : 1;
      const top = stack.pop()!;
      const cur = stack[stack.length - 1];
      for (const [sym, cnt] of Object.entries(top)) {
        cur[sym] = (cur[sym] || 0) + cnt * mult;
      }
    } else if (/[A-Z]/.test(ch)) {
      let sym = ch;
      i++;
      while (i < len && /[a-z]/.test(segment[i])) {
        sym += segment[i];
        i++;
      }
      if (!(sym in ATOMIC_MASS_MAP)) {
        return { valid: false, counts: {}, error: `Unknown element "${sym}"` };
      }
      let numStr = "";
      while (i < len && /\d/.test(segment[i])) {
        numStr += segment[i];
        i++;
      }
      const cnt = numStr ? parseInt(numStr, 10) : 1;
      const cur = stack[stack.length - 1];
      cur[sym] = (cur[sym] || 0) + cnt;
    } else if (/\s/.test(ch)) {
      i++;
    } else {
      return { valid: false, counts: {}, error: `Unexpected character "${ch}"` };
    }
  }

  if (stack.length !== 1) {
    return { valid: false, counts: {}, error: "Unclosed bracket in formula" };
  }
  return { valid: true, counts: stack[0] };
}

/**
 * Parses arbitrary chemical formulas including brackets and hydrates (e.g., "CuSO4.5H2O", "Ca(OH)2", "C6H12O6").
 */
export function parseChemicalFormula(raw: string): ParsedFormulaResult {
  const trimmed = (raw || "").trim().replace(/₀|₁|₂|₃|₄|₅|₆|₇|₈|₉/g, (m) => {
    const idx = "₀₁₂₃₄₅₆₇₈₉".indexOf(m);
    return idx >= 0 ? String(idx) : m;
  });

  if (!trimmed) {
    return { valid: false, formula: "", molarMassG: 18.015, atomCounts: {}, error: "Empty formula" };
  }

  // Split hydrate segments separated by · or . or *
  const parts = trimmed.split(/[·.*]/).map((s) => s.trim()).filter(Boolean);
  const totalCounts: Record<string, number> = {};

  for (const [partIndex, part] of parts.entries()) {
    const leadMatch = part.match(/^(\d+)\s*(.+)$/);
    const coeff = partIndex > 0 && leadMatch ? parseInt(leadMatch[1], 10) : 1; // v2.36.0 leading coeff is not molar mass; hydrate coeff counts
    const body = leadMatch ? leadMatch[2] : part;
    const parsed = parseFormulaSegment(body);
    if (!parsed.valid) {
      return {
        valid: false,
        formula: trimmed,
        molarMassG: 18.015,
        atomCounts: {},
        error: parsed.error || "Invalid chemical formula",
      };
    }
    for (const [sym, cnt] of Object.entries(parsed.counts)) {
      totalCounts[sym] = (totalCounts[sym] || 0) + cnt * coeff;
    }
  }

  let molarMassG = 0;
  for (const [sym, cnt] of Object.entries(totalCounts)) {
    molarMassG += (ATOMIC_MASS_MAP[sym] || 0) * cnt;
  }

  if (molarMassG <= 0) {
    return { valid: false, formula: trimmed, molarMassG: 18.015, atomCounts: {}, error: "No valid atoms found" };
  }

  return {
    valid: true,
    formula: trimmed,
    molarMassG: Number(molarMassG.toFixed(4)),
    atomCounts: totalCounts,
  };
}

export function getBalanceSubstanceById(subId?: string | null): BalanceSubstancePreset {
  if (!subId) return BALANCE_SUBSTANCES[0];
  return BALANCE_SUBSTANCES.find((s) => s.id === subId) || BALANCE_SUBSTANCES[0];
}

export function getBalanceUnitDef(unitId?: string | null): BalanceUnitDef {
  return BALANCE_UNITS.find((u) => u.id === unitId) || BALANCE_UNITS[0];
}

/**
 * Estimates realistic dry glass/quartz vessel mass in grams based on DIN/ISO geometry and capacity.
 */
export function getVesselEmptyMassG(item: {
  type?: string;
  capacityMl?: number;
  preset?: { capacityMl?: number };
} | null | undefined): number {
  if (!item) return 0;
  const cap = Math.max(0.5, Number(item.preset?.capacityMl ?? item.capacityMl ?? 250));
  switch (item.type) {
    case "beaker":
      return Number((14 + 6.2 * Math.pow(cap, 0.50)).toFixed(2));
    case "flask":
      return Number((16 + 6.8 * Math.pow(cap, 0.50)).toFixed(2));
    case "roundflask":
      return Number((18 + 7.2 * Math.pow(cap, 0.50)).toFixed(2));
    case "testtube":
      return Number((6 + 3.6 * Math.pow(cap, 0.48)).toFixed(2));
    case "gaschamber":
      return Number((95 + 18.0 * Math.pow(cap, 0.50)).toFixed(2));
    case "burner":
      return Math.round(980 + cap * 0.45);
    default:
      // Future glassware defaults to the beaker formula so a new equipment type
      // never weighs 0 g on the balance; add its own case for an exact tare.
      return Number((14 + 6.2 * Math.pow(cap, 0.50)).toFixed(2));
  }
}

export function formatSciValue(val: number, unitSuffix = ""): string {
  if (!Number.isFinite(val) || Math.abs(val) < 1e-18) {
    return unitSuffix ? `0 ${unitSuffix}` : "0";
  }
  const abs = Math.abs(val);
  if (abs >= 1e6 || abs < 1e-3) {
    const exp = Math.floor(Math.log10(abs));
    const mant = val / Math.pow(10, exp);
    return `${mant.toFixed(3)}×10^${exp}${unitSuffix ? " " + unitSuffix : ""}`;
  }
  if (abs >= 1000) return `${val.toFixed(2)}${unitSuffix ? " " + unitSuffix : ""}`;
  if (abs >= 1) return `${val.toFixed(3)}${unitSuffix ? " " + unitSuffix : ""}`;
  return `${val.toFixed(4)}${unitSuffix ? " " + unitSuffix : ""}`;
}

export function convertMassGramsToUnit(massG: number, unitId: BalanceUnitId, molarMassG = 18.015): number {
  const safeM = Math.max(0.1, Number(molarMassG) || 18.015);
  const mol = massG / safeM;
  switch (unitId) {
    case "g":
      return massG;
    case "kg":
      return massG / 1000;
    case "mg":
      return massG * 1000;
    case "ug":
      return massG * 1e6;
    case "cg":
      return massG * 100;
    case "dg":
      return massG * 10;
    case "t":
      return massG / 1e6;
    case "mol":
      return mol;
    case "mmol":
      return mol * 1000;
    case "umol":
      return mol * 1e6;
    case "molecules":
      return mol * AVOGADRO;
    case "N":
      return (massG / 1000) * STD_GRAVITY;
    case "mN":
      return massG * STD_GRAVITY;
    case "dyn":
      return massG * STD_GRAVITY * 100;
    case "u":
      return massG * AVOGADRO;
    case "ct":
      return massG * 5;
    case "gr":
      return massG * 15.4323584;
    case "oz":
      return massG / 28.349523125;
    case "ozt":
      return massG / 31.1034768;
    case "lb":
      return massG / 453.59237;
    default:
      return massG;
  }
}

export function formatBalanceNumber(val: number, unitId: BalanceUnitId, readabilityG = 0.001): string {
  if (!Number.isFinite(val)) return "0.000";
  if (unitId === "molecules" || unitId === "u") {
    return formatSciValue(val);
  }
  const abs = Math.abs(val);
  if (abs === 0) {
    if (unitId === "g") return readabilityG <= 0.0001 ? "0.0000" : readabilityG <= 0.001 ? "0.000" : readabilityG <= 0.01 ? "0.00" : "0.0";
    if (unitId === "kg") return "0.00000";
    return "0.000";
  }
  if (abs >= 1e7 || abs < 1e-4) {
    return formatSciValue(val);
  }
  if (unitId === "g") {
    const dec = readabilityG <= 0.0001 ? 4 : readabilityG <= 0.001 ? 3 : readabilityG <= 0.01 ? 2 : 1;
    return val.toFixed(dec);
  }
  if (unitId === "kg" || unitId === "t") return val.toFixed(5);
  if (unitId === "mg" || unitId === "ug" || unitId === "dyn") {
    return abs >= 100 ? val.toFixed(1) : val.toFixed(2);
  }
  if (unitId === "mol" || unitId === "mmol" || unitId === "umol") {
    return abs >= 100 ? val.toFixed(2) : val.toFixed(4);
  }
  return abs >= 1000 ? val.toFixed(2) : val.toFixed(3);
}

export interface BalanceTelemetry {
  unit: BalanceUnitDef;
  formula: string;
  substanceName: string;
  molarMassG: number;
  densityGml: number;
  vesselMassG: number;
  sampleMassG: number;
  contentsMassG: number;
  displayBasis: "net" | "contents";
  addedMassG: number;
  grossMassG: number;
  tareOffsetG: number;
  netMassG: number;
  displayValue: number;
  displayFormatted: string;
  massG: number;
  massKg: number;
  massMg: number;
  massUg: number;
  moles: number;
  mmol: number;
  moleculesFormatted: string;
  weightN: number;
  daltonsFormatted: string;
  ounces: number;
  pounds: number;
  volumeMl: number;
  molarityM: number | null;
  overload: boolean;
  maxCapacityG: number;
  readabilityG: number;
  primaryFormulaLine: string;
  secondaryFormulaLine: string;
}

export function computeBalanceTelemetry({
  maxCapacityG = 2200,
  readabilityG = 0.001,
  unitId = "g",
  formula = "H2O",
  substanceName = "Water (Pure Distilled)",
  molarMassG = 18.015,
  densityGml = 0.998,
  tareOffsetG = 0,
  addedMassG = 0,
  mountedVessel = null,
  contentsMolesOverride = null,
}: {
  maxCapacityG?: number;
  readabilityG?: number;
  unitId?: BalanceUnitId;
  formula?: string;
  substanceName?: string;
  molarMassG?: number;
  densityGml?: number;
  tareOffsetG?: number;
  addedMassG?: number;
  contentsMolesOverride?: number | null;
  mountedVessel?: {
    type?: string;
    capacityMl?: number;
    preset?: { capacityMl?: number };
    liquid?: { volumeMl?: number } | null;
    gasState?: {
      moles?: number;
      lastTelemetry?: { spec?: { molarMassG?: number; symbol?: string; name?: string } } | null;
      lastMixtureTelemetry?: {
        gasMassG?: number;
        meanMolarMassG?: number;
        summary?: string;
        components?: { spec?: { symbol?: string; name?: string } }[];
        dominant?: { spec?: { molarMassG?: number; symbol?: string; name?: string } } | null;
      } | null;
      specId?: string;
    } | null;
  } | null;
}): BalanceTelemetry {
  const unit = getBalanceUnitDef(unitId);
  let effFormula = formula || "H2O";
  let effName = substanceName || effFormula;
  let effM = Math.max(0.5, Number(molarMassG) || 18.015);
  let effDensity = Math.max(0.0001, Number(densityGml) || 0.998);

  let vesselMassG = 0;
  let sampleMassG = 0;
  let volumeMl = 0;

  if (mountedVessel) {
    vesselMassG = getVesselEmptyMassG(mountedVessel);
    if (mountedVessel.type === "gaschamber" && mountedVessel.gasState) {
      // Mixture mass (v2.3): Σ molesᵢ × Mᵢ — every gas in the chamber weighs.
      const mix = mountedVessel.gasState.lastMixtureTelemetry;
      const gSpec = mix?.dominant?.spec || mountedVessel.gasState.lastTelemetry?.spec;
      if (mix) {
        effM = mix.meanMolarMassG || effM;
        if (mix.components && mix.components.length > 1) {
          effFormula = mix.summary || effFormula;
          effName = `Gas mixture (${mix.summary || "Mix"})`;
        } else if (gSpec) {
          effFormula = gSpec.symbol || effFormula;
          effName = gSpec.name || effName;
        }
        sampleMassG = mix.gasMassG ?? 0;
      } else {
        const gMoles = mountedVessel.gasState.moles ?? 0.0103;
        if (gSpec) {
          effM = gSpec.molarMassG || effM;
          effFormula = gSpec.symbol || effFormula;
          effName = gSpec.name || effName;
        }
        sampleMassG = gMoles * effM;
      }
      volumeMl = mountedVessel.preset?.capacityMl ?? mountedVessel.capacityMl ?? 250;
      effDensity = sampleMassG / Math.max(1, volumeMl);
    } else if (mountedVessel.liquid) {
      volumeMl = mountedVessel.liquid.volumeMl ?? 0;
      sampleMassG = volumeMl * effDensity;
    }
  }

  const extraG = Math.max(0, Number(addedMassG) || 0);
  const grossMassG = vesselMassG + sampleMassG + extraG;
  const netMassG = grossMassG - (Number(tareOffsetG) || 0);

  // Quantize to real balance readability step
  const qMassG = Math.round(netMassG / readabilityG) * readabilityG;
  // v2.35.9 — chemical amount is CONTENTS ONLY. The main readout used to
  // convert net mass (glass included, no tare) to mol, so an empty beaker
  // read 6.2187 mol while the breakdown correctly said 0. Mass/force units
  // stay net (gross - tare) like a real balance; mol/mmol/µmol/particles/Da
  // never count vessel glass.
  const contentsMassG = Math.max(0, sampleMassG + extraG);
  const moles = contentsMolesOverride != null
    ? Math.max(0, Number(contentsMolesOverride) || 0)
    : contentsMassG / effM;
  const mmol = moles * 1000;
  const chemicalUnit = ["mol", "mmol", "umol", "molecules", "u"].includes(unit.id);
  const displayValue = unit.id === "mol" ? moles
    : unit.id === "mmol" ? mmol
    : unit.id === "umol" ? moles * 1e6
    : unit.id === "molecules" ? moles * AVOGADRO
    : unit.id === "u" ? contentsMassG * AVOGADRO
    : convertMassGramsToUnit(qMassG, unit.id, effM);
  const displayFormatted = formatBalanceNumber(displayValue, unit.id, readabilityG);
  const weightN = (qMassG / 1000) * STD_GRAVITY;
  // Molarity only for a real solute/gas amount — pure water is not "55 M".
  const molarityM = volumeMl > 0.001 && (contentsMolesOverride != null || mountedVessel?.type === "gaschamber")
    ? moles / (volumeMl / 1000) : null;

  const primaryFormulaLine = contentsMolesOverride != null
    ? `n = ${moles.toFixed(4)} mol in contents · glass not counted`
    : `n = m/M = ${contentsMassG.toFixed(2)} g contents / ${effM.toFixed(2)} = ${moles.toFixed(4)} mol`;
  const secondaryFormulaLine =
    molarityM != null
      ? `C = n/V = ${molarityM.toFixed(3)} M · W(net) = ${weightN.toFixed(4)} N`
      : `W(net) = m·g = ${weightN.toFixed(4)} N · particles(contents) = ${formatSciValue(moles * AVOGADRO)}`;

  return {
    unit,
    formula: effFormula,
    substanceName: effName,
    molarMassG: effM,
    densityGml: effDensity,
    vesselMassG: Number(vesselMassG.toFixed(2)),
    sampleMassG: Number(contentsMassG.toFixed(3)),
    contentsMassG: Number(contentsMassG.toFixed(3)),
    displayBasis: chemicalUnit ? "contents" : "net",
    addedMassG: Number(extraG.toFixed(3)),
    grossMassG: Number(grossMassG.toFixed(3)),
    tareOffsetG: Number((Number(tareOffsetG) || 0).toFixed(3)),
    netMassG: Number(qMassG.toFixed(4)),
    displayValue,
    displayFormatted,
    massG: qMassG,
    massKg: qMassG / 1000,
    massMg: qMassG * 1000,
    massUg: qMassG * 1e6,
    moles,
    mmol,
    moleculesFormatted: formatSciValue(moles * AVOGADRO),
    weightN,
    daltonsFormatted: formatSciValue(contentsMassG * AVOGADRO, "Da"), // contents only, like mol
    ounces: qMassG / 28.349523125,
    pounds: qMassG / 453.59237,
    volumeMl,
    molarityM,
    overload: grossMassG > maxCapacityG,
    maxCapacityG,
    readabilityG,
    primaryFormulaLine,
    secondaryFormulaLine,
  };
}
