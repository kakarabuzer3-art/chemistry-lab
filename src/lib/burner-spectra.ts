export type BurnerSpecRole =
  | "Fuel Gas"
  | "Oxidizer Flame"
  | "Inert / Non-Flammable"
  | "Flame Test (CH₄ Bunsen)";

export interface BurnerFlameSpec {
  id: string;
  kind: "gas" | "element";
  z?: number;
  symbol: string;
  name: string;
  groupLabel: string;
  role: BurnerSpecRole;
  isCombustible: boolean;
  outerHex: string;
  innerHex: string;
  coreHex: string;
  lightHex: string;
  wavelengthNm: string;
  /** Exact real-world maximum flame temperature (°C). 0 if gas is non-flammable/inert. */
  flameTempC: number;
  /** Minimum auto-ignition temperature in air (°C), or null if non-flammable / oxidizer. */
  autoIgnitionC: number | null;
  autoIgnitionRange: string;
  /** Flame temperature when burned with pure O₂ (°C), if applicable. */
  oxyFlameTempC: number | null;
  /** Normal boiling / sublimation point (°C) from NIST. */
  boilingPointC: number | null;
  heatMult: number;
  /** Kept equal to exact flameTempC so thermal probe never uses artificial half-caps. */
  probeMaxC: number;
  note: string;
}

// Verified real-world Chemistry Lab gases (NIST WebBook / Engineering ToolBox / ICSC)
export const LAB_BURNER_GASES: BurnerFlameSpec[] = [
  {
    id: "gas:methane",
    kind: "gas",
    symbol: "CH₄",
    name: "Natural Gas / Methane",
    groupLabel: "Chemistry Lab Fuel Gases",
    role: "Fuel Gas",
    isCombustible: true,
    outerHex: "#1e5fd6",
    innerHex: "#47b7ff",
    coreHex: "#d9f1ff",
    lightHex: "#3f8fff",
    wavelengthNm: "431 nm (CH*) · 516 nm (C₂)",
    flameTempC: 1950,
    autoIgnitionC: 537,
    autoIgnitionRange: "537–580 °C",
    oxyFlameTempC: 2810,
    boilingPointC: -161.5,
    heatMult: 1.0,
    probeMaxC: 1950,
    note: "Auto-ignites 537–580°C · Splits 1000–1500°C · Air flame max 1950°C (O₂: 2810°C)"
  },
  {
    id: "gas:oxygen",
    kind: "gas",
    symbol: "O₂+CH₄",
    name: "Oxy-Methane (Pure O₂ Jet)",
    groupLabel: "High-Temp Oxidizer Flames",
    role: "Oxidizer Flame",
    isCombustible: true,
    outerHex: "#0284c7",
    innerHex: "#7dd3fc",
    coreHex: "#ffffff",
    lightHex: "#bae6fd",
    wavelengthNm: "777 nm / 558 nm (O*)",
    flameTempC: 2810,
    autoIgnitionC: null,
    autoIgnitionRange: "Oxidizer (Supports Flame)",
    oxyFlameTempC: 2810,
    boilingPointC: -183.0,
    heatMult: 1.44,
    probeMaxC: 2810,
    note: "O₂ alone does not burn · With CH₄ (Oxy-Methane) max flame is 2810°C (3083 K)"
  },
  {
    id: "gas:hydrogen",
    kind: "gas",
    symbol: "H₂",
    name: "Pure Hydrogen",
    groupLabel: "Chemistry Lab Fuel Gases",
    role: "Fuel Gas",
    isCombustible: true,
    outerHex: "#2563eb",
    innerHex: "#93c5fd",
    coreHex: "#f8fafc",
    lightHex: "#60a5fa",
    wavelengthNm: "656 / 486 nm (Balmer)",
    flameTempC: 2045,
    autoIgnitionC: 500,
    autoIgnitionRange: "500–571 °C",
    oxyFlameTempC: 3200,
    boilingPointC: -252.9,
    heatMult: 1.15,
    probeMaxC: 2045,
    note: "Auto-ignites 500–571°C · Equilibrium air flame 2045°C (Ideal 2210°C · O₂: 3200°C)"
  },
  {
    id: "gas:propane",
    kind: "gas",
    symbol: "C₃H₈",
    name: "Propane (LPG)",
    groupLabel: "Chemistry Lab Fuel Gases",
    role: "Fuel Gas",
    isCombustible: true,
    outerHex: "#1e40af",
    innerHex: "#38bdf8",
    coreHex: "#e0f2fe",
    lightHex: "#3b82f6",
    wavelengthNm: "431 / 516 nm (CH*/C₂)",
    flameTempC: 1967,
    autoIgnitionC: 470,
    autoIgnitionRange: "450–480 °C",
    oxyFlameTempC: 2526,
    boilingPointC: -42.1,
    heatMult: 1.02,
    probeMaxC: 1967,
    note: "Auto-ignites 450–480°C · Air flame max 1967°C (O₂: 2526°C · Critical 96.7°C)"
  },
  {
    id: "gas:butane",
    kind: "gas",
    symbol: "C₄H₁₀",
    name: "Butane (n-Butane)",
    groupLabel: "Chemistry Lab Fuel Gases",
    role: "Fuel Gas",
    isCombustible: true,
    outerHex: "#2563eb",
    innerHex: "#60a5fa",
    coreHex: "#fef08a",
    lightHex: "#60a5fa",
    wavelengthNm: "430–590 nm",
    flameTempC: 1970,
    autoIgnitionC: 405,
    autoIgnitionRange: "288–405 °C",
    oxyFlameTempC: 2594,
    boilingPointC: -0.5,
    heatMult: 1.03,
    probeMaxC: 1970,
    note: "Auto-ignites 288–405°C · Air flame max 1970°C (O₂: 2594°C · B.P. -0.5°C)"
  },
  {
    id: "gas:acetylene",
    kind: "gas",
    symbol: "C₂H₂",
    name: "Acetylene (in Air)",
    groupLabel: "Chemistry Lab Fuel Gases",
    role: "Fuel Gas",
    isCombustible: true,
    outerHex: "#1d4ed8",
    innerHex: "#38bdf8",
    coreHex: "#ffffff",
    lightHex: "#7dd3fc",
    wavelengthNm: "516.5 nm (C₂ Swan)",
    flameTempC: 2500,
    autoIgnitionC: 305,
    autoIgnitionRange: "305 °C",
    oxyFlameTempC: 3480,
    boilingPointC: -83.8,
    heatMult: 1.28,
    probeMaxC: 2500,
    note: "Auto-ignites 305°C · Air flame max 2500°C (With pure O₂: 3480°C)"
  },
  {
    id: "gas:oxyacetylene",
    kind: "gas",
    symbol: "O₂+C₂H₂",
    name: "Oxy-Acetylene (C₂H₂ + O₂)",
    groupLabel: "High-Temp Oxidizer Flames",
    role: "Oxidizer Flame",
    isCombustible: true,
    outerHex: "#0369a1",
    innerHex: "#38bdf8",
    coreHex: "#ffffff",
    lightHex: "#bae6fd",
    wavelengthNm: "516.5 nm (C₂ Swan)",
    flameTempC: 3480,
    autoIgnitionC: 305,
    autoIgnitionRange: "305 °C (Acetylene)",
    oxyFlameTempC: 3480,
    boilingPointC: -83.8,
    heatMult: 1.65,
    probeMaxC: 3480,
    note: "Pure O₂ + Acetylene · Adiabatic max 3480°C (3753 K · Practical torch ~3100°C)"
  },
  {
    id: "gas:co",
    kind: "gas",
    symbol: "CO",
    name: "Carbon Monoxide",
    groupLabel: "Chemistry Lab Fuel Gases",
    role: "Fuel Gas",
    isCombustible: true,
    outerHex: "#1d4ed8",
    innerHex: "#60a5fa",
    coreHex: "#dbeafe",
    lightHex: "#3b82f6",
    wavelengthNm: "450 nm Continuum",
    flameTempC: 2121,
    autoIgnitionC: 609,
    autoIgnitionRange: "609 °C",
    oxyFlameTempC: null,
    boilingPointC: -191.5,
    heatMult: 1.09,
    probeMaxC: 2121,
    note: "Auto-ignites 609°C · Cornflower blue air flame max 2121°C (2394 K)"
  },
  {
    id: "gas:ammonia",
    kind: "gas",
    symbol: "NH₃",
    name: "Ammonia Fuel",
    groupLabel: "Chemistry Lab Fuel Gases",
    role: "Fuel Gas",
    isCombustible: true,
    outerHex: "#65a30d",
    innerHex: "#bef264",
    coreHex: "#fef9c3",
    lightHex: "#a3e635",
    wavelengthNm: "570 nm (NH₂ alpha)",
    flameTempC: 1800,
    autoIgnitionC: 651,
    autoIgnitionRange: "498–651 °C",
    oxyFlameTempC: null,
    boilingPointC: -33.4,
    heatMult: 0.92,
    probeMaxC: 1800,
    note: "Auto-ignites 498–651°C · Air flame max 1800°C (2073 K · B.P. -33.4°C)"
  },
  {
    id: "gas:nitrous",
    kind: "gas",
    symbol: "N₂O+C₂H₂",
    name: "Nitrous Oxide–Acetylene (AAS)",
    groupLabel: "High-Temp Oxidizer Flames",
    role: "Oxidizer Flame",
    isCombustible: true,
    outerHex: "#be185d",
    innerHex: "#fb7185",
    coreHex: "#ffe4e6",
    lightHex: "#f43f5e",
    wavelengthNm: "546 / 610 nm (NO*)",
    flameTempC: 2800,
    autoIgnitionC: null,
    autoIgnitionRange: "Oxidizer (Decomposes ~600°C)",
    oxyFlameTempC: 2800,
    boilingPointC: -88.5,
    heatMult: 1.42,
    probeMaxC: 2800,
    note: "Standard FAAS N₂O–Acetylene flame · Max 2800°C (2600–2800°C)"
  },
  {
    id: "gas:cyanogen",
    kind: "gas",
    symbol: "C₂N₂+O₂",
    name: "Cyanogen + Oxygen",
    groupLabel: "High-Temp Oxidizer Flames",
    role: "Oxidizer Flame",
    isCombustible: true,
    outerHex: "#9333ea",
    innerHex: "#f472b6",
    coreHex: "#fff1f2",
    lightHex: "#e879f9",
    wavelengthNm: "388 nm (CN Violet)",
    flameTempC: 4525,
    autoIgnitionC: null,
    autoIgnitionRange: "Toxic Chemical Torch",
    oxyFlameTempC: 4525,
    boilingPointC: -21.1,
    heatMult: 1.85,
    probeMaxC: 4525,
    note: "Hottest chemical flame known · Max 4525°C (4798 K) with O₂ (Air: 2323°C)"
  },
  {
    id: "gas:nitrogen",
    kind: "gas",
    symbol: "N₂",
    name: "Nitrogen (Inert Purge)",
    groupLabel: "Inert / Non-Flammable Lab Gases",
    role: "Inert / Non-Flammable",
    isCombustible: false,
    outerHex: "#64748b",
    innerHex: "#94a3b8",
    coreHex: "#e2e8f0",
    lightHex: "#64748b",
    wavelengthNm: "Non-Flammable Inert",
    flameTempC: 0,
    autoIgnitionC: null,
    autoIgnitionRange: "Non-Flammable (Does Not Burn)",
    oxyFlameTempC: null,
    boilingPointC: -195.8,
    heatMult: 0,
    probeMaxC: 0,
    note: "Inert purge gas — CANNOT burn or sustain combustion in a gas burner (B.P. -195.8°C)"
  },
  {
    id: "gas:co2",
    kind: "gas",
    symbol: "CO₂",
    name: "Carbon Dioxide (Non-Flammable)",
    groupLabel: "Inert / Non-Flammable Lab Gases",
    role: "Inert / Non-Flammable",
    isCombustible: false,
    outerHex: "#64748b",
    innerHex: "#94a3b8",
    coreHex: "#e2e8f0",
    lightHex: "#64748b",
    wavelengthNm: "Extinguishes Flame",
    flameTempC: 0,
    autoIgnitionC: null,
    autoIgnitionRange: "Non-Flammable (Extinguishes)",
    oxyFlameTempC: null,
    boilingPointC: -78.5,
    heatMult: 0,
    probeMaxC: 0,
    note: "Non-flammable extinguishing gas — stops combustion (Sublimes -78.5°C)"
  },
  {
    id: "gas:argon",
    kind: "gas",
    symbol: "Ar",
    name: "Argon (Inert Shield Gas)",
    groupLabel: "Inert / Non-Flammable Lab Gases",
    role: "Inert / Non-Flammable",
    isCombustible: false,
    outerHex: "#4f46e5",
    innerHex: "#818cf8",
    coreHex: "#eef2ff",
    lightHex: "#6366f1",
    wavelengthNm: "Non-Flammable Noble Gas",
    flameTempC: 0,
    autoIgnitionC: null,
    autoIgnitionRange: "Non-Flammable (Inert)",
    oxyFlameTempC: null,
    boilingPointC: -185.9,
    heatMult: 0,
    probeMaxC: 0,
    note: "Chemically inert shielding gas — does not burn (RF ICP Plasma only: 6000–10000 K)"
  },
  {
    id: "gas:helium",
    kind: "gas",
    symbol: "He",
    name: "Helium (Carrier Gas)",
    groupLabel: "Inert / Non-Flammable Lab Gases",
    role: "Inert / Non-Flammable",
    isCombustible: false,
    outerHex: "#64748b",
    innerHex: "#94a3b8",
    coreHex: "#f1f5f9",
    lightHex: "#94a3b8",
    wavelengthNm: "Non-Flammable Noble Gas",
    flameTempC: 0,
    autoIgnitionC: null,
    autoIgnitionRange: "Non-Flammable (Inert)",
    oxyFlameTempC: null,
    boilingPointC: -268.9,
    heatMult: 0,
    probeMaxC: 0,
    note: "Noble carrier gas — completely non-flammable (B.P. -268.9°C)"
  },
  {
    id: "gas:neon",
    kind: "gas",
    symbol: "Ne",
    name: "Neon (Inert Noble Gas)",
    groupLabel: "Inert / Non-Flammable Lab Gases",
    role: "Inert / Non-Flammable",
    isCombustible: false,
    outerHex: "#64748b",
    innerHex: "#94a3b8",
    coreHex: "#f1f5f9",
    lightHex: "#94a3b8",
    wavelengthNm: "Non-Flammable Noble Gas",
    flameTempC: 0,
    autoIgnitionC: null,
    autoIgnitionRange: "Non-Flammable (Inert)",
    oxyFlameTempC: null,
    boilingPointC: -246.1,
    heatMult: 0,
    probeMaxC: 0,
    note: "Noble inert gas — cannot burn in a combustion burner (B.P. -246.1°C)"
  }
];

interface RawElementRow {
  z: number;
  s: string;
  n: string;
  cat: string;
  o: string;
  i: string;
  c: string;
  wl: string;
  /** Flame test in standard CH4 Bunsen = 1950°C; 0 if inert gas; exact burn temp if self-burning fuel/metal */
  t?: number;
  m?: number;
  inert?: boolean;
  oxidizer?: boolean;
  ai?: number | null;
}

// Complete Periodic Table Z=1..118 with honest Chemistry Lab flame-test / inert / combustion limits.
// Classic flame-test salts (Li, Na, K, Ca, Ba, Sr, Cu, B, In, Rb, Cs) emit color inside a CH4 Bunsen flame (max 1950°C).
const RAW_ELEMENTS: RawElementRow[] = [
  { z: 1, s: "H", n: "Hydrogen", cat: "Reactive Nonmetals", o: "#2563eb", i: "#93c5fd", c: "#f8fafc", wl: "656 nm H-alpha", t: 2045, m: 1.15, ai: 500 },
  { z: 2, s: "He", n: "Helium", cat: "Noble Gases", o: "#64748b", i: "#94a3b8", c: "#f1f5f9", wl: "Inert Noble Gas", t: 0, m: 0, inert: true },
  { z: 3, s: "Li", n: "Lithium", cat: "Classic Flame Tests", o: "#be123c", i: "#f43f5e", c: "#ffe4e6", wl: "670.8 nm Crimson", t: 1950, m: 1.0 },
  { z: 4, s: "Be", n: "Beryllium", cat: "Alkaline Earth", o: "#94a3b8", i: "#e2e8f0", c: "#ffffff", wl: "234.9 / White", t: 1950, m: 1.0 },
  { z: 5, s: "B", n: "Boron", cat: "Classic Flame Tests", o: "#059669", i: "#34d399", c: "#ecfdf5", wl: "548 nm Bright Green", t: 1950, m: 1.0 },
  { z: 6, s: "C", n: "Carbon", cat: "Reactive Nonmetals", o: "#d97706", i: "#fbbf24", c: "#fef3c7", wl: "Blackbody Incandescent", t: 1950, m: 1.0 },
  { z: 7, s: "N", n: "Nitrogen", cat: "Reactive Nonmetals", o: "#64748b", i: "#94a3b8", c: "#e2e8f0", wl: "Inert / Non-Flammable", t: 0, m: 0, inert: true },
  { z: 8, s: "O", n: "Oxygen", cat: "Reactive Nonmetals", o: "#0284c7", i: "#7dd3fc", c: "#ffffff", wl: "Oxidizer (+CH₄ 2810°C)", t: 2810, m: 1.44, oxidizer: true },
  { z: 9, s: "F", n: "Fluorine", cat: "Halogens", o: "#0f766e", i: "#2dd4bf", c: "#f0fdfa", wl: "Oxidizer (Reactive)", t: 2810, m: 1.40, oxidizer: true },
  { z: 10, s: "Ne", n: "Neon", cat: "Noble Gases", o: "#64748b", i: "#94a3b8", c: "#f1f5f9", wl: "Inert Noble Gas", t: 0, m: 0, inert: true },
  { z: 11, s: "Na", n: "Sodium", cat: "Classic Flame Tests", o: "#d97706", i: "#facc15", c: "#fef9c3", wl: "589.0 nm D-Line Gold", t: 1950, m: 1.0 },
  { z: 12, s: "Mg", n: "Magnesium", cat: "Classic Flame Tests", o: "#60a5fa", i: "#e0f2fe", c: "#ffffff", wl: "285–383 nm Blinding White", t: 3100, m: 1.45 },
  { z: 13, s: "Al", n: "Aluminum", cat: "Post-Transition Metals", o: "#93c5fd", i: "#dbeafe", c: "#ffffff", wl: "396 nm Silver-White", t: 1950, m: 1.0 },
  { z: 14, s: "Si", n: "Silicon", cat: "Metalloids", o: "#6366f1", i: "#a5b4fc", c: "#eef2ff", wl: "251–288 nm Ice-Violet", t: 1950, m: 1.0 },
  { z: 15, s: "P", n: "Phosphorus", cat: "Classic Flame Tests", o: "#0d9488", i: "#5eead4", c: "#ccfbf1", wl: "526 nm Blue-Green", t: 1950, m: 1.0 },
  { z: 16, s: "S", n: "Sulfur", cat: "Reactive Nonmetals", o: "#2563eb", i: "#60a5fa", c: "#dbeafe", wl: "394 nm Electric Blue", t: 1850, m: 0.95, ai: 232 },
  { z: 17, s: "Cl", n: "Chlorine", cat: "Halogens", o: "#65a30d", i: "#a3e635", c: "#ecfccb", wl: "Oxidizer / Halide Test", t: 1950, m: 1.0 },
  { z: 18, s: "Ar", n: "Argon", cat: "Noble Gases", o: "#64748b", i: "#94a3b8", c: "#f1f5f9", wl: "Inert Noble Gas", t: 0, m: 0, inert: true },
  { z: 19, s: "K", n: "Potassium", cat: "Classic Flame Tests", o: "#7e22ce", i: "#c084fc", c: "#faf5ff", wl: "766.5 / 404.4 nm Lilac", t: 1950, m: 1.0 },
  { z: 20, s: "Ca", n: "Calcium", cat: "Classic Flame Tests", o: "#c2410c", i: "#fb923c", c: "#ffedd5", wl: "622 nm Brick Red", t: 1950, m: 1.0 },
  { z: 21, s: "Sc", n: "Scandium", cat: "Transition Metals", o: "#e11d48", i: "#fda4af", c: "#fff1f2", wl: "361 / 630 nm Rose", t: 1950, m: 1.0 },
  { z: 22, s: "Ti", n: "Titanium", cat: "Transition Metals", o: "#cbd5e1", i: "#f1f5f9", c: "#ffffff", wl: "334 nm Titanium White", t: 1950, m: 1.0 },
  { z: 23, s: "V", n: "Vanadium", cat: "Transition Metals", o: "#84cc16", i: "#bef264", c: "#f7fee7", wl: "438 nm Yellow-Green", t: 1950, m: 1.0 },
  { z: 24, s: "Cr", n: "Chromium", cat: "Transition Metals", o: "#94a3b8", i: "#cbd5e1", c: "#f8fafc", wl: "425.4 nm Silver-Blue", t: 1950, m: 1.0 },
  { z: 25, s: "Mn", n: "Manganese", cat: "Transition Metals", o: "#65a30d", i: "#bef264", c: "#ecfccb", wl: "539 nm Yellowish Green", t: 1950, m: 1.0 },
  { z: 26, s: "Fe", n: "Iron", cat: "Transition Metals", o: "#d97706", i: "#fde047", c: "#fefce8", wl: "372–440 nm Gold Spark", t: 1950, m: 1.0 },
  { z: 27, s: "Co", n: "Cobalt", cat: "Transition Metals", o: "#0284c7", i: "#67e8f9", c: "#f0f9ff", wl: "345 nm Silvery Blue", t: 1950, m: 1.0 },
  { z: 28, s: "Ni", n: "Nickel", cat: "Transition Metals", o: "#64748b", i: "#94a3b8", c: "#f1f5f9", wl: "352 nm Pale Steel", t: 1950, m: 1.0 },
  { z: 29, s: "Cu", n: "Copper", cat: "Classic Flame Tests", o: "#047857", i: "#10b981", c: "#d1fae5", wl: "510–522 nm Emerald Green", t: 1950, m: 1.0 },
  { z: 30, s: "Zn", n: "Zinc", cat: "Transition Metals", o: "#0d9488", i: "#67e8f9", c: "#ecfeff", wl: "472 nm Blue-Green", t: 1950, m: 1.0 },
  { z: 31, s: "Ga", n: "Gallium", cat: "Post-Transition Metals", o: "#6366f1", i: "#a5b4fc", c: "#eef2ff", wl: "417.2 nm Violet-Blue", t: 1950, m: 1.0 },
  { z: 32, s: "Ge", n: "Germanium", cat: "Metalloids", o: "#0284c7", i: "#93c5fd", c: "#f0f9ff", wl: "265 / 422 nm Sky Blue", t: 1950, m: 1.0 },
  { z: 33, s: "As", n: "Arsenic", cat: "Metalloids", o: "#2563eb", i: "#93c5fd", c: "#eff6ff", wl: "228 / 450 nm Pale Blue", t: 1950, m: 1.0 },
  { z: 34, s: "Se", n: "Selenium", cat: "Reactive Nonmetals", o: "#0ea5e9", i: "#7dd3fc", c: "#f0f9ff", wl: "460 nm Azure Blue", t: 1950, m: 1.0 },
  { z: 35, s: "Br", n: "Bromine", cat: "Halogens", o: "#9a3412", i: "#f97316", c: "#ffedd5", wl: "470 nm Warm Amber", t: 1950, m: 1.0 },
  { z: 36, s: "Kr", n: "Krypton", cat: "Noble Gases", o: "#64748b", i: "#94a3b8", c: "#f1f5f9", wl: "Inert Noble Gas", t: 0, m: 0, inert: true },
  { z: 37, s: "Rb", n: "Rubidium", cat: "Classic Flame Tests", o: "#be185d", i: "#e879f9", c: "#fdf4ff", wl: "780 / 420 nm Red-Violet", t: 1950, m: 1.0 },
  { z: 38, s: "Sr", n: "Strontium", cat: "Classic Flame Tests", o: "#b91c1c", i: "#ef4444", c: "#fee2e2", wl: "606–680 nm Scarlet Red", t: 1950, m: 1.0 },
  { z: 39, s: "Y", n: "Yttrium", cat: "Transition Metals", o: "#dc2626", i: "#f87171", c: "#fef2f2", wl: "619 nm Carmine", t: 1950, m: 1.0 },
  { z: 40, s: "Zr", n: "Zirconium", cat: "Transition Metals", o: "#f59e0b", i: "#fef08a", c: "#ffffff", wl: "360 / Incandescent White", t: 1950, m: 1.0 },
  { z: 41, s: "Nb", n: "Niobium", cat: "Transition Metals", o: "#0284c7", i: "#38bdf8", c: "#e0f2fe", wl: "405.9 nm Cobalt-Cyan", t: 1950, m: 1.0 },
  { z: 42, s: "Mo", n: "Molybdenum", cat: "Transition Metals", o: "#65a30d", i: "#bef264", c: "#f7fee7", wl: "379–550 nm Yellow-Green", t: 1950, m: 1.0 },
  { z: 43, s: "Tc", n: "Technetium", cat: "Transition Metals", o: "#10b981", i: "#6ee7b7", c: "#ecfdf5", wl: "429 nm Pale Green", t: 1950, m: 1.0 },
  { z: 44, s: "Ru", n: "Ruthenium", cat: "Transition Metals", o: "#4f46e5", i: "#a5b4fc", c: "#eef2ff", wl: "372 nm Indigo", t: 1950, m: 1.0 },
  { z: 45, s: "Rh", n: "Rhodium", cat: "Transition Metals", o: "#0ea5e9", i: "#bae6fd", c: "#ffffff", wl: "369 nm Cyan-White", t: 1950, m: 1.0 },
  { z: 46, s: "Pd", n: "Palladium", cat: "Transition Metals", o: "#16a34a", i: "#86efac", c: "#f0fdf4", wl: "363 / 529 nm Mint", t: 1950, m: 1.0 },
  { z: 47, s: "Ag", n: "Silver", cat: "Transition Metals", o: "#38bdf8", i: "#e0f2fe", c: "#ffffff", wl: "328 / 520 nm Silver-Cyan", t: 1950, m: 1.0 },
  { z: 48, s: "Cd", n: "Cadmium", cat: "Transition Metals", o: "#dc2626", i: "#f87171", c: "#fee2e2", wl: "643.8 nm Cadmium Red", t: 1950, m: 1.0 },
  { z: 49, s: "In", n: "Indium", cat: "Classic Flame Tests", o: "#3730a3", i: "#6366f1", c: "#e0e7ff", wl: "451.1 nm Deep Indigo", t: 1950, m: 1.0 },
  { z: 50, s: "Sn", n: "Tin", cat: "Post-Transition Metals", o: "#64748b", i: "#bae6fd", c: "#f8fafc", wl: "284 / 452 nm Blue-White", t: 1950, m: 1.0 },
  { z: 51, s: "Sb", n: "Antimony", cat: "Metalloids", o: "#10b981", i: "#a7f3d0", c: "#ecfdf5", wl: "259 / 520 nm Pale Green", t: 1950, m: 1.0 },
  { z: 52, s: "Te", n: "Tellurium", cat: "Metalloids", o: "#059669", i: "#6ee7b7", c: "#d1fae5", wl: "238 / 515 nm Pale Green", t: 1950, m: 1.0 },
  { z: 53, s: "I", n: "Iodine", cat: "Halogens", o: "#7c3aed", i: "#c084fc", c: "#f5f3ff", wl: "546 / Violet Vapor", t: 1950, m: 1.0 },
  { z: 54, s: "Xe", n: "Xenon", cat: "Noble Gases", o: "#64748b", i: "#94a3b8", c: "#f1f5f9", wl: "Inert Noble Gas", t: 0, m: 0, inert: true },
  { z: 55, s: "Cs", n: "Cesium", cat: "Classic Flame Tests", o: "#4f46e5", i: "#60a5fa", c: "#eff6ff", wl: "455.5 / 459 nm Blue-Violet", t: 1950, m: 1.0 },
  { z: 56, s: "Ba", n: "Barium", cat: "Classic Flame Tests", o: "#4d7c0f", i: "#a3e635", c: "#ecfccb", wl: "524 nm Apple Green", t: 1950, m: 1.0 },
  { z: 57, s: "La", n: "Lanthanum", cat: "Lanthanides", o: "#84cc16", i: "#fde047", c: "#fefce8", wl: "441 nm Yellow-Green", t: 1950, m: 1.0 },
  { z: 58, s: "Ce", n: "Cerium", cat: "Lanthanides", o: "#f59e0b", i: "#fde047", c: "#ffffff", wl: "Pyrophoric Gold Spark", t: 1950, m: 1.0 },
  { z: 59, s: "Pr", n: "Praseodymium", cat: "Lanthanides", o: "#16a34a", i: "#86efac", c: "#f0fdf4", wl: "522 nm Emerald-Lime", t: 1950, m: 1.0 },
  { z: 60, s: "Nd", n: "Neodymium", cat: "Lanthanides", o: "#9333ea", i: "#e879f9", c: "#faf5ff", wl: "430–575 nm Rose-Violet", t: 1950, m: 1.0 },
  { z: 61, s: "Pm", n: "Promethium", cat: "Lanthanides", o: "#0d9488", i: "#5eead4", c: "#f0fdfa", wl: "490 nm Teal Glow", t: 1950, m: 1.0 },
  { z: 62, s: "Sm", n: "Samarium", cat: "Lanthanides", o: "#dc2626", i: "#fb923c", c: "#fff7ed", wl: "600 nm Orange-Red", t: 1950, m: 1.0 },
  { z: 63, s: "Eu", n: "Europium", cat: "Lanthanides", o: "#e11d48", i: "#fda4af", c: "#fff1f2", wl: "612 nm Pure Red", t: 1950, m: 1.0 },
  { z: 64, s: "Gd", n: "Gadolinium", cat: "Lanthanides", o: "#15803d", i: "#4ade80", c: "#dcfce7", wl: "545 nm Green Band", t: 1950, m: 1.0 },
  { z: 65, s: "Tb", n: "Terbium", cat: "Lanthanides", o: "#16a34a", i: "#86efac", c: "#ecfdf5", wl: "543 nm Vivid Green", t: 1950, m: 1.0 },
  { z: 66, s: "Dy", n: "Dysprosium", cat: "Lanthanides", o: "#eab308", i: "#fef08a", c: "#ffffff", wl: "475 / 573 nm Warm White", t: 1950, m: 1.0 },
  { z: 67, s: "Ho", n: "Holmium", cat: "Lanthanides", o: "#f97316", i: "#fdba74", c: "#fff7ed", wl: "536 / 640 nm Amber", t: 1950, m: 1.0 },
  { z: 68, s: "Er", n: "Erbium", cat: "Lanthanides", o: "#db2777", i: "#f472b6", c: "#fdf2f8", wl: "525 / 550 nm Pink-Rose", t: 1950, m: 1.0 },
  { z: 69, s: "Tm", n: "Thulium", cat: "Lanthanides", o: "#2563eb", i: "#93c5fd", c: "#eff6ff", wl: "450 nm Pale Blue", t: 1950, m: 1.0 },
  { z: 70, s: "Yb", n: "Ytterbium", cat: "Lanthanides", o: "#059669", i: "#6ee7b7", c: "#ecfdf5", wl: "555 nm Apple-Teal", t: 1950, m: 1.0 },
  { z: 71, s: "Lu", n: "Lutetium", cat: "Lanthanides", o: "#4f46e5", i: "#a5b4fc", c: "#ffffff", wl: "451 nm Blue-White", t: 1950, m: 1.0 },
  { z: 72, s: "Hf", n: "Hafnium", cat: "Transition Metals", o: "#38bdf8", i: "#e0f2fe", c: "#ffffff", wl: "368 nm Arc White-Cyan", t: 1950, m: 1.0 },
  { z: 73, s: "Ta", n: "Tantalum", cat: "Transition Metals", o: "#0284c7", i: "#bae6fd", c: "#ffffff", wl: "331 nm High-Refractory", t: 1950, m: 1.0 },
  { z: 74, s: "W", n: "Tungsten", cat: "Transition Metals", o: "#f59e0b", i: "#fef9c3", c: "#ffffff", wl: "400–700 nm Filament White", t: 1950, m: 1.0 },
  { z: 75, s: "Re", n: "Rhenium", cat: "Transition Metals", o: "#0d9488", i: "#99f6e4", c: "#ffffff", wl: "346 nm Cyan-Mint", t: 1950, m: 1.0 },
  { z: 76, s: "Os", n: "Osmium", cat: "Transition Metals", o: "#3b82f6", i: "#93c5fd", c: "#eff6ff", wl: "290 / 442 nm Sapphire", t: 1950, m: 1.0 },
  { z: 77, s: "Ir", n: "Iridium", cat: "Transition Metals", o: "#6366f1", i: "#c7d2fe", c: "#ffffff", wl: "322 nm Ice-Indigo", t: 1950, m: 1.0 },
  { z: 78, s: "Pt", n: "Platinum", cat: "Transition Metals", o: "#94a3b8", i: "#e2e8f0", c: "#ffffff", wl: "265 / Inert Wire Loop", t: 1950, m: 1.0 },
  { z: 79, s: "Au", n: "Gold", cat: "Transition Metals", o: "#eab308", i: "#fde047", c: "#fef9c3", wl: "267 / 479 nm Aureate Gold", t: 1950, m: 1.0 },
  { z: 80, s: "Hg", n: "Mercury", cat: "Transition Metals", o: "#0d9488", i: "#38bdf8", c: "#f0fdfa", wl: "435.8 / 546.1 nm Blue-Green", t: 1950, m: 1.0 },
  { z: 81, s: "Tl", n: "Thallium", cat: "Classic Flame Tests", o: "#15803d", i: "#4ade80", c: "#dcfce7", wl: "535.0 nm Pure Forest Green", t: 1950, m: 1.0 },
  { z: 82, s: "Pb", n: "Lead", cat: "Post-Transition Metals", o: "#475569", i: "#93c5fd", c: "#f8fafc", wl: "405.8 nm Grey-Blue", t: 1950, m: 1.0 },
  { z: 83, s: "Bi", n: "Bismuth", cat: "Post-Transition Metals", o: "#2563eb", i: "#60a5fa", c: "#e0f2fe", wl: "472 nm Azure Blue", t: 1950, m: 1.0 },
  { z: 84, s: "Po", n: "Polonium", cat: "Post-Transition Metals", o: "#0284c7", i: "#7dd3fc", c: "#ffffff", wl: "245 nm Pale Blue", t: 1950, m: 1.0 },
  { z: 85, s: "At", n: "Astatine", cat: "Halogens", o: "#7c3aed", i: "#c084fc", c: "#faf5ff", wl: "224 nm Deep Violet", t: 1950, m: 1.0 },
  { z: 86, s: "Rn", n: "Radon", cat: "Noble Gases", o: "#64748b", i: "#94a3b8", c: "#f1f5f9", wl: "Inert Noble Gas", t: 0, m: 0, inert: true },
  { z: 87, s: "Fr", n: "Francium", cat: "Alkali Metals", o: "#9333ea", i: "#e879f9", c: "#fdf4ff", wl: "718 nm Red-Lilac", t: 1950, m: 1.0 },
  { z: 88, s: "Ra", n: "Radium", cat: "Actinides", o: "#be123c", i: "#fb7185", c: "#ffe4e6", wl: "482 / Carmine", t: 1950, m: 1.0 },
  { z: 89, s: "Ac", n: "Actinium", cat: "Actinides", o: "#2563eb", i: "#7dd3fc", c: "#f0f9ff", wl: "Pale Blue", t: 1950, m: 1.0 },
  { z: 90, s: "Th", n: "Thorium", cat: "Actinides", o: "#cbd5e1", i: "#fef9c3", c: "#ffffff", wl: "Incandescent Mantle White", t: 1950, m: 1.0 },
  { z: 91, s: "Pa", n: "Protactinium", cat: "Actinides", o: "#0284c7", i: "#7dd3fc", c: "#e0f2fe", wl: "395 nm Blue", t: 1950, m: 1.0 },
  { z: 92, s: "U", n: "Uranium", cat: "Actinides", o: "#65a30d", i: "#bef264", c: "#fefce8", wl: "525 nm Uranyl Green", t: 1950, m: 1.0 },
  { z: 93, s: "Np", n: "Neptunium", cat: "Actinides", o: "#10b981", i: "#6ee7b7", c: "#ecfdf5", wl: "382 nm Emerald", t: 1950, m: 1.0 },
  { z: 94, s: "Pu", n: "Plutonium", cat: "Actinides", o: "#f97316", i: "#fde047", c: "#fff7ed", wl: "Amber Flame", t: 1950, m: 1.0 },
  { z: 95, s: "Am", n: "Americium", cat: "Actinides", o: "#d97706", i: "#fbbf24", c: "#fef3c7", wl: "466 nm Yellow-Amber", t: 1950, m: 1.0 },
  { z: 96, s: "Cm", n: "Curium", cat: "Actinides", o: "#7e22ce", i: "#e879f9", c: "#fdf4ff", wl: "598 nm Violet", t: 1950, m: 1.0 },
  { z: 97, s: "Bk", n: "Berkelium", cat: "Actinides", o: "#16a34a", i: "#86efac", c: "#f0fdf4", wl: "Green Emission", t: 1950, m: 1.0 },
  { z: 98, s: "Cf", n: "Californium", cat: "Actinides", o: "#0ea5e9", i: "#bae6fd", c: "#f0f9ff", wl: "Blue Emission", t: 1950, m: 1.0 },
  { z: 99, s: "Es", n: "Einsteinium", cat: "Actinides", o: "#2563eb", i: "#60a5fa", c: "#eff6ff", wl: "Blue Band", t: 1950, m: 1.0 },
  { z: 100, s: "Fm", n: "Fermium", cat: "Actinides", o: "#4f46e5", i: "#a5b4fc", c: "#eef2ff", wl: "Indigo Emission", t: 1950, m: 1.0 },
  { z: 101, s: "Md", n: "Mendelevium", cat: "Actinides", o: "#7c3aed", i: "#c084fc", c: "#f5f3ff", wl: "Violet Emission", t: 1950, m: 1.0 },
  { z: 102, s: "No", n: "Nobelium", cat: "Actinides", o: "#0d9488", i: "#5eead4", c: "#f0fdfa", wl: "Teal Edge", t: 1950, m: 1.0 },
  { z: 103, s: "Lr", n: "Lawrencium", cat: "Actinides", o: "#6366f1", i: "#c7d2fe", c: "#eef2ff", wl: "Violet-Blue", t: 1950, m: 1.0 },
  { z: 104, s: "Rf", n: "Rutherfordium", cat: "Superheavy Elements", o: "#38bdf8", i: "#7dd3fc", c: "#ffffff", wl: "Trace Synthetic (Bunsen)", t: 1950, m: 1.0 },
  { z: 105, s: "Db", n: "Dubnium", cat: "Superheavy Elements", o: "#0284c7", i: "#93c5fd", c: "#f0f9ff", wl: "Trace Synthetic (Bunsen)", t: 1950, m: 1.0 },
  { z: 106, s: "Sg", n: "Seaborgium", cat: "Superheavy Elements", o: "#10b981", i: "#6ee7b7", c: "#ecfdf5", wl: "Trace Synthetic (Bunsen)", t: 1950, m: 1.0 },
  { z: 107, s: "Bh", n: "Bohrium", cat: "Superheavy Elements", o: "#84cc16", i: "#bef264", c: "#f7fee7", wl: "Trace Synthetic (Bunsen)", t: 1950, m: 1.0 },
  { z: 108, s: "Hs", n: "Hassium", cat: "Superheavy Elements", o: "#3b82f6", i: "#93c5fd", c: "#eff6ff", wl: "Trace Synthetic (Bunsen)", t: 1950, m: 1.0 },
  { z: 109, s: "Mt", n: "Meitnerium", cat: "Superheavy Elements", o: "#6366f1", i: "#c7d2fe", c: "#ffffff", wl: "Trace Synthetic (Bunsen)", t: 1950, m: 1.0 },
  { z: 110, s: "Ds", n: "Darmstadtium", cat: "Superheavy Elements", o: "#eab308", i: "#fef08a", c: "#ffffff", wl: "Trace Synthetic (Bunsen)", t: 1950, m: 1.0 },
  { z: 111, s: "Rg", n: "Roentgenium", cat: "Superheavy Elements", o: "#f59e0b", i: "#fde047", c: "#fef9c3", wl: "Trace Synthetic (Bunsen)", t: 1950, m: 1.0 },
  { z: 112, s: "Cn", n: "Copernicium", cat: "Superheavy Elements", o: "#0d9488", i: "#5eead4", c: "#ccfbf1", wl: "Trace Synthetic (Bunsen)", t: 1950, m: 1.0 },
  { z: 113, s: "Nh", n: "Nihonium", cat: "Superheavy Elements", o: "#15803d", i: "#4ade80", c: "#dcfce7", wl: "Trace Synthetic (Bunsen)", t: 1950, m: 1.0 },
  { z: 114, s: "Fl", n: "Flerovium", cat: "Superheavy Elements", o: "#0284c7", i: "#bae6fd", c: "#f8fafc", wl: "Trace Synthetic (Bunsen)", t: 1950, m: 1.0 },
  { z: 115, s: "Mc", n: "Moscovium", cat: "Superheavy Elements", o: "#4f46e5", i: "#818cf8", c: "#eef2ff", wl: "Trace Synthetic (Bunsen)", t: 1950, m: 1.0 },
  { z: 116, s: "Lv", n: "Livermorium", cat: "Superheavy Elements", o: "#059669", i: "#34d399", c: "#ecfdf5", wl: "Trace Synthetic (Bunsen)", t: 1950, m: 1.0 },
  { z: 117, s: "Ts", n: "Tennessine", cat: "Superheavy Elements", o: "#9333ea", i: "#e879f9", c: "#fdf4ff", wl: "Trace Synthetic (Bunsen)", t: 1950, m: 1.0 },
  { z: 118, s: "Og", n: "Oganesson", cat: "Noble Gases", o: "#64748b", i: "#94a3b8", c: "#f1f5f9", wl: "Inert Noble Gas", t: 0, m: 0, inert: true }
];

export const PERIODIC_FLAME_ELEMENTS: BurnerFlameSpec[] = RAW_ELEMENTS.map(el => {
  const isCombustible = !el.inert;
  const maxC = el.inert ? 0 : (el.t ?? 1950);
  const role: BurnerSpecRole = el.inert
    ? "Inert / Non-Flammable"
    : el.oxidizer
    ? "Oxidizer Flame"
    : "Flame Test (CH₄ Bunsen)";
  return {
    id: `el:${el.z}`,
    kind: "element",
    z: el.z,
    symbol: el.s,
    name: `${el.n} (${el.s})`,
    groupLabel: el.cat,
    role,
    isCombustible,
    outerHex: el.o,
    innerHex: el.i,
    coreHex: el.c,
    lightHex: el.i,
    wavelengthNm: el.wl,
    flameTempC: maxC,
    autoIgnitionC: el.ai ?? (el.inert ? null : el.oxidizer ? null : 537),
    autoIgnitionRange: el.inert
      ? "Non-Flammable (Inert)"
      : el.oxidizer
      ? "Oxidizer"
      : el.ai != null
      ? `${el.ai} °C`
      : "537–580 °C (CH₄ Flame Test)",
    oxyFlameTempC: el.oxidizer ? maxC : 2810,
    boilingPointC: null,
    heatMult: el.m ?? (isCombustible ? 1.0 : 0),
    probeMaxC: maxC,
    note: el.inert
      ? `Element Z=${el.z} (${el.cat}) — chemically inert, does not ignite in burner`
      : el.oxidizer
      ? `Element Z=${el.z} (${el.cat}) — oxidizer test (+CH₄ max ${maxC}°C)`
      : `Element Z=${el.z} (${el.cat}) — excited in CH₄ Bunsen flame (Max ${maxC}°C)`
  };
});

export const ALL_BURNER_FLAME_SPECS: BurnerFlameSpec[] = [
  ...LAB_BURNER_GASES,
  ...PERIODIC_FLAME_ELEMENTS
];

export function getBurnerFlameSpecById(specId?: string | null): BurnerFlameSpec {
  if (!specId) return LAB_BURNER_GASES[0];
  return ALL_BURNER_FLAME_SPECS.find(s => s.id === specId) || LAB_BURNER_GASES[0];
}
