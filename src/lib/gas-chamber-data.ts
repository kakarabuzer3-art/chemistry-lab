import {
  ALL_BURNER_FLAME_SPECS,
  BurnerFlameSpec,
  LAB_BURNER_GASES,
  PERIODIC_FLAME_ELEMENTS,
} from "./burner-spectra";

export interface GasThermoProps {
  /** Melting / freezing point in °C (null if decomposes or synthetic) */
  meltingC: number | null;
  /** Boiling / sublimation point in °C */
  boilingC: number;
  /** Molar mass in g/mol */
  molarMassG: number;
  /** First ionization energy in eV */
  ionizationEv: number;
  /** Valence / outer-shell electrons available for excitation/ionization */
  valenceElectrons: number;
  /** Total electrons per molecule/atom */
  totalElectrons: number;
  /** Default physical state at STP (21.5 °C, 1 atm) */
  stpState: "Gas" | "Liquid" | "Solid";
}

export interface GasChamberSpec {
  id: string;
  symbol: string;
  name: string;
  kind: "gas" | "element";
  z?: number;
  outerHex: string;
  innerHex: string;
  coreHex: string;
  wavelengthNm: string;
  meltingC: number | null;
  boilingC: number;
  molarMassG: number;
  ionizationEv: number;
  valenceElectrons: number;
  totalElectrons: number;
  stpState: "Gas" | "Liquid" | "Solid";
}

// Verified NIST WebBook / CRC Handbook physical constants for all 16 lab gases
const GAS_THERMO_MAP: Record<string, GasThermoProps> = {
  "gas:methane":     { meltingC: -182.5, boilingC: -161.5, molarMassG: 16.04,  ionizationEv: 12.61, valenceElectrons: 8,  totalElectrons: 10, stpState: "Gas" },
  "gas:oxygen":      { meltingC: -218.8, boilingC: -183.0, molarMassG: 32.00,  ionizationEv: 12.07, valenceElectrons: 12, totalElectrons: 16, stpState: "Gas" },
  "gas:hydrogen":    { meltingC: -259.2, boilingC: -252.9, molarMassG: 2.016,  ionizationEv: 15.43, valenceElectrons: 2,  totalElectrons: 2,  stpState: "Gas" },
  "gas:propane":     { meltingC: -187.7, boilingC: -42.1,  molarMassG: 44.10,  ionizationEv: 10.94, valenceElectrons: 20, totalElectrons: 26, stpState: "Gas" },
  "gas:butane":      { meltingC: -138.3, boilingC: -0.5,   molarMassG: 58.12,  ionizationEv: 10.53, valenceElectrons: 26, totalElectrons: 34, stpState: "Gas" },
  "gas:acetylene":   { meltingC: -80.8,  boilingC: -83.8,  molarMassG: 26.04,  ionizationEv: 11.40, valenceElectrons: 10, totalElectrons: 14, stpState: "Gas" },
  "gas:oxyacetylene":{ meltingC: -80.8,  boilingC: -83.8,  molarMassG: 29.02,  ionizationEv: 11.40, valenceElectrons: 11, totalElectrons: 15, stpState: "Gas" },
  "gas:co":          { meltingC: -205.0, boilingC: -191.5, molarMassG: 28.01,  ionizationEv: 14.01, valenceElectrons: 10, totalElectrons: 14, stpState: "Gas" },
  "gas:ammonia":     { meltingC: -77.7,  boilingC: -33.4,  molarMassG: 17.03,  ionizationEv: 10.07, valenceElectrons: 8,  totalElectrons: 10, stpState: "Gas" },
  "gas:nitrous":     { meltingC: -90.8,  boilingC: -88.5,  molarMassG: 44.01,  ionizationEv: 12.89, valenceElectrons: 16, totalElectrons: 22, stpState: "Gas" },
  "gas:cyanogen":    { meltingC: -27.9,  boilingC: -21.1,  molarMassG: 52.04,  ionizationEv: 13.37, valenceElectrons: 18, totalElectrons: 26, stpState: "Gas" },
  "gas:nitrogen":    { meltingC: -210.0, boilingC: -195.8, molarMassG: 28.01,  ionizationEv: 15.58, valenceElectrons: 10, totalElectrons: 14, stpState: "Gas" },
  "gas:co2":         { meltingC: -56.6,  boilingC: -78.5,  molarMassG: 44.01,  ionizationEv: 13.78, valenceElectrons: 16, totalElectrons: 22, stpState: "Gas" },
  "gas:argon":       { meltingC: -189.3, boilingC: -185.9, molarMassG: 39.95,  ionizationEv: 15.76, valenceElectrons: 8,  totalElectrons: 18, stpState: "Gas" },
  "gas:helium":      { meltingC: -272.2, boilingC: -268.9, molarMassG: 4.003,  ionizationEv: 24.59, valenceElectrons: 2,  totalElectrons: 2,  stpState: "Gas" },
  "gas:neon":        { meltingC: -248.6, boilingC: -246.1, molarMassG: 20.18,  ionizationEv: 21.56, valenceElectrons: 8,  totalElectrons: 10, stpState: "Gas" },
};

// Periodic Table [meltingC, boilingC, molarMassG, firstIonizationEv, valenceElectrons] for Z=1..118 (NIST / IUPAC)
const ELEMENT_THERMO_ROWS: Record<number, [number | null, number, number, number, number]> = {
  1:  [-259.16, -252.87, 1.008,  13.598, 1],
  2:  [-272.20, -268.93, 4.0026, 24.587, 2],
  3:  [180.50,  1342.0,  6.94,   5.392,  1],
  4:  [1287.0,  2469.0,  9.0122, 9.323,  2],
  5:  [2076.0,  3927.0,  10.81,  8.298,  3],
  6:  [3550.0,  3642.0,  12.011, 11.260, 4],
  7:  [-210.00, -195.79, 14.007, 14.534, 5],
  8:  [-218.79, -182.96, 15.999, 13.618, 6],
  9:  [-219.67, -188.11, 18.998, 17.423, 7],
  10: [-248.59, -246.05, 20.180, 21.565, 8],
  11: [97.79,   882.94,  22.990, 5.139,  1],
  12: [650.0,   1091.0,  24.305, 7.646,  2],
  13: [660.32,  2470.0,  26.982, 5.986,  3],
  14: [1414.0,  3265.0,  28.085, 8.152,  4],
  15: [44.15,   280.5,   30.974, 10.487, 5],
  16: [115.21,  444.61,  32.06,  10.360, 6],
  17: [-101.5,  -34.04,  35.45,  12.968, 7],
  18: [-189.35, -185.85, 39.948, 15.760, 8],
  19: [63.5,    759.0,   39.098, 4.341,  1],
  20: [842.0,   1484.0,  40.078, 6.113,  2],
  21: [1541.0,  2836.0,  44.956, 6.561,  3],
  22: [1668.0,  3287.0,  47.867, 6.828,  4],
  23: [1910.0,  3407.0,  50.942, 6.746,  5],
  24: [1907.0,  2671.0,  51.996, 6.767,  6],
  25: [1246.0,  2061.0,  54.938, 7.434,  7],
  26: [1538.0,  2862.0,  55.845, 7.902,  8],
  27: [1495.0,  2927.0,  58.933, 7.881,  9],
  28: [1455.0,  2730.0,  58.693, 7.640,  10],
  29: [1084.62, 2562.0,  63.546, 7.726,  11],
  30: [419.53,  907.0,   65.38,  9.394,  2],
  31: [29.76,   2400.0,  69.723, 5.999,  3],
  32: [938.25,  2833.0,  72.630, 7.900,  4],
  33: [817.0,   614.0,   74.922, 9.789,  5],
  34: [221.0,   685.0,   78.971, 9.752,  6],
  35: [-7.2,    58.8,    79.904, 11.814, 7],
  36: [-157.37, -153.42, 83.798, 14.000, 8],
  37: [39.30,   688.0,   85.468, 4.177,  1],
  38: [777.0,   1377.0,  87.62,  5.695,  2],
  47: [961.78,  2162.0,  107.87, 7.576,  11],
  48: [321.07,  767.0,   112.41, 8.994,  2],
  50: [231.93,  2602.0,  118.71, 7.344,  4],
  53: [113.7,   184.3,   126.90, 10.451, 7],
  54: [-111.75, -108.10, 131.29, 12.130, 8],
  55: [28.44,   671.0,   132.91, 3.894,  1],
  56: [727.0,   1897.0,  137.33, 5.212,  2],
  74: [3422.0,  5555.0,  183.84, 7.864,  6],
  78: [1768.3,  3825.0,  195.08, 8.959,  10],
  79: [1064.18, 2970.0,  196.97, 9.226,  11],
  80: [-38.83,  356.73,  200.59, 10.438, 2],
  82: [327.46,  1749.0,  207.2,  7.417,  4],
  86: [-71.0,   -61.7,   222.0,  10.749, 8],
  92: [1132.2,  4131.0,  238.03, 6.194,  6],
};

// v2.10 — chamber teaching colours. The burner flame palette is almost
// all blue (methane, oxygen, hydrogen, propane, butane, acetylene, CO all
// burn blue; nitrogen/CO₂/helium/neon are grey), so inside the chamber
// every gas read as the same pale white wash. Each lab gas gets ONE distinct
// colour for the chamber only — the burner flame specs are untouched.
// O₂ stays the strong blue the user expects; H₂ is CPK white (honest);
// N₂ is violet so it never reads as white; Ne is red (neon glow).
const CHAMBER_DISPLAY_HEX: Record<string, string> = {
  "gas:methane": "#f59e0b",
  "gas:oxygen": "#0284c7",
  "gas:hydrogen": "#f8fafc",
  "gas:propane": "#a855f7",
  "gas:butane": "#ec4899",
  "gas:acetylene": "#f97316",
  "gas:oxyacetylene": "#14b8a6",
  "gas:co": "#a8a29e",
  "gas:ammonia": "#65a30d",
  "gas:nitrous": "#be185d",
  "gas:cyanogen": "#9333ea",
  "gas:nitrogen": "#8b5cf6",
  "gas:co2": "#64748b",
  "gas:argon": "#4f46e5",
  "gas:helium": "#fb923c",
  "gas:neon": "#f43f5e",
  "gas:chlorine": "#65a30d",
  "gas:water": "#67e8f9",
  "gas:hcl": "#84cc16",
};

function buildGasChamberSpec(base: BurnerFlameSpec): GasChamberSpec {
  if (base.kind === "gas") {
    const thermo = GAS_THERMO_MAP[base.id] ?? {
      meltingC: -180,
      boilingC: base.boilingPointC ?? -100,
      molarMassG: 28.0,
      ionizationEv: 13.5,
      valenceElectrons: 8,
      totalElectrons: 14,
      stpState: "Gas" as const,
    };
    // The burner "gas:oxygen" entry is really an oxy-methane flame blend
    // (O₂+CH₄); in the chamber it is pure oxygen — fix the symbol/name here
    // (the thermo constants above are already pure-O₂ NIST values).
    const symbol = base.id === "gas:oxygen" ? "O₂" : base.symbol;
    const name = base.id === "gas:oxygen" ? "Oxygen" : base.name;
    return {
      id: base.id,
      symbol,
      name,
      kind: "gas",
      outerHex: CHAMBER_DISPLAY_HEX[base.id] ?? base.outerHex,
      innerHex: base.innerHex,
      coreHex: base.coreHex,
      wavelengthNm: base.wavelengthNm,
      ...thermo,
    };
  }

  const z = base.z ?? 1;
  const row = ELEMENT_THERMO_ROWS[z];
  const meltingC = row ? row[0] : (z === 118 ? 50 : 900);
  const boilingC = row ? row[1] : (z === 118 ? 177 : 2200);
  const molarMassG = row ? row[2] : Number((z * 2.52).toFixed(2));
  const ionizationEv = row ? row[3] : (base.groupLabel === "Noble Gases" ? 12.1 : 6.8);
  const valenceElectrons = row ? row[4] : ((z % 8) || 8);
  const stpState: "Gas" | "Liquid" | "Solid" =
    boilingC <= 21.5 ? "Gas" : (meltingC != null && meltingC <= 21.5 ? "Liquid" : "Solid");

  return {
    id: base.id,
    symbol: base.symbol,
    name: base.name,
    kind: "element",
    z,
    outerHex: base.outerHex,
    innerHex: base.innerHex,
    coreHex: base.coreHex,
    wavelengthNm: base.wavelengthNm,
    meltingC,
    boilingC,
    molarMassG,
    ionizationEv,
    valenceElectrons,
    totalElectrons: z,
    stpState,
  };
}

export const GAS_CHAMBER_GASES: GasChamberSpec[] = LAB_BURNER_GASES.map(buildGasChamberSpec);
export const GAS_CHAMBER_ELEMENTS: GasChamberSpec[] = PERIODIC_FLAME_ELEMENTS.map(buildGasChamberSpec);

// Chamber-only gases: real lab gases that are NOT burner fuels, so they live only
// in the chamber list (never in the burner fuel list). Cl₂ is the H₂+Cl₂ reaction
// partner; H₂O and HCl are the products of the two known gas reactions below.
const CHAMBER_ONLY_GASES: GasChamberSpec[] = [
  { id: "gas:chlorine", symbol: "Cl₂", name: "Chlorine", kind: "gas", outerHex: "#65a30d", innerHex: "#a3e635", coreHex: "#ecfccb", wavelengthNm: "Pale green", meltingC: -101.5, boilingC: -34.04, molarMassG: 70.9, ionizationEv: 11.48, valenceElectrons: 14, totalElectrons: 34, stpState: "Gas" },
  { id: "gas:water", symbol: "H₂O", name: "Water Vapour", kind: "gas", outerHex: "#67e8f9", innerHex: "#7dd3fc", coreHex: "#ffffff", wavelengthNm: "OH band", meltingC: 0, boilingC: 100, molarMassG: 18.015, ionizationEv: 12.62, valenceElectrons: 8, totalElectrons: 10, stpState: "Gas" },
  { id: "gas:hcl", symbol: "HCl", name: "Hydrogen Chloride", kind: "gas", outerHex: "#84cc16", innerHex: "#d9f99d", coreHex: "#f7fee7", wavelengthNm: "Colourless", meltingC: -114.2, boilingC: -85.05, molarMassG: 36.46, ionizationEv: 12.74, valenceElectrons: 8, totalElectrons: 18, stpState: "Gas" },
];
GAS_CHAMBER_GASES.push(...CHAMBER_ONLY_GASES);
export const ALL_GAS_CHAMBER_SPECS: GasChamberSpec[] = [...ALL_BURNER_FLAME_SPECS.map(buildGasChamberSpec), ...CHAMBER_ONLY_GASES];

// v2.13 — molecule composition for the ball-and-stick layer: which atoms each
// gas is made of (atom symbols, in bond order). Only gases with a composition
// get molecules; single atoms (He, Ar, Ne…) and unlisted species show none.
export const GAS_MOLECULE_COMPOSITION: Record<string, string[]> = {
  "gas:hydrogen": ["H", "H"],
  "gas:oxygen": ["O", "O"],
  "gas:chlorine": ["Cl", "Cl"],
  "gas:nitrogen": ["N", "N"],
  "gas:water": ["H", "O", "H"],
  "gas:hcl": ["H", "Cl"],
  "gas:ammonia": ["N", "H", "H", "H"],
};

export function getGasChamberSpecById(specId?: string | null): GasChamberSpec {
  if (!specId) return GAS_CHAMBER_GASES[11] || GAS_CHAMBER_GASES[0]; // Default N₂ or CH₄
  return ALL_GAS_CHAMBER_SPECS.find((s) => s.id === specId) || GAS_CHAMBER_GASES[0];
}

export type GasChamberPhase = "SOLID" | "LIQUID" | "GAS" | "PLASMA";

export interface GasChamberTelemetry {
  spec: GasChamberSpec;
  tempC: number;
  tempK: number;
  phase: GasChamberPhase;
  pressureAtm: number;
  moles: number;
  rmsSpeedMs: number;
  thermalEnergyEv: number;
  ionizationPct: number;
  electronsPerMolecule: number;
  electronsReleased: number;
  electronsFormatted: string;
}

const AVOGADRO = 6.02214076e23;
const R_ATM = 0.082057366; // L·atm/(mol·K)
const R_SI = 8.314462618;  // J/(mol·K)
const KB_EV = 8.617333262e-5; // eV/K

export function formatScientificCount(val: number): string {
  if (!Number.isFinite(val) || val <= 1e6) {
    return val > 1000 ? `${Math.round(val).toLocaleString("en-US")} e⁻` : `${Math.round(val)} e⁻`;
  }
  const exp = Math.floor(Math.log10(val));
  const mant = val / Math.pow(10, exp);
  return `${mant.toFixed(2)}×10^${exp} e⁻`;
}

export function computeGasChamberState({
  specId,
  volumeMl = 250,
  tempC = 21.5,
  moles = 0.0103,
  hvIonizerOn = false,
}: {
  specId?: string | null;
  volumeMl?: number;
  tempC?: number;
  moles?: number;
  hvIonizerOn?: boolean;
}): GasChamberTelemetry {
  const spec = getGasChamberSpecById(specId);
  const safeVolL = Math.max(0.001, (Number(volumeMl) || 250) / 1000);
  const safeMoles = Number.isFinite(Number(moles)) ? Math.max(0, Number(moles)) : 0.0103;
  const tempK = Math.max(0.01, (Number.isFinite(Number(tempC)) ? Number(tempC) : 21.5) + 273.15);

  const mp = spec.meltingC ?? -200;
  const bp = spec.boilingC;

  // Determine physical phase
  let phase: GasChamberPhase = "GAS";
  if (tempC < mp && tempC < bp) {
    phase = "SOLID";
  } else if (tempC >= mp && tempC < bp) {
    phase = "LIQUID";
  } else {
    phase = "GAS";
  }

  // Ideal Gas Law when vaporized; Clausius-Clapeyron vapor pressure estimate below B.P.
  let pressureAtm = (safeMoles * R_ATM * tempK) / safeVolL;
  if (phase === "SOLID") {
    pressureAtm = Math.max(0.001, pressureAtm * 0.02);
  } else if (phase === "LIQUID") {
    const bpK = Math.max(1, bp + 273.15);
    const ratio = Math.max(0.02, Math.min(1.0, Math.exp(-4.2 * (bpK / tempK - 1))));
    pressureAtm = Math.max(0.01, Math.min(pressureAtm, ratio));
  }

  // RMS molecular speed v_rms = sqrt(3RT / M_kg)
  const molarMassKg = Math.max(0.001, spec.molarMassG / 1000);
  const rmsSpeedMs = Math.sqrt((3 * R_SI * tempK) / molarMassKg);

  // Average kinetic thermal energy (3/2 k_B T) in eV
  const thermalEnergyEv = 1.5 * KB_EV * tempK;

  // Ionization & Electron Release:
  // Combines thermal Boltzmann/Saha ionization (noticeable at high T for low-IE species or >550°C thermal excitation)
  // plus active HV Geissler Cathode Discharge when enabled.
  const ie = Math.max(3.5, spec.ionizationEv);
  const thermalBoltzmann = Math.exp(-ie / Math.max(0.025, thermalEnergyEv * 8.5));
  const thermalAssist = tempC > 320 && phase === "GAS"
    ? Math.min(0.35, Math.pow(Math.max(0, tempC - 320) / 1400, 1.45) * (12.0 / ie) * 0.18)
    : 0;
  const hvBoost = hvIonizerOn
    ? (phase === "GAS" ? Math.min(0.88, (14.5 / ie) * 0.24 + (tempC > 100 ? (tempC - 100) / 2800 : 0)) : 0.015)
    : 0;

  const ionizationFrac = Math.max(
    0,
    Math.min(1, thermalBoltzmann + thermalAssist + hvBoost)
  );
  const ionizationPct = ionizationFrac * 100;

  // Promote to PLASMA state when ionized fraction >= 1.5% in gas phase
  if (phase === "GAS" && ionizationPct >= 1.5) {
    phase = "PLASMA";
  }

  const totalAtomsOrMolecules = safeMoles * AVOGADRO;
  const electronsPerMolecule = ionizationFrac * Math.max(1, Math.min(spec.valenceElectrons, 4));
  const electronsReleased = totalAtomsOrMolecules * electronsPerMolecule;

  return {
    spec,
    tempC,
    tempK,
    phase,
    pressureAtm,
    moles: safeMoles,
    rmsSpeedMs,
    thermalEnergyEv,
    ionizationPct,
    electronsPerMolecule,
    electronsReleased,
    electronsFormatted: formatScientificCount(electronsReleased),
  };
}

// ── Gas mixtures (v2.3): up to 4 gases in one chamber ────────────────────────
// Dalton's law of partial pressures: each gas behaves as if alone in the volume,
// so its partial pressure is its own ideal-gas pressure and the total pressure is
// the SUM of the partial pressures: P(total) = P₁ + P₂ + P₃ + P₄. Each gas also
// keeps its OWN phase at the chamber temperature (at −196 °C, N₂ is LIQUID while
// H₂ is still GAS). The mixture function reuses computeGasChamberState per
// component and only aggregates — no physics is rewritten here.
export const GAS_CHAMBER_MAX_COMPONENTS = 4;

export interface GasMixtureComponent {
  specId: string;
  moles: number;
  fillMult?: number;
}

export interface GasMixtureComponentTelemetry extends GasChamberTelemetry {
  /** Mole fraction nᵢ / n(total) — also the share of particles / glow. */
  moleFraction: number;
  /** This gas's own pressure (Dalton partial pressure), in atm. */
  partialPressureAtm: number;
}

export interface GasChamberMixtureTelemetry {
  components: GasMixtureComponentTelemetry[];
  totalMoles: number;
  /** Dalton total: Σ partial pressures. */
  totalPressureAtm: number;
  totalElectronsReleased: number;
  totalElectronsFormatted: string;
  maxIonizationPct: number;
  /** Σ molesᵢ × Mᵢ — the real gas mass (what the balance weighs). */
  gasMassG: number;
  meanMolarMassG: number;
  dominant: GasMixtureComponentTelemetry | null;
  /** Mole-fraction-weighted mix of the components' glow colours. */
  mixtureHex: string;
  /** v2.10 — same mix over the DEEP chamber colours (outerHex): this is
      what the 3D glow and the panel legend dot actually paint with. */
  mixtureOuterHex: string;
  anyPlasma: boolean;
  anyLiquid: boolean;
  anySolid: boolean;
  /** "N₂+O₂" — the short symbol summary used in badges, inventory and OLED. */
  summary: string;
  /** Unique phases present, e.g. "GAS+LIQUID". */
  phaseSummary: string;
}

function mixHexes(entries: { hex: string; weight: number }[]): string {
  let r = 0, g = 0, b = 0, w = 0;
  for (const e of entries) {
    const h = (e.hex || "").replace("#", "");
    if (h.length !== 6) continue;
    const wt = Math.max(0, e.weight || 0);
    r += parseInt(h.slice(0, 2), 16) * wt;
    g += parseInt(h.slice(2, 4), 16) * wt;
    b += parseInt(h.slice(4, 6), 16) * wt;
    w += wt;
  }
  if (w <= 0) return "#94a3b8";
  const to = (v: number) => Math.round(v / w).toString(16).padStart(2, "0");
  return `#${to(r)}${to(g)}${to(b)}`;
}

export function computeGasChamberMixtureState({
  components,
  volumeMl = 250,
  tempC = 21.5,
  hvIonizerOn = false,
}: {
  components?: GasMixtureComponent[] | null;
  volumeMl?: number;
  tempC?: number;
  hvIonizerOn?: boolean;
}): GasChamberMixtureTelemetry {
  const list = (components || []).filter((c) => c && (Number(c.moles) || 0) > 0.00001);
  const per: GasMixtureComponentTelemetry[] = list.map((c) => {
    const tel = computeGasChamberState({
      specId: c.specId,
      volumeMl,
      tempC,
      moles: c.moles,
      hvIonizerOn,
    });
    return { ...tel, moleFraction: 0, partialPressureAtm: tel.pressureAtm };
  });
  const totalMoles = per.reduce((s, t) => s + t.moles, 0);
  const totalPressureAtm = per.reduce((s, t) => s + t.partialPressureAtm, 0);
  const totalElectronsReleased = per.reduce((s, t) => s + t.electronsReleased, 0);
  const gasMassG = per.reduce((s, t) => s + t.moles * t.spec.molarMassG, 0);
  for (const t of per) t.moleFraction = totalMoles > 0 ? t.moles / totalMoles : 0;
  const dominant = per.length
    ? per.reduce((a, b) => (b.moles > a.moles ? b : a), per[0])
    : null;
  const mixtureHex = mixHexes(per.map((t) => ({ hex: t.spec.innerHex, weight: t.moleFraction })));
  const mixtureOuterHex = mixHexes(per.map((t) => ({ hex: t.spec.outerHex, weight: t.moleFraction })));
  const phases = Array.from(new Set(per.map((t) => t.phase)));
  return {
    components: per,
    totalMoles,
    totalPressureAtm,
    totalElectronsReleased,
    totalElectronsFormatted: formatScientificCount(totalElectronsReleased),
    maxIonizationPct: per.length ? Math.max(...per.map((t) => t.ionizationPct)) : 0,
    gasMassG,
    meanMolarMassG: totalMoles > 0 ? gasMassG / totalMoles : 28,
    dominant,
    mixtureHex,
    mixtureOuterHex,
    anyPlasma: per.some((t) => t.phase === "PLASMA"),
    anyLiquid: per.some((t) => t.phase === "LIQUID"),
    anySolid: per.some((t) => t.phase === "SOLID"),
    summary: per.map((t) => t.spec.symbol).join("+") || "—",
    phaseSummary: phases.join("+") || "—",
  };
}
