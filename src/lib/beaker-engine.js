import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import {
  LAB_BURNER_GASES,
  PERIODIC_FLAME_ELEMENTS,
  ALL_BURNER_FLAME_SPECS,
  getBurnerFlameSpecById
} from "./burner-spectra";
import {
  GAS_CHAMBER_GASES,
  GAS_CHAMBER_ELEMENTS,
  ALL_GAS_CHAMBER_SPECS,
  GAS_CHAMBER_MAX_COMPONENTS,
  GAS_MOLECULE_COMPOSITION,
  getGasChamberSpecById,
  computeGasChamberState,
  computeGasChamberMixtureState,
  formatScientificCount
} from "./gas-chamber-data";
import {
  BALANCE_UNITS,
  BALANCE_SUBSTANCES,
  getBalanceSubstanceById,
  getBalanceUnitDef,
  getVesselEmptyMassG,
  parseChemicalFormula,
  computeBalanceTelemetry
} from "./analytical-balance-data";

// Lab Global Toast Notification System (Hoisted & Safe under all HMR / Event Listeners)
let toastTimeoutId = null;
let loadingTimeoutId = null;
let sceneResizeObserver = null;
let labAbortController = null;
export function showToast(msg, durationMs = 2600) {
  if (typeof document === "undefined") return;
  const el = document.getElementById("toast") || document.querySelector("#toast");
  if (!el) {
    console.log("[Lab Toast]:", msg);
    return;
  }
  el.textContent = msg;
  el.classList.add("is-visible");
  if (toastTimeoutId) clearTimeout(toastTimeoutId);
  toastTimeoutId = setTimeout(() => {
    el.classList.remove("is-visible");
  }, durationMs);
}
if (typeof window !== "undefined") {
  window.showToast = showToast;
}

function roundVolumeMl(val) {
  const num = Number(val);
  if (!Number.isFinite(num) || num <= 1e-4) return 0;
  return Math.round(num * 10000) / 10000;
}

/**
 * Chemistry 3D Virtual Lab · Advanced Apparatus Engine v4.0
 * Working Graduated Pipette Dropper Tool with Metric Aspirate / Dispense Liquid Physics
 * Physical Borosilicate 3.3 Glassware · Aqueous Solution Refraction (IOR 1.333) · Chemical Color Mixing
 */

// --- PRESETS & STANDARDS ---
const BEAKER_PRESETS = Object.freeze([
  { type: "beaker", capacityMl: 0.5, label: "0.5 mL", diameterMm: 10, heightMm: 14, graduationMl: 0.05, standard: "DIN Micro / ISO 3819" },
  { type: "beaker", capacityMl: 1, label: "1 mL", diameterMm: 12, heightMm: 18, graduationMl: 0.1, standard: "DIN Micro / ISO 3819" },
  { type: "beaker", capacityMl: 2, label: "2 mL", diameterMm: 14, heightMm: 22, graduationMl: 0.2, standard: "DIN Micro / ISO 3819" },
  { type: "beaker", capacityMl: 5, label: "5 mL", diameterMm: 18, heightMm: 28, graduationMl: 0.5, standard: "DIN Micro / ISO 3819" },
  { type: "beaker", capacityMl: 10, label: "10 mL", diameterMm: 25, heightMm: 35, graduationMl: 1, standard: "DIN 12331 / ISO 3819" },
  { type: "beaker", capacityMl: 25, label: "25 mL", diameterMm: 30, heightMm: 45, graduationMl: 5, standard: "DIN 12331 / ISO 3819" },
  { type: "beaker", capacityMl: 50, label: "50 mL", diameterMm: 38, heightMm: 55, graduationMl: 5, standard: "DIN 12331 / ISO 3819" },
  { type: "beaker", capacityMl: 100, label: "100 mL", diameterMm: 48, heightMm: 70, graduationMl: 10, standard: "DIN 12331 / ISO 3819" },
  { type: "beaker", capacityMl: 250, label: "250 mL", diameterMm: 70, heightMm: 95, graduationMl: 25, standard: "DIN 12331 / ISO 3819 (Ref)" },
  { type: "beaker", capacityMl: 500, label: "500 mL", diameterMm: 85, heightMm: 115, graduationMl: 50, standard: "DIN 12331 / ISO 3819" },
  { type: "beaker", capacityMl: 1000, label: "1 L", diameterMm: 105, heightMm: 145, graduationMl: 100, standard: "DIN 12331 / ISO 3819" },
  { type: "beaker", capacityMl: 2000, label: "2 L", diameterMm: 130, heightMm: 185, graduationMl: 200, standard: "DIN 12331 / ISO 3819" },
  { type: "beaker", capacityMl: 5000, label: "5 L", diameterMm: 190, heightMm: 260, graduationMl: 500, standard: "DIN 12331 / ISO 3819" },
  { type: "beaker", capacityMl: 10000, label: "10 L", diameterMm: 230, heightMm: 320, graduationMl: 1000, standard: "DIN 12331 / ISO 3819" },
  { type: "beaker", capacityMl: 15000, label: "15 L", diameterMm: 264, heightMm: 365, graduationMl: 1000, standard: "DIN 12331 / Heavy Reactor" }
]);

const FLASK_PRESETS = Object.freeze([
  { type: "flask", capacityMl: 0.5, label: "0.5 mL", diameterMm: 11, neckDiameterMm: 7, heightMm: 18, graduationMl: 0.05, standard: "DIN Micro / ISO 1773" },
  { type: "flask", capacityMl: 1, label: "1 mL", diameterMm: 14, neckDiameterMm: 8, heightMm: 22, graduationMl: 0.1, standard: "DIN Micro / ISO 1773" },
  { type: "flask", capacityMl: 2, label: "2 mL", diameterMm: 18, neckDiameterMm: 9, heightMm: 28, graduationMl: 0.2, standard: "DIN Micro / ISO 1773" },
  { type: "flask", capacityMl: 5, label: "5 mL", diameterMm: 24, neckDiameterMm: 11, heightMm: 40, graduationMl: 0.5, standard: "DIN Micro / ISO 1773" },
  { type: "flask", capacityMl: 10, label: "10 mL", diameterMm: 30, neckDiameterMm: 14, heightMm: 52, graduationMl: 1, standard: "DIN Micro / ISO 1773" },
  { type: "flask", capacityMl: 25, label: "25 mL", diameterMm: 42, neckDiameterMm: 18, heightMm: 75, graduationMl: 5, standard: "DIN 12380 / ISO 1773" },
  { type: "flask", capacityMl: 50, label: "50 mL", diameterMm: 51, neckDiameterMm: 22, heightMm: 85, graduationMl: 10, standard: "DIN 12380 / ISO 1773" },
  { type: "flask", capacityMl: 100, label: "100 mL", diameterMm: 64, neckDiameterMm: 22, heightMm: 105, graduationMl: 25, standard: "DIN 12380 / ISO 1773" },
  { type: "flask", capacityMl: 250, label: "250 mL", diameterMm: 85, neckDiameterMm: 34, heightMm: 140, graduationMl: 50, standard: "DIN 12380 / ISO 1773 (Ref)" },
  { type: "flask", capacityMl: 500, label: "500 mL", diameterMm: 105, neckDiameterMm: 34, heightMm: 175, graduationMl: 100, standard: "DIN 12380 / ISO 1773" },
  { type: "flask", capacityMl: 1000, label: "1 L", diameterMm: 131, neckDiameterMm: 42, heightMm: 220, graduationMl: 200, standard: "DIN 12380 / ISO 1773" },
  { type: "flask", capacityMl: 2000, label: "2 L", diameterMm: 166, neckDiameterMm: 50, heightMm: 280, graduationMl: 400, standard: "DIN 12380 / ISO 1773" },
  { type: "flask", capacityMl: 5000, label: "5 L", diameterMm: 220, neckDiameterMm: 52, heightMm: 365, graduationMl: 500, standard: "DIN 12380 / ISO 1773" },
  { type: "flask", capacityMl: 10000, label: "10 L", diameterMm: 270, neckDiameterMm: 60, heightMm: 425, graduationMl: 1000, standard: "DIN 12380 / Heavy Scale" },
  { type: "flask", capacityMl: 15000, label: "15 L", diameterMm: 304, neckDiameterMm: 66, heightMm: 470, graduationMl: 1000, standard: "DIN 12380 / Heavy Reactor" }
]);

// Borosilicate 3.3 Round-Bottom Test Tubes (Wider Prominent Body for Crisp Highlighted mL Markings · ISO 4142)
const TESTTUBE_PRESETS = Object.freeze([
  { type: "testtube", capacityMl: 5, label: "5 mL", diameterMm: 20, heightMm: 85, graduationMl: 1, standard: "ISO 4142 / Micro Tube" },
  { type: "testtube", capacityMl: 10, label: "10 mL", diameterMm: 24, heightMm: 108, graduationMl: 2, standard: "ISO 4142 / Culture Tube" },
  { type: "testtube", capacityMl: 15, label: "15 mL", diameterMm: 27, heightMm: 125, graduationMl: 2.5, standard: "ISO 4142 / Assay Tube" },
  { type: "testtube", capacityMl: 20, label: "20 mL", diameterMm: 30, heightMm: 142, graduationMl: 5, standard: "ISO 4142 / Standard Tube" },
  { type: "testtube", capacityMl: 25, label: "25 mL", diameterMm: 34, heightMm: 158, graduationMl: 5, standard: "ISO 4142 / Boro 3.3 (Ref)" },
  { type: "testtube", capacityMl: 50, label: "50 mL", diameterMm: 42, heightMm: 190, graduationMl: 10, standard: "ISO 4142 / Macro Tube" },
  { type: "testtube", capacityMl: 100, label: "100 mL", diameterMm: 52, heightMm: 225, graduationMl: 10, standard: "ISO 4142 / Boiling Tube" },
  { type: "testtube", capacityMl: 150, label: "150 mL", diameterMm: 58, heightMm: 250, graduationMl: 25, standard: "ISO 4142 / Heavy Reaction" },
  { type: "testtube", capacityMl: 250, label: "250 mL", diameterMm: 66, heightMm: 285, graduationMl: 25, standard: "ISO 4142 / Giant Tube" }
]);

// Borosilicate 3.3 Round-Bottom Boiling Flasks (DIN 12347 / ISO 1773 · Spherical Body w/ Stabilizing Collar)
const ROUNDFLASK_PRESETS = Object.freeze([
  { type: "roundflask", capacityMl: 0.5, label: "0.5 mL", diameterMm: 12, neckDiameterMm: 7, heightMm: 22, graduationMl: 0.05, standard: "DIN Micro / ISO 1773" },
  { type: "roundflask", capacityMl: 1, label: "1 mL", diameterMm: 15, neckDiameterMm: 8, heightMm: 27, graduationMl: 0.1, standard: "DIN Micro / ISO 1773" },
  { type: "roundflask", capacityMl: 2, label: "2 mL", diameterMm: 19, neckDiameterMm: 9, heightMm: 34, graduationMl: 0.2, standard: "DIN Micro / ISO 1773" },
  { type: "roundflask", capacityMl: 5, label: "5 mL", diameterMm: 26, neckDiameterMm: 11, heightMm: 45, graduationMl: 0.5, standard: "DIN Micro / ISO 1773" },
  { type: "roundflask", capacityMl: 10, label: "10 mL", diameterMm: 32, neckDiameterMm: 14, heightMm: 58, graduationMl: 1, standard: "DIN 12347 / ISO 1773" },
  { type: "roundflask", capacityMl: 25, label: "25 mL", diameterMm: 42, neckDiameterMm: 18, heightMm: 80, graduationMl: 5, standard: "DIN 12347 / ISO 1773" },
  { type: "roundflask", capacityMl: 50, label: "50 mL", diameterMm: 51, neckDiameterMm: 22, heightMm: 96, graduationMl: 10, standard: "DIN 12347 / ISO 1773" },
  { type: "roundflask", capacityMl: 100, label: "100 mL", diameterMm: 64, neckDiameterMm: 24, heightMm: 118, graduationMl: 25, standard: "DIN 12347 / ISO 1773" },
  { type: "roundflask", capacityMl: 250, label: "250 mL", diameterMm: 85, neckDiameterMm: 34, heightMm: 150, graduationMl: 50, standard: "DIN 12347 / ISO 1773 (Ref)" },
  { type: "roundflask", capacityMl: 500, label: "500 mL", diameterMm: 105, neckDiameterMm: 34, heightMm: 182, graduationMl: 100, standard: "DIN 12347 / ISO 1773" },
  { type: "roundflask", capacityMl: 1000, label: "1 L", diameterMm: 131, neckDiameterMm: 42, heightMm: 226, graduationMl: 200, standard: "DIN 12347 / ISO 1773" },
  { type: "roundflask", capacityMl: 2000, label: "2 L", diameterMm: 166, neckDiameterMm: 48, heightMm: 280, graduationMl: 400, standard: "DIN 12347 / ISO 1773" },
  { type: "roundflask", capacityMl: 5000, label: "5 L", diameterMm: 223, neckDiameterMm: 54, heightMm: 358, graduationMl: 500, standard: "DIN 12347 / ISO 1773" },
  { type: "roundflask", capacityMl: 10000, label: "10 L", diameterMm: 279, neckDiameterMm: 62, heightMm: 425, graduationMl: 1000, standard: "DIN 12347 / Heavy Scale" },
  { type: "roundflask", capacityMl: 15000, label: "15 L", diameterMm: 318, neckDiameterMm: 68, heightMm: 475, graduationMl: 1000, standard: "DIN 12347 / Heavy Reactor" }
]);

// Pressure-Sealed Quartz-Borosilicate Gas Containment & Ionization Chambers (DIN 12463 / Geissler Cell)
const GASCHAMBER_PRESETS = Object.freeze([
  { type: "gaschamber", capacityMl: 50, label: "50 mL", diameterMm: 46, heightMm: 118, graduationMl: 5, standard: "DIN 12463 / Micro Quartz Cell" },
  { type: "gaschamber", capacityMl: 100, label: "100 mL", diameterMm: 56, heightMm: 138, graduationMl: 10, standard: "DIN 12463 / Analytical Cell" },
  { type: "gaschamber", capacityMl: 250, label: "250 mL", diameterMm: 74, heightMm: 172, graduationMl: 25, standard: "DIN 12463 / Quartz Gas Cell (Ref)" },
  { type: "gaschamber", capacityMl: 500, label: "500 mL", diameterMm: 92, heightMm: 206, graduationMl: 50, standard: "DIN 12463 / Plasma Chamber" },
  { type: "gaschamber", capacityMl: 1000, label: "1 L", diameterMm: 116, heightMm: 248, graduationMl: 100, standard: "DIN 12463 / High-Pressure 1L" },
  { type: "gaschamber", capacityMl: 2000, label: "2 L", diameterMm: 144, heightMm: 292, graduationMl: 200, standard: "DIN 12463 / Spectroscopy 2L" },
  { type: "gaschamber", capacityMl: 5000, label: "5 L", diameterMm: 194, heightMm: 368, graduationMl: 500, standard: "DIN 12463 / Reactor Gas Cell" }
]);

// Digital Analytical Precision Balances / Laboratory Tarazo (OIML R76 / ASTM E617)
const SCALE_PRESETS = Object.freeze([
  { type: "scale", capacityMl: 500, label: "500 g", diameterMm: 156, heightMm: 210, graduationMl: 0.0001, readabilityG: 0.0001, panRadiusFrac: 0.34, standard: "OIML R76 Class I · Micro Draft Shield" },
  { type: "scale", capacityMl: 2200, label: "2200 g", diameterMm: 196, heightMm: 96, graduationMl: 0.001, readabilityG: 0.001, panRadiusFrac: 0.38, standard: "OIML R76 Class II · Analytical (Ref)" },
  { type: "scale", capacityMl: 5000, label: "5 kg", diameterMm: 240, heightMm: 102, graduationMl: 0.01, readabilityG: 0.01, panRadiusFrac: 0.40, standard: "ASTM E617 Class II · Precision Bench" },
  { type: "scale", capacityMl: 15000, label: "15 kg", diameterMm: 310, heightMm: 112, graduationMl: 0.1, readabilityG: 0.1, panRadiusFrac: 0.42, standard: "DIN 12600 · High-Capacity Macro Scale" }
]);

// Electric-Gas Hybrid Lab Burner presets (Balanced Pro Lab Footprint · Raised Tripod Grate)
const BURNER_PRESETS = Object.freeze([
  { type: "burner", capacityMl: 800, label: "800 W", diameterMm: 155, heightMm: 136, graduationMl: 0, standard: "DIN EN 61010 / Compact" },
  { type: "burner", capacityMl: 1200, label: "1200 W", diameterMm: 180, heightMm: 152, graduationMl: 0, standard: "DIN EN 61010 / Hybrid (Ref)" },
  { type: "burner", capacityMl: 1800, label: "1800 W", diameterMm: 210, heightMm: 170, graduationMl: 0, standard: "DIN EN 61010 / High-Output" },
  { type: "burner", capacityMl: 2500, label: "2500 W", diameterMm: 245, heightMm: 190, graduationMl: 0, standard: "DIN EN 61010 / 10L–15L Reactor" }
]);

// v2.14.7 — Magnetic Stirrer plates (DIN 12880): a flat plate the vessel
// sits on. capacityMl is the plate diameter in mm (the stirrer holds no
// liquid of its own). The stirrer is NOT a heater — it only spins a stir
// bar inside the vessel. Speed 200–1200 RPM.
const STIRRER_PRESETS = Object.freeze([
  { type: "stirrer", capacityMl: 180, label: "180 mm Plate", diameterMm: 180, heightMm: 48, graduationMl: 0, standard: "DIN 12880 / Compact Stir Plate" },
  { type: "stirrer", capacityMl: 220, label: "220 mm Plate", diameterMm: 220, heightMm: 52, graduationMl: 0, standard: "DIN 12880 / Standard Stir Plate (Ref)" },
  { type: "stirrer", capacityMl: 260, label: "260 mm Plate", diameterMm: 260, heightMm: 56, graduationMl: 0, standard: "DIN 12880 / Large Stir Plate" }
]);
// v2.16.0 — Lab Freezer / cryogenic cold plate (Abuzer: burner ki tarah
// freezer, elements/compounds freeze karne ke liye). capacityMl is the
// chamber size in litres x100 (holds no liquid of its own).
const FREEZER_PRESETS = Object.freeze([
  { type: "freezer", capacityMl: 200, label: "20 L", diameterMm: 220, heightMm: 150, graduationMl: 0, standard: "Lab Freezer / Cryogenic Cold Plate" }
]);
// v2.21.0 — separation equipment (Abuzer: liquid mein se solid nikalna).
// Filter funnel + paper: undissolved solid stays (residue), liquid passes
// (filtrate). Evaporating dish: dissolved solid back as crystals.
const FUNNEL_PRESETS = Object.freeze([
  { type: "funnel", capacityMl: 100, label: "100 mL", diameterMm: 80, heightMm: 115, graduationMl: 0, standard: "Borosilicate funnel + filter paper" }
]);
const DISH_PRESETS = Object.freeze([
  { type: "dish", capacityMl: 100, label: "100 mL", diameterMm: 90, heightMm: 35, graduationMl: 0, standard: "Porcelain evaporating dish" },
  { type: "dish", capacityMl: 250, label: "250 mL", diameterMm: 120, heightMm: 45, graduationMl: 0, standard: "Porcelain evaporating dish" }
]);
const FREEZER_MIN_C = -273.15; // absolute zero — hard physical limit
const FREEZER_MAX_C = 10;
const FREEZER_DEFAULT_C = -20;
const STIRRER_RPM_MIN = 200;
const STIRRER_RPM_MAX = 1200;
const STIRRER_RPM_DEFAULT = 600;

const BURNER_THERMAL_MODEL = Object.freeze({
  ambientC: 21.5,
  waterCp: 4.18,
  glassCp: 0.84,
  steelCp: 0.50,
  minEfficiency: 0.28,
  maxEfficiency: 0.48,
  // Small-vessel heat loss (convection + radiation). 2.0 W/°C was far too high: it
  // capped every vessel at ~160-310 °C no matter the flame, so 750 °C+ was unreachable
  // even though the flame is 1950 °C. 0.35 W/°C lets the dimmer genuinely set the
  // equilibrium temperature (heat in = heat out).
  heatLossWPerC: 0.35,
  boilingPointC: 100.0,
  // Latent heat of vaporisation of water: energy that boils liquid away instead of
  // heating it further, so mass on the balance really falls while boiling.
  latentHeatJperG: 2260
});

const SCALE_FACTOR = 0.012; // 1 mm = 0.012 Three.js units
const CLEARANCE_PAD = 0.44;

// ── Real Borosilicate 3.3 Thermal Limits (ISO 3819 / ISO 1773 / ISO 4142) ──
// Source: Schott Borosilicate 3.3 technical datasheet + DIN 12331 / ASTM E438
// v2.16.0 — minC -196: borosilicate is routinely used at liquid-nitrogen
// temperature; the old -18 was a freezer rating, not a glass limit.
// Below -201 the glass still shatters (cryo), and a hot vessel plunged
// into deep cold cracks by thermal shock (shockDeltaC).
const GLASS_THERMAL_LIMITS = Object.freeze({
  beaker:     { minC: -196, warnC: 460, burstC: 505, shockDeltaC: 160 },
  flask:      { minC: -196, warnC: 440, burstC: 485, shockDeltaC: 160 },
  roundflask: { minC: -196, warnC: 455, burstC: 500, shockDeltaC: 160 },
  testtube:   { minC: -196, warnC: 410, burstC: 455, shockDeltaC: 160 },
  gaschamber: { minC: -269, warnC: 980, burstC: 1150, shockDeltaC: 280 },
  funnel:     { minC: -70, warnC: 440, burstC: 485, shockDeltaC: 120 },
  dish:       { minC: -70, warnC: 700, burstC: 900, shockDeltaC: 200 },
});

// v2.16.1 — every equipment's REAL cold/hot break limits (Abuzer: har
// equipment ki freezing/break point exact set karo, boiling point ke
// neeche display mein dikhao). Researched vs real lab data:
//  · Borosilicate 3.3 (DURAN datasheet): usable in liquid N2 ≈ −196 °C,
//    general use recommended to −70 °C, max short-term +500 °C, cool/heat
//    slowly (ΔT ≤ 100 K steps). Vessel burst values above stay per shape.
//  · pH glass electrode (Signet manual): storage 0…50 °C — "electrode
//    glass will shatter if stored below 0 °C", DO NOT FREEZE. Enforced:
//    warning below 0 °C dipped, bulb damage below −5 °C.
//  · Polypropylene (dropper/syringe bulb+barrel, caps): −20…+135 °C,
//    brittle below −20 °C. PTFE stir bar: −200…+260 °C.
//  · Analytical balance electronics: operate ≈ +10…+30 °C (drift outside).
//  · Stirrer/burner/freezer bodies: steel+electronics, store/operate
//    ≈ −20…+50 °C (freezer chamber itself is the cryo exception).
//  · Alcohol thermometer ≈ −70…+50 °C (mercury freezes at −38.8 °C).
const EQUIPMENT_TEMP_LIMITS = Object.freeze({
  beaker:     { material: "Borosilicate 3.3 glass", coldC: -196, hotC: 505 },
  flask:      { material: "Borosilicate 3.3 glass", coldC: -196, hotC: 485 },
  roundflask: { material: "Borosilicate 3.3 glass", coldC: -196, hotC: 500 },
  testtube:   { material: "Borosilicate 3.3 glass", coldC: -196, hotC: 455 },
  gaschamber: { material: "Quartz + cryo steel", coldC: -269, hotC: 1150 },
  burner:     { material: "Steel + ceramic", coldC: -20, hotC: 1200 },
  stirrer:    { material: "Steel plate · PTFE bar −200…+260 °C", coldC: 5, hotC: 50 },
  scale:      { material: "Balance electronics", coldC: 10, hotC: 30 },
  freezer:    { material: "Cryo chest (chamber −273.15…+10 °C)", coldC: -273.15, hotC: 50 },
  funnel:     { material: "Borosilicate glass + paper", coldC: -70, hotC: 200 },
  dish:       { material: "Glazed porcelain", coldC: -70, hotC: 900 },
  phprobe:    { material: "pH glass electrode — DO NOT FREEZE", coldC: 0, hotC: 80 },
  thermometer:{ material: "Alcohol thermometer", coldC: -70, hotC: 50 },
  dropper:    { material: "Glass + polypropylene bulb", coldC: -20, hotC: 135 },
  syringe:    { material: "Polypropylene barrel", coldC: -20, hotC: 80 },
});
function equipmentLimitsText(type) {
  const lim = EQUIPMENT_TEMP_LIMITS[type];
  if (!lim) return "";
  return `Breaks below ${lim.coldC} °C · breaks above ${lim.hotC} °C`;
}

/** Glass shard meshes on the bench — live 10 s after a shatter, then fade out (v2.11). */
const activeShards = [];
const MAX_DEVICE_PIXEL_RATIO = 2; // v2.15.6 HD/ultra-sharp zoom (Abuzer: displays blurred on zoom)
let lastLiveTexUploadMs = 0;

function markShadowMapDirty() {
  if (renderer?.shadowMap) {
    renderer.shadowMap.needsUpdate = true;
  }
}

// v2.15.6 — HD display textures (Abuzer: zoomed displays showed blurry
// lines). Every text/display canvas gets mipmaps + trilinear minification
// + max anisotropy so it stays sharp at close zoom AND glancing angles.
function hdDisplayTexture(tex) {
  if (!tex) return tex;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  const maxAniso = renderer?.capabilities?.getMaxAnisotropy?.() || 16;
  tex.anisotropy = Math.min(16, maxAniso);
  return tex;
}

// Color Palette
const COLOR_MINT = 0x80cfac;
const COLOR_RED = 0xff283c;
const COLOR_HOVER = 0xf59e0b;

// Chemical Solutions Colors (Realistic aqueous laboratory solutions)
const CHEMICAL_BLUE = 0x0284c7;  // Copper(II) Sulfate CuSO4
const CHEMICAL_PINK = 0xe11d48;  // Phenolphthalein / KMnO4

// ── v2.15 Tier 1 foundation: chemical identity + composition-based pH ──
// Composition is stored as MOLES of each solute in the main body, the top
// layer, and the dropper. pH is never averaged: strong acid/base moles
// neutralise to NaCl + water, then charge balance (strong net + weak-acid
// hydrolysis + water autoionisation) gives [H+]. Stock basis:
//   Water pH 7.00; 0.1 M HCl pH 1.00; 0.1 M NaOH pH 13.00;
//   0.1 M NaCl neutral; 0.1 M CuSO4 acidic (~pH 4.2, Cu2+ hydrolysis,
//   effective Ka below); 0.1 M AgNO3 slightly acidic (~pH 5.5, effective
//   Ka below). CuSO4/AgNO3 pH values are standard school-lab approximations,
//   not a claim of analytical measurement.
const REAGENT_STOCK = Object.freeze({
  "water":     { chemId: "water",     label: "Water",          shortLabel: "Water",       molarity: 0,   colorHex: 0xbae6fd },
  "acid:hcl":  { chemId: "acid:hcl",  label: "0.1 M HCl",      shortLabel: "HCl",         molarity: 0.1, colorHex: 0xdbeafe },
  "base:naoh": { chemId: "base:naoh", label: "0.1 M NaOH",     shortLabel: "NaOH",        molarity: 0.1, colorHex: 0xe0e7ff },
  "salt:agno3":{ chemId: "salt:agno3",label: "0.1 M AgNO₃",    shortLabel: "AgNO₃",       molarity: 0.1, colorHex: 0xe2e8f0 },
  "salt:nacl": { chemId: "salt:nacl", label: "0.1 M NaCl",     shortLabel: "NaCl",        molarity: 0.1, colorHex: 0xe0f2fe },
  "cuso4":     { chemId: "cuso4",     label: "CuSO₄ solution", shortLabel: "CuSO₄",       molarity: 0.1, colorHex: CHEMICAL_BLUE },
});
const CHEM_SPECIES = ["hcl", "naoh", "nacl", "agno3", "cuso4", "sugar"]; // v2.17.0 sugar = dissolved sucrose (neutral)
const CHEM_ID_BY_SPECIES = { hcl: "acid:hcl", naoh: "base:naoh", nacl: "salt:nacl", agno3: "salt:agno3", cuso4: "cuso4", sugar: "sugar" };
const CHEM_LABEL_BY_SPECIES = { hcl: "HCl", naoh: "NaOH", nacl: "NaCl", agno3: "AgNO₃", cuso4: "CuSO₄", sugar: "Sugar" };
// Effective weak-acid constants chosen so 0.1 M stock reads CuSO4 ~4.2 and
// AgNO3 ~5.5, and dilution moves both toward 7 (hydrolysis model).
const CHEM_WEAK_ACID_KA = { cuso4: 3.98e-8, agno3: 1.0e-10 };

// ── v2.17.0 SOLID handling: stock solids + spatula (Abuzer directed
// 2026-12-15 — liquid via dropper, gas via syringe, solid via spatula,
// measured in grams/kg on the balance). Solubility = g per 100 mL water
// at ~20 °C (standard school-lab values); excess honestly stays solid.
const SOLID_STOCK = Object.freeze({
  nacl:  { id: "nacl",  label: "Sodium chloride", formula: "NaCl", species: "nacl", molarMassG: 58.44, solubilityG100ml: 35.9, colorHex: 0xf8fafc, dissolveRate: 1.0, note: "White crystals · neutral, pH stays 7" },
  cuso4: { id: "cuso4", label: "Copper(II) sulfate crystals", formula: "CuSO₄·5H₂O", species: "cuso4", molarMassG: 249.68, solubilityG100ml: 31.7, colorHex: 0x1d6fe0, dissolveRate: 0.9, waterFraction: 90.08 / 249.68, note: "Blue crystals · blue solution, pH ~4.2 at 0.1 M" },
  sugar: { id: "sugar", label: "Sugar (sucrose)", formula: "C₁₂H₂₂O₁₁", species: "sugar", molarMassG: 342.30, solubilityG100ml: 203.9, colorHex: 0xfff3d6, dissolveRate: 0.7, note: "Sweet crystals · neutral, very soluble" },
  naoh:  { id: "naoh",  label: "Sodium hydroxide pellets", formula: "NaOH", species: "naoh", molarMassG: 40.00, solubilityG100ml: 109, colorHex: 0xe2e8f0, dissolveRate: 0.8, note: "Caustic pellets · strong base, dissolving heats water" },
  ice:   { id: "ice",   label: "Ice cubes", formula: "H₂O (s)", species: null, molarMassG: 18.015, solubilityG100ml: Infinity, colorHex: 0xbae6fd, dissolveRate: 1.0, note: "Frozen water · melts at 0 °C and cools the liquid" },
});

function emptyChemComposition() {
  return { hcl: 0, naoh: 0, nacl: 0, agno3: 0, cuso4: 0, sugar: 0 };
}
function cloneChemComposition(comp) {
  const out = emptyChemComposition();
  if (!comp) return out;
  for (const key of CHEM_SPECIES) out[key] = Math.max(0, Number(comp[key]) || 0);
  return out;
}
function normalizeChemComposition(comp) {
  const out = cloneChemComposition(comp);
  const neutralised = Math.min(out.hcl, out.naoh);
  if (neutralised > 0) {
    out.hcl -= neutralised;
    out.naoh -= neutralised;
    out.nacl += neutralised; // HCl + NaOH -> NaCl + H2O (foundation bookkeeping; no reaction FX yet)
  }
  for (const key of CHEM_SPECIES) if (out[key] < 1e-15) out[key] = 0;
  return out;
}
function addChemComposition(target, source, scale = 1) {
  const out = cloneChemComposition(target);
  if (!source) return normalizeChemComposition(out);
  for (const key of CHEM_SPECIES) out[key] += Math.max(0, Number(source[key]) || 0) * scale;
  return normalizeChemComposition(out);
}
function takeChemComposition(comp, fraction) {
  const f = Math.max(0, Math.min(1, Number(fraction) || 0));
  const taken = emptyChemComposition();
  if (!comp || f <= 0) return taken;
  for (const key of CHEM_SPECIES) {
    taken[key] = Math.max(0, Number(comp[key]) || 0) * f;
    comp[key] = Math.max(0, (Number(comp[key]) || 0) - taken[key]);
  }
  return normalizeChemComposition(taken);
}
function stockChemComposition(chemId, volumeMl) {
  const stock = REAGENT_STOCK[chemId] || REAGENT_STOCK.water;
  const out = emptyChemComposition();
  const moles = stock.molarity * Math.max(0, Number(volumeMl) || 0) / 1000;
  if (chemId === "acid:hcl") out.hcl = moles;
  else if (chemId === "base:naoh") out.naoh = moles;
  else if (chemId === "salt:agno3") out.agno3 = moles;
  else if (chemId === "salt:nacl") out.nacl = moles;
  else if (chemId === "cuso4") out.cuso4 = moles;
  return out;
}
function deriveChemId(comp, volumeMl) {
  const c = normalizeChemComposition(comp);
  const present = CHEM_SPECIES.filter(key => c[key] > 1e-12);
  if (!present.length || !(volumeMl > 0)) return "water";
  if (present.length === 1) return CHEM_ID_BY_SPECIES[present[0]];
  return "mixture:" + present.sort((a, b) => c[b] - c[a]).join("+");
}
function chemCompositionLabel(comp, volumeMl) {
  const c = normalizeChemComposition(comp);
  const present = CHEM_SPECIES.filter(key => c[key] > 1e-12);
  if (!present.length || !(volumeMl > 0)) return "Water";
  return present.sort((a, b) => c[b] - c[a]).map(key => CHEM_LABEL_BY_SPECIES[key]).join(" + ");
}
function computePhFromComposition(comp, volumeMl) {
  const volL = Math.max(0, Number(volumeMl) || 0) / 1000;
  if (volL <= 0) return 7;
  const c = normalizeChemComposition(comp);
  const strongNet = (c.hcl - c.naoh) / volL; // mol/L Cl- minus Na+
  const weak = Object.entries(CHEM_WEAK_ACID_KA)
    .map(([key, ka]) => ({ conc: c[key] / volL, ka }))
    .filter(w => w.conc > 0);
  const Kw = 1e-14;
  // Charge balance: [H+] - Kw/[H+] - strongNet - sum(A-) = 0.
  const f = h => h - Kw / h - strongNet - weak.reduce((sum, w) => sum + (w.conc * w.ka) / (w.ka + h), 0);
  let lo = 1e-15, hi = 10;
  for (let i = 0; i < 90; i++) {
    const mid = Math.sqrt(lo * hi);
    if (f(mid) > 0) hi = mid; else lo = mid;
  }
  const ph = -Math.log10(Math.sqrt(lo * hi));
  return Math.max(0, Math.min(14, ph));
}
function ensureLiquidChemistry(item, initialChemId = "water") {
  const liq = item?.liquid;
  if (!liq) return null;
  if (!liq.chemComposition) {
    liq.chemComposition = stockChemComposition(initialChemId, liq.volumeMl || 0);
  }
  if (liq.layers && !liq.layers.chemComposition) liq.layers.chemComposition = emptyChemComposition();
  if (!("indicator" in liq)) liq.indicator = null;
  return syncLiquidChemistry(item);
}
function totalLiquidComposition(item) {
  const liq = item?.liquid;
  if (!liq) return emptyChemComposition();
  return addChemComposition(liq.chemComposition, liq.layers?.chemComposition);
}
function syncLiquidChemistry(item) {
  const liq = item?.liquid;
  if (!liq) return null;
  if (!liq.chemComposition) liq.chemComposition = emptyChemComposition();
  liq.chemComposition = normalizeChemComposition(liq.chemComposition);
  if (liq.layers) {
    liq.layers.chemComposition = normalizeChemComposition(liq.layers.chemComposition);
  }
  const total = totalLiquidComposition(item);
  liq.chemId = deriveChemId(total, liq.volumeMl);
  liq.pH = computePhFromComposition(total, liq.volumeMl);
  if (!("indicator" in liq)) liq.indicator = null;
  return liq;
}
function phZoneInfo(ph) {
  if (!Number.isFinite(ph)) return { label: "NO LIQUID", colorHex: "#94a3b8" };
  if (ph < 3) return { label: "STRONG ACID", colorHex: "#ef4444" };
  if (ph < 6.5) return { label: "ACIDIC", colorHex: "#f59e0b" };
  if (ph <= 7.5) return { label: "NEUTRAL", colorHex: "#22c55e" };
  if (ph <= 11) return { label: "ALKALINE", colorHex: "#38bdf8" };
  return { label: "STRONG BASE", colorHex: "#a78bfa" };
}

let activeApparatusType = "beaker";
let beakerSeq = 1;
let flaskSeq = 1;
let roundflaskSeq = 1;
let testtubeSeq = 1;
let gaschamberSeq = 1;
let burnerSeq = 1;
let scaleSeq = 1;
let stirrerSeq = 1; // v2.14.7 — ST### ids for magnetic stirrers
let freezerSeq = 1;
let funnelSeq = 1; // v2.21.0 — FN### filter funnels
let dishSeq = 1; // v2.21.0 — ED### evaporating dishes // v2.16.0 — FZ### ids for lab freezers

const defaultGasChamberSettings = {
  specId: "gas:nitrogen",
  fillMult: 1.0,
  hvIonizerOn: false
};

// ── Multi-gas chamber (v2.3) ────────────────────────────────────────────────
// gasState.components is the source of truth: up to 4 gases, each with its own
// amount. specId / moles / fillMult stay as live aliases of components[0] so
// older reads (display name, OLED, probe) keep working for the first gas.
function gasComponentMoles(capacityMl, fillMult) {
  return ((Number(capacityMl) || 250) / 1000) / 24.16 * (Number(fillMult) || 1);
}

function ensureGasComponents(gs, capacityMl = 250) {
  if (!gs) return [];
  // v2.14.5 — an empty chamber is a legal state: never re-invent nitrogen.
  // A missing components array becomes [], and an emptied array stays empty.
  if (!Array.isArray(gs.components)) gs.components = [];
  gs.components = gs.components
    .filter((c) => c && c.specId && (Number(c.moles) || 0) > 0.00001)
    .slice(0, GAS_CHAMBER_MAX_COMPONENTS);
  syncGasComponentAliases(gs);
  return gs.components;
}

function syncGasComponentAliases(gs) {
  const first = Array.isArray(gs?.components) && gs.components[0];
  if (!first) {
    // v2.14.5 — no gas left: clear the stale aliases, or every display path
    // that reads gs.specId would keep showing the old first gas (nitrogen).
    gs.specId = null;
    gs.moles = 0;
    gs.fillMult = 1;
    return;
  }
  gs.specId = first.specId;
  gs.moles = first.moles;
  gs.fillMult = first.fillMult;
}

// ── v2.14.6 — SHARED GAS WRITE PATH ────────────────────────────────────────
// One helper for every gas write (syringe inject),
// so the merge, pressure WARN, reaction check and UI sync can never drift
// apart between features. The old species-change handler did this inline;
// it was deleted in v2.14.5, and the features below must not re-invent it.
const GAS_PRESSURE_WARN_ATM = 4; // existing relief-vent threshold (thermal loop)
const GAS_SYRINGE_MAX_MOL = 0.010; // one full 1× charge of a 250 mL chamber

function formatMoles(moles) {
  return `${(Number(moles) || 0).toFixed(3)} mol`;
}

// Add gas to a chamber: merge by specId, refuse a 5th species, WARN (never
// refuse) above 4 atm, fire reactions explicitly, refresh visuals + dock.
// The explicit checkGasMixtureReactions call is required: the thermal
// loop's reaction call sits inside the temp-change gate, so an inject into
// an already-hot steady chamber would never react without it.
function addGasToChamber(chamber, specId, moles, { warnOnPressure = true, quiet = false } = {}) {
  const gs = chamber?.gasState;
  if (!gs || !specId || !(Number(moles) > 0)) return false;
  if (!ALL_GAS_CHAMBER_SPECS.some((s) => s.id === specId)) return false;
  const comps = ensureGasComponents(gs, chamber?.preset?.capacityMl);
  let slot = comps.find((c) => c.specId === specId);
  if (!slot) {
    if (comps.length >= GAS_CHAMBER_MAX_COMPONENTS) {
      if (!quiet) showToast("Chamber already holds 4 gases — inject into another chamber.");
      return false;
    }
    slot = { specId, moles: 0, fillMult: 1 };
    gs.components.push(slot);
  }
  slot.moles = (Number(slot.moles) || 0) + Number(moles);
  ensureGasComponents(gs, chamber?.preset?.capacityMl);
  syncGasComponentAliases(gs);
  if (warnOnPressure && !quiet) {
    const pressAtm = getGasMixtureTelemetry(chamber)?.totalPressureAtm;
    if (pressAtm != null && pressAtm > GAS_PRESSURE_WARN_ATM) {
      showToast(`⚠️ ${getApparatusDisplayName(chamber)} pressure above 4 atm after fill — relief valve will vent!`, 4200);
    }
  }
  checkGasMixtureReactions(chamber);
  syncGasChamberVisuals(chamber, performance.now() / 1000);
  syncVesselThermalBadge(chamber, true);
  syncGasChamberControlRoomUI(true);
  return true;
}

// Remove gas from a chamber: returns the moles actually taken (0 if none).
// The syringe's draw uses this.
function removeGasFromChamber(chamber, specId, moles) {
  const gs = chamber?.gasState;
  if (!gs || !specId || !(Number(moles) > 0)) return 0;
  const comps = ensureGasComponents(gs, chamber?.preset?.capacityMl);
  const slot = comps.find((c) => c.specId === specId);
  if (!slot) return 0;
  const taken = Math.min(Number(moles), Number(slot.moles) || 0);
  if (taken <= 0) return 0;
  slot.moles = Math.max(0, (Number(slot.moles) || 0) - taken);
  ensureGasComponents(gs, chamber?.preset?.capacityMl);
  syncGasComponentAliases(gs);
  syncGasChamberVisuals(chamber, performance.now() / 1000);
  syncVesselThermalBadge(chamber, true);
  syncGasChamberControlRoomUI(true);
  return taken;
}


function getGasMixtureTelemetry(chamber, tempCOverride = null) {
  const gs = chamber?.gasState;
  if (!gs) return null;
  return computeGasChamberMixtureState({
    components: ensureGasComponents(gs, chamber?.preset?.capacityMl),
    volumeMl: chamber?.preset?.capacityMl ?? 250,
    tempC: tempCOverride ?? (gs.temperatureC ?? BURNER_THERMAL_MODEL.ambientC),
    hvIonizerOn: !!gs.hvIonizerOn
  });
}

// ── Known gas reactions (v2.3) ───────────────────────────────────────────────
// Only reactions with verified textbook conditions fire. Anything else is left
// unreacted — the app never invents a reaction.
//   2H₂ + O₂ → 2H₂O : fires at ≥ 550 °C, or with the ionizer spark at ≥ 300 °C.
//   H₂ + Cl₂ → 2HCl : fires on the ionizer spark (light/UV initiation).
//   N₂ + 3H₂ → 2NH₃ (Haber): needs an iron catalyst + ~300 bar — NOT fired here;
//   the panel says so honestly instead (see syncGasChamberControlRoomUI).
function checkGasMixtureReactions(chamber) {
  const gs = chamber?.gasState;
  if (!gs) return;
  const comps = ensureGasComponents(gs, chamber?.preset?.capacityMl);
  const tempC = gs.temperatureC ?? BURNER_THERMAL_MODEL.ambientC;
  const find = (id) => comps.find((c) => c.specId === id);
  const react = (reactants, productId, productCoeff, toastMsg) => {
    // reactants: [{id, coeff}] — extent is set by the limiting reagent.
    const extent = Math.min(...reactants.map((r) => {
      const c = find(r.id);
      return c ? (Number(c.moles) || 0) / r.coeff : 0;
    }));
    if (!(extent > 0.0005)) return false;
    for (const r of reactants) {
      const c = find(r.id);
      if (c) c.moles = Math.max(0, (Number(c.moles) || 0) - r.coeff * extent);
    }
    // Drop fully consumed reactants (the limiting reagent hits zero), then add
    // the product — a slot is free because a reactant was just removed.
    gs.components = comps.filter((c) => (Number(c.moles) || 0) > 0.00001);
    const existing = gs.components.find((c) => c.specId === productId);
    if (existing) {
      existing.moles += productCoeff * extent;
    } else {
      gs.components.push({ specId: productId, moles: productCoeff * extent, fillMult: 1 });
    }
    syncGasComponentAliases(gs);
    gs.reactionFlashUntil = performance.now() / 1000 + 1.5;
    startMoleculeReactionAnim(chamber, reactants, productId, productCoeff); // v2.13 — break-and-reform animation (visual only)
    syncGasChamberVisuals(chamber, performance.now() / 1000);
    syncVesselThermalBadge(chamber, true);
    renderInventoryList();
    syncGasChamberControlRoomUI(true);
    showToast(toastMsg, 5200);
    return true;
  };

  const h2 = find("gas:hydrogen");
  const o2 = find("gas:oxygen");
  if (h2 && o2 && (tempC >= 550 || (gs.hvIonizerOn && tempC >= 300))) {
    if (react([{ id: "gas:hydrogen", coeff: 2 }, { id: "gas:oxygen", coeff: 1 }], "gas:water", 2, "💥 2H₂ + O₂ → 2H₂O — water formed!")) return;
  }
  const cl2 = find("gas:chlorine");
  if (h2 && cl2 && gs.hvIonizerOn) {
    react([{ id: "gas:hydrogen", coeff: 1 }, { id: "gas:chlorine", coeff: 1 }], "gas:hcl", 2, "💥 H₂ + Cl₂ → 2HCl — hydrogen chloride formed!");
  }
}

const defaultScaleSettings = {
  unitId: "g",
  substanceId: "sub:h2o",
  formula: "H2O",
  substanceName: "Water (Pure Distilled)",
  molarMassG: 18.015,
  densityGml: 0.998,
  addedMassG: 0,
  tareOffsetG: 0,
  hold: false
};

function isLiquidVesselType(type) {
  return type === "beaker" || type === "flask" || type === "roundflask" || type === "testtube" || type === "dish"; // v2.21.0 dish holds liquid
}

function isBurnerMountableType(type) {
  return isLiquidVesselType(type) || type === "gaschamber";
}
let lastRenderTimeMs = typeof performance !== "undefined" ? performance.now() : 0;

let burnerTempUnit = "C"; // Active Lab Display Unit: "C" (°C) | "F" (°F) | "K" (Kelvin)

function getActiveLabTempUnit() {
  return burnerTempUnit === "F" || burnerTempUnit === "K" ? burnerTempUnit : "C";
}

function getThermalZoneInfo(tempC, hasLiquid = true) {
  const t = Number(tempC);
  if (!Number.isFinite(t) || t <= 0.05) {
    return { label: "FREEZING", colorHex: "#38bdf8", glowHex: 0x38bdf8, bgTint: "rgba(14, 116, 144, 0.34)" };
  }
  if (t < 15.0) {
    return { label: "COLD", colorHex: "#60a5fa", glowHex: 0x60a5fa, bgTint: "rgba(37, 99, 235, 0.30)" };
  }
  if (t <= 35.0) {
    return { label: "ROOM TEMP", colorHex: "#4ade80", glowHex: 0x22c55e, bgTint: "rgba(21, 128, 61, 0.30)" };
  }
  if (t < 90.0) {
    return { label: "WARM", colorHex: "#fbbf24", glowHex: 0xf59e0b, bgTint: "rgba(180, 83, 9, 0.34)" };
  }
  // v2.10 — NEAR BOILING: the user asked to KNOW from the temperature that
  // boiling is coming. 35–90 °C just said "WARM" for 55 silent degrees.
  if (t < 99.2) {
    return { label: "NEAR BOILING", colorHex: "#fb923c", glowHex: 0xfb923c, bgTint: "rgba(234, 88, 12, 0.36)" };
  }
  if (t < 450) {
    return {
      label: hasLiquid ? "BOILING" : "HOT GLASS",
      colorHex: "#f97316",
      glowHex: 0xf97316,
      bgTint: "rgba(194, 65, 12, 0.38)"
    };
  }
  // 450–510°C: Thermal Stress zone (approaching borosilicate strain/burst point)
  if (t < 510) {
    return { label: "THERMAL STRESS", colorHex: "#ff4500", glowHex: 0xff4500, bgTint: "rgba(220, 38, 38, 0.44)" };
  }
  return { label: "EXTREME", colorHex: "#ef4444", glowHex: 0xef4444, bgTint: "rgba(185, 28, 28, 0.42)" };
}

function convertBurnerTemp(tempC, unit = burnerTempUnit) {
  if (unit === "K") return tempC + 273.15;
  if (unit === "F") return (tempC * 9) / 5 + 32;
  return tempC;
}

function formatBurnerTemp(tempC, unit = burnerTempUnit, decimals = 0, compact = false) {
  const val = convertBurnerTemp(tempC, unit);
  const numStr = decimals > 0 ? val.toFixed(decimals) : String(Math.round(val));
  const suffix = unit === "K" ? "K" : `°${unit}`;
  return compact ? `${numStr}${suffix}` : `${numStr} ${suffix}`;
}

function setBurnerTempUnit(unit, { syncThermometer = true, announce = true } = {}) {
  if (unit !== "C" && unit !== "F" && unit !== "K") return;
  burnerTempUnit = unit;
  if (syncThermometer) {
    thermometerUnitMode = unit;
  }
  for (const burner of getActiveBurners()) {
    syncBurner3DVisuals(burner, simTimeSec);
  }
  syncAllVesselThermalBadges(true);
  updateThermometerVisuals(true);
  updateThermometerHud();
  syncBurnerControlRoomUI();
  for (const fz of getActiveFreezers()) syncFreezer3DVisuals(fz, simTimeSec);
  syncFreezerControlRoomUI();
  populateBurnerSpectraSelect($("#burner-element-search")?.value || "");
  if (announce) {
    const label = unit === "K" ? "Kelvin (K)" : (unit === "F" ? "Fahrenheit (°F)" : "Centigrade (°C)");
    showToast(`Lab Temperature Scale: ${label}`);
  }
}

const defaultBurnerSettings = {
  lit: false,
  intensity: 68,
  fuelValve: 75,
  airValve: 70,
  fuelSpecId: "gas:methane"
};

// --- PIPETTE & LIQUID TRANSFER STATE ---
let isPipetteToolActive = false;
let isPipetteHeld = false;              // true when being moved/carried by pointer, false when placed on bench/container
let pipetteFirstUseToastShown = false; // v2.12 — one-time hint toast per session (floating bar removed; dose + buttons live in the dock)
let pipetteMountedContainerId = null;   // ID of container when resting inside/over it, or null
let pipetteBenchPos = new THREE.Vector3(-2.7, 0.16, 2.3); // v2.20.0 tidy resting spot (front bench row)
let pipetteBenchRotZ = 0.25;
let selectedTransferDoseMl = 1.0;     // Current dose step: 1, 5, 10, 25, 50, 100, 250, 500, 1000, or "all"
let pipetteMaxCapacityMl = 5.0;       // Dynamic tool capacity: 5.0, 25.0, 100.0, 500.0, 1000.0 mL
let pipetteVolumeMl = 0.0;
let pipetteLiquidColor = new THREE.Color(CHEMICAL_BLUE);
let selectedReagentChemId = "water"; // v2.15 — Liquid select stock source
let pipetteChemComposition = emptyChemComposition();
let pipetteLiquidChemId = "water";
let pipetteLiquidPh = 7;
let pipetteTemperatureC = BURNER_THERMAL_MODEL.ambientC;
let pipette3DGroup = null;
let pipetteBulbMesh = null;
let pipetteInternalLiquidMesh = null;
let pipetteGraduationMesh = null;
let pipetteTargetApparatus = null;     // Currently targeted glassware under pipette
let lastAspiratedFromId = null;        // Source container from which liquid was picked
const activeDroplets = [];             // Falling droplet particles

// --- GAS SYRINGE & GAS TRANSFER STATE (v2.14.6) ---
// A SEPARATE tool from the liquid dropper — the dropper is an open glass
// barrel (gas would escape) and its state is liquid-only (mL + colour).
// The syringe is a sealed gas-tight barrel: one species at a time, in moles.
let isGasSyringeToolActive = false;
let isGasSyringeHeld = false;
let gasSyringeFirstUseToastShown = false;
let gasSyringeMountedContainerId = null; // ID of chamber when parked inside it, or null
let gasSyringeBenchPos = new THREE.Vector3(1.35, 0.06, 2.45); // v2.20.0 tidy resting spot
let gasSyringeBenchRotZ = 0.25;
let selectedSyringeDoseMol = 0.005; // Current dose: 0.001 / 0.002 / 0.005 / 0.010 mol, or "all"
let syringeGas = { specId: null, moles: 0, tempC: BURNER_THERMAL_MODEL.ambientC };
let gasSyringe3DGroup = null;
let gasSyringeColumnMesh = null;
let gasSyringePlungerMesh = null;
let gasSyringeTargetApparatus = null; // Currently targeted chamber under the syringe
let lastSyringeDrawFromId = null; // Source chamber the syringe last drew from

// --- THERMOMETER & THERMAL MEASUREMENT STATE ---
let isThermometerToolActive = false;
let isThermometerHeld = false;              // true when actively carried by pointer, false when placed on ground/container
let thermometerMountedContainerId = null;   // ID of container when resting inside/over it, or null
let thermometerBenchPos = new THREE.Vector3(-1.35, 0.15, 2.45); // v2.20.0 tidy resting spot
let thermometerBenchRotZ = 0.22;
let thermometerGroundReticle = null;        // Glowing circular ground target (Goal Daira) when thermometer is held
let thermometer3DGroup = null;
let thermometerLiquidColumn = null;
let thermometerBulbMesh = null;
let thermometerStemMesh = null;
let thermometerTipMesh = null;
let thermometerGraduationMesh = null;
let thermometerPointerCollar = null;
let thermometerTargetApparatus = null;
let currentMeasuredTempC = 21.5;       // Standard Laboratory Ambient (SATP 21.5°C / 70.7°F)
let displayTempC = 21.5;               // Smooth physical liquid thermal expansion
let thermometerUnitMode = "C";         // "C" (°C Centigrade), "F" (°F Fahrenheit), "K" (Kelvin)
let currentSensorModule = "mod_b";     // "mod_a", "mod_b", "mod_c", "mod_d"
let manualSensorModuleLock = false; // v2.15.11

// --- pH METER STATE (v2.15, thermometer twin) ---
let isPhMeterToolActive = false;
let isPhMeterHeld = false;
let phMeterMountedContainerId = null;
let phMeterBenchPos = new THREE.Vector3(0, 0.08, 2.2);
let phMeterBenchRotZ = 0.12;
let phMeter3DGroup = null;
let phMeterSensorMesh = null;
let phMeterScreenMesh = null;
let phScreenCanvas = null;      // v2.15.1 — live pH digits on the head screen
let phScreenTexture = null;
let phScreenLastText = "";
let phMeterTargetApparatus = null;
let currentMeasuredPh = null;
let phStableLastPh = null; let phStableSinceMs = 0; // v2.15.11
let phProbeDamaged = false; // v2.16.1 — pH glass bulb cracked below −5 °C (real: DO NOT FREEZE, storage 0…50 °C)

// --- SPATULA & SOLID STATE (v2.17.0) ---
let isSpatulaToolActive = false;
let isSpatulaHeld = false;
let spatulaFirstUseToastShown = false;
let spatulaBenchPos = new THREE.Vector3(2.6, 0.06, 2.2);
let spatulaBenchRotZ = 0.02; // v2.19.1 flat on bench (model built flat along X)
let selectedSolidId = "nacl";        // Solid select stock source
let spatulaDoseG = 5;                // exact scoop/drop dose in grams (0.1–100)
let spatulaLoad = { solidId: null, grams: 0 }; // what the spoon carries now
let spatula3DGroup = null;
let spatulaGrainMesh = null;         // grain mound on the spoon
let spatulaIceGroup = null;          // ice cubes on the spoon
let spatulaTargetApparatus = null;

// --- LITMUS PAPER STATE (v2.21.0) ---
let isLitmusToolActive = false;
let litmusBenchPos = new THREE.Vector3(1.35, 0.06, 2.45);
let litmus3DGroup = null;
let litmusStripMesh = null;      // the fresh strip in hand / resting
let litmusStripKind = "blue";    // "red" | "blue" fresh strip chosen
let litmusLastResult = null;     // {kind, before, after, verdict, vesselId, ph}
let isLitmusHeld = false;        // v2.21.1 fresh strip in hand, follows pointer
let litmusTargetApparatus = null; // vessel hovered while strip in hand
let litmusStripUsed = false;     // dipped strip keeps its result colour resting
let litmusDippedVesselId = null; // used strip resting in this vessel
let litmusStripBenchPos = null;  // used strip resting on bench (Vector3)
const activeSolidStreams = [];       // falling grain-stream visuals

// --- v2.20.0 EQUIPMENT PERSISTENCE (Abuzer: "ek uthata hoon to doosra
// remove ho jata hai") ---
// Root cause: one-tool-in-hand switching called toggleX(false), which set
// group.visible=false — the previous tool DESPAWNED instead of resting.
// Now "placed" (exists in the lab, visible) is separate from "active"
// (the one tool in hand). Switching/Escape/card-off PARKS the tool resting
// on the bench (or stays dipped/mounted in its vessel); only Backspace
// (return to storage) removes a tool. Clicking a resting tool picks it up.
const toolPlaced = { dropper: false, spatula: false, thermometer: false, phmeter: false, gassyringe: false, litmus: false };

function savePlacedTools() {
  try {
    localStorage.setItem("lab_tools_placed_v1", JSON.stringify({
      placed: toolPlaced,
      bench: {
        dropper: [pipetteBenchPos.x, pipetteBenchPos.z],
        spatula: [spatulaBenchPos.x, spatulaBenchPos.z],
        thermometer: [thermometerBenchPos.x, thermometerBenchPos.z],
        phmeter: [phMeterBenchPos.x, phMeterBenchPos.z],
        gassyringe: [gasSyringeBenchPos.x, gasSyringeBenchPos.z],
        litmus: [litmusBenchPos.x, litmusBenchPos.z],
      },
      mounted: {
        dropper: pipetteMountedContainerId, thermometer: thermometerMountedContainerId,
        phmeter: phMeterMountedContainerId, gassyringe: gasSyringeMountedContainerId,
      },
      litmusStrip: { kind: litmusStripKind, used: litmusStripUsed, dippedId: litmusDippedVesselId,
        after: litmusLastResult?.after ?? null,
        bench: litmusStripBenchPos ? [litmusStripBenchPos.x, litmusStripBenchPos.z] : null }, // v2.21.1
    }));
  } catch {}
}

// Park a tool resting: mounted/dipped tools STAY in their vessel, others
// rest at their bench spot. Never hides a placed tool.
function parkToolResting(name) {
  if (name === "dropper") {
    isPipetteHeld = false;
    if (!pipetteMountedContainerId && pipette3DGroup) {
      pipette3DGroup.position.copy(pipetteBenchPos);
      pipette3DGroup.rotation.z = pipetteBenchRotZ;
    }
    if (pipette3DGroup) pipette3DGroup.visible = toolPlaced.dropper;
  } else if (name === "spatula") {
    isSpatulaHeld = false;
    if (spatula3DGroup) {
      spatula3DGroup.position.copy(spatulaBenchPos);
      spatula3DGroup.rotation.z = spatulaBenchRotZ;
      spatula3DGroup.visible = toolPlaced.spatula;
    }
  } else if (name === "thermometer") {
    isThermometerHeld = false;
    if (thermometerGroundReticle) thermometerGroundReticle.visible = false;
    if (!thermometerMountedContainerId && thermometer3DGroup) {
      thermometer3DGroup.position.copy(thermometerBenchPos);
      thermometer3DGroup.rotation.z = thermometerBenchRotZ;
    }
    if (thermometer3DGroup) thermometer3DGroup.visible = toolPlaced.thermometer;
  } else if (name === "phmeter") {
    isPhMeterHeld = false;
    if (!phMeterMountedContainerId && phMeter3DGroup) {
      phMeter3DGroup.position.copy(phMeterBenchPos);
      phMeter3DGroup.rotation.z = phMeterBenchRotZ;
    }
    if (phMeter3DGroup) phMeter3DGroup.visible = toolPlaced.phmeter;
  } else if (name === "gassyringe") {
    isGasSyringeHeld = false;
    if (!gasSyringeMountedContainerId && gasSyringe3DGroup) {
      gasSyringe3DGroup.position.copy(gasSyringeBenchPos);
      gasSyringe3DGroup.rotation.z = gasSyringeBenchRotZ;
    }
    if (gasSyringe3DGroup) gasSyringe3DGroup.visible = toolPlaced.gassyringe;
  } else if (name === "litmus") {
    isLitmusHeld = false; // v2.21.1 park: tray + strip stay, never despawn
    litmusTargetApparatus = null;
    if (litmus3DGroup) {
      litmus3DGroup.position.copy(litmusBenchPos);
      litmus3DGroup.visible = toolPlaced.litmus;
    }
    if (litmusStripMesh) {
      litmusStripMesh.visible = toolPlaced.litmus;
      if (!litmusStripUsed) returnLitmusStripToTray();
      else if (litmusDippedVesselId) poseLitmusStripInVessel(activeApparatusMap.get(litmusDippedVesselId));
      else if (litmusStripBenchPos) poseLitmusStripOnBench(litmusStripBenchPos);
    }
  }
  savePlacedTools();
}

// Explicit removal (Backspace = return to storage) — the ONLY way a tool
// leaves the lab.
function removeToolFromLab(name) {
  toolPlaced[name] = false;
  parkToolResting(name); // visible=false now that placed=false
  savePlacedTools();
}

// Restore placed tools after boot vessels exist: resting on bench or still
// dipped/mounted in their vessel. None is active/in-hand after reload.
function restorePlacedTools() {
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem("lab_tools_placed_v1") || "null"); } catch {}
  if (!saved?.placed) return;
  const benchOf = { dropper: pipetteBenchPos, spatula: spatulaBenchPos, thermometer: thermometerBenchPos, phmeter: phMeterBenchPos, gassyringe: gasSyringeBenchPos, litmus: litmusBenchPos };
  for (const name of Object.keys(toolPlaced)) {
    if (!saved.placed[name]) continue;
    toolPlaced[name] = true;
    const b = saved.bench?.[name];
    if (Array.isArray(b) && b.length === 2 && b.every(Number.isFinite)) { benchOf[name].x = b[0]; benchOf[name].z = b[1]; }
  }
  const mountOf = (name, setId) => {
    const id = saved.mounted?.[name];
    const item = id ? activeApparatusMap.get(id) : null;
    if (item && !item.deleted) setId(id);
  };
  mountOf("dropper", id => { pipetteMountedContainerId = id; });
  mountOf("thermometer", id => { thermometerMountedContainerId = id; });
  mountOf("phmeter", id => { phMeterMountedContainerId = id; });
  mountOf("gassyringe", id => { gasSyringeMountedContainerId = id; });
  const ls = saved.litmusStrip; // v2.21.1 used strip restores with colour
  if (ls && toolPlaced.litmus) {
    litmusStripKind = ls.kind === "red" ? "red" : "blue";
    litmusStripUsed = !!ls.used;
    litmusDippedVesselId = ls.dippedId && activeApparatusMap.has(ls.dippedId) ? ls.dippedId : null;
    if (Array.isArray(ls.bench) && ls.bench.every(Number.isFinite))
      litmusStripBenchPos = new THREE.Vector3(ls.bench[0], 0.03, ls.bench[1]);
    if (litmusStripUsed && (ls.after === "red" || ls.after === "blue"))
      litmusLastResult = { kind: litmusStripKind, before: litmusStripKind, after: ls.after, changed: ls.after !== litmusStripKind, vesselId: litmusDippedVesselId, text: `Used ${litmusStripKind} strip (${ls.after}) resting — P se fresh strip lo.` };
    if (litmusStripMesh && litmusStripUsed && litmusLastResult)
      litmusStripMesh.material.color.setHex(LITMUS_COLORS[litmusLastResult.after]);
  }
  for (const name of Object.keys(toolPlaced)) if (toolPlaced[name]) parkToolResting(name);
  // Mounted poses snap to vessel (parkToolResting keeps mounted as-is).
  const snap = (id, group, yFn, rotZ) => {
    const item = id ? activeApparatusMap.get(id) : null;
    if (item && group) { group.position.set(item.position.x, yFn(item), item.position.z); group.rotation.z = rotZ; group.visible = true; }
  };
  snap(pipetteMountedContainerId, pipette3DGroup, getMountedPipetteY, 0);
  snap(thermometerMountedContainerId, thermometer3DGroup, getMountedThermometerY, 0.12);
  snap(phMeterMountedContainerId, phMeter3DGroup, getMountedThermometerY, 0.12);
  snap(gasSyringeMountedContainerId, gasSyringe3DGroup, getMountedSyringeY, 0);
  updatePhHud();
  updateThermometerHud();
}

// --- v2.20.1 BENCH APPARATUS PERSISTENCE ---
// Live-test defect: hand tools restored after refresh, but balance /
// burner / stirrer / freezer / gas chamber / extra vessels did not —
// bench reset to the 2 boot vessels. Now the whole bench (type,
// capacity, position, contents, station settings, mounted vessel
// relationships, same ids so dipped tools re-attach) persists in
// localStorage. Boot defaults only when no valid save exists.
let benchRestoreInProgress = false;
const BENCH_SAVE_KEY = "lab_bench_apparatus_v1";
const BENCH_TYPES = ["beaker","flask","roundflask","testtube","gaschamber","burner","scale","stirrer","freezer","funnel","dish"]; // v2.21.0

function bumpSeqForId(type, id) {
  const n = parseInt(String(id).replace(/\D/g, ""), 10);
  if (!Number.isFinite(n)) return;
  const next = n + 1;
  if (type === "flask") flaskSeq = Math.max(flaskSeq, next);
  else if (type === "roundflask") roundflaskSeq = Math.max(roundflaskSeq, next);
  else if (type === "testtube") testtubeSeq = Math.max(testtubeSeq, next);
  else if (type === "gaschamber") gaschamberSeq = Math.max(gaschamberSeq, next);
  else if (type === "burner") burnerSeq = Math.max(burnerSeq, next);
  else if (type === "scale") scaleSeq = Math.max(scaleSeq, next);
  else if (type === "stirrer") stirrerSeq = Math.max(stirrerSeq, next);
  else if (type === "freezer") freezerSeq = Math.max(freezerSeq, next);
  else if (type === "funnel") funnelSeq = Math.max(funnelSeq, next);
  else if (type === "dish") dishSeq = Math.max(dishSeq, next);
  else beakerSeq = Math.max(beakerSeq, next);
}

const _num = (v, d = 0) => (Number.isFinite(v) ? v : d);
const _pick = (obj, keys) => { const o = {}; if (obj) for (const k of keys) if (obj[k] !== undefined) o[k] = obj[k]; return o; };

function serializeBenchApparatus() {
  return [...activeApparatusMap.values()].filter(i => !i.deleted).map(i => ({
    id: i.id, type: i.type, capacityMl: i.capacityMl,
    position: { x: _num(i.position?.x), z: _num(i.position?.z) },
    baseY: _num(i.baseY),
    mountedOnBurnerId: i.mountedOnBurnerId ?? null,
    mountedOnScaleId: i.mountedOnScaleId ?? null,
    mountedOnStirrerId: i.mountedOnStirrerId ?? null,
    mountedOnFreezerId: i.mountedOnFreezerId ?? null,
    seatedOnVesselId: i.seatedOnVesselId ?? null, // v2.22.0 funnel seat
    liquid: i.liquid ? {
      volumeMl: _num(i.liquid.volumeMl), temperatureC: _num(i.liquid.temperatureC, 21.5),
      frozenFraction: _num(i.liquid.frozenFraction), chemId: i.liquid.chemId ?? "water",
      colorHex: i.liquid.color?.getHex?.() ?? null,
      chemComposition: { ...(i.liquid.chemComposition || {}) },
      indicator: i.liquid.indicator ?? null,
    } : null,
    solidPiles: { ...(i.solidPiles || {}) },
    gasState: i.gasState ? _pick(i.gasState, ["specId","fillMult","hvIonizerOn","temperatureC","moles","components","coldTargetC"]) : null,
    burnerState: i.burnerState ? _pick(i.burnerState, ["lit","intensity","fuelValve","airValve","fuelSpecId"]) : null,
    scaleState: i.scaleState ? _pick(i.scaleState, ["unitId","substanceId","formula","substanceName","molarMassG","densityGml","addedMassG","tareOffsetG","hold","panSolid"]) : null,
    stirrerState: i.stirrerState ? _pick(i.stirrerState, ["on","rpm"]) : null,
    freezerState: i.freezerState ? _pick(i.freezerState, ["on","setpointC","actualC","powerPct","lidOpen","frostLevel","alarmEnabled","alarmC","displaySample","eco","locked"]) : null,
  }));
}

function saveBenchApparatus() {
  if (benchRestoreInProgress || !isSceneBooted) return;
  try { localStorage.setItem(BENCH_SAVE_KEY, JSON.stringify({ v: 1, items: serializeBenchApparatus() })); } catch {}
}

function applyRestoredApparatusState(record, saved) {
  try {
    record.mountedOnBurnerId = saved.mountedOnBurnerId ?? null;
    record.mountedOnScaleId = saved.mountedOnScaleId ?? null;
    record.mountedOnStirrerId = saved.mountedOnStirrerId ?? null;
    record.mountedOnFreezerId = saved.mountedOnFreezerId ?? null;
    record.seatedOnVesselId = saved.seatedOnVesselId ?? null; // v2.22.0
    if (record.liquid && saved.liquid) {
      record.liquid.volumeMl = Math.max(0, Math.min(record.capacityMl || 1e9, _num(saved.liquid.volumeMl)));
      record.liquid.temperatureC = _num(saved.liquid.temperatureC, 21.5);
      record.liquid.frozenFraction = Math.max(0, Math.min(1, _num(saved.liquid.frozenFraction)));
      if (saved.liquid.chemId) record.liquid.chemId = saved.liquid.chemId;
      if (Number.isFinite(saved.liquid.colorHex)) record.liquid.color = new THREE.Color(saved.liquid.colorHex);
      if (saved.liquid.chemComposition && typeof saved.liquid.chemComposition === "object") {
        record.liquid.chemComposition = normalizeChemComposition(saved.liquid.chemComposition);
      }
      record.liquid.indicator = saved.liquid.indicator ?? null;
    }
    if (saved.solidPiles && typeof saved.solidPiles === "object") {
      record.solidPiles = {};
      for (const [k, v] of Object.entries(saved.solidPiles)) if (Number.isFinite(v) && v > 0) record.solidPiles[k] = v;
    }
    const merge = (dst, src) => { if (dst && src && typeof src === "object") Object.assign(dst, src); };
    merge(record.gasState, saved.gasState);
    merge(record.burnerState, saved.burnerState);
    merge(record.scaleState, saved.scaleState);
    merge(record.stirrerState, saved.stirrerState);
    merge(record.freezerState, saved.freezerState);
    if (record.stirrerState) record.stirrerState.rpmCurrent = record.stirrerState.on ? _num(record.stirrerState.rpm) : 0;
  } catch {}
}

// Returns true when a valid saved bench was restored (even if empty —
// user cleared the bench on purpose); false = use boot defaults.
function restoreBenchApparatus() {
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(BENCH_SAVE_KEY) || "null"); } catch {}
  if (!saved || !Array.isArray(saved.items)) return false;
  const items = saved.items.filter(i => i && BENCH_TYPES.includes(i.type) &&
    i.position && Number.isFinite(i.position.x) && Number.isFinite(i.position.z));
  if (items.length !== saved.items.length && items.length === 0 && saved.items.length > 0) return false; // corrupt
  benchRestoreInProgress = true;
  try {
    const stations = items.filter(i => ["burner","scale","stirrer","freezer"].includes(i.type));
    const rest = items.filter(i => !stations.includes(i));
    for (const i of [...stations, ...rest]) {
      addApparatus(i.type, i.capacityMl || 250, {
        forceId: typeof i.id === "string" ? i.id : null,
        position: { x: i.position.x, z: i.position.z },
        exactPosition: true, baseY: _num(i.baseY), frame: false,
        liquidMl: i.liquid ? _num(i.liquid.volumeMl) : 0,
        chemId: i.liquid?.chemId ?? "water",
        temperatureC: i.liquid?.temperatureC ?? i.gasState?.temperatureC ?? 21.5,
        restored: i,
      });
    }
    // Mounted vessels: snap Y to their station exactly.
    for (const item of activeApparatusMap.values()) {
      const st = activeApparatusMap.get(item.mountedOnBurnerId || item.mountedOnScaleId || item.mountedOnStirrerId || item.mountedOnFreezerId);
      if (st) {
        item.baseY = st.burnerState?.crownWorldY ?? st.scaleState?.panWorldY ?? st.stirrerState?.plateTopY ?? st.freezerState?.plateTopY ?? item.baseY;
        item.group.position.y = item.baseY;
      } else {
        item.mountedOnBurnerId = item.mountedOnScaleId = item.mountedOnStirrerId = item.mountedOnFreezerId = null;
        if (!item.baseY) item.group.position.y = 0;
      }
      if (item.liquid) updateApparatusLiquid(item);
      syncStirBarForVessel(item);
    }
    // v2.22.0 — seated funnels snap back onto their vessel mouth exactly;
    // a missing/invalid receiver unseats to a plain bench rest (no stuck).
    for (const item of activeApparatusMap.values()) {
      if (item.type === "funnel") { // v2.24.0 residue pile + wet paper survive reload visibly
        item._residueSig = null; syncFilterResidueVisual(item);
        setFilterPaperWet(item, solidPileTotalG(item) > 0.005 ? 1 : 0);
      }
      if (item.type !== "funnel" || !item.seatedOnVesselId) continue;
      const vessel = activeApparatusMap.get(item.seatedOnVesselId);
      if (vessel && isFunnelSeatVessel(vessel) && !getFunnelSeatedOn(vessel.id, item.id)) {
        applyFunnelSeatPose(item, vessel);
      } else {
        unseatFunnelToBench(item, item.position.x, item.position.z);
      }
    }
  } finally { benchRestoreInProgress = false; }
  return true;
}

const MODULE_SPECS = {
  mod_a: {
    id: "mod_a",
    tag: "MOD A: CRYO",
    name: "Module A: Cryogenic Range (-200°C to 0°C)",
    range: [-200, 0],
    sensor: "Rhodium-Iron Resistance Thermometer (RIRT) / Cryo Pt1000",
    sheath: "Stainless Steel 316L Vacuum-Jacketed Sheath",
    conditioning: "24-bit ADC ADS124S08 · 4-Wire Kelvin AC Bridge",
    metallurgy: "Austenitic Stainless Steel 316L (18% Cr, 12% Ni, 2.5% Mo)",
    pill: "Mod A: Cryo Pt1000 · SS 316L",
    accuracy: "ITS-90 Traceable ±0.05 K",
    colorHex: 0xcbd5e1,
    metalness: 0.85,
    roughness: 0.28,
  },
  mod_b: {
    id: "mod_b",
    tag: "MOD B: STD",
    name: "Module B: Standard Lab & Metallurgy Range (0°C to 1000°C)",
    range: [0, 1000],
    sensor: "High-Precision Platinum RTD (Pt1000 Class 1/3B 4-Wire)",
    sheath: "Inconel 600 / Hastelloy C-276 Corrosion-Resistant Thermowell",
    conditioning: "ADS124S08 24-bit Delta-Sigma · Precision Current Excitation",
    metallurgy: "Inconel 600 (72% Ni, 16% Cr, 8% Fe) / Hastelloy C-276",
    pill: "Mod B: Pt1000 · Inconel 600",
    accuracy: "Pt1000 Class 1/3B · ±0.5 °C at 500 °C",
    colorHex: 0x94a3b8,
    metalness: 0.75,
    roughness: 0.35,
  },
  mod_c: {
    id: "mod_c",
    tag: "MOD C: NOBLE",
    name: "Module C: High-Temp Noble Metals (1000°C to 1800°C)",
    range: [1000, 1800],
    sensor: "Type B Noble Metal Thermocouple (Pt-30%Rh / Pt-6%Rh)",
    sheath: "High-Purity Recrystallized Alumina (Al₂O₃ 99.8%) Ceramic Sheath",
    conditioning: "Cold-Junction Compensation MAX31723 · Sub-microvolt Low-Noise Amp",
    metallurgy: "Alumina Ceramic (Al₂O₃) + Platinum-Rhodium Thermocouple",
    pill: "Mod C: Type B Pt-Rh · Alumina",
    accuracy: "NIST / ITS-90 Traceable ±0.5 °C",
    colorHex: 0xf8fafc,
    metalness: 0.05,
    roughness: 0.6,
  },
  mod_d: {
    id: "mod_d",
    tag: "MOD D: ULTRA",
    name: "Module D: Ultra-High Refractory (1800°C to 2315°C + pyrometer)",
    range: [1800, 2315],
    sensor: "Tungsten-Rhenium (Type C W-5%Re/W-26%Re) & Optical Pyrometer",
    sheath: "Tungsten / Molybdenum Refractory Sheath & Quartz Window",
    conditioning: "Dual-Wavelength Optical Ratio Pyrometry & CJC Linearized Amp",
    metallurgy: "Pure Tungsten (W 3422°C MP) / Molybdenum (Mo 2623°C MP)",
    pill: "Mod D: W-Re / Spectropyrometer",
    accuracy: "W-Re ±1% · pyrometer ±10 °C",
    colorHex: 0x475569,
    metalness: 0.95,
    roughness: 0.22,
  }
};

// Turntable Apparatus In-Place Rotation State (Key 'R')
let isRKeyDown = false;
let isShiftKeyDown = false;
let isMouseRotatingId = null;
let currentRotVelocity = 0;
let lastRotatedTargetId = null;
let lastSelectedApparatusId = null; // last vessel clicked/selected — R re-selects it after a deselect (v2.6.2)
let rotateTurnQueue = 0; // radians queued by rotate-button clicks, eased through in the render loop
let rotateTurnTargetId = null;
let lastRotShadowMs = 0; // throttles shadow-map refreshes while rotating

// Rotation feedback (v2.6.2): the vessel's label always faces the camera and
// the chamber body is nearly symmetric, so a turn was invisible in live
// tests. Every queued turn now announces itself — the step is exactly what
// was queued, so the toast stays honest even while R is held and the vessel
// keeps turning past it.
// v2.15.6 — R rotates ALL equipment. A vessel mounted on a stirrer,
// burner or balance turns with its base (orbit + own spin), exactly like
// turning the real instrument on the bench.
function rotateApparatusBy(item, stepRad) {
  if (!item?.group || !stepRad) return;
  item.group.rotation.y += stepRad;
  if (item.type === "stirrer" || item.type === "burner" || item.type === "scale" || item.type === "freezer") {
    for (const other of activeApparatusMap.values()) {
      if (!other || other.deleted || other === item) continue;
      const mountedHere = other.mountedOnStirrerId === item.id
        || other.mountedOnBurnerId === item.id
        || other.mountedOnScaleId === item.id
        || other.mountedOnFreezerId === item.id;
      if (!mountedHere || !other.group) continue;
      const cx = item.group.position.x, cz = item.group.position.z;
      const dx = other.group.position.x - cx;
      const dz = other.group.position.z - cz;
      const cos = Math.cos(stepRad), sin = Math.sin(stepRad);
      other.group.position.x = cx + dx * cos + dz * sin;
      other.group.position.z = cz - dx * sin + dz * cos;
      if (other.position) { other.position.x = other.group.position.x; other.position.z = other.group.position.z; }
      other.group.rotation.y += stepRad;
    }
  }
}

function toastRotationTurn(item, stepRad) {
  if (!item || !item.group) return;
  // Name the vessel properly ("250 mL Gas Chamber (N₂)"), not just its
  // capacity — with three 250 mL vessels on the bench, "250 mL rotated"
  // never said which one turned (v2.6.3).
  const deg = Math.round(THREE.MathUtils.radToDeg(stepRad));
  showToast(`${getApparatusDisplayName(item)} rotated ${deg > 0 ? "+" : ""}${deg}°`);
}

function formatVolume(val, includeDropDetail = true) {
  const raw = Number(val);
  if (!Number.isFinite(raw) || raw <= 1e-4) return "0 mL";
  const num = roundVolumeMl(raw);
  if (num <= 0) return "0 mL";
  if (num === 0.05) return includeDropDetail ? "0.05 mL (1 Drop)" : "0.05 mL";
  if (num === 0.1) return includeDropDetail ? "0.1 mL (2 Drops)" : "0.1 mL";
  if (num === 0.15) return includeDropDetail ? "0.15 mL (3 Drops)" : "0.15 mL";
  if (num === 0.2) return includeDropDetail ? "0.2 mL (4 Drops)" : "0.2 mL";
  if (num === 0.25) return includeDropDetail ? "0.25 mL (5 Drops)" : "0.25 mL";
  if (num === 0.5) return includeDropDetail ? "0.5 mL (10 Drops)" : "0.5 mL";
  if (num >= 1000 && num % 1000 === 0) return `${num / 1000} L`;
  if (num % 1 === 0) return `${num.toLocaleString("en-US")} mL`;
  return `${Number(num.toFixed(4))} mL`;
}

const THERMO_BULB_HEIGHT = 0.36;
const THERMO_COL_HEIGHT = 1.88;

function getApparatusDisplayName(item) {
  if (!item || !item.preset) return "Apparatus";
  if (item.type === "burner") return `${item.preset.label} Electric Burner`;
  if (item.type === "stirrer") return `${item.preset.label} Magnetic Stirrer`;
  if (item.type === "freezer") return `${item.preset.label} Lab Freezer`;
  if (item.type === "scale") return `${item.preset.label} Digital Balance`;
  if (item.type === "gaschamber") {
    // v2.14.5 — an empty chamber is named honestly instead of "(—)".
    if ((item.gasState?.components?.length ?? 0) === 0) return `${item.preset.label} Gas Chamber (Empty)`;
    const mix = getGasMixtureTelemetry(item);
    const label = mix ? mix.summary : getGasChamberSpecById(item.gasState?.specId).symbol;
    return `${item.preset.label} Gas Chamber (${label})`;
  }
  if (item.type === "funnel") return `${item.preset.label} Filter Funnel`;
  if (item.type === "dish") return `${item.preset.label} Evaporating Dish`;
  const kind = item.type === "flask"
    ? "Flask"
    : (item.type === "roundflask"
      ? "Round Flask"
      : (item.type === "testtube" ? "Test Tube" : "Beaker"));
  return `${item.preset.label} ${kind}`;
}

function getPreset(type, capacity) {
  const lists = { flask: FLASK_PRESETS, roundflask: ROUNDFLASK_PRESETS, testtube: TESTTUBE_PRESETS,
    gaschamber: GASCHAMBER_PRESETS, scale: SCALE_PRESETS, stirrer: STIRRER_PRESETS,
    burner: BURNER_PRESETS, freezer: FREEZER_PRESETS, funnel: FUNNEL_PRESETS, dish: DISH_PRESETS };
  const list = lists[type] || BEAKER_PRESETS;
  return list.find(p => p.capacityMl === Number(capacity)) || list[0];
}

function getApparatusWorldRadius(preset) {
  const r = (preset.diameterMm / 2) * SCALE_FACTOR;
  if (preset.type === "testtube") {
    return Math.max(r * 1.65, r + 0.085);
  }
  if (preset.type === "gaschamber") {
    return r * 1.18;
  }
  return r * 1.12;
}

function checkClearance(candidatePos, candidateRadius, items, padding = CLEARANCE_PAD) {
  return items.every(item => {
    if (item.deleted || !item.position) return true;
    const dx = candidatePos.x - item.position.x;
    const dz = candidatePos.z - item.position.z;
    const minDist = candidateRadius + item.radiusWorld + padding;
    return dx * dx + dz * dz >= minDist * minDist;
  });
}

function findOpenSpot(items, radius, padding = CLEARANCE_PAD, maxSteps = 1200) {
  const rEff = Math.max(0.08, Number(radius) || 0.08);
  const spiralStep = Math.max(padding * 0.9, rEff * 1.5 + padding * 0.4);
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));

  for (let t = 0; t < maxSteps; t++) {
    const dist = spiralStep * Math.sqrt(t);
    const theta = t * goldenAngle;
    const pos = { x: Math.cos(theta) * dist, z: Math.sin(theta) * dist };
    if (checkClearance(pos, rEff, items, padding)) {
      return pos;
    }
  }

  const maxR = items.reduce((max, it) => {
    if (it.deleted || !it.position) return max;
    const d = Math.hypot(it.position.x, it.position.z) + it.radiusWorld;
    return Math.max(max, d);
  }, 0);
  return { x: maxR + rEff + padding + 1, z: 0 };
}

function solveSlidingCollision(startPos, targetPos, radius, obstacles, padding = 0.06) {
  const dx = targetPos.x - startPos.x;
  const dz = targetPos.z - startPos.z;
  const distSq = dx * dx + dz * dz;
  if (distSq < 1e-12) return { x: startPos.x, z: startPos.z, collidingObstacle: null };

  let alpha = 1;
  const rEff = Math.max(0.04, Number(radius) || 0.04);
  let collidedWith = null;

  const isSpotFree = (cx, cz) => {
    for (const obs of obstacles) {
      if (obs.deleted || !obs.position) continue;
      const dynPad = Math.min(0.08, Math.max(0.02, rEff * 0.25));
      const minD = rEff + obs.radiusWorld + dynPad;
      const vx = cx - obs.position.x;
      const vz = cz - obs.position.z;
      if (vx * vx + vz * vz < (minD - 0.004) * (minD - 0.004)) return false;
    }
    return true;
  };

  for (const obs of obstacles) {
    if (obs.deleted || !obs.position) continue;
    const dynPad = Math.min(0.08, Math.max(0.02, rEff * 0.25));
    const combinedR = rEff + obs.radiusWorld + dynPad;
    const ox = startPos.x - obs.position.x;
    const oz = startPos.z - obs.position.z;
    const currentDistSq = ox * ox + oz * oz;

    if (currentDistSq < combinedR * combinedR) {
      const dot = dx * ox + dz * oz;
      if (dot <= 0) {
        collidedWith = obs;
        alpha = 0;
        break;
      }
      continue;
    }

    const b = 2 * (ox * dx + oz * dz);
    const c = currentDistSq - combinedR * combinedR;
    const disc = b * b - 4 * distSq * c;
    if (disc < 0) continue;

    const sqrtDisc = Math.sqrt(disc);
    const tHit = (-b - sqrtDisc) / (2 * distSq);
    if ((-b + sqrtDisc) / (2 * distSq) < 0 || tHit > 1) continue;

    const buffer = 0.008 / Math.sqrt(distSq);
    if (tHit >= 0 && tHit - buffer < alpha) {
      alpha = Math.max(0, tHit - buffer);
      collidedWith = obs;
    }
  }

  let outX = startPos.x + dx * alpha;
  let outZ = startPos.z + dz * alpha;

  // Smooth tangential slide around cylindrical obstacles so vessels never stick when grazed
  if (collidedWith && alpha < 0.99) {
    const nx = outX - collidedWith.position.x;
    const nz = outZ - collidedWith.position.z;
    const nLen = Math.hypot(nx, nz);
    if (nLen > 1e-5) {
      const rx = nx / nLen;
      const rz = nz / nLen;
      const remDx = dx * (1 - alpha);
      const remDz = dz * (1 - alpha);
      const radialComp = remDx * rx + remDz * rz;
      const slideDx = remDx - radialComp * rx;
      const slideDz = remDz - radialComp * rz;
      if (slideDx * slideDx + slideDz * slideDz > 1e-8) {
        const candX = outX + slideDx;
        const candZ = outZ + slideDz;
        if (isSpotFree(candX, candZ)) {
          outX = candX;
          outZ = candZ;
        }
      }
    }
  }

  return {
    x: outX,
    z: outZ,
    collidingObstacle: alpha < 0.99 ? collidedWith : null
  };
}

// --- PROCEDURAL 3D MESH GENERATION ---
const modelAssetCache = new Map();
const graduationTextureCache = new Map();

/**
 * 4K Ultra-Sharp Cinematic Graduation Texture Generator
 * Full 1024x2048 supersampled canvas, sRGB color space, 16x anisotropic filtering.
 * High-contrast laboratory aesthetic: Gold #FFD166 / #FFF2C9 major volume ticks & numbers,
 * Porcelain White #F1FAF7 minor subdivisions, Mint #9FE7D1 specification labels.
 */
function createBeakerGraduationTexture(preset, renderer) {
  const cacheKey = `beaker_grad_${preset.capacityMl}`;
  if (graduationTextureCache.has(cacheKey)) {
    return graduationTextureCache.get(cacheKey);
  }

  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 2048;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.textBaseline = "middle";
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.shadowColor = "rgba(3, 11, 10, 0.98)";
  ctx.shadowBlur = 3; // v2.15.6 — was 14 (blurred printed lines)
  ctx.shadowOffsetX = 2;
  ctx.shadowOffsetY = 2;

  const cap = preset.capacityMl;
  const logFactor = Math.max(0, Math.min(1, Math.log2(cap / 10) / 10));
  const fontSize = Math.round((68 - logFactor * 17) * 2);

  // 10 Graduation lines (10% to 100% capacity)
  for (let e = 1; e <= 10; e++) {
    const yPos = 102.4 + (10 - e) * 184.32; // v2.15.11 mark e at liquid surface f=e/10
    const isMajor = e % 2 === 0 || e === 10;
    const lineEnd = isMajor ? 876 : 720;
    const lineStart = 444;

    // v2.15.6 — marks clearly visible: dark outline underlay + bright core
    // (white/blue alone washed out on light liquid), plus a truthful minor
    // tick halfway to the next mark (5% steps between the 10% marks).
    ctx.beginPath();
    ctx.moveTo(lineStart, yPos);
    ctx.lineTo(lineEnd, yPos);
    ctx.strokeStyle = "rgba(2, 8, 16, 0.95)";
    ctx.lineWidth = isMajor ? 30 : 20;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(lineStart, yPos);
    ctx.lineTo(lineEnd, yPos);
    ctx.strokeStyle = isMajor ? "#38BDF8" : "#FFFFFF";
    ctx.lineWidth = isMajor ? 18 : 11;
    ctx.stroke();
    if (e < 10) {
      const yMinor = yPos - 92.16;
      ctx.beginPath();
      ctx.moveTo(lineStart + 90, yMinor);
      ctx.lineTo(lineStart + 300, yMinor);
      ctx.strokeStyle = "rgba(2, 8, 16, 0.95)";
      ctx.lineWidth = 16;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(lineStart + 90, yMinor);
      ctx.lineTo(lineStart + 300, yMinor);
      ctx.strokeStyle = "#FFFFFF";
      ctx.lineWidth = 8;
      ctx.stroke();
    }

    if (isMajor) {
      const rawVal = (cap * e) / 10;
      let textVal;
      if (rawVal >= 1000 && rawVal % 1000 === 0) {
        textVal = `${rawVal / 1000}L`;
      } else if (cap <= 0.5) {
        textVal = rawVal.toFixed(2);
      } else if (cap <= 2) {
        textVal = rawVal % 1 === 0 ? rawVal.toFixed(0) : rawVal.toFixed(1);
      } else if (rawVal % 1 === 0) {
        textVal = String(rawVal);
      } else {
        textVal = rawVal.toFixed(1);
      }

      ctx.textAlign = "right";
      ctx.font = `800 ${fontSize}px Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`;
      ctx.lineWidth = 16;
      ctx.strokeStyle = "rgba(2, 8, 16, 0.98)";
      ctx.strokeText(textVal, 404, yPos);
      ctx.fillStyle = "#FFFFFF";
      ctx.fillText(textVal, 404, yPos);
    }
  }

  // Label at bottom: e.g. "250 ML" in luminous Solar Amber + subtle footer spec (keeps upper rim clear for collar display)
  ctx.textAlign = "right";
  ctx.font = '800 78px Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.lineWidth = 16;
  ctx.strokeStyle = "rgba(2, 8, 16, 0.98)";
  ctx.strokeText(preset.label.toUpperCase(), 876, 1915);
  ctx.fillStyle = "#FBBF24";
  ctx.fillText(preset.label.toUpperCase(), 876, 1915);
  ctx.shadowBlur = 0;

  ctx.textAlign = "left";
  ctx.font = '800 44px Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillStyle = "#38BDF8";
  ctx.fillText("VOLTA LAB", 140, 1898);

  ctx.font = '600 30px ui-monospace, Consolas, monospace';
  ctx.fillStyle = "rgba(226, 232, 240, 0.90)";
  ctx.fillText("BORO 3.3", 140, 1944);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  if (renderer && renderer.capabilities) {
    texture.anisotropy = Math.min(16, renderer.capabilities.getMaxAnisotropy());
  }
  texture.needsUpdate = true;

  graduationTextureCache.set(cacheKey, texture);
  return texture;
}

function createFlaskGraduationTexture(preset, renderer) {
  const cacheKey = `flask_grad_${preset.capacityMl}`;
  if (graduationTextureCache.has(cacheKey)) {
    return graduationTextureCache.get(cacheKey);
  }

  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 2048;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.textBaseline = "middle";
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.shadowColor = "rgba(3, 11, 10, 0.98)";
  ctx.shadowBlur = 3; // v2.15.6 — was 14 (blurred printed lines)
  ctx.shadowOffsetX = 2;
  ctx.shadowOffsetY = 2;

  const cap = preset.capacityMl;
  const logFactor = Math.max(0, Math.min(1, Math.log2(cap / 10) / 10));
  const fontSize = Math.round((66 - logFactor * 16) * 2);

  // 10 Graduation lines for Conical Flask
  for (let e = 1; e <= 10; e++) {
    const yPos = 102.4 + (10 - e) * 184.32; // v2.15.11 mark e at liquid surface f=e/10
    const isMajor = e % 2 === 0 || e === 10;
    const lineEnd = isMajor ? 876 : 720;
    const lineStart = 444;

    // v2.15.6 — marks clearly visible: dark outline underlay + bright core
    // (white/blue alone washed out on light liquid), plus a truthful minor
    // tick halfway to the next mark (5% steps between the 10% marks).
    ctx.beginPath();
    ctx.moveTo(lineStart, yPos);
    ctx.lineTo(lineEnd, yPos);
    ctx.strokeStyle = "rgba(2, 8, 16, 0.95)";
    ctx.lineWidth = isMajor ? 30 : 20;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(lineStart, yPos);
    ctx.lineTo(lineEnd, yPos);
    ctx.strokeStyle = isMajor ? "#38BDF8" : "#FFFFFF";
    ctx.lineWidth = isMajor ? 18 : 11;
    ctx.stroke();
    if (e < 10) {
      const yMinor = yPos - 92.16;
      ctx.beginPath();
      ctx.moveTo(lineStart + 90, yMinor);
      ctx.lineTo(lineStart + 300, yMinor);
      ctx.strokeStyle = "rgba(2, 8, 16, 0.95)";
      ctx.lineWidth = 16;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(lineStart + 90, yMinor);
      ctx.lineTo(lineStart + 300, yMinor);
      ctx.strokeStyle = "#FFFFFF";
      ctx.lineWidth = 8;
      ctx.stroke();
    }

    if (isMajor) {
      const rawVal = (cap * e) / 10;
      let textVal;
      if (rawVal >= 1000 && rawVal % 1000 === 0) {
        textVal = `${rawVal / 1000}L`;
      } else if (cap <= 0.5) {
        textVal = rawVal.toFixed(2);
      } else if (cap <= 2) {
        textVal = rawVal % 1 === 0 ? rawVal.toFixed(0) : rawVal.toFixed(1);
      } else if (rawVal % 1 === 0) {
        textVal = String(rawVal);
      } else {
        textVal = rawVal.toFixed(1);
      }

      ctx.textAlign = "right";
      ctx.font = `800 ${fontSize}px Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`;
      ctx.lineWidth = 16;
      ctx.strokeStyle = "rgba(2, 8, 16, 0.98)";
      ctx.strokeText(textVal, 404, yPos);
      ctx.fillStyle = "#FFFFFF";
      ctx.fillText(textVal, 404, yPos);
    }
  }

  // Label at bottom: e.g. "250 ML" in luminous Solar Amber
  ctx.textAlign = "right";
  ctx.font = '800 78px Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.lineWidth = 16;
  ctx.strokeStyle = "rgba(2, 8, 16, 0.98)";
  ctx.strokeText(preset.label.toUpperCase(), 876, 1920);
  ctx.fillStyle = "#FBBF24";
  ctx.fillText(preset.label.toUpperCase(), 876, 1920);
  ctx.shadowBlur = 0;

  // Laboratory specification brand at top
  ctx.textAlign = "right";
  ctx.font = '800 50px Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillStyle = "#38BDF8";
  ctx.fillText("VOLTA LAB", 876, 120);

  ctx.font = '600 34px ui-monospace, Consolas, monospace';
  ctx.fillStyle = "rgba(255, 255, 255, 0.92)";
  ctx.fillText("ISO 1773 · FLASK", 876, 168);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  if (renderer && renderer.capabilities) {
    texture.anisotropy = Math.min(16, renderer.capabilities.getMaxAnisotropy());
  }
  texture.needsUpdate = true;

  graduationTextureCache.set(cacheKey, texture);
  return texture;
}

/**
 * 3D Calibrated Pipette / Dropper Stem Graduation Texture Generator
 * Physical markings: major ticks, minor subdivs, bold numerical volume in mL, laboratory standard
 * 1024x2048 Ultra-HD high contrast layout for 4K crisp visibility without zooming
 */
function createPipetteGraduationTexture(maxCapacityMl = 5.0, renderer = null) {
  const cap = Number(maxCapacityMl) || 5.0;
  const cacheKey = `pipette_grad_${cap}`;
  if (graduationTextureCache.has(cacheKey)) {
    return graduationTextureCache.get(cacheKey);
  }

  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 2048;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.textBaseline = "middle";
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.shadowColor = "rgba(1, 8, 7, 0.98)";
  ctx.shadowBlur = 16;
  ctx.shadowOffsetX = 3;
  ctx.shadowOffsetY = 3;

  // Header Brand & Specs in Golden Amber & Mint
  ctx.textAlign = "center";
  ctx.font = '850 50px Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.lineWidth = 14;
  ctx.strokeStyle = "rgba(1, 8, 7, 0.98)";
  ctx.strokeText("VOLTA LAB", 512, 110);
  ctx.fillStyle = "#FFD166"; // Gold
  ctx.fillText("VOLTA LAB", 512, 110);

  ctx.font = '700 32px ui-monospace, Consolas, monospace';
  ctx.fillStyle = "#9FE7D1"; // Mint
  ctx.fillText(cap <= 1.0 ? "BORO 3.3 · 1 DROP ≈ 0.05 mL" : "BOROSILICATE 3.3 · DIN ISO 7712", 512, 170);

  // Active Graduation lines & numbers
  const yTop = 300;      // 100% capacity position
  const yBottom = 1780;  // 0% capacity position
  const numSteps = cap <= 1.0 ? 5 : (cap <= 5 ? 5 : 5);

  for (let s = 1; s <= numSteps; s++) {
    const ratio = s / numSteps;
    const yPos = yBottom - ratio * (yBottom - yTop);
    const val = (cap * s) / numSteps;

    // Major horizontal tick (thick high-contrast gold bar)
    ctx.beginPath();
    ctx.moveTo(320, yPos);
    ctx.lineTo(680, yPos);
    ctx.strokeStyle = "#FFD166";
    ctx.lineWidth = 20;
    ctx.stroke();

    // Value text in mL (Large bold font with dark stroke for maximum readability)
    let textVal;
    if (val >= 1000 && val % 1000 === 0) {
      textVal = `${val / 1000}L`;
    } else if (cap <= 1.0) {
      textVal = `${val.toFixed(1)} mL`;
    } else if (val >= 10) {
      textVal = `${Math.round(val)} mL`;
    } else {
      textVal = `${val % 1 === 0 ? val.toFixed(0) : val.toFixed(1)} mL`;
    }

    ctx.textAlign = "left";
    ctx.font = '850 74px Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.lineWidth = 16;
    ctx.strokeStyle = "rgba(1, 8, 7, 0.98)";
    ctx.strokeText(textVal, 710, yPos);
    ctx.fillStyle = "#FFF2C9";
    ctx.fillText(textVal, 710, yPos);

    // Minor intermediate ticks (subdivisions)
    if (s < numSteps) {
      const halfY = yPos - 0.5 * ((yBottom - yTop) / numSteps);
      ctx.beginPath();
      ctx.moveTo(410, halfY);
      ctx.lineTo(600, halfY);
      ctx.strokeStyle = "#F1FAF7";
      ctx.lineWidth = 12;
      ctx.stroke();
    }
  }

  // 0 mL baseline tick
  ctx.beginPath();
  ctx.moveTo(360, yBottom);
  ctx.lineTo(640, yBottom);
  ctx.strokeStyle = "#9FE7D1";
  ctx.lineWidth = 16;
  ctx.stroke();

  ctx.textAlign = "left";
  ctx.font = '750 54px ui-monospace, Consolas, monospace';
  ctx.lineWidth = 12;
  ctx.strokeStyle = "rgba(1, 8, 7, 0.98)";
  ctx.strokeText("0 mL", 710, yBottom);
  ctx.fillStyle = "#9FE7D1";
  ctx.fillText("0 mL", 710, yBottom);

  // Footer spec
  ctx.textAlign = "center";
  ctx.font = '600 32px ui-monospace, Consolas, monospace';
  ctx.fillStyle = "rgba(241, 250, 247, 0.85)";
  ctx.fillText(cap <= 1.0 ? "MICRO CALIBRATED ±0.005 mL · Ex 20°C" : "CALIBRATED ±0.01 mL · Ex 20°C", 512, 1920);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  if (renderer && renderer.capabilities) {
    texture.anisotropy = Math.min(16, renderer.capabilities.getMaxAnisotropy());
  }
  texture.needsUpdate = true;

  graduationTextureCache.set(cacheKey, texture);
  return texture;
}

function createThermometerGraduationTexture(renderer = null) {
  const cacheKey = "thermometer_grad_texture";
  if (graduationTextureCache.has(cacheKey)) {
    return graduationTextureCache.get(cacheKey);
  }

  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 2048;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.textBaseline = "middle";
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.shadowColor = "rgba(1, 8, 7, 0.98)";
  ctx.shadowBlur = 12;

  // Brand header & Standards:
  ctx.textAlign = "center";
  ctx.font = '850 44px Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillStyle = "#FFD166"; // Gold
  ctx.fillText("THERMO-LAB", 512, 100);

  ctx.font = '700 28px ui-monospace, Consolas, monospace';
  ctx.fillStyle = "#FDA4AF"; // Thermal Coral
  ctx.fillText("ISO 1770 · ASTM 1C · BORO 3.3", 512, 150);

  // Column Headers: °C (Left) and °F (Right)
  ctx.textAlign = "right";
  ctx.font = '900 68px Inter, sans-serif';
  ctx.fillStyle = "#FF4B6E"; // Vivid Spirit Red
  ctx.fillText("°C", 440, 230);

  ctx.textAlign = "left";
  ctx.font = '900 68px Inter, sans-serif';
  ctx.fillStyle = "#38BDF8"; // Sky Blue
  ctx.fillText("°F", 584, 230);

  // Vertical Capillary Guide Track down the center
  ctx.beginPath();
  ctx.moveTo(512, 270);
  ctx.lineTo(512, 1850);
  ctx.strokeStyle = "rgba(255, 255, 255, 0.25)";
  ctx.lineWidth = 6;
  ctx.stroke();

  // Range: -10 °C (y = 1780) to +110 °C (y = 300)
  const yTop = 300;
  const yBottom = 1780;
  const minTemp = -10;
  const maxTemp = 110;
  const tempSpan = maxTemp - minTemp; // 120

  // 1. Celsius Scale on Left Side (ticks every 1°C, 5°C, 10°C)
  for (let t = minTemp; t <= maxTemp; t++) {
    const ratio = (t - minTemp) / tempSpan;
    const yPos = yBottom - ratio * (yBottom - yTop);
    const isMajor = t % 10 === 0;
    const isMedium = t % 5 === 0 && !isMajor;

    ctx.beginPath();
    if (isMajor) {
      ctx.moveTo(330, yPos);
      ctx.lineTo(495, yPos);
      ctx.strokeStyle = t === 0 ? "#38BDF8" : (t === 100 ? "#EF4444" : "#FFD166");
      ctx.lineWidth = 14;
      ctx.stroke();

      // Number text
      ctx.textAlign = "right";
      ctx.font = '850 54px Inter, sans-serif';
      ctx.fillStyle = t === 0 ? "#7DD3FC" : (t === 100 ? "#FCA5A5" : "#FFF8DE");
      ctx.fillText(`${t}`, 310, yPos);

      // Special chemical labels at phase transition points
      if (t === 0) {
        ctx.font = '700 24px ui-monospace, monospace';
        ctx.fillStyle = "#38BDF8";
        ctx.fillText("FREEZE", 310, yPos + 34);
      } else if (t === 100) {
        ctx.font = '700 24px ui-monospace, monospace';
        ctx.fillStyle = "#EF4444";
        ctx.fillText("BOIL", 310, yPos - 34);
      }
    } else if (isMedium) {
      ctx.moveTo(380, yPos);
      ctx.lineTo(495, yPos);
      ctx.strokeStyle = "rgba(255, 255, 255, 0.85)";
      ctx.lineWidth = 9;
      ctx.stroke();
    } else {
      ctx.moveTo(420, yPos);
      ctx.lineTo(495, yPos);
      ctx.strokeStyle = "rgba(255, 255, 255, 0.45)";
      ctx.lineWidth = 5;
      ctx.stroke();
    }
  }

  // 2. Fahrenheit Scale on Right Side (14°F to 230°F)
  const minF = 14;
  const maxF = 230;
  for (let f = minF; f <= maxF; f += 2) {
    const cEquivalent = (f - 32) * 5 / 9;
    const ratio = (cEquivalent - minTemp) / tempSpan;
    if (ratio < 0 || ratio > 1) continue;
    const yPos = yBottom - ratio * (yBottom - yTop);

    const isMajorF = f % 20 === 0 || f === 32 || f === 212;
    const isMediumF = f % 10 === 0 && !isMajorF;

    ctx.beginPath();
    if (isMajorF) {
      ctx.moveTo(529, yPos);
      ctx.lineTo(694, yPos);
      ctx.strokeStyle = f === 32 ? "#38BDF8" : (f === 212 ? "#EF4444" : "#67E8F9");
      ctx.lineWidth = 14;
      ctx.stroke();

      ctx.textAlign = "left";
      ctx.font = '850 54px Inter, sans-serif';
      ctx.fillStyle = f === 32 ? "#7DD3FC" : (f === 212 ? "#FCA5A5" : "#E0F2FE");
      ctx.fillText(`${f}°`, 714, yPos);
    } else if (isMediumF) {
      ctx.moveTo(529, yPos);
      ctx.lineTo(644, yPos);
      ctx.strokeStyle = "rgba(255, 255, 255, 0.85)";
      ctx.lineWidth = 9;
      ctx.stroke();
    } else {
      ctx.moveTo(529, yPos);
      ctx.lineTo(604, yPos);
      ctx.strokeStyle = "rgba(255, 255, 255, 0.45)";
      ctx.lineWidth = 5;
      ctx.stroke();
    }
  }

  // Immersion Depth Line (Standard 76 mm)
  ctx.beginPath();
  ctx.moveTo(200, 1820);
  ctx.lineTo(824, 1820);
  ctx.strokeStyle = "#F43F5E";
  ctx.lineWidth = 10;
  ctx.stroke();

  ctx.textAlign = "center";
  ctx.font = '700 32px ui-monospace, monospace';
  ctx.fillStyle = "#FDA4AF";
  ctx.fillText("▲ IMMERSION LINE (76 mm) ▲", 512, 1865);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  if (renderer && renderer.capabilities) {
    texture.anisotropy = Math.min(16, renderer.capabilities.getMaxAnisotropy());
  }
  texture.needsUpdate = true;

  graduationTextureCache.set(cacheKey, texture);
  return texture;
}

function createBeakerLabelStrip(radius, height, angleOffset = 0, arcRad = 1.0, yMinFrac = 0.0232, yMaxFrac = 0.7988) { // v2.15.11 aligned: surface 0.062h..0.76h
  const yMin = height * yMinFrac;
  const yMax = height * yMaxFrac;
  const rOff = radius + Math.max(0.003, radius * 0.008);
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let row = 0; row <= 2; row++) {
    const v = row / 2;
    const y = yMax - (yMax - yMin) * v;
    for (let col = 0; col <= 48; col++) {
      const u = col / 48;
      const angle = angleOffset + (u - 0.5) * arcRad;
      positions.push(Math.sin(angle) * rOff, y, Math.cos(angle) * rOff);
      uvs.push(u, 1 - v);
    }
  }

  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 48; col++) {
      const a = row * 49 + col;
      const b = (row + 1) * 49 + col;
      const c = a + 1;
      const d = b + 1;
      indices.push(a, b, c, b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

function createFlaskLabelStrip(rBase, rNeck, hBase, hNeck, angleOffset = 0, yMinArg = null, yMaxArg = null) {
  const yMin = yMinArg ?? hBase;
  const yMax = yMaxArg ?? hNeck;
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let row = 0; row <= 4; row++) {
    const v = row / 4;
    const y = yMax - (yMax - yMin) * v;
    const tCone = (y - hBase) / (hNeck - hBase);
    const rAtY = (rBase + tCone * (rNeck - rBase)) + Math.max(0.003, rBase * 0.008);

    for (let col = 0; col <= 48; col++) {
      const u = col / 48;
      const angle = angleOffset + (u - 0.5) * 0.88;
      positions.push(Math.sin(angle) * rAtY, y, Math.cos(angle) * rAtY);
      uvs.push(u, 1 - v);
    }
  }

  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 48; col++) {
      const a = row * 49 + col;
      const b = (row + 1) * 49 + col;
      const c = a + 1;
      const d = b + 1;
      indices.push(a, b, c, b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

function createBeakerSpoutGeometry(radius, height, angleOffset = 0) {
  const r = Math.max(0.001, Number(radius) || 0.001);
  const h = Math.max(0.001, Number(height) || 0.001);
  const w = r * 0.18;
  const shape = new THREE.Shape();
  shape.moveTo(-w * 0.78, r * 0.945);
  shape.quadraticCurveTo(-w * 0.86, r * 0.995, -w * 0.48, r * 1.045);
  shape.quadraticCurveTo(-w * 0.22, r * 1.09, 0, r * 1.12);
  shape.quadraticCurveTo(w * 0.22, r * 1.09, w * 0.48, r * 1.045);
  shape.quadraticCurveTo(w * 0.86, r * 0.995, w * 0.78, r * 0.945);
  shape.quadraticCurveTo(0, r * 0.97, -w * 0.78, r * 0.945);

  const geo = new THREE.ShapeGeometry(shape, 12);
  const pos = geo.getAttribute("position");
  const s = Math.sin(angleOffset);
  const c = Math.cos(angleOffset);

  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i);
    const py = pos.getY(i);
    const yW = h * (0.98 - THREE.MathUtils.clamp((py - r * 0.945) / (r * 0.175), 0, 1) * 0.01);
    pos.setXYZ(i, s * py + c * px, yW, c * py - s * px);
  }
  geo.computeVertexNormals();
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  return geo;
}

function createBeakerSpoutEdges(radius, height, angleOffset = 0) {
  const r = Math.max(0.001, Number(radius) || 0.001);
  const h = Math.max(0.001, Number(height) || 0.001);
  const w = r * 0.18;
  const s = Math.sin(angleOffset);
  const c = Math.cos(angleOffset);
  const tubeR = Math.max(0.0025, r * 0.008);
  const mapPt = (x, y, z) => new THREE.Vector3(s * y + c * x, h * z, c * y - s * x);

  return [-1, 1].map(side => {
    const curve = new THREE.CatmullRomCurve3([
      mapPt(side * w * 0.78, r * 0.95, 0.981),
      mapPt(side * w * 0.72, r * 1.005, 0.978),
      mapPt(side * w * 0.43, r * 1.065, 0.973),
      mapPt(0, r * 1.12, 0.97)
    ]);
    const tube = new THREE.TubeGeometry(curve, 24, tubeR, 6, false);
    tube.computeBoundingBox();
    tube.computeBoundingSphere();
    return tube;
  });
}

function createBorosilicateGlassMaterials(radius = 0.4) {
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xdff8f5,
    metalness: 0.06,
    roughness: 0.015,
    ior: 1.474, // Borosilicate 3.3 Optical Index
    reflectivity: 1.0,
    transparent: true,
    opacity: 0.24,
    depthWrite: false,
    side: THREE.DoubleSide,
    envMapIntensity: 2.8,
    clearcoat: 1.0,
    clearcoatRoughness: 0.012,
    specularIntensity: 1.0,
    specularColor: new THREE.Color(0xffffff)
  });

  // Zero-Lag Optical Schlick-Fresnel Glass Shader: crystal-clear center + gleaming aqua-white silhouette rims at 60–120 FPS!
  glassMat.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <dithering_fragment>",
      `#include <dithering_fragment>
      vec3 gV = normalize(vViewPosition);
      vec3 gN = normalize(vNormal);
      float gFresnel = pow(1.0 - clamp(abs(dot(gN, gV)), 0.0, 1.0), 2.1);
      gl_FragColor.rgb += mix(vec3(0.01, 0.04, 0.05), vec3(0.46, 0.84, 0.90), gFresnel) * 0.62;
      gl_FragColor.a = clamp(mix(0.08, 0.78, gFresnel), 0.07, 0.86);`
    );
  };
  glassMat.customProgramCacheKey = () => "boro_fresnel_glass_v1";

  return { glassMat, edgeMat: glassMat };
}

function buildBeakerModelAssets(preset, camera, renderer) {
  const cacheKey = `beaker_${preset.capacityMl}`;
  if (modelAssetCache.has(cacheKey)) return modelAssetCache.get(cacheKey);

  const r = (preset.diameterMm / 2) * SCALE_FACTOR;
  const h = preset.heightMm * SCALE_FACTOR;

  // True Single-Layer Continuous Borosilicate 3.3 Griffin Beaker Shell (ZERO nested double-wall rings!)
  const points = [
    new THREE.Vector2(0, 0.005),
    new THREE.Vector2(r * 0.84, 0.006),
    new THREE.Vector2(r * 0.92, 0.011),
    new THREE.Vector2(r * 0.975, h * 0.028),
    new THREE.Vector2(r, h * 0.065),
    new THREE.Vector2(r, h * 0.89),
    new THREE.Vector2(r * 1.022, h * 0.948),
    new THREE.Vector2(r * 1.040, h * 0.974),
    new THREE.Vector2(r * 1.024, h * 0.992),
    new THREE.Vector2(r * 0.988, h * 0.986)
  ];

  const glassGeo = new THREE.LatheGeometry(points, 72);
  glassGeo.computeVertexNormals();

  const { glassMat, edgeMat } = createBorosilicateGlassMaterials(r);

  const camAngle = Math.atan2(camera.position.x, camera.position.z);
  const texture = createBeakerGraduationTexture(preset, renderer);
  const labelGeo = createBeakerLabelStrip(r, h, camAngle);
  const spoutGeo = createBeakerSpoutGeometry(r, h, camAngle);

  const assets = {
    type: "beaker",
    radius: r,
    height: h,
    glassGeometry: glassGeo,
    profilePoints: points, // v2.12 — raw lathe profile so shatter shards are real slices of this vessel
    glassMaterial: glassMat,
    edgeMaterial: edgeMat,
    labelGeometry: labelGeo,
    labelMaterial: new THREE.MeshBasicMaterial({
      map: texture,
      color: 0xffffff,
      transparent: true,
      alphaTest: 0.025,
      depthWrite: false,
      depthTest: true,
      side: THREE.DoubleSide,
      toneMapped: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1
    }),
    spoutGeometry: spoutGeo,
    selectionGeometry: new THREE.RingGeometry(1, 1.14, 64)
  };

  modelAssetCache.set(cacheKey, assets);
  return assets;
}

function buildFlaskModelAssets(preset, camera, renderer) {
  const cacheKey = `flask_${preset.capacityMl}`;
  if (modelAssetCache.has(cacheKey)) return modelAssetCache.get(cacheKey);

  const rBase = (preset.diameterMm / 2) * SCALE_FACTOR;
  const rNeck = (preset.neckDiameterMm / 2) * SCALE_FACTOR;
  const h = preset.heightMm * SCALE_FACTOR;
  const hCone = h * 0.72;

  // True Single-Layer Continuous Borosilicate 3.3 Erlenmeyer Conical Flask Shell (ZERO nested inner wall layers!)
  const coneSlopeR = rNeck + (rBase - rNeck) * 0.14;
  const points = [
    new THREE.Vector2(0, 0.005),
    new THREE.Vector2(rBase * 0.84, 0.006),
    new THREE.Vector2(rBase * 0.94, 0.012),
    new THREE.Vector2(rBase * 0.992, h * 0.036),
    new THREE.Vector2(rBase, h * 0.072),
    new THREE.Vector2(coneSlopeR, hCone - h * 0.055),
    new THREE.Vector2(rNeck * 1.12, hCone - h * 0.008),
    new THREE.Vector2(rNeck * 1.03, hCone + h * 0.035),
    new THREE.Vector2(rNeck, h * 0.935),
    new THREE.Vector2(rNeck * 1.11, h * 0.968),
    new THREE.Vector2(rNeck * 1.155, h * 0.985),
    new THREE.Vector2(rNeck * 1.115, h * 0.998),
    new THREE.Vector2(rNeck * 1.02, h * 0.990)
  ];

  const glassGeo = new THREE.LatheGeometry(points, 72);
  glassGeo.computeVertexNormals();

  const { glassMat, edgeMat } = createBorosilicateGlassMaterials(rBase);

  const camAngle = Math.atan2(camera.position.x, camera.position.z);
  const texture = createFlaskGraduationTexture(preset, renderer);
  const labelGeo = createFlaskLabelStrip(rBase, rNeck * 1.14, h * 0.14, hCone, camAngle, h * 0.0171, h * 0.7149); // v2.15.11 aligned: surface 0.052h..0.68h

  const assets = {
    type: "flask",
    radius: rBase,
    neckRadius: rNeck,
    height: h,
    glassGeometry: glassGeo,
    profilePoints: points, // v2.12 — raw lathe profile so shatter shards are real slices of this vessel
    glassMaterial: glassMat,
    edgeMaterial: edgeMat,
    labelGeometry: labelGeo,
    labelMaterial: new THREE.MeshBasicMaterial({
      map: texture,
      color: 0xffffff,
      transparent: true,
      alphaTest: 0.025,
      depthWrite: false,
      depthTest: true,
      side: THREE.DoubleSide,
      toneMapped: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1
    }),
    selectionGeometry: new THREE.RingGeometry(1, 1.14, 64)
  };

  modelAssetCache.set(cacheKey, assets);
  return assets;
}

function createTestTubeGraduationTexture(preset, renderer) {
  const cacheKey = `testtube_grad_${preset.capacityMl}`;
  if (graduationTextureCache.has(cacheKey)) {
    return graduationTextureCache.get(cacheKey);
  }

  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 2048;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.textBaseline = "middle";
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.shadowColor = "rgba(3, 11, 10, 0.98)";
  ctx.shadowBlur = 3; // v2.15.6 — was 14 (blurred printed lines)
  ctx.shadowOffsetX = 2;
  ctx.shadowOffsetY = 2;

  const cap = preset.capacityMl;
  const fontSize = Math.round(cap >= 100 ? 132 : 148);

  for (let e = 1; e <= 10; e++) {
    const yPos = 102.4 + (10 - e) * 184.32; // v2.15.11 mark e at liquid surface f=e/10
    const isMajor = e % 2 === 0 || e === 10;
    const lineEnd = isMajor ? 896 : 750;
    const lineStart = 434;

    ctx.beginPath();
    ctx.moveTo(lineStart, yPos);
    ctx.lineTo(lineEnd, yPos);
    ctx.strokeStyle = "rgba(2, 8, 16, 0.95)";
    ctx.lineWidth = isMajor ? 38 : 24;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(lineStart, yPos);
    ctx.lineTo(lineEnd, yPos);
    ctx.strokeStyle = isMajor ? "#38BDF8" : "#FFFFFF";
    ctx.lineWidth = isMajor ? 24 : 13;
    ctx.stroke();
    if (e < 10) {
      const yMinor = yPos - 92.16;
      ctx.beginPath();
      ctx.moveTo(lineStart + 90, yMinor);
      ctx.lineTo(lineStart + 320, yMinor);
      ctx.strokeStyle = "rgba(2, 8, 16, 0.95)";
      ctx.lineWidth = 18;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(lineStart + 90, yMinor);
      ctx.lineTo(lineStart + 320, yMinor);
      ctx.strokeStyle = "#FFFFFF";
      ctx.lineWidth = 9;
      ctx.stroke();
    }

    if (isMajor) {
      const rawVal = (cap * e) / 10;
      const textVal = rawVal % 1 === 0 ? String(rawVal) : rawVal.toFixed(1);
      ctx.textAlign = "right";
      ctx.font = `900 ${fontSize}px Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`;
      ctx.lineWidth = 22;
      ctx.strokeStyle = "rgba(2, 8, 16, 0.99)";
      ctx.strokeText(textVal, 398, yPos);
      ctx.fillStyle = "#FFFFFF";
      ctx.fillText(textVal, 398, yPos);
    }
  }

  ctx.textAlign = "right";
  ctx.font = '900 94px Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.lineWidth = 20;
  ctx.strokeStyle = "rgba(2, 8, 16, 0.99)";
  ctx.strokeText(preset.label.toUpperCase(), 896, 1915);
  ctx.fillStyle = "#FBBF24";
  ctx.fillText(preset.label.toUpperCase(), 896, 1915);
  ctx.shadowBlur = 0;

  ctx.textAlign = "left";
  ctx.font = '900 48px Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillStyle = "#38BDF8";
  ctx.fillText("VOLTA LAB", 120, 1898);

  ctx.font = '700 32px ui-monospace, Consolas, monospace';
  ctx.fillStyle = "rgba(255, 255, 255, 0.94)";
  ctx.fillText("ISO 4142", 120, 1944);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  if (renderer && renderer.capabilities) {
    texture.anisotropy = Math.min(16, renderer.capabilities.getMaxAnisotropy());
  }
  texture.needsUpdate = true;

  graduationTextureCache.set(cacheKey, texture);
  return texture;
}

function buildTestTubeModelAssets(preset, camera, renderer) {
  const cacheKey = `testtube_${preset.capacityMl}`;
  if (modelAssetCache.has(cacheKey)) return modelAssetCache.get(cacheKey);

  const r = (preset.diameterMm / 2) * SCALE_FACTOR;
  const h = preset.heightMm * SCALE_FACTOR;
  const footElevation = Math.max(0.025, r * 0.16);
  const hemiR = r;

  // Single-Wall Hemispherical U-Bottom Borosilicate 3.3 Test Tube Shell + Rolled Lip
  const points = [];
  const hemiSteps = 10;
  for (let i = 0; i <= hemiSteps; i++) {
    const theta = (i / hemiSteps) * (Math.PI / 2); // 0 (bottom pole) -> PI/2 (equator)
    const px = Math.sin(theta) * hemiR;
    const py = footElevation + hemiR * (1 - Math.cos(theta));
    points.push(new THREE.Vector2(px, py));
  }
  points.push(
    new THREE.Vector2(r, h * 0.91),
    new THREE.Vector2(r * 1.12, h * 0.962),
    new THREE.Vector2(r * 1.18, h * 0.984),
    new THREE.Vector2(r * 1.13, h * 0.998),
    new THREE.Vector2(r * 1.03, h * 0.990)
  );

  const glassGeo = new THREE.LatheGeometry(points, 64);
  glassGeo.computeVertexNormals();

  const { glassMat, edgeMat } = createBorosilicateGlassMaterials(r);
  const camAngle = Math.atan2(camera.position.x, camera.position.z);
  const texture = createTestTubeGraduationTexture(preset, renderer);
  // v2.15.11 aligned: liquid surface base..0.82h (see updateApparatusLiquid)
  const tubeBaseFrac = (footElevation + r * 0.04) / Math.max(0.1, h);
  const tubeDelta = 0.82 - tubeBaseFrac;
  const labelGeo = createBeakerLabelStrip(r, h, camAngle, 1.38, tubeBaseFrac - tubeDelta / 18, 0.82 + tubeDelta / 18);

  // Compact brushed titanium pedestal holder collar (anchors round-bottom tube stably on bench/burner)
  const collarR = Math.max(r * 1.56, r + 0.075);
  const holderPts = [
    new THREE.Vector2(0, 0.004),
    new THREE.Vector2(collarR, 0.004),
    new THREE.Vector2(collarR, footElevation * 0.9),
    new THREE.Vector2(collarR * 0.92, footElevation * 1.15 + r * 0.35),
    new THREE.Vector2(r * 1.08, footElevation + r * 0.65),
    new THREE.Vector2(r * 1.01, footElevation + r * 0.55),
    new THREE.Vector2(r * 0.98, footElevation * 0.65),
    new THREE.Vector2(0, footElevation * 0.45)
  ];
  const holderGeo = new THREE.LatheGeometry(holderPts, 48);
  holderGeo.computeVertexNormals();

  const holderMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    metalness: 0.78,
    roughness: 0.28
  });

  const assets = {
    type: "testtube",
    radius: r,
    standRadius: collarR,
    height: h,
    glassGeometry: glassGeo,
    profilePoints: points, // v2.12 — raw lathe profile so shatter shards are real slices of this vessel
    glassMaterial: glassMat,
    edgeMaterial: edgeMat,
    holderGeometry: holderGeo,
    holderMaterial: holderMat,
    labelGeometry: labelGeo,
    labelMaterial: new THREE.MeshBasicMaterial({
      map: texture,
      color: 0xffffff,
      transparent: true,
      alphaTest: 0.025,
      depthWrite: false,
      depthTest: true,
      side: THREE.DoubleSide,
      toneMapped: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1
    }),
    selectionGeometry: new THREE.RingGeometry(1, 1.14, 64)
  };

  modelAssetCache.set(cacheKey, assets);
  return assets;
}

function createRoundFlaskGraduationTexture(preset, renderer) {
  const cacheKey = `roundflask_grad_${preset.capacityMl}`;
  if (graduationTextureCache.has(cacheKey)) {
    return graduationTextureCache.get(cacheKey);
  }

  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 2048;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.textBaseline = "middle";
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.shadowColor = "rgba(3, 11, 10, 0.98)";
  ctx.shadowBlur = 3; // v2.15.6 — was 14 (blurred printed lines)
  ctx.shadowOffsetX = 2;
  ctx.shadowOffsetY = 2;

  const cap = preset.capacityMl;
  const logFactor = Math.max(0, Math.min(1, Math.log2(cap / 10) / 10));
  const fontSize = Math.round((66 - logFactor * 16) * 2);

  // 10 Exact Calibrated Graduation Ticks across spherical bulb (10% to 100%)
  for (let e = 1; e <= 10; e++) {
    const yPos = 102.4 + (10 - e) * 184.32; // v2.15.11 mark e at liquid surface f=e/10
    const isMajor = e % 2 === 0 || e === 10;
    const lineEnd = isMajor ? 876 : 720;
    const lineStart = 444;

    ctx.beginPath();
    ctx.moveTo(lineStart, yPos);
    ctx.lineTo(lineEnd, yPos);
    ctx.strokeStyle = "rgba(2, 8, 16, 0.95)";
    ctx.lineWidth = isMajor ? 30 : 20;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(lineStart, yPos);
    ctx.lineTo(lineEnd, yPos);
    ctx.strokeStyle = isMajor ? "#C084FC" : "#FFFFFF";
    ctx.lineWidth = isMajor ? 18 : 11;
    ctx.stroke();
    if (e < 10) {
      const yMinor = yPos - 92.16;
      ctx.beginPath();
      ctx.moveTo(lineStart + 90, yMinor);
      ctx.lineTo(lineStart + 300, yMinor);
      ctx.strokeStyle = "rgba(2, 8, 16, 0.95)";
      ctx.lineWidth = 16;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(lineStart + 90, yMinor);
      ctx.lineTo(lineStart + 300, yMinor);
      ctx.strokeStyle = "#FFFFFF";
      ctx.lineWidth = 8;
      ctx.stroke();
    }

    if (isMajor) {
      const rawVal = (cap * e) / 10;
      let textVal;
      if (rawVal >= 1000 && rawVal % 1000 === 0) {
        textVal = `${rawVal / 1000}L`;
      } else if (cap <= 0.5) {
        textVal = rawVal.toFixed(2);
      } else if (cap <= 2) {
        textVal = rawVal % 1 === 0 ? rawVal.toFixed(0) : rawVal.toFixed(1);
      } else if (rawVal % 1 === 0) {
        textVal = String(rawVal);
      } else {
        textVal = rawVal.toFixed(1);
      }

      ctx.textAlign = "right";
      ctx.font = `800 ${fontSize}px Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`;
      ctx.lineWidth = 16;
      ctx.strokeStyle = "rgba(2, 8, 16, 0.98)";
      ctx.strokeText(textVal, 404, yPos);
      ctx.fillStyle = "#FFFFFF";
      ctx.fillText(textVal, 404, yPos);
    }
  }

  // Bottom capacity readout in Solar Amber
  ctx.textAlign = "right";
  ctx.font = '800 78px Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.lineWidth = 16;
  ctx.strokeStyle = "rgba(2, 8, 16, 0.98)";
  ctx.strokeText(preset.label.toUpperCase(), 876, 1900);
  ctx.fillStyle = "#FBBF24";
  ctx.fillText(preset.label.toUpperCase(), 876, 1900);
  ctx.shadowBlur = 0;

  ctx.textAlign = "right";
  ctx.font = '800 50px Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillStyle = "#C084FC";
  ctx.fillText("VOLTA LAB", 876, 118);

  ctx.font = '600 34px ui-monospace, Consolas, monospace';
  ctx.fillStyle = "rgba(255, 255, 255, 0.92)";
  ctx.fillText("DIN 12347 · ROUND", 876, 166);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  if (renderer && renderer.capabilities) {
    texture.anisotropy = Math.min(16, renderer.capabilities.getMaxAnisotropy());
  }
  texture.needsUpdate = true;

  graduationTextureCache.set(cacheKey, texture);
  return texture;
}

function createRoundFlaskLabelStrip(rSphere, cy, yMin, yMax, angleOffset = 0) {
  const positions = [];
  const uvs = [];
  const indices = [];
  const rows = 8;
  const cols = 48;
  const radialOffset = Math.max(0.003, rSphere * 0.012);

  for (let row = 0; row <= rows; row++) {
    const v = row / rows;
    const y = yMax - (yMax - yMin) * v;
    const dy = y - cy;
    const rAtY = Math.sqrt(Math.max(0.0001, rSphere * rSphere - dy * dy)) + radialOffset;

    for (let col = 0; col <= cols; col++) {
      const u = col / cols;
      const angle = angleOffset + (u - 0.5) * 0.92;
      positions.push(Math.sin(angle) * rAtY, y, Math.cos(angle) * rAtY);
      uvs.push(u, 1 - v);
    }
  }

  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const a = row * (cols + 1) + col;
      const b = (row + 1) * (cols + 1) + col;
      const c = a + 1;
      const d = b + 1;
      indices.push(a, b, c, b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

function buildRoundFlaskModelAssets(preset, camera, renderer) {
  const cacheKey = `roundflask_${preset.capacityMl}`;
  if (modelAssetCache.has(cacheKey)) return modelAssetCache.get(cacheKey);

  const rSphere = (preset.diameterMm / 2) * SCALE_FACTOR;
  const rNeck = Math.min(rSphere * 0.58, (preset.neckDiameterMm / 2) * SCALE_FACTOR);
  const h = Math.max(preset.heightMm * SCALE_FACTOR, rSphere * 2.25);

  const footElevation = Math.max(0.016, rSphere * 0.14);
  const cy = footElevation + rSphere;

  // Spherical bottom pole -> upper shoulder where sphere meets neck fillet
  const shoulderTargetR = Math.min(rSphere * 0.88, rNeck * 1.24);
  const thetaMax = Math.acos(THREE.MathUtils.clamp(shoulderTargetR / rSphere, 0.25, 0.85));
  const points = [];
  const sphereSteps = 20;
  for (let i = 0; i <= sphereSteps; i++) {
    const t = i / sphereSteps;
    const phi = -Math.PI / 2 + t * (Math.PI / 2 + thetaMax);
    const px = Math.cos(phi) * rSphere;
    const py = cy + Math.sin(phi) * rSphere;
    points.push(new THREE.Vector2(Math.max(0, px), py));
  }

  const shoulderY = cy + Math.sin(thetaMax) * rSphere;
  const neckStartY = Math.min(h * 0.84, Math.max(shoulderY + rSphere * 0.18, cy + rSphere * 1.06));
  points.push(
    new THREE.Vector2(rNeck * 1.08, (shoulderY + neckStartY) * 0.52),
    new THREE.Vector2(rNeck, neckStartY),
    new THREE.Vector2(rNeck, h * 0.935),
    new THREE.Vector2(rNeck * 1.12, h * 0.968),
    new THREE.Vector2(rNeck * 1.17, h * 0.985),
    new THREE.Vector2(rNeck * 1.12, h * 0.998),
    new THREE.Vector2(rNeck * 1.02, h * 0.990)
  );

  const glassGeo = new THREE.LatheGeometry(points, 72);
  glassGeo.computeVertexNormals();

  const { glassMat, edgeMat } = createBorosilicateGlassMaterials(rSphere);
  const camAngle = Math.atan2(camera.position.x, camera.position.z);
  const texture = createRoundFlaskGraduationTexture(preset, renderer);

  // Curved graduation strip hugging the spherical body from 15% up to shoulder
  // v2.15.11 aligned: liquid surface cy-0.94r .. cy+0.70r
  const labelYMin = cy - rSphere * 1.0311;
  const labelYMax = cy + rSphere * 0.7911;
  const labelGeo = createRoundFlaskLabelStrip(rSphere, cy, labelYMin, labelYMax, camAngle);

  // Compact brushed-titanium stabilizing cork/bench ring so round-bottom flask sits upright on bench & burner grate
  const ringOuterR = Math.max(rSphere * 0.64, rNeck * 1.15);
  const ringInnerR = Math.max(ringOuterR * 0.68, rSphere * 0.42);
  const contactY = cy - Math.sqrt(Math.max(0.0001, rSphere * rSphere - ringInnerR * ringInnerR));
  const holderPts = [
    new THREE.Vector2(ringInnerR * 0.95, 0.004),
    new THREE.Vector2(ringOuterR, 0.004),
    new THREE.Vector2(ringOuterR * 1.03, Math.max(0.020, contactY * 0.55)),
    new THREE.Vector2(ringOuterR * 0.96, contactY + rSphere * 0.09),
    new THREE.Vector2(ringInnerR * 1.04, contactY + rSphere * 0.08),
    new THREE.Vector2(ringInnerR * 0.96, Math.max(0.012, contactY * 0.45)),
    new THREE.Vector2(ringInnerR * 0.95, 0.004)
  ];
  const holderGeo = new THREE.LatheGeometry(holderPts, 48);
  holderGeo.computeVertexNormals();

  const holderMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    metalness: 0.78,
    roughness: 0.28
  });

  const assets = {
    type: "roundflask",
    radius: rSphere,
    standRadius: Math.max(rSphere, ringOuterR),
    neckRadius: rNeck,
    footElevation,
    height: h,
    glassGeometry: glassGeo,
    profilePoints: points, // v2.12 — raw lathe profile so shatter shards are real slices of this vessel
    glassMaterial: glassMat,
    edgeMaterial: edgeMat,
    holderGeometry: holderGeo,
    holderMaterial: holderMat,
    labelGeometry: labelGeo,
    labelMaterial: new THREE.MeshBasicMaterial({
      map: texture,
      color: 0xffffff,
      transparent: true,
      alphaTest: 0.025,
      depthWrite: false,
      depthTest: true,
      side: THREE.DoubleSide,
      toneMapped: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1
    }),
    selectionGeometry: new THREE.RingGeometry(1, 1.14, 64)
  };

  modelAssetCache.set(cacheKey, assets);
  return assets;
}

// v2.15.4 — foam spiral texture: Abuzer still could not see rotation at
// 1200 RPM — the v2.15.3 streaks were thin, low-alpha and tinted toward
// the liquid colour, so white-on-light-blue vanished at a bench camera
// angle. Now: two thick, unequal, near-opaque WHITE foam arms (asymmetry
// defeats strobing) + one bright foam blob + dense bubble specks, drawn
// pure white with no liquid tint. One shared canvas texture.
let swirlStreakTexture = null;
function getSwirlStreakTexture() {
  if (swirlStreakTexture || typeof document === "undefined") return swirlStreakTexture;
  try {
    const c = document.createElement("canvas");
    c.width = c.height = 256;
    const ctx = c.getContext("2d");
    const cx = 128, cy = 128;
    ctx.lineCap = "round";
    // Two foam arms: logarithmic spirals, deliberately unequal in sweep,
    // width and alpha so the pattern has no rotational symmetry to strobe.
    const arm = (a0, sweep, width, alpha) => {
      for (const [wMul, aMul] of [[1.9, 0.35], [1, 1]]) {
        ctx.beginPath();
        for (let t = 0; t <= 1.0001; t += 0.02) {
          const r = 10 + t * 112;
          const a = a0 + t * sweep;
          const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
          if (t === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = `rgba(255,255,255,${alpha * aMul})`;
        ctx.lineWidth = width * wMul;
        ctx.stroke();
      }
    };
    arm(0.4, 3.6, 13, 0.95);
    arm(0.4 + Math.PI * 0.92, 2.5, 9, 0.8);
    // Bright foam blob riding one arm — the asymmetric marker the eye locks on.
    const ba = 0.4 + 0.72 * 3.6, br = 10 + 0.72 * 112;
    ctx.beginPath();
    ctx.arc(cx + Math.cos(ba) * br, cy + Math.sin(ba) * br, 15, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(255,255,255,0.98)";
    ctx.fill();
    // Dense bubble specks caught in the swirl.
    for (let i = 0; i < 260; i++) {
      const r = Math.sqrt(Math.random()) * 122;
      const a = Math.random() * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 1 + Math.random() * 2.8, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255,255,255,${0.45 + Math.random() * 0.55})`;
      ctx.fill();
    }
    swirlStreakTexture = new THREE.CanvasTexture(c);
    swirlStreakTexture.colorSpace = THREE.SRGBColorSpace;
  } catch { swirlStreakTexture = null; }
  return swirlStreakTexture;
}

// v2.15.12 — surface edge-shading texture: pale centre, dark rim. From the
// lab's above-bench camera the flat surface disc's ellipse CENTRE projects
// onto a graduation ~50 mL too high (wide vessel, 25° elevation), so the
// level read as 150 mL for a true 100 mL. Shading the rim + a crisp
// meniscus contact ring (in createLiquidMesh) anchors the eye on the front
// edge, which sits exactly on the correct tick.
let surfaceShadeTexture = null;
function getSurfaceShadeTexture() {
  if (surfaceShadeTexture || typeof document === "undefined") return surfaceShadeTexture;
  try {
    const c = document.createElement("canvas");
    c.width = 256; c.height = 256;
    const ctx = c.getContext("2d");
    const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
    g.addColorStop(0, "rgba(255,255,255,0.20)");
    g.addColorStop(0.62, "rgba(255,255,255,0.06)");
    g.addColorStop(0.85, "rgba(8,24,38,0.16)");
    g.addColorStop(0.96, "rgba(8,24,38,0.42)");
    g.addColorStop(1, "rgba(8,24,38,0.62)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
    surfaceShadeTexture = new THREE.CanvasTexture(c);
    surfaceShadeTexture.colorSpace = THREE.SRGBColorSpace;
  } catch { surfaceShadeTexture = null; }
  return surfaceShadeTexture;
}

// v2.15.4 — liquid side-wall swirl texture: diagonal white streaks that
// rotate around the vessel wall while stirring, so motion reads from a
// side/bench angle too, not only looking down at the surface.
let wallSwirlTexture = null;
function getWallSwirlTexture() {
  if (wallSwirlTexture || typeof document === "undefined") return wallSwirlTexture;
  try {
    const c = document.createElement("canvas");
    c.width = 256; c.height = 128;
    const ctx = c.getContext("2d");
    ctx.lineCap = "round";
    for (let i = 0; i < 26; i++) {
      const x0 = Math.random() * 256;
      const y0 = 18 + Math.random() * 92;
      const len = 34 + Math.random() * 60;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x0 + len, y0 - len * 0.38);
      ctx.strokeStyle = `rgba(255,255,255,${0.35 + Math.random() * 0.5})`;
      ctx.lineWidth = 2.5 + Math.random() * 4.5;
      ctx.stroke();
      // Wrap copy so the cylinder seam never shows a cut streak.
      ctx.beginPath();
      ctx.moveTo(x0 - 256, y0);
      ctx.lineTo(x0 - 256 + len, y0 - len * 0.38);
      ctx.stroke();
    }
    for (let i = 0; i < 120; i++) {
      ctx.beginPath();
      ctx.arc(Math.random() * 256, Math.random() * 128, 0.8 + Math.random() * 2.2, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255,255,255,${0.4 + Math.random() * 0.6})`;
      ctx.fill();
    }
    wallSwirlTexture = new THREE.CanvasTexture(c);
    wallSwirlTexture.colorSpace = THREE.SRGBColorSpace;
    wallSwirlTexture.wrapS = THREE.RepeatWrapping;
    wallSwirlTexture.repeat.set(2, 1);
  } catch { wallSwirlTexture = null; }
  return wallSwirlTexture;
}

// --- LIQUID SIMULATION & CAPILLARY CONCAVE MENISCUS GEOMETRY ---
function createLiquidMesh(preset, volumeMl, colorHex, existingMaterial = null, layer = null) {
  const isFlask = preset.type === "flask";
  const isRoundFlask = preset.type === "roundflask";
  const isTestTube = preset.type === "testtube";
  const rBase = (preset.diameterMm / 2) * SCALE_FACTOR;
  const h = preset.heightMm * SCALE_FACTOR;
  const fillRatio = Math.max(0, Math.min(1.0, volumeMl / preset.capacityMl));

  const liquidMat = existingMaterial || new THREE.MeshPhysicalMaterial({
    color: colorHex,
    roughness: 0.02,
    ior: 1.333, // Pure Aqueous Chemistry Refractive Index
    reflectivity: 0.98,
    clearcoat: 1.0,
    clearcoatRoughness: 0.012,
    specularIntensity: 1.0,
    specularColor: new THREE.Color(0xffffff),
    envMapIntensity: 2.5,
    transparent: true,
    opacity: 0.86,
    depthWrite: false,
    side: THREE.DoubleSide
  });

  if (existingMaterial) {
    existingMaterial.color.set(colorHex);
    if (existingMaterial.attenuationColor) {
      existingMaterial.attenuationColor.set(colorHex);
    }
  }

  const liquidGroup = new THREE.Group();
  liquidGroup.name = "ApparatusLiquidGroup";
  // v2.14.7 — top of the main body (surface Y + radius), for the top layer.
  let layerBaseY = 0;
  let layerBaseR = 0.01;
  // v2.15.3 — vortex surface data (stirring): surface top Y is layerBaseY,
  // surface radius layerBaseR; surfH = liquid depth for depth capping.
  let surfH = 0;
  let layerTopY = null;
  let layerR = 0;

  if (isRoundFlask) {
    // Round-Bottom Flask Spherical Segment Liquid + Concave Capillary Meniscus
    const rLiq = rBase * 0.94;
    const footElevation = Math.max(0.016, rBase * 0.14);
    const cy = footElevation + rBase;
    const yBottom = cy - rLiq;
    const yFull = cy + rBase * 0.70;
    const curY = yBottom + Math.max(0.003, (yFull - yBottom) * fillRatio);
    const sinTop = THREE.MathUtils.clamp((curY - cy) / rLiq, -0.96, 0.88);
    const thetaTop = Math.asin(sinTop);
    const rTop = Math.max(0.008, Math.cos(thetaTop) * rLiq);
    const topY = cy + Math.sin(thetaTop) * rLiq;
    layerBaseY = topY; layerBaseR = rTop; surfH = topY - yBottom;
    const meniscusRise = Math.min((topY - yBottom) * 0.35, Math.max(0.003, rTop * 0.075));

    const liqPoints = [];
    const steps = 14;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const phi = -Math.PI / 2 + t * (thetaTop + Math.PI / 2);
      liqPoints.push(new THREE.Vector2(Math.max(0, Math.cos(phi) * rLiq), cy + Math.sin(phi) * rLiq));
    }
    liqPoints.push(
      new THREE.Vector2(rTop, topY + meniscusRise),
      new THREE.Vector2(rTop * 0.94, topY + meniscusRise * 0.45),
      new THREE.Vector2(rTop * 0.85, topY + meniscusRise * 0.18),
      new THREE.Vector2(rTop * 0.72, topY + meniscusRise * 0.06),
      new THREE.Vector2(rTop * 0.55, topY),
      new THREE.Vector2(rTop * 0.38, topY),
      new THREE.Vector2(rTop * 0.20, topY),
      new THREE.Vector2(0, topY)
    );
    const geo = new THREE.LatheGeometry(liqPoints, 64);
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, liquidMat);
    mesh.renderOrder = 2.5;
    liquidGroup.add(mesh);
  } else if (isTestTube) {
    // Test Tube Liquid with Hemispherical U-Bottom + Concave Meniscus
    const rLiq = rBase * 0.92;
    const footElevation = Math.max(0.025, rBase * 0.16);
    const baseLiqY = footElevation + rBase * 0.04;
    const fullLiqH = (h * 0.82) - baseLiqY;
    const curH = Math.max(0.002, fullLiqH * fillRatio);
    const topY = baseLiqY + curH;
    layerBaseY = topY; layerBaseR = rLiq; surfH = curH;
    const meniscusRise = Math.min(curH * 0.35, Math.max(0.003, rLiq * 0.11));

    const liqPoints = [];
    const capH = Math.min(curH, rLiq);
    for (let i = 0; i <= 8; i++) {
      const t = i / 8;
      const theta = t * (Math.PI / 2);
      const px = Math.sin(theta) * rLiq * Math.min(1, curH / Math.max(0.004, rLiq));
      const py = baseLiqY + capH * (1 - Math.cos(theta));
      liqPoints.push(new THREE.Vector2(px, py));
    }
    if (curH > capH + 0.001) {
      liqPoints.push(new THREE.Vector2(rLiq, topY + meniscusRise));
    } else {
      liqPoints[liqPoints.length - 1] = new THREE.Vector2(rLiq, topY + meniscusRise);
    }
    liqPoints.push(
      new THREE.Vector2(rLiq * 0.94, topY + meniscusRise * 0.45),
      new THREE.Vector2(rLiq * 0.85, topY + meniscusRise * 0.18),
      new THREE.Vector2(rLiq * 0.72, topY + meniscusRise * 0.06),
      new THREE.Vector2(rLiq * 0.55, topY),
      new THREE.Vector2(rLiq * 0.38, topY),
      new THREE.Vector2(rLiq * 0.20, topY),
      new THREE.Vector2(0, topY)
    );
    const geo = new THREE.LatheGeometry(liqPoints, 48);
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, liquidMat);
    mesh.renderOrder = 2.5;
    liquidGroup.add(mesh);
  } else if (!isFlask) {
    // Beaker Liquid with real concave capillary meniscus
    const rLiq = rBase * 0.94;
    const baseLiqY = h * 0.062;
    const fullLiqH = (h * 0.76) - baseLiqY;
    const curH = Math.max(0.002, fullLiqH * fillRatio);
    const topY = baseLiqY + curH;
    layerBaseY = topY; layerBaseR = rLiq; surfH = curH;
    const meniscusRise = Math.min(curH * 0.35, Math.max(0.004, rLiq * 0.065));

    const liqPoints = [
      new THREE.Vector2(0, baseLiqY),
      new THREE.Vector2(rLiq * 0.95, baseLiqY),
      new THREE.Vector2(rLiq, baseLiqY + Math.min(curH * 0.2, 0.01)),
      new THREE.Vector2(rLiq, topY + meniscusRise),
      new THREE.Vector2(rLiq * 0.94, topY + meniscusRise * 0.45),
      new THREE.Vector2(rLiq * 0.85, topY + meniscusRise * 0.18),
      new THREE.Vector2(rLiq * 0.72, topY + meniscusRise * 0.06),
      new THREE.Vector2(rLiq * 0.55, topY),
      new THREE.Vector2(rLiq * 0.38, topY),
      new THREE.Vector2(rLiq * 0.20, topY),
      new THREE.Vector2(0, topY)
    ];
    const geo = new THREE.LatheGeometry(liqPoints, 64);
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, liquidMat);
    mesh.renderOrder = 2.5;
    liquidGroup.add(mesh);
  } else {
    // Conical Flask Liquid with tapered wall fit & concave capillary meniscus
    const baseLiqY = h * 0.052;
    const maxConeH = (h * 0.68) - baseLiqY;
    const curH = Math.max(0.002, maxConeH * fillRatio);
    const rBottom = rBase * 0.91;
    const rTop = Math.max(0.01, rBottom * (1 - (curH / (h * 0.72)) * 0.62));
    const topY = baseLiqY + curH;
    layerBaseY = topY; layerBaseR = rTop; surfH = curH;
    const meniscusRise = Math.min(curH * 0.35, Math.max(0.004, rTop * 0.075));

    const liqPoints = [
      new THREE.Vector2(0, baseLiqY),
      new THREE.Vector2(rBottom * 0.94, baseLiqY),
      new THREE.Vector2(rBottom, baseLiqY + Math.min(curH * 0.2, 0.01)),
      new THREE.Vector2(rTop, topY + meniscusRise),
      new THREE.Vector2(rTop * 0.94, topY + meniscusRise * 0.45),
      new THREE.Vector2(rTop * 0.85, topY + meniscusRise * 0.18),
      new THREE.Vector2(rTop * 0.72, topY + meniscusRise * 0.06),
      new THREE.Vector2(rTop * 0.55, topY),
      new THREE.Vector2(rTop * 0.38, topY),
      new THREE.Vector2(rTop * 0.20, topY),
      new THREE.Vector2(0, topY)
    ];
    const geo = new THREE.LatheGeometry(liqPoints, 64);
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, liquidMat);
    mesh.renderOrder = 2.5;
    liquidGroup.add(mesh);
  }

  // v2.14.7 — top layer: a second, slightly narrower lathe in its own
  // colour, sitting exactly on the main body's surface. Its height is its
  // share of the vessel, so it visibly shrinks as mixing merges it down.
  if (layer && (layer.volumeMl ?? 0) > 0.005 && volumeMl > 0) {
    const layerMat = new THREE.MeshPhysicalMaterial({
      color: layer.colorHex,
      roughness: 0.02,
      ior: 1.333,
      reflectivity: 0.98,
      clearcoat: 1.0,
      clearcoatRoughness: 0.012,
      specularIntensity: 1.0,
      specularColor: new THREE.Color(0xffffff),
      envMapIntensity: 2.5,
      transparent: true,
      opacity: 0.86,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    const layerH = Math.max(0.004, (h * 0.68) * (layer.volumeMl / preset.capacityMl));
    const rL = Math.max(0.008, layerBaseR * 0.92);
    layerTopY = layerBaseY + layerH;
    layerR = rL;
    const layerPoints = [
      new THREE.Vector2(0, layerBaseY),
      new THREE.Vector2(rL * 0.95, layerBaseY),
      new THREE.Vector2(rL, layerBaseY + Math.min(layerH * 0.2, 0.01)),
      new THREE.Vector2(rL, layerTopY),
      new THREE.Vector2(rL * 0.94, layerTopY + 0.002),
      new THREE.Vector2(rL * 0.85, layerTopY + 0.001),
      new THREE.Vector2(rL * 0.72, layerTopY),
      new THREE.Vector2(rL * 0.55, layerTopY),
      new THREE.Vector2(rL * 0.38, layerTopY),
      new THREE.Vector2(rL * 0.20, layerTopY),
      new THREE.Vector2(0, layerTopY)
    ];
    const layerGeo = new THREE.LatheGeometry(layerPoints, 48);
    layerGeo.computeVertexNormals();
    const layerMesh = new THREE.Mesh(layerGeo, layerMat);
    layerMesh.name = "ApparatusLiquidLayer";
    layerMesh.renderOrder = 2.6;
    liquidGroup.add(layerMesh);
    liquidGroup.userData.layerMaterial = layerMat;
  }

  // v2.15.3 — vortex-ready surface: record the surface vertices of the main
  // body (and top layer) so tickMixing can dip them into a funnel while the
  // vessel is stirred, plus a hidden swirl-streak disc that rotates on the
  // surface. Base Y values are kept so the surface restores exactly flat.
  if (volumeMl > 0 && layerBaseR > 0.01) {
    const surfaces = [];
    for (const child of liquidGroup.children) {
      if (!child.isMesh || !child.geometry?.attributes?.position) continue;
      const isLayer = child.name === "ApparatusLiquidLayer";
      const threshY = (isLayer && layerTopY != null ? layerTopY : layerBaseY) - 0.0001;
      const surfR = isLayer && layerR > 0 ? layerR : layerBaseR;
      const pos = child.geometry.attributes.position;
      const idx = [], baseY = [], frac = [];
      for (let i = 0; i < pos.count; i++) {
        const y = pos.getY(i);
        if (y < threshY) continue;
        const r = Math.hypot(pos.getX(i), pos.getZ(i));
        idx.push(i); baseY.push(y); frac.push(Math.min(1, r / surfR));
      }
      if (idx.length) {
        surfaces.push({
          mesh: child,
          idx: Uint32Array.from(idx),
          baseY: Float32Array.from(baseY),
          frac: Float32Array.from(frac)
        });
      }
    }
    liquidGroup.userData.vortexSurfaces = surfaces;
    liquidGroup.userData.surfR = layerBaseR;
    liquidGroup.userData.surfH = surfH;
    liquidGroup.userData._appliedVortexDepth = 0;

    // Swirl disc: ring/sector grid in unit radius, displaced with the same
    // vortex profile so streaks hug the funnel surface.
    const RINGS = 12, SECTORS = 64;
    const verts = [], uvs = [], sfrac = [], indices = [];
    for (let ring = 0; ring <= RINGS; ring++) {
      const fr = ring / RINGS;
      for (let sec = 0; sec <= SECTORS; sec++) {
        const a = (sec / SECTORS) * Math.PI * 2;
        const x = Math.cos(a) * fr, z = Math.sin(a) * fr;
        verts.push(x, 0, z);
        uvs.push(x * 0.5 + 0.5, z * 0.5 + 0.5);
        sfrac.push(fr);
      }
    }
    for (let ring = 0; ring < RINGS; ring++) {
      for (let sec = 0; sec < SECTORS; sec++) {
        const a = ring * (SECTORS + 1) + sec, b = a + SECTORS + 1;
        indices.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
    const swirlGeo = new THREE.BufferGeometry();
    swirlGeo.setAttribute("position", new THREE.Float32BufferAttribute(verts, 3));
    swirlGeo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    swirlGeo.setIndex(indices);
    const swirlMat = new THREE.MeshBasicMaterial({
      map: getSwirlStreakTexture(), transparent: true, opacity: 0,
      depthWrite: false, side: THREE.DoubleSide
    });
    const swirl = new THREE.Mesh(swirlGeo, swirlMat);
    swirl.name = "LiquidSwirlDisc";
    const swirlR = (layerTopY != null && layerR > 0 ? layerR : layerBaseR) * 0.99;
    const swirlY = (layerTopY != null ? layerTopY : layerBaseY) + 0.012;
    swirl.scale.set(swirlR, 1, swirlR);
    swirl.position.y = swirlY;
    swirl.renderOrder = 2.75;
    swirl.visible = false;
    swirl.frustumCulled = false;
    liquidGroup.add(swirl);
    liquidGroup.userData.swirl = { mesh: swirl, mat: swirlMat, frac: Float32Array.from(sfrac) };

    // v2.15.4 — side-wall swirl band: diagonal streaks rotating around the
    // liquid wall so stirring reads from a bench/side angle (Abuzer's
    // camera), where the surface ellipse is too thin to show the funnel.
    // Top-aligned, 70% of liquid depth, radius inside every vessel taper.
    const wallH = Math.max(0.02, surfH * 0.7);
    const wallMat = new THREE.MeshBasicMaterial({
      map: getWallSwirlTexture(), transparent: true, opacity: 0,
      depthWrite: false, side: THREE.DoubleSide
    });
    const wall = new THREE.Mesh(
      new THREE.CylinderGeometry(layerBaseR * 0.97, layerBaseR * 0.94, wallH, 48, 1, true),
      wallMat
    );
    wall.name = "LiquidWallSwirl";
    wall.position.y = layerBaseY - wallH / 2 - 0.004;
    wall.renderOrder = 2.72;
    wall.visible = false;
    wall.frustumCulled = false;
    liquidGroup.add(wall);
    liquidGroup.userData.wallSwirl = { mesh: wall, mat: wallMat };
  }

  // v2.15.12 — meniscus contact ring + edge-shaded surface disc at the exact
  // surface Y (== graduation tick Y for this volume). The ring's front arc
  // is the true level line; without it the pale ellipse centre reads ~50 mL
  // high from the above-bench camera. Added after the vortex block so the
  // funnel vertex collection never captures these meshes.
  // v2.15.13 — ring radius enlarged to the graduation-strip radius
  // (liquid radius is 0.94x glass radius; strip sits at glass radius
  // +0.8%). At liquid radius the front arc projected ~5px ABOVE the
  // printed tick at zoom (nearer-axis point, above-bench camera) with
  // a visible gap. At strip radius + exact tick Y, the front-arc
  // centreline projects ON the tick at any zoom/elevation. Ring Y is
  // exactly topY (was +0.0016, also reading high).
  if (volumeMl > 0 && layerBaseR > 0.01) {
    const topY = layerTopY != null ? layerTopY : layerBaseY;
    const topR = (layerTopY != null && layerR > 0 ? layerR : layerBaseR);
    const ringR = layerBaseR * 1.072; // wall radius even when a top layer narrows topR
    const shadeTex = getSurfaceShadeTexture();
    if (shadeTex) {
      const disc = new THREE.Mesh(
        new THREE.CircleGeometry(ringR * 0.995, 56),
        new THREE.MeshBasicMaterial({ map: shadeTex, transparent: true, depthWrite: false, side: THREE.DoubleSide })
      );
      disc.name = "LiquidSurfaceShade";
      disc.rotation.x = -Math.PI / 2;
      disc.position.y = topY + 0.0016;
      disc.renderOrder = 2.7;
      disc.frustumCulled = false;
      liquidGroup.add(disc);
    }
    const ringColor = new THREE.Color(layer && layer.colorHex != null ? layer.colorHex : colorHex).multiplyScalar(0.42);
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(ringR, Math.max(0.003, topR * 0.015), 10, 80),
      new THREE.MeshBasicMaterial({ color: ringColor, transparent: true, opacity: 0.92, depthWrite: false })
    );
    ring.name = "LiquidMeniscusRing";
    ring.rotation.x = Math.PI / 2;
    ring.position.y = topY + (layerTopY != null ? (layerTopY - layerBaseY) * 0.028 : 0); // layer mL-height is ~2.8% shorter than main-body
    ring.renderOrder = 2.8;
    ring.frustumCulled = false;
    liquidGroup.add(ring);
  }

  // v2.14.17 — hide the group whenever the main volume is 0, even if a layer
  // record survives: the layer mesh is only added when volumeMl > 0 (:2595),
  // so a visible group at 0 mL can only render the main-body sliver in the
  // vessel's standing colour — pink for an empty flask.
  liquidGroup.visible = volumeMl > 0;
  return { group: liquidGroup, material: liquidMat };
}

// --- REAL-WORLD IRON BENCH IMPACT ACOUSTICS (Procedural Web Audio, Zero UI Clutter) ---
let labAudioCtx = null;

// ── v2.12 — Real recorded glass-break file (user-supplied mp3, public/sounds/glass-break.mp3).
// Created lazily + preloaded at boot; volume 0.9. If the file fails to load or play,
// the procedural crash below is the fallback — a shatter is never silent. ──
let glassBreakAudio = null;
let glassBreakAudioFailed = false;
function initGlassBreakAudio() {
  if (glassBreakAudio || glassBreakAudioFailed || typeof window === "undefined" || typeof window.Audio === "undefined") return;
  try {
    const a = new window.Audio("/sounds/glass-break.mp3");
    a.preload = "auto";
    a.volume = 0.9;
    a.addEventListener("error", () => { console.info("[lab-sound] glass-break.mp3 failed to load"); glassBreakAudioFailed = true; glassBreakAudio = null; });
    glassBreakAudio = a;
  } catch { glassBreakAudioFailed = true; }
}
let lastLabClinkAt = 0;
let isSceneBooted = false;

// v2.11 — lab sound on/off (localStorage "lab_sound_on": "0" = muted).
// The shatter is now LOUD by design, so the mute is mandatory, not optional.
let labSoundOn = true;
try { labSoundOn = localStorage.getItem("lab_sound_on") !== "0"; } catch {}
function isLabSoundOn() { return labSoundOn; }

// ── v2.14.22 — Magnetic Stirrer hum: the lab's first CONTINUOUS sound.
// Per-stirrer WebAudio node set on the shared lazy labAudioCtx: a low motor
// oscillator (55 Hz @ 200 RPM → 130 Hz @ 1200 RPM, following the inertia
// rpmCurrent so spin-up/down sound real) + a bandpass-filtered noise swirl
// that only sounds when a vessel with liquid is mounted (bar in water).
// Pitch also follows the Time Machine with the shatter precedent clamp
// (0.25–4×); paused (0×) or muted = silent. Nodes are created only from a
// user gesture (power click / dock button / unmute) or when the context is
// already running — never before the first gesture (autoplay policy).
const stirrerHumNodes = new Map(); // stirrer id -> node set
let stirrerNoiseBuffer = null;

function ensureStirrerHumNode(st) {
  if (!st || stirrerHumNodes.has(st.id)) return stirrerHumNodes.get(st?.id) || null;
  if (!isSceneBooted || typeof window === "undefined" || !isLabSoundOn()) return null;
  try {
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return null;
    if (!labAudioCtx) labAudioCtx = new AudioCtor();
    if (labAudioCtx.state === "suspended") labAudioCtx.resume().catch(() => {});
    const ctx = labAudioCtx;
    const master = ctx.createGain();
    master.gain.setValueAtTime(0, ctx.currentTime);
    // v2.15.3 — analyser tap so verification can measure real output level.
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 512;
    master.connect(analyser);
    analyser.connect(ctx.destination);

    const osc = ctx.createOscillator();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(55, ctx.currentTime);
    const oscGain = ctx.createGain();
    oscGain.gain.setValueAtTime(0.9, ctx.currentTime);
    osc.connect(oscGain).connect(master);

    const harm = ctx.createOscillator();
    harm.type = "sine";
    harm.frequency.setValueAtTime(110, ctx.currentTime);
    const harmGain = ctx.createGain();
    harmGain.gain.setValueAtTime(0.5, ctx.currentTime);
    harm.connect(harmGain).connect(master);

    // v2.15.4 — 3rd harmonic: a 55–130 Hz fundamental is nearly inaudible
    // on laptop speakers (Abuzer heard nothing); energy at 2×/3× (up to
    // 390 Hz) is what small speakers actually reproduce.
    const harm3 = ctx.createOscillator();
    harm3.type = "triangle";
    harm3.frequency.setValueAtTime(165, ctx.currentTime);
    const harm3Gain = ctx.createGain();
    harm3Gain.gain.setValueAtTime(0.22, ctx.currentTime);
    harm3.connect(harm3Gain).connect(master);

    if (!stirrerNoiseBuffer) {
      const len = Math.floor(ctx.sampleRate * 1.5);
      stirrerNoiseBuffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = stirrerNoiseBuffer.getChannelData(0);
      let last = 0;
      for (let i = 0; i < len; i++) {
        // Slightly pink-ish noise (one-pole lowpass on white) = water, not hiss.
        const white = Math.random() * 2 - 1;
        last = last * 0.72 + white * 0.28;
        data[i] = last * 2.4;
      }
    }
    const noise = ctx.createBufferSource();
    noise.buffer = stirrerNoiseBuffer;
    noise.loop = true;
    const noiseFilter = ctx.createBiquadFilter();
    noiseFilter.type = "bandpass";
    noiseFilter.frequency.setValueAtTime(500, ctx.currentTime);
    noiseFilter.Q.setValueAtTime(0.9, ctx.currentTime);
    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(0, ctx.currentTime);
    noise.connect(noiseFilter).connect(noiseGain).connect(master);

    osc.start();
    harm.start();
    harm3.start();
    noise.start();
    const node = { osc, harm, harm3, noise, noiseFilter, noiseGain, master, analyser, lastSyncMs: 0 };
    stirrerHumNodes.set(st.id, node);
    return node;
  } catch { return null; }
}

// Gesture entry point (dock power, on-object power, unmute): create + sync now.
function startStirrerHum(st) {
  if (!st?.stirrerState?.on) return;
  const node = ensureStirrerHumNode(st);
  // v2.15.4 — guarantee the context is actually running on the start
  // gesture (a suspended context = silent stirrer with no visible reason).
  if (labAudioCtx && labAudioCtx.state !== "running") {
    labAudioCtx.resume().catch(() => {});
  }
  if (node) updateStirrerHumParams(st, getVesselMountedOnStirrer(st.id), true);
}

// v2.15.4 — first-gesture unlock: if a stirrer was restored ON from saved
// state (no start gesture ever happened), the first click/keypress
// anywhere resumes the context and starts its hum. Registered once.
let stirrerAudioUnlockArmed = false;
function armStirrerAudioUnlock() {
  if (stirrerAudioUnlockArmed || typeof document === "undefined") return;
  stirrerAudioUnlockArmed = true;
  const unlock = () => {
    if (labAudioCtx && labAudioCtx.state !== "running") {
      labAudioCtx.resume().catch(() => {});
    }
    if (isLabSoundOn()) {
      for (const st of getActiveStirrers()) {
        if (st.stirrerState?.on) startStirrerHum(st);
      }
    }
  };
  document.addEventListener("pointerdown", unlock, { passive: true });
  document.addEventListener("keydown", unlock);
}

function updateStirrerHumParams(st, vessel, force = false) {
  const node = stirrerHumNodes.get(st?.id);
  if (!node || !labAudioCtx) return;
  const nowMs = performance.now();
  if (!force && nowMs - node.lastSyncMs < 80) return;
  node.lastSyncMs = nowMs;
  const state = st.stirrerState || {};
  const rpmCur = Math.max(0, Math.min(STIRRER_RPM_MAX, state.rpmCurrent ?? 0));
  const t = labAudioCtx.currentTime;
  const paused = timeScale === 0;
  const timeFactor = paused ? 0 : Math.min(4, Math.max(0.25, timeScale));
  const baseFreq = 40 + 90 * (rpmCur / STIRRER_RPM_MAX); // 55 Hz @200, 130 Hz @1200
  const freq = Math.min(450, Math.max(28, baseFreq * (paused ? 1 : timeFactor)));
  node.osc.frequency.setTargetAtTime(freq, t, 0.12);
  node.harm.frequency.setTargetAtTime(freq * 2, t, 0.12);
  if (node.harm3) node.harm3.frequency.setTargetAtTime(freq * 3, t, 0.12);
  const spinFactor = Math.min(1, rpmCur / 150);
  const audible = !paused && isLabSoundOn() && (state.on || rpmCur > 20);
  // v2.15.4 — guaranteed-audible level (Abuzer heard nothing at v2.15.3's
  // 0.18 peak of mostly sub-150 Hz energy): motor 0.07→0.26 and liquid
  // swirl 0.03→0.14 across 200→1200 RPM, harmonics carry it on laptop
  // speakers, pitch rising with speed, spin ramps via rpmCurrent.
  const gain = audible ? (0.07 + 0.19 * (rpmCur / STIRRER_RPM_MAX)) * spinFactor : 0;
  node.master.gain.setTargetAtTime(gain, t, 0.15);
  const loaded = !!(vessel && (vessel.liquid?.volumeMl ?? 0) > 0);
  const swirl = audible && loaded ? (0.03 + 0.11 * (rpmCur / STIRRER_RPM_MAX)) * spinFactor : 0;
  node.noiseGain.gain.setTargetAtTime(swirl, t, 0.2);
  node.noiseFilter.frequency.setTargetAtTime(500 + 900 * (rpmCur / STIRRER_RPM_MAX), t, 0.2);
  // Read-only verification hook: measured output RMS via the analyser tap.
  if (typeof window !== "undefined" && node.analyser) {
    if (!node._rmsBuf) node._rmsBuf = new Uint8Array(node.analyser.fftSize);
    node.analyser.getByteTimeDomainData(node._rmsBuf);
    let sum = 0;
    for (let i = 0; i < node._rmsBuf.length; i++) { const v = (node._rmsBuf[i] - 128) / 128; sum += v * v; }
    window.__labStirrerAudio = {
      gain, swirlGain: swirl, freq, rpmCurrent: rpmCur,
      rms: Math.sqrt(sum / node._rmsBuf.length),
      ctxState: labAudioCtx ? labAudioCtx.state : null,
      soundOn: isLabSoundOn()
    };
  }
}

// Per-frame sync from tickMixing: update params, spin-down teardown, and
// create lazily ONLY if the context is already running (a gesture happened).
function syncStirrerHum(st, vessel) {
  if (!st?.stirrerState) return;
  const state = st.stirrerState;
  let node = stirrerHumNodes.get(st.id);
  if (!node) {
    if (state.on && labAudioCtx && labAudioCtx.state === "running" && isLabSoundOn()) {
      node = ensureStirrerHumNode(st);
    }
    if (!node) return;
  }
  if (!state.on && (state.rpmCurrent ?? 0) < 2) {
    stopStirrerHum(st.id);
    return;
  }
  updateStirrerHumParams(st, vessel);
}

function stopStirrerHum(id) {
  const node = stirrerHumNodes.get(id);
  if (!node) return;
  stirrerHumNodes.delete(id);
  try {
    const t = labAudioCtx ? labAudioCtx.currentTime : 0;
    node.master.gain.cancelScheduledValues(t);
    node.master.gain.setTargetAtTime(0, t, 0.04);
    const stopAt = t + 0.25;
    node.osc.stop(stopAt);
    node.harm.stop(stopAt);
    if (node.harm3) node.harm3.stop(stopAt);
    node.noise.stop(stopAt);
    setTimeout(() => { try { node.master.disconnect(); } catch {} }, 400);
  } catch {}
}

function stopAllStirrerHums() {
  for (const id of [...stirrerHumNodes.keys()]) stopStirrerHum(id);
  // Keep the verification hook truthful after a mute teardown.
  if (typeof window !== "undefined" && window.__labStirrerAudio) {
    window.__labStirrerAudio = {
      ...window.__labStirrerAudio, gain: 0, swirlGain: 0, rms: 0,
      soundOn: isLabSoundOn(),
      ctxState: labAudioCtx ? labAudioCtx.state : null
    };
  }
}

// v2.15.4 — one shared sound toggle for the header icon AND the stirrer
// panel chip, so a saved mute is always visible where the user starts
// stirring (Abuzer heard no sound and had no visible reason why).
function syncLabSoundUI() {
  const soundBtn = $("#lab-sound-toggle");
  if (soundBtn) {
    soundBtn.setAttribute("aria-pressed", String(labSoundOn)); // v2.15.11 same semantics as stirrer chip
    soundBtn.setAttribute("aria-label", labSoundOn ? "Mute lab sounds" : "Unmute lab sounds");
    soundBtn.setAttribute("title", labSoundOn ? "Mute lab sounds" : "Unmute lab sounds");
    soundBtn.textContent = labSoundOn ? "🔊" : "🔇";
  }
  for (const chip of [$("#stirrer-sound-chip"), $("#freezer-sound-chip")]) {
    if (chip) {
      chip.textContent = labSoundOn ? "🔊 Sound: On" : "🔇 Sound: Off — tap to unmute";
      chip.setAttribute("aria-pressed", String(labSoundOn));
      chip.classList.toggle("is-off", !labSoundOn);
    }
  }
}
function toggleLabSound() {
  labSoundOn = !labSoundOn;
  try { localStorage.setItem("lab_sound_on", labSoundOn ? "1" : "0"); } catch {}
  syncLabSoundUI();
  // Continuous stirrer hums follow the mute immediately; unmuting is a
  // user gesture, so running stirrers may start humming right away.
  if (labSoundOn) {
    for (const st of getActiveStirrers()) if (st.stirrerState?.on) startStirrerHum(st);
    for (const fz of getActiveFreezers()) if (fz.freezerState?.on) startFreezerHum(fz);
  } else {
    stopAllStirrerHums();
    stopAllFreezerHums();
  }
  showToast(labSoundOn ? "Lab sounds on" : "Lab sounds muted");
}

function playLabImpactSound(kind = "glass_metal") {
  if (!isSceneBooted || typeof window === "undefined" || !isLabSoundOn()) return;
  const nowPerf = performance.now();
  if (kind === "collide_clink" && nowPerf - lastLabClinkAt < 180) return;
  if (kind === "collide_clink") lastLabClinkAt = nowPerf;

  try {
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return;
    if (!labAudioCtx) labAudioCtx = new AudioCtor();
    if (labAudioCtx.state === "suspended") {
      labAudioCtx.resume().catch(() => {});
    }

    const t = labAudioCtx.currentTime;
    const master = labAudioCtx.createGain();
    master.connect(labAudioCtx.destination);

    if (kind === "metal_metal") {
      // Heavy forged-iron / metal contact thud + metallic resonance
      const lowOsc = labAudioCtx.createOscillator();
      const lowGain = labAudioCtx.createGain();
      lowOsc.type = "triangle";
      lowOsc.frequency.setValueAtTime(125, t);
      lowOsc.frequency.exponentialRampToValueAtTime(58, t + 0.14);
      lowGain.gain.setValueAtTime(0.16, t);
      lowGain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      lowOsc.connect(lowGain).connect(master);
      lowOsc.start(t);
      lowOsc.stop(t + 0.17);

      const ringOsc = labAudioCtx.createOscillator();
      const ringGain = labAudioCtx.createGain();
      ringOsc.type = "sine";
      ringOsc.frequency.setValueAtTime(615, t);
      ringOsc.frequency.exponentialRampToValueAtTime(570, t + 0.15);
      ringGain.gain.setValueAtTime(0.055, t);
      ringGain.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
      ringOsc.connect(ringGain).connect(master);
      ringOsc.start(t);
      ringOsc.stop(t + 0.16);
    } else if (kind === "collide_clink") {
      // Crisp matter/glass bump clink
      const osc1 = labAudioCtx.createOscillator();
      const g1 = labAudioCtx.createGain();
      osc1.type = "sine";
      osc1.frequency.setValueAtTime(1780, t);
      osc1.frequency.exponentialRampToValueAtTime(1590, t + 0.09);
      g1.gain.setValueAtTime(0.06, t);
      g1.gain.exponentialRampToValueAtTime(0.001, t + 0.095);
      osc1.connect(g1).connect(master);
      osc1.start(t);
      osc1.stop(t + 0.10);

      const thud = labAudioCtx.createOscillator();
      const gt = labAudioCtx.createGain();
      thud.type = "triangle";
      thud.frequency.setValueAtTime(280, t);
      thud.frequency.exponentialRampToValueAtTime(140, t + 0.05);
      gt.gain.setValueAtTime(0.04, t);
      gt.gain.exponentialRampToValueAtTime(0.001, t + 0.055);
      thud.connect(gt).connect(master);
      thud.start(t);
      thud.stop(t + 0.06);
    } else if (kind === "tool_metal") {
      // Light probe/dropper tap on metal or glass
      const tap = labAudioCtx.createOscillator();
      const gt = labAudioCtx.createGain();
      tap.type = "sine";
      tap.frequency.setValueAtTime(2280, t);
      tap.frequency.exponentialRampToValueAtTime(1920, t + 0.07);
      gt.gain.setValueAtTime(0.06, t);
      gt.gain.exponentialRampToValueAtTime(0.001, t + 0.075);
      tap.connect(gt).connect(master);
      tap.start(t);
      tap.stop(t + 0.08);
    } else {
      // "glass_metal": Borosilicate glassware landing cleanly onto Iron lab surface
      const chime1 = labAudioCtx.createOscillator();
      const g1 = labAudioCtx.createGain();
      chime1.type = "sine";
      chime1.frequency.setValueAtTime(1940, t);
      chime1.frequency.exponentialRampToValueAtTime(1820, t + 0.12);
      g1.gain.setValueAtTime(0.08, t);
      g1.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
      chime1.connect(g1).connect(master);
      chime1.start(t);
      chime1.stop(t + 0.135);

      const chime2 = labAudioCtx.createOscillator();
      const g2 = labAudioCtx.createGain();
      chime2.type = "sine";
      chime2.frequency.setValueAtTime(3180, t);
      g2.gain.setValueAtTime(0.045, t);
      g2.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
      chime2.connect(g2).connect(master);
      chime2.start(t);
      chime2.stop(t + 0.095);

      const ironBase = labAudioCtx.createOscillator();
      const gBase = labAudioCtx.createGain();
      ironBase.type = "triangle";
      ironBase.frequency.setValueAtTime(155, t);
      ironBase.frequency.exponentialRampToValueAtTime(82, t + 0.08);
      gBase.gain.setValueAtTime(0.09, t);
      gBase.gain.exponentialRampToValueAtTime(0.001, t + 0.085);
      ironBase.connect(gBase).connect(master);
      ironBase.start(t);
      ironBase.stop(t + 0.09);
    }
  } catch {}
}

// ── Glass Shatter Sound (v2.12): plays the real recorded glass crash
// (/sounds/glass-break.mp3, 3.12 s), gated on the mute flag. Falls back to
// the procedural crash if the file is missing or playback is rejected. ──
// v2.13 — the break sound runs at LAB speed: slow motion sounds slow.
// Paused (0×) → 1× (a set-temp shatter while paused is a user action and
// must still be heard). Clamped 0.25–4×: 50× would be a 62 ms blip and is
// outside Chrome's 0.0625–16 playbackRate range. playbackRate shifts pitch
// with speed like a tape — that is physically correct slow motion, so
// preservesPitch stays false (do NOT set it true).
function shatterPlaybackRate() {
  if (timeScale === 0) return 1;
  return Math.min(4, Math.max(0.25, timeScale));
}
function playGlassShatterSound() {
  if (!isSceneBooted || typeof window === "undefined" || !isLabSoundOn()) return;
  const rate = shatterPlaybackRate();
  initGlassBreakAudio();
  if (glassBreakAudio && !glassBreakAudioFailed) {
    try {
      glassBreakAudio.playbackRate = rate; // v2.13 — set before EVERY play(): the rate persists on the element
      glassBreakAudio.currentTime = 0;
      const playPromise = glassBreakAudio.play();
      if (playPromise && typeof playPromise.catch === "function") {
        playPromise.catch(() => playGlassShatterSoundProcedural(rate));
      }
      console.info(`[lab-sound] glass-break.mp3 playing @ ${rate}×`);
      return;
    } catch { /* fall through to the procedural fallback below */ }
  }
  console.info("[lab-sound] glass-break.mp3 unavailable — procedural fallback");
  playGlassShatterSoundProcedural(rate);
}

// ── Glass Shatter Sound — PROCEDURAL FALLBACK (v2.11 body, renamed v2.12).
// White-noise burst + oscillator cracks + low boom, ~0.7 s. Used only when
// the real mp3 file fails to load or play — see playGlassShatterSound.
// Gated on the lab_sound_on mute flag — see isLabSoundOn. ──
// v2.13 — rate scales the fallback too: durations × (1/rate), frequencies × rate,
// so a slow-motion shatter sounds stretched and low in both paths.
function playGlassShatterSoundProcedural(rate = 1) {
  if (!isSceneBooted || typeof window === "undefined" || !isLabSoundOn()) return;
  const S = 1 / rate;
  try {
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return;
    if (!labAudioCtx) labAudioCtx = new AudioCtor();
    if (labAudioCtx.state === "suspended") labAudioCtx.resume().catch(() => {});
    const t = labAudioCtx.currentTime;
    const master = labAudioCtx.createGain();
    master.gain.setValueAtTime(0.9, t);
    master.connect(labAudioCtx.destination);

    // White-noise crash: the sound of real breaking glass is mostly noise.
    // 0.6 s of noise through a 2500–4000 Hz bandpass, decaying hard.
    const noiseLen = Math.floor(labAudioCtx.sampleRate * 0.6 * S);
    const noiseBuf = labAudioCtx.createBuffer(1, noiseLen, labAudioCtx.sampleRate);
    const noiseData = noiseBuf.getChannelData(0);
    for (let i = 0; i < noiseLen; i++) noiseData[i] = Math.random() * 2 - 1;
    const noiseSrc = labAudioCtx.createBufferSource();
    noiseSrc.buffer = noiseBuf;
    const noiseFilter = labAudioCtx.createBiquadFilter();
    noiseFilter.type = "bandpass";
    noiseFilter.frequency.setValueAtTime(3200 * rate, t);
    noiseFilter.Q.setValueAtTime(0.8, t);
    const noiseGain = labAudioCtx.createGain();
    noiseGain.gain.setValueAtTime(0.85, t);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, t + 0.6 * S);
    noiseSrc.connect(noiseFilter).connect(noiseGain).connect(master);
    noiseSrc.start(t);
    noiseSrc.stop(t + 0.6 * S);

    // Low boom: the bench/thud underneath the crash (70 → 35 Hz, 0.5 s).
    const boom = labAudioCtx.createOscillator();
    const boomGain = labAudioCtx.createGain();
    boom.type = "sine";
    boom.frequency.setValueAtTime(70 * rate, t);
    boom.frequency.exponentialRampToValueAtTime(35 * rate, t + 0.5 * S);
    boomGain.gain.setValueAtTime(0.7, t);
    boomGain.gain.exponentialRampToValueAtTime(0.001, t + 0.5 * S);
    boom.connect(boomGain).connect(master);
    boom.start(t); boom.stop(t + 0.5 * S);

    // High crack: 3200 → 800 Hz, 0.35 s
    const osc1 = labAudioCtx.createOscillator();
    const g1   = labAudioCtx.createGain();
    osc1.type = "sawtooth";
    osc1.frequency.setValueAtTime(3200 * rate, t);
    osc1.frequency.exponentialRampToValueAtTime(800 * rate, t + 0.32 * S);
    g1.gain.setValueAtTime(0.6, t);
    g1.gain.exponentialRampToValueAtTime(0.001, t + 0.35 * S);
    osc1.connect(g1).connect(master);
    osc1.start(t); osc1.stop(t + 0.36 * S);

    // Mid crunch: 1400 → 600 Hz, 0.25 s
    const osc2 = labAudioCtx.createOscillator();
    const g2   = labAudioCtx.createGain();
    osc2.type = "square";
    osc2.frequency.setValueAtTime(1400 * rate, t + 0.01 * S);
    osc2.frequency.exponentialRampToValueAtTime(600 * rate, t + 0.24 * S);
    g2.gain.setValueAtTime(0.45, t + 0.01 * S);
    g2.gain.exponentialRampToValueAtTime(0.001, t + 0.26 * S);
    osc2.connect(g2).connect(master);
    osc2.start(t + 0.01 * S); osc2.stop(t + 0.27 * S);

    // Low thud: 180 → 60 Hz, 0.3 s
    const osc3 = labAudioCtx.createOscillator();
    const g3   = labAudioCtx.createGain();
    osc3.type = "triangle";
    osc3.frequency.setValueAtTime(180 * rate, t + 0.02 * S);
    osc3.frequency.exponentialRampToValueAtTime(60 * rate, t + 0.28 * S);
    g3.gain.setValueAtTime(0.5, t + 0.02 * S);
    g3.gain.exponentialRampToValueAtTime(0.001, t + 0.3 * S);
    osc3.connect(g3).connect(master);
    osc3.start(t + 0.02 * S); osc3.stop(t + 0.31 * S);

    // Late glass tinkles: a few high pings as shards settle (0.3–0.7 s).
    const tinkleFreqs = [4180, 5120, 3640];
    tinkleFreqs.forEach((freq, i) => {
      const startAt = t + (0.28 + i * 0.12) * S;
      const osc = labAudioCtx.createOscillator();
      const g = labAudioCtx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq * rate, startAt);
      osc.frequency.exponentialRampToValueAtTime(freq * rate * 0.82, startAt + 0.14 * S);
      g.gain.setValueAtTime(0.16, startAt);
      g.gain.exponentialRampToValueAtTime(0.001, startAt + 0.15 * S);
      osc.connect(g).connect(master);
      osc.start(startAt); osc.stop(startAt + 0.16 * S);
    });
  } catch {}
}

// ── Spawn borosilicate glass shard meshes on the bench (v2.11: they live
// 10 s, fade during seconds 8→10, then vanish — see updateGlassShards) ──
const MAX_ACTIVE_SHARDS = 36;

// v2.13.1 — densify the profile (subdivide any segment > 0.25 in y) so the
// long straight wall is not one band, then scan height bands of span ≤ 0.3
// with ≥ 2 points each. Index bands made wall-lower 92% of the height
// (1.05 units — violent "small" pieces were 1.05-long strips) and rim
// 0.007 tall (gentle pieces were hairlines). Probe-verified (probe 5):
// gentle p10 projected area 71 → 440 px², violent 25 → 141 px².
function densifyProfile(pts, maxDy = 0.25) {
  const out = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i];
    const steps = Math.max(1, Math.ceil(Math.abs((b.y ?? 0) - (a.y ?? 0)) / maxDy));
    for (let s = 1; s <= steps; s++) {
      out.push(new THREE.Vector2(
        (a.x ?? 0) + ((b.x ?? 0) - (a.x ?? 0)) * s / steps,
        (a.y ?? 0) + ((b.y ?? 0) - (a.y ?? 0)) * s / steps
      ));
    }
  }
  return out;
}
function scanHeightBands(pts, vesselType, maxSpan = 0.3) {
  // Part labels, in order from the base up; the top band is "neck" for
  // flask/roundflask (as before) and "rim" for everything else.
  const PARTS = ["base", "wall-lower", "wall-mid", "wall-upper", "rim"];
  const isNeckTop = vesselType === "flask" || vesselType === "roundflask";
  const out = [];
  let start = 0;
  while (start < pts.length - 1) {
    let end = start + 1;
    while (end + 1 < pts.length && (pts[end + 1].y ?? 0) - (pts[start].y ?? 0) <= maxSpan) end++;
    if (end === start) end = start + 1; // guarantee ≥ 2 points
    const last = end === pts.length - 1;
    out.push({
      start, end,
      part: last && isNeckTop ? "neck" : PARTS[Math.min(out.length, PARTS.length - 1)],
    });
    start = end; // share the boundary point so bands tile the profile
  }
  return out;
}
function spawnGlassShards(position, capacityMl, innerRadius = 0, opts = {}) {
  if (!scene) return;
  // v2.12 — count tied to heat severity (gentle = few large pieces, violent = many small):
  // gentle (Δ ≤ 20 °C) → 6–9, medium (20 < Δ ≤ 100) → 12–18, violent (Δ > 100 / shock ΔT > 200) → 20–28.
  const severity = opts.severity || "medium";
  let count;
  if (severity === "gentle") count = 6 + Math.floor(Math.random() * 4);
  else if (severity === "violent") count = 20 + Math.floor(Math.random() * 9);
  else count = 12 + Math.floor(Math.random() * 7);
  count = Math.max(6, Math.min(28, count));

  const profilePoints = opts.profilePoints || null;
  const vesselType = opts.vesselType || "beaker";
  const useLatheSlices = Array.isArray(profilePoints) && profilePoints.length >= 4;

  // v2.13.1 — height bands of the vessel profile (see densifyProfile /
  // scanHeightBands above): each band is an inclusive index range
  // [start, end] into the DENSIFIED profile points, spanning ≤ 0.3 in
  // height. Index bands made wall-lower 92% of the vessel (1.05 units) and
  // rim 0.007 tall, so violent "small" pieces were 1.05-long strips and
  // gentle pieces were hairlines.
  let bands = null;
  let bandPoints = null;
  let maxProfileR = 0.4;
  if (useLatheSlices) {
    bandPoints = densifyProfile(profilePoints);
    bands = scanHeightBands(bandPoints, vesselType);
    for (const p of bandPoints) maxProfileR = Math.max(maxProfileR, p.x || 0);
  }

  const shardColor = 0xeaf7ff; // v2.11.1 — brighter ice-white so shards read against the dark bench (was pale 0xd0eaf5)
  while (activeShards.length + count > MAX_ACTIVE_SHARDS && activeShards.length > 0) {
    const oldest = activeShards.shift();
    scene.remove(oldest);
    oldest.geometry?.dispose();
    oldest.material?.dispose();
  }
  for (let i = 0; i < count; i++) {
    let geo;
    let mat;
    let part = null;
    if (useLatheSlices) {
      // v2.12 — shard = a curved wall segment of the ACTUAL vessel: slice its own
      // lathe profile (vertical band × angular sector), in the vessel's own glass.
      const band = bands[Math.floor(Math.random() * bands.length)];
      const bandPts = bandPoints.slice(band.start, band.end + 1);
      const phiLength = severity === "gentle"
        ? 1.2 + Math.random() * 0.6
        : (severity === "violent" ? 0.35 + Math.random() * 0.35 : 0.7 + Math.random() * 0.5);
      const phiStart = Math.random() * Math.PI * 2;
      geo = new THREE.LatheGeometry(bandPts, 8, phiStart, phiLength);
      // v2.12.1 — dedicated shard material, NO Fresnel shader: the vessel glass
      // shader overwrote gl_FragColor.a by viewing angle, so flat shards were
      // ~0.13 alpha face-on (nearly invisible) and the 8→10 s fade was a no-op.
      // Plain MeshPhysicalMaterial keeps the opacity we set, so the fade works.
      mat = new THREE.MeshPhysicalMaterial({
        color: 0xdff8f5,
        roughness: 0.05,
        metalness: 0,
        transparent: true,
        opacity: 0.65 + Math.random() * 0.10,
        clearcoat: 1.0,
        clearcoatRoughness: 0.05,
        side: THREE.DoubleSide,
        emissive: 0x7cc0ee,
        emissiveIntensity: 0.5, // v2.12.2 — was 0.35: contrast against the lit bench
        envMapIntensity: 1.5,
        depthWrite: false,
      });
      part = band.part;
    } else {
      // Legacy fallback (gas chamber has no lathe profile): random glass polyhedra.
      const size = 0.03 + Math.random() * 0.09; // v2.11.1 — was 0.015–0.08: shards were too small to see
      geo = Math.random() > 0.5
        ? new THREE.TetrahedronGeometry(size, 0)
        : new THREE.OctahedronGeometry(size, 0);
      mat = new THREE.MeshStandardMaterial({
        color: shardColor,
        emissive: 0x7cc0ee, // v2.11.1 — faint glow so shards stay visible even in shadow
        emissiveIntensity: 0.3,
        roughness: 0.08,
        metalness: 0.05,
        transparent: true,
        opacity: 0.68 + Math.random() * 0.28,
        side: THREE.DoubleSide,
      });
    }
    const mesh = new THREE.Mesh(geo, mat);
    // v2.11.1 — scatter in a RING outside the burner footprint when the
    // vessel shattered on a burner (burner radius ≈1.08 world units hid
    // every shard under the solid tower). Off-burner keeps the old scatter.
    const angle  = Math.random() * Math.PI * 2;
    const radius = innerRadius > 0
      ? innerRadius + 0.10 + Math.random() * 0.75
      : 0.04 + Math.random() * 0.40;
    mesh.position.set(
      position.x + Math.cos(angle) * radius,
      0.006 + Math.random() * 0.012, // v2.11 — resting 6 mm up: 1 mm z-fought at distance
      position.z + Math.sin(angle) * radius
    );
    if (useLatheSlices) {
      // v2.13.1 — lay the slice FLAT, curved face up: roll the arc to the TOP
      // (LatheGeometry: x = r·sin φ, so after the −90° tip the arc height is
      // y = r·cos ψ; ψ = 0 is the top), tip it over, then yaw it on the bench.
      // The old random Y-spin left the arc at a random height, so pieces read
      // as thin slivers (probe: median projected area 256 px² ≈ a 16 px square).
      const roll = -phiStart - phiLength / 2 + (Math.random() - 0.5) * 0.5;
      const qRoll = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), roll);
      const qTip = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2 + (Math.random() - 0.5) * 0.2);
      const qYaw = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.random() * Math.PI * 2);
      mesh.quaternion.copy(qYaw).multiply(qTip).multiply(qRoll); // applies roll, then tip, then yaw
    } else {
      mesh.rotation.set(
        (Math.random() - 0.5) * 0.6,
        Math.random() * Math.PI * 2,
        (Math.random() - 0.5) * 0.6
      );
    }
    // v2.12.2 — rest the shard ON the bench: the lathe patch is a curved shell
    // pivoted at the vessel base-centre, and the random Y-spin can point its
    // radial extent straight down, burying the whole piece under the opaque
    // bench (probe: 26% fully buried). Lift so the lowest point rests at 8 mm.
    mesh.updateMatrixWorld(true);
    const shardBox = new THREE.Box3().setFromObject(mesh);
    if (shardBox.min.y < 0.008) mesh.position.y += 0.008 - shardBox.min.y;
    // v2.11 — bornAt on the REAL clock (not lab time): shards vanish 10 s
    // after the bang even if the Time Machine is STOPped. baseOpacity is
    // each shard's own starting opacity so the 8→10 s fade scales from it.
    mesh.userData.bornAt = performance.now();
    mesh.userData.baseOpacity = mat.opacity;
    if (part) mesh.userData.part = part; // v2.12 — "base" | "wall-lower" | "wall-upper" | "neck" | "rim"
    mesh.userData.vesselType = vesselType;
    mesh.castShadow = false;
    mesh.renderOrder = 1;
    scene.add(mesh);
    activeShards.push(mesh);
  }
  console.info(`[lab-shards] spawned ${count} ${vesselType} pieces severity=${severity}`);
}

// ── Clear all glass shard meshes from the scene ──
function clearGlassShards() {
  for (const mesh of activeShards) {
    scene?.remove(mesh);
    mesh.geometry?.dispose();
    mesh.material?.dispose();
  }
  activeShards.length = 0;
  markShadowMapDirty();
}

// ── v2.11 — shards live 10 s, then vanish: fade opacity during seconds
// 8→10, remove + dispose at 10 s. Same dispose pattern as clearGlassShards
// (geometry.dispose() + material.dispose() per mesh — never skip disposal,
// or repeated shatters leak GPU memory). Called from the renderLoop next to
// updateDroplets(); uses performance.now() so the lifetime is real time.
// ──
function updateGlassShards() {
  if (!activeShards.length || !scene) return;
  const now = performance.now();
  for (let i = activeShards.length - 1; i >= 0; i--) {
    const mesh = activeShards[i];
    const ageS = (now - (mesh.userData.bornAt ?? now)) / 1000;
    if (ageS >= 10) {
      scene.remove(mesh);
      mesh.geometry?.dispose();
      mesh.material?.dispose();
      activeShards.splice(i, 1);
      continue;
    }
    if (ageS > 8) {
      const mat = mesh.material;
      if (mat && mat.transparent) {
        mat.opacity = (mesh.userData.baseOpacity ?? 0.8) * Math.max(0, (10 - ageS) / 2);
      }
    }
  }
}

// ── Shatter a vessel: sound + shards + remove from scene ──
function shatterVessel(item, reason = "overheat", tempAtBurst = null) {
  if (!item || item.deleted || item.shattered) {
    // v2.14.3 — a blocked shatter must NEVER be silent. The v2.14.1 live
    // failure (break sound heard, nothing shattered) can only exit here,
    // so log it and toast it: the next console-backed live run settles
    // whether the guard was already set.
    console.warn(`[lab-shatter] blocked: id=${item?.id ?? "none"} deleted=${!!item?.deleted} shattered=${!!item?.shattered} reason=${reason}`);
    if (item?.id) showToast(`⚠️ ${getApparatusDisplayName(item)} (${item.id}) already broken — check the Recycle Bin`);
    return;
  }
  item.shattered = true;

  const name    = getApparatusDisplayName(item);
  const tLim    = GLASS_THERMAL_LIMITS[item.type];
  const pos     = item.group?.position ? item.group.position.clone() : new THREE.Vector3(0, 0, 0);
  const capMl   = item.capacityMl || 250;

  try { playGlassShatterSound(); } catch {} // v2.15.9 — sound can never block the break
  // v2.12 — severity from how far past the limit it went: overheat/cryo use the
  // overshoot past burstC/minC; shock uses the ΔT itself (tempAtBurst IS the ΔT there).
  let delta;
  if (reason === "shock") delta = tempAtBurst ?? (tLim?.shockDeltaC ?? 160);
  else if (reason === "cryo") delta = ((tLim?.minC ?? -18) - 5) - (tempAtBurst ?? ((tLim?.minC ?? -18) - 5));
  else delta = (tempAtBurst ?? tLim?.burstC ?? 505) - (tLim?.burstC ?? 505);
  const severity = delta <= 20 ? "gentle" : ((reason === "shock" ? delta <= 200 : delta <= 100) ? "medium" : "violent");
  // v2.12 — fetch the vessel's own lathe profile (builders are cached) so shards
  // are real slices of this vessel; gas chamber / unknown types fall back to polyhedra.
  let profilePoints = null;
  try {
    const assets = item.type === "flask" ? buildFlaskModelAssets(item.preset, camera, renderer)
      : item.type === "roundflask" ? buildRoundFlaskModelAssets(item.preset, camera, renderer)
      : item.type === "testtube" ? buildTestTubeModelAssets(item.preset, camera, renderer)
      : item.type === "beaker" ? buildBeakerModelAssets(item.preset, camera, renderer)
      : null;
    profilePoints = assets?.profilePoints || null;
  } catch {}
  // v2.11.1 — shards scatter in a ring outside the burner footprint when
  // the vessel shattered on a burner (radiusWorld ≈ 1.08); off-burner the
  // old centred scatter is kept (innerRadius 0).
  const mountedBurner = item.mountedOnBurnerId ? activeApparatusMap.get(item.mountedOnBurnerId) : null;
  try { spawnGlassShards(pos, capMl, mountedBurner?.radiusWorld ?? 0, { vesselType: item.type, profilePoints, severity }); } catch {} // v2.15.9 — shards can never block removal
  item.recycleReason = "shattered"; // v2.11.1 — bin label tells the truth (was hardcoded "Deleted")
  removeToRecycleBin(item.id, { skipAutoFrame: true }); // keep user's current camera/zoom uninterrupted

  // v2.13.1 — name the vessel id in the shatter toast: the display name
  // alone ("250 mL Beaker") cannot tell WHICH beaker shattered when several
  // are on the bench (v2.12.2 retest: set-temp shattered B001 while B002
  // was selected). getApparatusDisplayName itself is NOT changed (35 sites).
  let msg;
  if (reason === "overheat") {
    msg = `💥 ${name} (${item.id}) SHATTERED — thermal limit exceeded! (>${tLim?.burstC ?? "?"}°C)`;
  } else if (reason === "cryo") {
    msg = `💥 ${name} (${item.id}) SHATTERED — cryogenic thermal shock! (<${tLim?.minC ?? "?"}°C)`;
  } else {
    msg = `💥 ${name} (${item.id}) SHATTERED — sudden temperature shock! (ΔT > ${tLim?.shockDeltaC ?? 160}°C)`;
  }
  showToast(msg, 6000); // v2.11.1 — was 4200 ms; survives between screenshots
  lastBurnerReadoutHtml = ""; // v2.11.1 — force the readout rewrite (change guard can never skip it)
  syncBurnerControlRoomUI();
}

// --- ELECTRIC BURNER THERMAL HELPERS & 3D MODEL (Ported from Electric-burner) ---
function computeBurnerPowerW(burnerItem) {
  if (!burnerItem?.burnerState) return 0;
  const b = burnerItem.burnerState;
  const spec = getBurnerFlameSpecById(b.fuelSpecId);
  if (spec.isCombustible === false || (spec.flameTempC ?? 0) <= 0) return 0;
  if (!b.lit || b.intensity <= 0 || b.fuelValve <= 0) return 0;
  const maxW = Number(burnerItem.preset?.capacityMl) || 1200;
  const fuelFactor = Math.max(0, Math.min(1, b.fuelValve / 100));
  const intensityFactor = Math.max(0, Math.min(1, b.intensity / 100));
  return maxW * intensityFactor * Math.pow(fuelFactor, 0.7) * (spec.heatMult ?? 1.0); // v2.15.11 continuous valve (was 25% jump at 1%)
}

function computeBurnerCouplingEff(b) {
  const air = Math.max(0, Math.min(1, (b?.airValve ?? 70) / 100));
  return BURNER_THERMAL_MODEL.minEfficiency +
    air * (BURNER_THERMAL_MODEL.maxEfficiency - BURNER_THERMAL_MODEL.minEfficiency);
}

function computeBurnerFlameTempC(burnerItem) {
  if (!burnerItem?.burnerState) return BURNER_THERMAL_MODEL.ambientC;
  const spec = getBurnerFlameSpecById(burnerItem.burnerState.fuelSpecId);
  if (spec.isCombustible === false || (spec.flameTempC ?? 0) <= 0) {
    return BURNER_THERMAL_MODEL.ambientC;
  }
  const powerW = computeBurnerPowerW(burnerItem);
  if (powerW <= 0) return BURNER_THERMAL_MODEL.ambientC;
  const maxW = Number(burnerItem.preset?.capacityMl) || 1200;
  const powerRatio = Math.max(0, Math.min(1, powerW / (maxW * (spec.heatMult || 1.0))));
  const airNorm = Math.max(0, Math.min(1, (burnerItem.burnerState.airValve ?? 70) / 92));
  const maxTarget = spec.flameTempC;
  const thermalFrac = Math.min(1, (0.20 + 0.80 * powerRatio) * (0.85 + 0.15 * airNorm));
  return Math.min(
    maxTarget,
    BURNER_THERMAL_MODEL.ambientC + (maxTarget - BURNER_THERMAL_MODEL.ambientC) * thermalFrac
  );
}

function getActiveBurners() {
  const res = [];
  for (const it of activeApparatusMap.values()) {
    if (it.type === "burner" && !it.deleted) res.push(it);
  }
  return res;
}

function getPrimaryBurner() {
  if (selectedApparatusId) {
    const sel = activeApparatusMap.get(selectedApparatusId);
    if (sel?.type === "burner" && !sel.deleted) return sel;
  }
  let last = null;
  for (const it of activeApparatusMap.values()) {
    if (it.type === "burner" && !it.deleted) last = it;
  }
  return last;
}

function getActiveScales() {
  const res = [];
  for (const it of activeApparatusMap.values()) {
    if (it.type === "scale" && !it.deleted) res.push(it);
  }
  return res;
}

function getPrimaryScale() {
  if (selectedApparatusId) {
    const sel = activeApparatusMap.get(selectedApparatusId);
    if (sel && sel.type === "scale" && !sel.deleted) return sel;
  }
  let last = null;
  for (const it of activeApparatusMap.values()) {
    if (it.type === "scale" && !it.deleted) last = it;
  }
  return last;
}

function getVesselMountedOnScale(scaleId) {
  for (const it of activeApparatusMap.values()) {
    if (it.type !== "burner" && it.type !== "scale" && !it.deleted && it.mountedOnScaleId === scaleId) return it;
  }
  return null;
}

function findAvailableScaleAt(x, z, excludeVesselId = null, candidateRadius = 0.42) {
  let closest = null;
  let minDist = Infinity;
  for (const sc of getActiveScales()) {
    const occupiedBy = getVesselMountedOnScale(sc.id);
    if (occupiedBy && occupiedBy.id !== excludeVesselId) continue;
    const snapRadius = Math.max(sc.radiusWorld * 0.90, sc.radiusWorld * 0.45 + candidateRadius * 0.65);
    const pan = getScalePanWorldXZ(sc);
    const dist = Math.hypot(x - pan.x, z - pan.z);
    if (dist <= snapRadius && dist < minDist) {
      closest = sc;
      minDist = dist;
    }
  }
  return closest;
}

// ── v2.14.7 — Magnetic Stirrer stations ──
function getActiveStirrers() {
  const res = [];
  for (const it of activeApparatusMap.values()) {
    if (it.type === "stirrer" && !it.deleted) res.push(it);
  }
  return res;
}

function getPrimaryStirrer() {
  if (selectedApparatusId) {
    const sel = activeApparatusMap.get(selectedApparatusId);
    if (sel?.type === "stirrer" && !sel.deleted) return sel;
  }
  let last = null;
  for (const it of activeApparatusMap.values()) {
    if (it.type === "stirrer" && !it.deleted) last = it;
  }
  return last;
}

function getVesselMountedOnStirrer(stirrerId) {
  for (const it of activeApparatusMap.values()) {
    if (it.type !== "burner" && it.type !== "scale" && it.type !== "stirrer" && !it.deleted && it.mountedOnStirrerId === stirrerId) return it;
  }
  return null;
}

function findAvailableStirrerAt(x, z, excludeVesselId = null, candidateRadius = 0.42) {
  let closest = null;
  let minDist = Infinity;
  for (const st of getActiveStirrers()) {
    const occupiedBy = getVesselMountedOnStirrer(st.id);
    if (occupiedBy && occupiedBy.id !== excludeVesselId) continue;
    const snapRadius = Math.max(st.radiusWorld * 0.92, st.radiusWorld * 0.45 + candidateRadius * 0.70);
    const dist = Math.hypot(x - st.position.x, z - st.position.z);
    if (dist <= snapRadius && dist < minDist) {
      closest = st;
      minDist = dist;
    }
  }
  return closest;
}

// ── v2.16.0 — Lab Freezer stations ──
function getActiveFreezers() {
  const res = [];
  for (const it of activeApparatusMap.values()) {
    if (it.type === "freezer" && !it.deleted) res.push(it);
  }
  return res;
}
function getPrimaryFreezer() {
  if (selectedApparatusId) {
    const sel = activeApparatusMap.get(selectedApparatusId);
    if (sel?.type === "freezer" && !sel.deleted) return sel;
  }
  let last = null;
  for (const it of activeApparatusMap.values()) {
    if (it.type === "freezer" && !it.deleted) last = it;
  }
  return last;
}
function getVesselMountedOnFreezer(freezerId) {
  for (const it of activeApparatusMap.values()) {
    if (it.type !== "burner" && it.type !== "scale" && it.type !== "stirrer" && it.type !== "freezer" && !it.deleted && it.mountedOnFreezerId === freezerId) return it;
  }
  return null;
}
function findAvailableFreezerAt(x, z, excludeVesselId = null, candidateRadius = 0.42) {
  let closest = null;
  let minDist = Infinity;
  for (const fz of getActiveFreezers()) {
    const occupiedBy = getVesselMountedOnFreezer(fz.id);
    if (occupiedBy && occupiedBy.id !== excludeVesselId) continue;
    const snapRadius = Math.max(fz.radiusWorld * 0.92, fz.radiusWorld * 0.45 + candidateRadius * 0.70);
    const dist = Math.hypot(x - fz.position.x, z - fz.position.z);
    if (dist <= snapRadius && dist < minDist) {
      closest = fz;
      minDist = dist;
    }
  }
  return closest;
}

function getScalePanWorldXZ(scaleItem) {
  if (!scaleItem) return { x: 0, z: 0 };
  const offZ = scaleItem.scaleState?.panOffsetZ ?? 0;
  const rotY = scaleItem.group?.rotation?.y || 0;
  return {
    x: scaleItem.position.x + Math.sin(rotY) * offZ,
    z: scaleItem.position.z + Math.cos(rotY) * offZ
  };
}

function syncScaleMountedVesselPose(scaleItem) {
  if (!scaleItem || scaleItem.type !== "scale") return;
  const carried = getVesselMountedOnScale(scaleItem.id);
  if (!carried) return;
  const pan = getScalePanWorldXZ(scaleItem);
  carried.position.x = pan.x;
  carried.position.z = pan.z;
  const vBaseY = getVesselBaseY(carried);
  carried.group.position.set(pan.x, vBaseY, pan.z);
  if (thermometerMountedContainerId === carried.id && thermometer3DGroup) {
    thermometer3DGroup.position.set(pan.x, getMountedThermometerY(carried), pan.z);
  }
  if (pipetteMountedContainerId === carried.id && pipette3DGroup) {
    pipette3DGroup.position.set(pan.x, getMountedPipetteY(carried), pan.z);
  }
}

function findAvailableMountStation(x, z, excludeVesselId = null, candidateRadius = 0.42) {
  const b = findAvailableBurnerAt(x, z, excludeVesselId, candidateRadius);
  const s = findAvailableScaleAt(x, z, excludeVesselId, candidateRadius);
  const st = findAvailableStirrerAt(x, z, excludeVesselId, candidateRadius);
  const fz = findAvailableFreezerAt(x, z, excludeVesselId, candidateRadius);
  // Nearest free station wins; a vessel mounts on ONE station at a time.
  const cands = [];
  if (b) cands.push({ kind: "burner", item: b, d: Math.hypot(x - b.position.x, z - b.position.z) });
  if (s) {
    const sp = getScalePanWorldXZ(s);
    cands.push({ kind: "scale", item: s, d: Math.hypot(x - sp.x, z - sp.z) });
  }
  if (st) cands.push({ kind: "stirrer", item: st, d: Math.hypot(x - st.position.x, z - st.position.z) });
  if (fz) cands.push({ kind: "freezer", item: fz, d: Math.hypot(x - fz.position.x, z - fz.position.z) });
  if (!cands.length) return null;
  cands.sort((a, b2) => a.d - b2.d);
  return { kind: cands[0].kind, item: cands[0].item };
}

function getVesselMountedOnBurner(burnerId) {
  for (const it of activeApparatusMap.values()) {
    if (it.type !== "burner" && it.type !== "scale" && !it.deleted && it.mountedOnBurnerId === burnerId) return it;
  }
  return null;
}

function getVesselBaseY(item) {
  if (!item || item.type === "burner" || item.type === "scale" || item.type === "stirrer" || item.type === "freezer") return 0;
  if (item.mountedOnBurnerId) {
    const burner = activeApparatusMap.get(item.mountedOnBurnerId);
    if (burner && !burner.deleted && burner.burnerState) {
      return burner.burnerState.crownWorldY;
    }
  }
  if (item.mountedOnScaleId) {
    const scale = activeApparatusMap.get(item.mountedOnScaleId);
    if (scale && !scale.deleted && scale.scaleState) {
      return scale.scaleState.panWorldY;
    }
  }
  if (item.mountedOnStirrerId) {
    const stirrer = activeApparatusMap.get(item.mountedOnStirrerId);
    if (stirrer && !stirrer.deleted && stirrer.stirrerState) {
      return stirrer.stirrerState.plateTopY;
    }
  }
  if (item.mountedOnFreezerId) {
    const freezer = activeApparatusMap.get(item.mountedOnFreezerId);
    if (freezer && !freezer.deleted && freezer.freezerState) {
      return freezer.freezerState.plateTopY;
    }
  }
  return item.baseY || 0;
}

function getMountedThermometerY(item) {
  if (!item) return 0.15;
  if (item.type === "burner") {
    return (item.burnerState?.crownWorldY ?? 1.48) + 0.12;
  }
  const hW = item.preset.heightMm * SCALE_FACTOR;
  if (item.type === "gaschamber") {
    return getVesselBaseY(item) + hW * 0.56;
  }
  const fillRatio = Math.max(0, Math.min(1.0, (item.liquid?.volumeMl || 0) / item.preset.capacityMl));
  // v2.15.9 — bulb hangs IN the liquid, clear of the base (was 0.14h,
  // visually touching the bottom): floor raised to 0.30h, and with
  // liquid present the bulb sits mid-liquid, never on the glass floor.
  return getVesselBaseY(item) + Math.max(hW * 0.30, hW * (fillRatio * 0.45 + 0.24));
}

function getMountedPipetteY(item) {
  if (!item) return 0.25;
  const hW = item.preset.heightMm * SCALE_FACTOR;
  const curScale = pipette3DGroup ? (pipette3DGroup.scale.y || 0.6) : 0.6;
  const tipLength = 0.38 * curScale;
  return getVesselBaseY(item) + hW * 0.72 + tipLength;
}

function findAvailableBurnerAt(x, z, excludeVesselId = null, candidateRadius = 0.42) {
  let closest = null;
  let minDist = Infinity;
  for (const b of getActiveBurners()) {
    const occupiedBy = getVesselMountedOnBurner(b.id);
    if (occupiedBy && occupiedBy.id !== excludeVesselId) continue;
    const snapRadius = Math.max(b.radiusWorld * 0.92, b.radiusWorld * 0.45 + candidateRadius * 0.70);
    const dist = Math.hypot(x - b.position.x, z - b.position.z);
    if (dist <= snapRadius && dist < minDist) {
      closest = b;
      minDist = dist;
    }
  }
  return closest;
}

function createFlameShapeGeometry(height = 1, radius = 0.08) {
  const pts = [];
  for (let i = 0; i <= 8; i++) {
    const t = i / 8;
    const r = radius * Math.pow(Math.sin(Math.min(1, t * 1.05) * Math.PI), 0.72) * (1 - t * 0.36);
    pts.push(new THREE.Vector2(Math.max(0.0005, r), t * height));
  }
  return new THREE.LatheGeometry(pts, 6);
}

function renderBurnerOledCanvas(canvas, ctx, burnerItem, spec, vessel, powerW) {
  if (!canvas || !ctx || !burnerItem?.burnerState) return;
  const b = burnerItem.burnerState;
  // v2.15.6 — canvas is the full 1024x1280 design res (was half-scale 512x640)
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const w = 1024;
  const h = 1280;
  const isInert = spec.isCombustible === false || (spec.flameTempC ?? 0) <= 0;
  const isLit = !!(b.lit && powerW > 0 && !isInert);
  const heatPct = Math.max(0, Math.min(100, Math.round(b.intensity)));
  const flowPct = Math.max(0, Math.min(100, Math.round(b.fuelValve)));
  const vesselTempC = vessel?.type === "gaschamber"
    ? (vessel.gasState?.temperatureC ?? BURNER_THERMAL_MODEL.ambientC)
    : (vessel?.liquid ? (vessel.liquid.temperatureC ?? BURNER_THERMAL_MODEL.ambientC) : null);

  // Deep Obsidian OLED Canvas (True 0% blur high-contrast clarity at distance)
  ctx.fillStyle = "#03060c";
  ctx.fillRect(0, 0, w, h);

  // Clean Crisp Frame Border
  ctx.strokeStyle = isLit ? spec.innerHex : "#334155";
  ctx.lineWidth = 8;
  ctx.strokeRect(12, 12, w - 24, h - 24);

  // 1. HEADER STATUS STRIP (Power State + Active Gas/Element + Live Watts)
  ctx.fillStyle = isInert
    ? "rgba(100, 116, 139, 0.24)"
    : (isLit ? "rgba(34, 197, 94, 0.22)" : "rgba(100, 116, 139, 0.20)");
  ctx.strokeStyle = isInert ? "#94a3b8" : (isLit ? "#4ade80" : "#64748b");
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(32, 32, 224, 70, 14);
  ctx.fill();
  ctx.stroke();

  ctx.textBaseline = "middle";
  ctx.textAlign = "center";
  ctx.fillStyle = isInert ? "#e2e8f0" : (isLit ? "#4ade80" : "#cbd5e1");
  ctx.font = "900 32px ui-monospace, monospace";
  ctx.fillText(isInert ? "INERT" : (isLit ? "● ACTIVE" : "STANDBY"), 144, 67);

  // Active Gas / 118-Element Tag Pill
  ctx.fillStyle = "rgba(15, 23, 42, 0.96)";
  ctx.strokeStyle = spec.innerHex;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(272, 32, 396, 70, 14);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = spec.innerHex;
  ctx.beginPath();
  ctx.arc(308, 67, 13, 0, Math.PI * 2);
  ctx.fill();

  ctx.textAlign = "left";
  ctx.fillStyle = "#ffffff";
  ctx.font = "900 33px Inter, sans-serif";
  ctx.fillText(spec.z ? `#${spec.z} ${spec.symbol}` : `${spec.symbol} GAS FEED`, 334, 67);

  ctx.textAlign = "right";
  ctx.fillStyle = isLit ? "#fde047" : "#cbd5e1";
  ctx.font = "900 44px ui-monospace, monospace";
  ctx.fillText(`${Math.round(powerW)} W`, w - 36, 67);

  // 2. MAIN TELEMETRY STAGE: LEFT HEAT BAR + RIGHT DUAL-ARC TEMP GAUGE
  // Left Vertical Segmented Power Column
  const barX = 48;
  const barY = 148;
  const barW = 54;
  const segCount = 14;
  const segH = 26;
  const segGap = 9;
  ctx.fillStyle = "rgba(255,255,255,0.05)";
  ctx.beginPath();
  ctx.roundRect(barX - 10, barY - 12, barW + 20, segCount * (segH + segGap) + 16, 14);
  ctx.fill();

  const litSegs = isLit ? Math.round((heatPct / 100) * segCount) : 0;
  for (let i = 0; i < segCount; i++) {
    const sy = barY + (segCount - 1 - i) * (segH + segGap);
    const active = i < litSegs;
    if (active) {
      ctx.fillStyle = i > 10 ? spec.outerHex : (i > 5 ? "#fbbf24" : "#38bdf8");
    } else {
      ctx.fillStyle = "rgba(148, 163, 184, 0.14)";
    }
    ctx.beginPath();
    ctx.roundRect(barX, sy, barW, segH, 6);
    ctx.fill();
  }
  ctx.textAlign = "center";
  ctx.fillStyle = "#94a3b8";
  ctx.font = "700 20px ui-monospace, monospace";
  ctx.fillText(`${heatPct}%`, barX + barW / 2, barY + segCount * (segH + segGap) + 22);

  // Spectrum & Flame Info Column (Mid-Left Card beside Gauge)
  const infoX = 138;
  ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
  ctx.strokeStyle = "rgba(148, 163, 184, 0.18)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(infoX, 148, 332, 232, 16);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = "left";
  ctx.fillStyle = "#cbd5e1";
  ctx.font = "800 25px ui-monospace, monospace";
  ctx.fillText("FLAME SPECTRUM", infoX + 20, 184);
  ctx.fillStyle = "#ffffff";
  ctx.font = "900 33px Inter, sans-serif";
  ctx.fillText(spec.name.slice(0, 16), infoX + 20, 228);
  ctx.fillStyle = spec.innerHex;
  ctx.font = "800 25px ui-monospace, monospace";
  ctx.fillText(spec.wavelengthNm.slice(0, 22), infoX + 20, 272);

  // Live glowing color bar showing core -> inner -> outer flame cone
  const coneGrad = ctx.createLinearGradient(infoX + 20, 0, infoX + 312, 0);
  coneGrad.addColorStop(0, spec.coreHex);
  coneGrad.addColorStop(0.5, spec.innerHex);
  coneGrad.addColorStop(1, spec.outerHex);
  ctx.fillStyle = coneGrad;
  ctx.beginPath();
  ctx.roundRect(infoX + 20, 298, 292, 20, 10);
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.font = "850 25px Inter, sans-serif";
  if (isInert) {
    ctx.fillText("NON-FLAMMABLE", infoX + 20, 344);
  } else {
    ctx.fillText(`MAX ${formatBurnerTemp(spec.flameTempC, burnerTempUnit, 0, true)}`, infoX + 20, 348);
  }

  // Gas Flow Meter Card below Spectrum
  ctx.fillStyle = "rgba(15, 23, 42, 0.90)";
  ctx.strokeStyle = "rgba(148, 163, 184, 0.25)";
  ctx.beginPath();
  ctx.roundRect(infoX, 400, 332, 142, 16);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#e2e8f0";
  ctx.font = "850 25px ui-monospace, monospace";
  ctx.fillText("GAS FLOW", infoX + 20, 436);
  ctx.textAlign = "right";
  ctx.fillStyle = "#7dd3fc";
  ctx.font = "900 38px ui-monospace, monospace";
  ctx.fillText(`${flowPct}%`, infoX + 312, 436);

  ctx.fillStyle = "rgba(51, 65, 85, 0.65)";
  ctx.beginPath();
  ctx.roundRect(infoX + 22, 474, 288, 24, 12);
  ctx.fill();
  const barGrad = ctx.createLinearGradient(infoX + 22, 0, infoX + 310, 0);
  barGrad.addColorStop(0, "#38bdf8");
  barGrad.addColorStop(1, isLit ? spec.innerHex : "#64748b");
  ctx.fillStyle = barGrad;
  ctx.beginPath();
  ctx.roundRect(infoX + 22, 474, Math.max(24, 288 * (flowPct / 100)), 24, 12);
  ctx.fill();

  // Right Hero Circular Dual-Arc Gauge
  const cx = 740;
  const cy = 342;
  const radius = 192;
  const startAng = Math.PI * 0.78;
  const totalSpan = Math.PI * 1.44;

  ctx.lineCap = "round";
  ctx.lineWidth = 28;
  ctx.strokeStyle = "rgba(51, 65, 85, 0.45)";
  ctx.beginPath();
  ctx.arc(cx, cy, radius, startAng, startAng + totalSpan);
  ctx.stroke();

  ctx.lineWidth = 12;
  ctx.strokeStyle = "#38bdf8";
  ctx.beginPath();
  ctx.arc(cx, cy, radius - 28, startAng, startAng + totalSpan * Math.max(0.08, heatPct / 100));
  ctx.stroke();

  const heatFrac = isLit ? Math.max(0.04, heatPct / 100) : 0;
  if (heatFrac > 0) {
    ctx.lineWidth = 28;
    ctx.strokeStyle = spec.innerHex;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, startAng, startAng + totalSpan * heatFrac);
    ctx.stroke();
  }

  ctx.textAlign = "center";
  ctx.fillStyle = "#cbd5e1";
  ctx.font = "800 23px ui-monospace, monospace";
  // The burner shows its OWN set heat, never the vessel's temperature. The vessel's
  // temperature lives on the vessel's own badge and in the COUPLED VESSEL bar below.
  const gaugeLabel = isInert ? "INERT GAS (NO FLAME)" : `FLAME HEAT (${burnerTempUnit === "K" ? "KELVIN" : `°${burnerTempUnit}`})`;
  ctx.fillText(gaugeLabel, cx, cy - 82);

  const liveTempC = isLit ? computeBurnerFlameTempC(burnerItem) : BURNER_THERMAL_MODEL.ambientC;

  const mainTempVal = isLit
    ? formatBurnerTemp(liveTempC, burnerTempUnit, 0, true)
    : formatBurnerTemp(BURNER_THERMAL_MODEL.ambientC, burnerTempUnit, 1, true);

  ctx.fillStyle = "#ffffff";
  ctx.font = mainTempVal.length > 7 ? "900 72px ui-monospace, monospace" : "900 86px ui-monospace, monospace";
  ctx.fillText(mainTempVal, cx, cy - 2);

  // Instant Dual-Unit Sub-Readout (shows Kelvin when in °C/°F, or °C when in K)
  const secondaryUnit = burnerTempUnit === "K" ? "C" : "K";
  const secondaryStr = formatBurnerTemp(liveTempC, secondaryUnit, 0, true);
  ctx.fillStyle = isLit ? "#fde047" : "#7dd3fc";
  ctx.font = "850 31px Inter, sans-serif";
  ctx.fillText(isInert ? "NO COMBUSTION" : `HEAT ${heatPct}% · ${secondaryStr}`, cx, cy + 78);

  // 3. COUPLED VESSEL STATUS BAR (Bold legible typography from far distance)
  ctx.fillStyle = "rgba(15, 23, 42, 0.94)";
  ctx.strokeStyle = vessel ? "rgba(56, 189, 248, 0.55)" : "rgba(148, 163, 184, 0.28)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(138, 566, w - 178, 118, 16);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = "left";
  ctx.fillStyle = "#93c5fd";
  ctx.font = "850 24px ui-monospace, monospace";
  ctx.fillText(vesselTempC != null ? `COUPLED VESSEL · ${formatBurnerTemp(vesselTempC, burnerTempUnit, 1, true)}` : "COUPLED VESSEL", 164, 598);

  if (vessel) {
    ctx.fillStyle = "#ffffff";
    ctx.font = "900 32px Inter, sans-serif";
    if (vessel.type === "gaschamber") {
      const mix = getGasMixtureTelemetry(vessel);
      const tel = mix?.dominant;
      // v2.14.5 — an empty cell reads "Empty", not "—".
      const gasSummary = (mix && (mix.components?.length ?? 0) > 0) ? (mix.summary || tel?.spec.symbol) : "Empty";
      const gasPhase = (mix && (mix.components?.length ?? 0) > 0) ? (mix.phaseSummary || tel?.phase) : "—";
      ctx.fillText(
        `${vessel.preset.label} Gas Cell · ${gasSummary} · ${gasPhase} · ${(mix?.totalPressureAtm ?? tel?.pressureAtm ?? 0).toFixed(1)} atm`,
        164,
        648
      );
    } else {
      const vol = vessel.liquid?.volumeMl ?? 0;
      const liquidTempC = vessel.liquid?.temperatureC ?? 21.5;
      const zoneTag = liquidTempC >= 99.2 ? " · BOILING" : (liquidTempC >= 90 ? " · NEAR BOILING" : "");
      const vesselKind = vessel.type === "flask"
        ? "Flask"
        : (vessel.type === "roundflask"
          ? "Round Flask"
          : (vessel.type === "testtube" ? "Test Tube" : "Beaker"));
      ctx.fillText(`${vessel.preset.label} ${vesselKind} · ${vol > 0 ? formatVolume(vol, false) : "Empty"}${zoneTag}`, 164, 648);
    }
  } else {
    ctx.fillStyle = "#f1f5f9";
    ctx.font = "800 30px Inter, sans-serif";
    ctx.fillText("Ready · Place Beaker, Flask or Tube on Grate", 164, 648);
  }

  // 4. INTERACTIVE PRESET TOUCH BAR (LOW 25% | MED 65% | MAX 100%)
  const presets = [
    { label: "LOW 25%", val: 25, x: 48, active: isLit && heatPct <= 35 },
    { label: "MED 65%", val: 65, x: 368, active: isLit && heatPct > 35 && heatPct < 85 },
    { label: "MAX 100%", val: 100, x: 688, active: isLit && heatPct >= 85 }
  ];
  presets.forEach(p => {
    ctx.fillStyle = p.active ? "rgba(245, 158, 11, 0.30)" : "rgba(15, 23, 42, 0.94)";
    ctx.strokeStyle = p.active ? "#fde047" : "rgba(148, 163, 184, 0.40)";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(p.x, 718, 288, 92, 16);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.fillStyle = p.active ? "#fef08a" : "#ffffff";
    ctx.font = "900 34px ui-monospace, monospace";
    ctx.fillText(p.label, p.x + 144, 766);
  });

  // 5. LOWER TACTILE DECK INDICATORS (Aligned around 3D ON/OFF Switch & Rotary Heat Dial)
  ctx.fillStyle = "rgba(15, 23, 42, 0.94)";
  ctx.beginPath();
  ctx.roundRect(36, 842, w - 72, 396, 20);
  ctx.fill();

  ctx.textAlign = "center";
  ctx.fillStyle = isLit ? "#4ade80" : "#f87171";
  ctx.font = "900 36px Inter, sans-serif";
  ctx.fillText(isLit ? "POWER ON" : "POWER OFF", 242, 1178);

  ctx.fillStyle = "#7dd3fc";
  ctx.font = "900 36px ui-monospace, monospace";
  ctx.fillText(`HEAT ${heatPct}%`, 680, 1178);
}

function createChamferBoxGeometry(width, height, depth, bevel = 0.016) {
  const w = Math.max(0.02, width - bevel * 2);
  const d = Math.max(0.02, depth - bevel * 2);
  const hw = w / 2;
  const hd = d / 2;
  const r = Math.min(bevel * 0.9, hw * 0.35, hd * 0.35);

  const shape = new THREE.Shape();
  shape.moveTo(-hw + r, -hd);
  shape.lineTo(hw - r, -hd);
  shape.quadraticCurveTo(hw, -hd, hw, -hd + r);
  shape.lineTo(hw, hd - r);
  shape.quadraticCurveTo(hw, hd, hw - r, hd);
  shape.lineTo(-hw + r, hd);
  shape.quadraticCurveTo(-hw, hd, -hw, hd - r);
  shape.lineTo(-hw, -hd + r);
  shape.quadraticCurveTo(-hw, -hd, -hw + r, -hd);

  const extrudeH = Math.max(0.005, height - bevel * 2);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: extrudeH,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 3,
    curveSegments: 8
  });
  geo.rotateX(-Math.PI / 2);
  geo.center();
  geo.computeVertexNormals();
  return geo;
}

let sharedContactShadowTex = null;
function createContactShadowTexture() {
  if (typeof document === "undefined") return null;
  if (sharedContactShadowTex) return sharedContactShadowTex;
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext("2d");
  if (!ctx) return null;
  const g = ctx.createRadialGradient(128, 128, 18, 128, 128, 124);
  g.addColorStop(0, "rgba(2, 5, 12, 0.56)");
  g.addColorStop(0.62, "rgba(2, 5, 12, 0.24)");
  g.addColorStop(1, "rgba(2, 5, 12, 0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  sharedContactShadowTex = tex;
  return tex;
}

function create3DBurnerGroup(preset, id) {
  const group = new THREE.Group();
  group.name = `Electric Burner ${id} · ${preset.label}`;
  group.userData.beakerId = id;
  group.userData.apparatusType = "burner";
  group.userData.capacityMl = preset.capacityMl;

  // Keep consistent physical footprint paired cleanly with Beakers & Conical Flasks
  const targetOuterR = (preset.diameterMm / 2) * SCALE_FACTOR;
  const modelScale = targetOuterR / 0.85;

  const machine = new THREE.Group();
  machine.name = "SmartTowerBurnerMachine";
  machine.scale.setScalar(modelScale);

  const darkGraphite = new THREE.MeshStandardMaterial({ color: 0x1b212a, roughness: 0.36, metalness: 0.58 });
  const matteInterior = new THREE.MeshStandardMaterial({ color: 0x10141b, roughness: 0.50, metalness: 0.44 });
  const brushedSteel = new THREE.MeshStandardMaterial({ color: 0x66727f, roughness: 0.38, metalness: 0.88 }); // v2.15.11 darker steel, never reads white
  const satinSteel = new THREE.MeshStandardMaterial({ color: 0x5c6774, roughness: 0.28, metalness: 0.82 });
  const goldTrim = new THREE.MeshStandardMaterial({ color: 0xc8a464, roughness: 0.22, metalness: 0.90 });
  const brassAlloy = new THREE.MeshStandardMaterial({ color: 0xd8b978, roughness: 0.24, metalness: 0.88 });
  const glassBezelMat = new THREE.MeshStandardMaterial({ color: 0x090d14, roughness: 0.14, metalness: 0.24 });
  const rubberMat = new THREE.MeshStandardMaterial({ color: 0x0b0e14, roughness: 0.82, metalness: 0.10 });

  // 1. Solid Grounded Plinth Base & Chamfered Brushed Steel Lower Collar (Zero bottom gap, zero z-fighting!)
  const baseSkirt = new THREE.Mesh(createChamferBoxGeometry(1.16, 0.056, 0.88, 0.014), rubberMat);
  baseSkirt.position.set(0, 0.028, 0);
  baseSkirt.castShadow = true;
  baseSkirt.receiveShadow = true;
  machine.add(baseSkirt);

  const plinthBevelCollar = new THREE.Mesh(createChamferBoxGeometry(1.14, 0.044, 0.86, 0.012), brushedSteel);
  plinthBevelCollar.position.set(0, 0.078, 0);
  machine.add(plinthBevelCollar);

  // 2. Clean Full-Width Sleek Graphite Monolith Chassis (Left C-bay cavity & side protrusions completely removed!)
  const mainBody = new THREE.Mesh(createChamferBoxGeometry(1.00, 1.38, 0.78, 0.018), darkGraphite);
  mainBody.position.set(0, 0.79, -0.02);
  mainBody.castShadow = true;
  mainBody.receiveShadow = true;
  machine.add(mainBody);

  // Clean Flush Brushed Stainless Side Frame Pillars (zero protruding knobs, zero wires)
  const leftRail = new THREE.Mesh(createChamferBoxGeometry(0.068, 1.41, 0.82, 0.015), brushedSteel);
  leftRail.position.set(-0.525, 0.805, -0.01);
  leftRail.castShadow = true;
  machine.add(leftRail);

  const rightRail = new THREE.Mesh(createChamferBoxGeometry(0.068, 1.41, 0.82, 0.015), brushedSteel);
  rightRail.position.set(0.525, 0.805, -0.01);
  rightRail.castShadow = true;
  machine.add(rightRail);

  // 3. Top Brushed Steel Burner Deck + Central Burner Well + Adaptive Heavy-Duty 10L-15L Spider Grate!
  const topDeckBezel = new THREE.Mesh(createChamferBoxGeometry(1.14, 0.044, 0.84, 0.012), brushedSteel);
  topDeckBezel.position.set(0, 1.515, 0);
  machine.add(topDeckBezel);

  const burnerDeckCenterZ = 0.0;
  const burnerWell = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.44, 0.036, 44), matteInterior);
  burnerWell.position.set(0, 1.545, burnerDeckCenterZ);
  machine.add(burnerWell);

  const topGlowRingMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.88 });
  const topGlowRing = new THREE.Mesh(new THREE.TorusGeometry(0.435, 0.014, 12, 48), topGlowRingMat);
  topGlowRing.rotation.x = Math.PI / 2;
  topGlowRing.position.set(0, 1.564, burnerDeckCenterZ);
  machine.add(topGlowRing);

  const supportGrateRing = new THREE.Mesh(new THREE.TorusGeometry(0.41, 0.016, 12, 48), brushedSteel);
  supportGrateRing.rotation.x = Math.PI / 2;
  supportGrateRing.position.set(0, 1.715, burnerDeckCenterZ);
  machine.add(supportGrateRing);

  // 4 Vertical Tripod Standoff Risers elevating support grate visibly above flames like real lab burners
  for (let i = 0; i < 4; i++) {
    const ang = (i * Math.PI) / 2 + Math.PI / 4;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.020, 0.024, 0.17, 12), brushedSteel);
    post.position.set(Math.cos(ang) * 0.42, 1.625, burnerDeckCenterZ + Math.sin(ang) * 0.42);
    machine.add(post);
  }

  // Auto-Expanding Raised Telescoping Support Spider & Heavy Outer Ring for Micro to 15L Vessels!
  const spiderGrateGroup = new THREE.Group();
  spiderGrateGroup.position.set(0, 1.70, burnerDeckCenterZ);
  const spiderArms = [];
  for (let i = 0; i < 4; i++) {
    const ang = (i * Math.PI) / 2 + Math.PI / 4;
    const armGroup = new THREE.Group();
    armGroup.rotation.y = ang;
    const strut = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.022, 0.034), brushedSteel);
    strut.position.set(0.22, 0.0, 0);
    armGroup.add(strut);
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.036, 0.030, 12), satinSteel);
    pad.position.set(0.42, 0.016, 0);
    armGroup.add(pad);
    spiderGrateGroup.add(armGroup);
    spiderArms.push(armGroup);
  }
  const adaptiveCradleRing = new THREE.Mesh(new THREE.TorusGeometry(0.43, 0.016, 12, 48), satinSteel);
  adaptiveCradleRing.rotation.x = Math.PI / 2;
  adaptiveCradleRing.position.y = 0.016;
  spiderGrateGroup.add(adaptiveCradleRing);
  machine.add(spiderGrateGroup);

  // Real wire-gauze disc: the vessel rests ON this, not on bare bars. It grows with the
  // mounted vessel (scaled in syncBurner3DVisuals) so heat spreads across the whole base,
  // exactly like a tripod + gauze in a real lab. Top of the disc is the seating plane.
  const gauzeDisc = new THREE.Mesh(
    new THREE.CylinderGeometry(0.43, 0.43, 0.014, 48),
    new THREE.MeshStandardMaterial({ color: 0x2f333a, metalness: 0.75, roughness: 0.45 })
  );
  gauzeDisc.position.set(0, 1.724, burnerDeckCenterZ);
  gauzeDisc.receiveShadow = true;
  machine.add(gauzeDisc);

  // 4. Full-Width Tilted Glass Widescreen OLED Touchscreen (Spans entire front where cavity used to be!)
  const frontBezel = new THREE.Group();
  frontBezel.position.set(0.0, 0.80, 0.405);
  frontBezel.rotation.x = -0.02;

  const bezelBody = new THREE.Mesh(createChamferBoxGeometry(0.98, 1.24, 0.044, 0.012), glassBezelMat);
  bezelBody.castShadow = true;
  frontBezel.add(bezelBody);

  const bezelTrimFrame = new THREE.Mesh(createChamferBoxGeometry(1.00, 1.26, 0.022, 0.010), satinSteel);
  bezelTrimFrame.position.z = -0.014;
  frontBezel.add(bezelTrimFrame);

  const oledCanvas = document.createElement("canvas");
  oledCanvas.width = 1024; // v2.15.6 HD full design res (was 512x640 half-scale)
  oledCanvas.height = 1280;
  const oledCtx = oledCanvas.getContext("2d");
  const oledTex = hdDisplayTexture(new THREE.CanvasTexture(oledCanvas));

  const screenW = 0.92;
  const screenH = 1.15;
  const oledScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(screenW, screenH),
    new THREE.MeshBasicMaterial({ map: oledTex, toneMapped: false })
  );
  oledScreen.position.z = 0.025;
  frontBezel.add(oledScreen);

  // Clickable 3D Touch Preset Hotspots directly aligned over LOW 25%, MED 65%, MAX 100% buttons (y ~ 764 / 1280)
  const presetY = (0.5 - 764 / 1280) * screenH;
  [
    { ctrl: "preset_low", xFrac: 192 / 1024 },
    { ctrl: "preset_med", xFrac: 512 / 1024 },
    { ctrl: "preset_max", xFrac: 832 / 1024 }
  ].forEach(cfg => {
    const hitPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(0.26, 0.11),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitPlane.position.set((cfg.xFrac - 0.5) * screenW, presetY, 0.036);
    hitPlane.userData.burnerControl = cfg.ctrl;
    frontBezel.add(hitPlane);
  });

  // Tactile Front ON/OFF Rocker Button + Chrome Surround (Bottom-Left of full-width OLED bezel)
  const powerX = -0.24;
  const ctrlY = -0.395;
  const powerCollar = new THREE.Mesh(new THREE.BoxGeometry(0.185, 0.135, 0.022), brushedSteel);
  powerCollar.position.set(powerX, ctrlY, 0.028);
  powerCollar.userData.burnerControl = "power";
  frontBezel.add(powerCollar);

  const powerRocker = new THREE.Mesh(createChamferBoxGeometry(0.16, 0.112, 0.040, 0.008), darkGraphite);
  powerRocker.position.set(powerX, ctrlY, 0.042);
  powerRocker.userData.burnerControl = "power";
  frontBezel.add(powerRocker);

  const powerLedMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x000000,
    emissiveIntensity: 0,
    roughness: 0.2
  });
  const powerLed = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.020, 0.016), powerLedMat);
  powerLed.position.set(powerX, ctrlY - 0.032, 0.060);
  powerLed.userData.burnerControl = "power";
  frontBezel.add(powerLed);

  const powerHit = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, 0.24, 0.16),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  powerHit.position.set(powerX, ctrlY, 0.06);
  powerHit.userData.burnerControl = "power";
  frontBezel.add(powerHit);

  // Machined Cyan-Halo Rotary Heat Dial + Radial Scale Ticks (Bottom-Right of full-width OLED bezel)
  const dialX = 0.165;
  const dimmerControl = new THREE.Group();
  dimmerControl.position.set(dialX, ctrlY, 0.044);

  const dialKnob = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.092, 0.058, 36), brushedSteel);
  dialKnob.rotation.x = Math.PI / 2;
  dialKnob.userData.burnerControl = "dimmer";
  dimmerControl.add(dialKnob);

  const dialFace = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.064, 0.062, 36), darkGraphite);
  dialFace.rotation.x = Math.PI / 2;
  dialFace.userData.burnerControl = "dimmer";
  dimmerControl.add(dialFace);

  const dialPointer = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.054, 0.024), goldTrim);
  dialPointer.position.set(0, 0.036, 0.030);
  dialPointer.userData.burnerControl = "dimmer";
  dimmerControl.add(dialPointer);

  frontBezel.add(dimmerControl);

  const dialHaloMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.94 });
  const dialHalo = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.011, 10, 36), dialHaloMat);
  dialHalo.position.set(dialX, ctrlY, 0.028);
  frontBezel.add(dialHalo);

  for (let i = 0; i < 7; i++) {
    const a = THREE.MathUtils.degToRad(-135 + (270 * i) / 6);
    const tick = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.026, 0.010), brushedSteel);
    tick.position.set(
      dialX + Math.sin(a) * 0.132,
      ctrlY + Math.cos(a) * 0.132,
      0.028
    );
    tick.rotation.z = -a;
    frontBezel.add(tick);
  }

  const dimmerHit = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.16, 0.18, 24),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  dimmerHit.rotation.x = Math.PI / 2;
  dimmerHit.position.set(dialX, ctrlY, 0.06);
  dimmerHit.userData.burnerControl = "dimmer";
  frontBezel.add(dimmerHit);

  machine.add(frontBezel);

  // 5. Dual Concentric Burner Port Crown & Additive 3-Layer Dynamic Flames on Top Deck
  const flameRig = new THREE.Group();
  flameRig.position.set(0, 1.552, burnerDeckCenterZ);
  flameRig.visible = false;

  const outerFlameGeo = createFlameShapeGeometry(0.28, 0.050);
  const innerFlameGeo = createFlameShapeGeometry(0.21, 0.032);
  const coreFlameGeo = createFlameShapeGeometry(0.14, 0.018);

  const outerFlameMat = new THREE.MeshBasicMaterial({
    color: 0x1e5fd6,
    transparent: true,
    opacity: 0.74,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const innerFlameMat = new THREE.MeshBasicMaterial({
    color: 0x47b7ff,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const coreFlameMat = new THREE.MeshBasicMaterial({
    color: 0xd9f1ff,
    transparent: true,
    opacity: 0.94,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });

  const flameTongues = [];
  const portRings = [
    { radius: 0.34, count: 12, scale: 1.0 },
    { radius: 0.21, count: 6, scale: 0.82 }
  ];
  const totalFlames = portRings.reduce((acc, r) => acc + r.count, 0);

  const outerInstMesh = new THREE.InstancedMesh(outerFlameGeo, outerFlameMat, totalFlames);
  const innerInstMesh = new THREE.InstancedMesh(innerFlameGeo, innerFlameMat, totalFlames);
  const coreInstMesh = new THREE.InstancedMesh(coreFlameGeo, coreFlameMat, totalFlames);
  outerInstMesh.frustumCulled = false;
  innerInstMesh.frustumCulled = false;
  coreInstMesh.frustumCulled = false;
  flameRig.add(outerInstMesh, innerInstMesh, coreInstMesh);

  let flameIdx = 0;
  const initDummy = new THREE.Object3D();
  portRings.forEach((ringCfg, ringIdx) => {
    for (let i = 0; i < ringCfg.count; i++) {
      const a = (i / ringCfg.count) * Math.PI * 2 + ringIdx * 0.14;
      const px = Math.cos(a) * ringCfg.radius;
      const pz = Math.sin(a) * ringCfg.radius;

      const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.020, 0.024, 0.024, 10), brassAlloy);
      nozzle.position.set(px, 1.550, burnerDeckCenterZ + pz);
      machine.add(nozzle);

      const leanX = Math.sin(a) * 0.04;
      const leanZ = -Math.cos(a) * 0.04;
      initDummy.position.set(px, 0.01, pz);
      initDummy.rotation.set(leanX, 0, leanZ);
      initDummy.scale.setScalar(ringCfg.scale);
      initDummy.updateMatrix();
      outerInstMesh.setMatrixAt(flameIdx, initDummy.matrix);
      innerInstMesh.setMatrixAt(flameIdx, initDummy.matrix);
      coreInstMesh.setMatrixAt(flameIdx, initDummy.matrix);

      flameTongues.push({
        idx: flameIdx,
        px,
        pz,
        phase: (i * 0.73 + ringIdx * 1.9) % (Math.PI * 2),
        leanX,
        leanZ,
        ringRadius: ringCfg.radius,
        baseScale: ringCfg.scale
      });
      flameIdx++;
    }
  });
  outerInstMesh.instanceMatrix.needsUpdate = true;
  innerInstMesh.instanceMatrix.needsUpdate = true;
  coreInstMesh.instanceMatrix.needsUpdate = true;

  const flameLight = new THREE.PointLight(0x3f8fff, 0, 5.5);
  flameLight.position.set(0, 0.32, 0);
  flameRig.add(flameLight);

  machine.add(flameRig);
  machine.position.y = 0.005; // Clean micron clearance above Iron bench depth plane
  group.add(machine);

  // Subtle Grounded Contact Shadow Anchoring the Burner onto the Bench
  const shadowTex = createContactShadowTexture();
  if (shadowTex) {
    const contactDisc = new THREE.Mesh(
      new THREE.CircleGeometry(targetOuterR * 1.08, 48),
      new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, opacity: 0.8, depthWrite: false })
    );
    contactDisc.rotation.x = -Math.PI / 2;
    contactDisc.position.y = 0.002;
    contactDisc.renderOrder = 0;
    group.add(contactDisc);
  }

  // 6. Highlight / Warning Ground Ring
  const ringRadius = targetOuterR * 1.15;
  const indMaterial = new THREE.MeshBasicMaterial({
    color: COLOR_MINT,
    transparent: true,
    opacity: 0.88,
    side: THREE.DoubleSide,
    depthWrite: false
  });
  const selectionGeo = new THREE.RingGeometry(0.95, 1.07, 64);
  const selectionMesh = new THREE.Mesh(selectionGeo, indMaterial);
  selectionMesh.rotation.x = -Math.PI / 2;
  selectionMesh.scale.set(ringRadius, ringRadius, 1);
  selectionMesh.position.y = 0.007;
  selectionMesh.visible = false;
  selectionMesh.renderOrder = 1;
  selectionMesh.userData.isHighlightRing = true;
  group.add(selectionMesh);

  group.traverse(child => {
    if (child.isMesh) {
      child.userData.beakerId = id;
      child.frustumCulled = false; // Prevent rotated sub-meshes from culling near screen edges
    }
  });

  group.userData.burnerRefs = {
    modelScale,
    crownWorldY: 1.731 * modelScale,
    powerRocker,
    powerLedMat,
    dimmerControl,
    dialHaloMat,
    topGlowRingMat,
    spiderArms,
    adaptiveCradleRing,
    gauzeDisc,
    currentSupportScale: 1.0,
    oledCanvas,
    oledCtx,
    oledTex,
    lastOledRedrawMs: 0,
    lastOledSignature: "",
    lastOledControlSig: "",
    lastVisualStaticSig: "",
    flameRig,
    flameTongues,
    outerInstMesh,
    innerInstMesh,
    coreInstMesh,
    flameLight,
    outerFlameMat,
    innerFlameMat,
    coreFlameMat,
    powerHit,
    dimmerHit
  };

  return group;
}

const _flameDummy = new THREE.Object3D();

// v2.9 — the flame runs on LAB time (labTimeSec = simTimeSec): at ¼× the
// tongues flicker slowly, at 10× they shimmer fast, and at STOP (0×) the
// flicker freezes while the light's base term stays on (the flame is still
// lit, time is just not passing). The OLED redraw pacing below deliberately
// stays on the REAL clock — at 50× lab time the 480 ms gate would pass
// every ~10 real ms and spike texture uploads.
function syncBurner3DVisuals(burnerItem, labTimeSec = 0) {
  if (!burnerItem?.group || !burnerItem?.burnerState) return;
  const refs = burnerItem.group.userData?.burnerRefs;
  if (!refs) return;

  const b = burnerItem.burnerState;
  const spec = getBurnerFlameSpecById(b.fuelSpecId);
  const powerW = computeBurnerPowerW(burnerItem);
  const maxW = (Number(burnerItem.preset?.capacityMl) || 1200) * (spec.heatMult ?? 1.0);
  const intensity = Math.max(0, Math.min(1, powerW / Math.max(1, maxW)));
  const isLit = !!(b.lit && powerW > 0);

  // Auto-Expand Top Spider Support Arms & Cradle Ring smoothly (skip transform churn once settled)
  const vessel = getVesselMountedOnBurner(burnerItem.id);
  const targetSupportScale = vessel
    ? Math.max(1.0, Math.min(3.8, (vessel.radiusWorld * 0.94) / (0.43 * refs.modelScale)))
    : 1.0;
  if (Math.abs(targetSupportScale - refs.currentSupportScale) > 0.002) {
    refs.currentSupportScale += (targetSupportScale - refs.currentSupportScale) * 0.18;
    const sScale = refs.currentSupportScale;
    if (refs.adaptiveCradleRing) {
      refs.adaptiveCradleRing.scale.set(sScale, sScale, 1);
    }
    if (refs.gauzeDisc) {
      refs.gauzeDisc.scale.set(sScale, 1, sScale);
    }
    if (refs.spiderArms) {
      for (let i = 0; i < refs.spiderArms.length; i++) {
        refs.spiderArms[i].scale.set(sScale, 1, 1);
      }
    }
  }
  const sScale = refs.currentSupportScale;

  // Only update static materials & knob transforms when burner spec/state actually changes
  const staticSig = `${spec.id}|${isLit}|${!!b.lit}|${Math.round(b.intensity)}|${Math.round(b.fuelValve)}|${Math.round(b.airValve)}`;
  if (staticSig !== refs.lastVisualStaticSig) {
    refs.lastVisualStaticSig = staticSig;
    if (refs.outerFlameMat) refs.outerFlameMat.color.set(spec.outerHex);
    if (refs.innerFlameMat) refs.innerFlameMat.color.set(spec.innerHex);
    if (refs.coreFlameMat) refs.coreFlameMat.color.set(spec.coreHex);
    if (refs.flameLight) refs.flameLight.color.set(spec.lightHex);
    if (refs.topGlowRingMat) {
      refs.topGlowRingMat.color.set(isLit ? spec.innerHex : "#38bdf8");
      refs.topGlowRingMat.opacity = isLit ? 0.95 : 0.45;
    }
    if (refs.dialHaloMat) {
      refs.dialHaloMat.color.set(isLit ? spec.innerHex : "#38bdf8");
      refs.dialHaloMat.opacity = isLit ? 0.95 : 0.65;
    }

    // Physical front rocker tilt + LED strip glow
    refs.powerRocker.rotation.x = b.lit ? -0.18 : 0.16;
    refs.powerLedMat.color.set(b.lit ? spec.innerHex : "#334155");
    refs.powerLedMat.emissive.set(b.lit ? spec.outerHex : "#000000");
    refs.powerLedMat.emissiveIntensity = b.lit ? 2.0 : 0;

    // Rotary dimmer knob angle (-135 deg to +135 deg)
    const knobAngle = THREE.MathUtils.degToRad(-135 + (270 * b.intensity) / 100);
    refs.dimmerControl.rotation.z = -knobAngle;
  }

  // Instant redraw on control/spec/vessel change; pace continuous temp uploads (>= 480 ms & >= 60 ms globally)
  // Repaint when the SET heat changes, not when the vessel warms: the OLED shows the
  // burner's own flame temperature.
  const flameTempC = isLit ? computeBurnerFlameTempC(burnerItem) : BURNER_THERMAL_MODEL.ambientC;
  const displayTempKey = String(Math.round(flameTempC));
  const controlSig = `${b.lit}|${Math.round(b.intensity)}|${Math.round(b.fuelValve)}|${spec.id}|${burnerTempUnit}|${vessel?.id || "none"}`;
  const sig = `${controlSig}|${displayTempKey}|${Math.round(powerW)}`;
  const nowMs = performance.now(); // OLED pacing: REAL clock, not lab time (see above).
  const controlChanged = controlSig !== refs.lastOledControlSig;
  if (
    refs.oledCanvas &&
    refs.oledCtx &&
    refs.oledTex &&
    sig !== refs.lastOledSignature &&
    (controlChanged || refs.lastOledRedrawMs === 0 || (nowMs - refs.lastOledRedrawMs >= 480 && nowMs - lastLiveTexUploadMs >= 60))
  ) {
    renderBurnerOledCanvas(refs.oledCanvas, refs.oledCtx, burnerItem, spec, vessel, powerW);
    refs.oledTex.needsUpdate = true;
    refs.lastOledSignature = sig;
    refs.lastOledControlSig = controlSig;
    refs.lastOledRedrawMs = nowMs;
    lastLiveTexUploadMs = nowMs;
  }

  // Spread the flame ring out to the mounted vessel's own radius so the flames wrap
  // the base and lick up its sides (like a real tripod + gauze setup), instead of
  // staying as a small central cluster. Gas chambers get their wider steel flange
  // radius so flames wrap outside the flange instead of dying inside it. Without a
  // vessel, keep the old support-based spread.
  const vesselRadiusWorld = vessel ? vessel.radiusWorld * (vessel.type === "gaschamber" ? 1.12 : 1) : 0;
  // v2.15.9 — outer flame ring sits OUTSIDE the vessel wall (cone edge
  // clears the glass); inner-ring tongues are height-capped below the
  // vessel base in the loop below, so no flame renders inside the glass.
  const flameSpread = vesselRadiusWorld > 0
    ? Math.max(1, Math.min(3.2, (vesselRadiusWorld + 0.10) / (0.34 * refs.modelScale)))
    : 1 + Math.min(1.4, (sScale - 1) * 0.42);
  // Outward lean grows with the ring: wide vessels get flames that splay out around the base.
  const flameLeanK = vesselRadiusWorld > 0 ? 1 + Math.min(1.6, (flameSpread - 1) * 1.6) : 1;
  refs.flameRig.scale.set(flameSpread, 1.0, flameSpread);
  refs.flameRig.visible = isLit;
  if (isLit) {
    const airRatio = Math.max(0, Math.min(1, b.airValve / 100));
    const widthOuter = 0.85 + intensity * 0.35;
    const widthInner = 0.76 + airRatio * 0.20;
    const widthCore = 0.56 + airRatio * 0.16;
    for (let i = 0; i < refs.flameTongues.length; i++) {
      const t = refs.flameTongues[i];
      // Higher floor: even at LOW the flame tips must clear the vessel base instead of
      // dying underneath it. MAX height stays about the same as before.
      let targetH = (0.62 + intensity * 1.05) * t.baseScale;
      // v2.15.9 — tongue inside the vessel footprint: cap its tip below
      // the vessel base (flame geometry is 0.28 tall; base sits 0.179
      // local units above the flame rig) so it heats from underneath
      // and never pokes through the glass interior.
      const tongueRadiusWorld = (t.ringRadius ?? 0.34) * flameSpread * refs.modelScale;
      if (vesselRadiusWorld > 0 && tongueRadiusWorld < vesselRadiusWorld + 0.02) {
        targetH = Math.min(targetH, 0.60);
      }
      const flicker = prefersReducedMotion
        ? 1
        : 1 + Math.sin(labTimeSec * 16 + t.phase) * 0.065 + Math.sin(labTimeSec * 25 + t.phase * 1.6) * 0.03;
      const h = targetH * flicker;
      const rx = prefersReducedMotion ? t.leanX * flameLeanK : t.leanX * flameLeanK + Math.sin(labTimeSec * 12 + t.phase) * 0.022;
      const rz = prefersReducedMotion ? t.leanZ * flameLeanK : t.leanZ * flameLeanK + Math.sin(labTimeSec * 14 + t.phase * 1.4) * 0.022;

      _flameDummy.position.set(t.px, 0.01, t.pz);
      _flameDummy.rotation.set(rx, 0, rz);

      _flameDummy.scale.set(widthOuter, h, widthOuter);
      _flameDummy.updateMatrix();
      refs.outerInstMesh?.setMatrixAt(t.idx, _flameDummy.matrix);

      _flameDummy.scale.set(widthInner, h * 0.78, widthInner);
      _flameDummy.updateMatrix();
      refs.innerInstMesh?.setMatrixAt(t.idx, _flameDummy.matrix);

      _flameDummy.scale.set(widthCore, h * 0.58, widthCore);
      _flameDummy.updateMatrix();
      refs.coreInstMesh?.setMatrixAt(t.idx, _flameDummy.matrix);
    }
    if (refs.outerInstMesh) refs.outerInstMesh.instanceMatrix.needsUpdate = true;
    if (refs.innerInstMesh) refs.innerInstMesh.instanceMatrix.needsUpdate = true;
    if (refs.coreInstMesh) refs.coreInstMesh.instanceMatrix.needsUpdate = true;
    refs.flameLight.intensity = 0.75 + intensity * 1.45 + (prefersReducedMotion ? 0 : Math.sin(labTimeSec * 15) * 0.08);
  } else {
    refs.flameLight.intensity = 0;
  }
}

function populateBurnerSpectraSelect(filterQuery = "", selectedId = null) {
  const select = $("#burner-element-select");
  if (!select) return;

  const q = String(filterQuery || "").trim().toLowerCase();
  const activeId = selectedId || (getPrimaryBurner()?.burnerState?.fuelSpecId) || defaultBurnerSettings.fuelSpecId;

  const matches = item => {
    if (!q) return true;
    const zStr = item.z != null ? String(item.z) : "";
    return item.name.toLowerCase().includes(q)
      || item.symbol.toLowerCase().includes(q)
      || item.groupLabel.toLowerCase().includes(q)
      || item.wavelengthNm.toLowerCase().includes(q)
      || item.role.toLowerCase().includes(q)
      || zStr === q
      || `z=${zStr}`.includes(q);
  };

  const matchedGases = LAB_BURNER_GASES.filter(matches);
  const matchedElements = PERIODIC_FLAME_ELEMENTS.filter(matches);
  const totalCount = matchedGases.length + matchedElements.length;

  const formatGasOpt = g => {
    const capTxt = g.isCombustible ? `Max ${formatBurnerTemp(g.flameTempC, burnerTempUnit, 0, true)}` : "Inert · Non-Flammable";
    return `<option value="${g.id}"${g.id === activeId ? " selected" : ""}>${g.symbol} · ${g.name} (${capTxt})</option>`;
  };

  const parts = [];
  if (matchedGases.length) {
    const groups = [
      "Chemistry Lab Fuel Gases",
      "High-Temp Oxidizer Flames",
      "Inert / Non-Flammable Lab Gases"
    ];
    groups.forEach(groupName => {
      const items = matchedGases.filter(g => g.groupLabel === groupName);
      if (items.length) {
        parts.push(`<optgroup label="${groupName} (${items.length})">${items.map(formatGasOpt).join("")}</optgroup>`);
      }
    });
  }
  if (matchedElements.length) {
    parts.push(
      `<optgroup label="Lab Flame Tests & Elements (${matchedElements.length} · Z=1..118)">${
        matchedElements.map(el =>
          `<option value="${el.id}"${el.id === activeId ? " selected" : ""}>${el.z}. ${el.name} · ${el.isCombustible ? `Max ${formatBurnerTemp(el.flameTempC, burnerTempUnit, 0, true)}` : "Inert"} · ${el.wavelengthNm}</option>`
        ).join("")
      }</optgroup>`
    );
  }
  if (!totalCount) {
    parts.push(`<option value="${activeId}">No match — type gas (CH₄, O₂, H₂, CO, N₂) or 1..118</option>`);
  }

  select.innerHTML = parts.join("");
  if (totalCount && [...select.options].some(o => o.value === activeId)) {
    select.value = activeId;
  }
}

let lastBurnerCtrlSig = "";
let lastBurnerReadoutHtml = "";

function syncBurnerControlRoomUI() {
  const burner = getPrimaryBurner();
  const state = burner ? burner.burnerState : defaultBurnerSettings;
  const spec = getBurnerFlameSpecById(state.fuelSpecId);
  const powerW = burner ? computeBurnerPowerW(burner) : 0;
  const isInert = spec.isCombustible === false || (spec.flameTempC ?? 0) <= 0;
  const isLit = !!(burner && state.lit && powerW > 0 && !isInert);
  const mounted = burner ? getVesselMountedOnBurner(burner.id) : null;

  const ctrlSig = `${burner?.id || "none"}|${burner?.preset?.label || ""}|${burnerTempUnit}|${spec.id}|${isLit}|${state.lit}|${Math.round(state.intensity)}|${Math.round(state.fuelValve)}|${Math.round(powerW)}`;
  if (ctrlSig !== lastBurnerCtrlSig) {
    lastBurnerCtrlSig = ctrlSig;

    document.querySelectorAll("[data-burner-unit]").forEach(btn => {
      btn.classList.toggle("is-active", btn.dataset.burnerUnit === burnerTempUnit);
    });

    const statusPill = $("#burner-live-status");
    if (statusPill) {
      statusPill.textContent = isInert
        ? `INERT · ${spec.symbol}`
        : (isLit ? `${Math.round(powerW)} W · ${spec.symbol}` : `STANDBY · ${spec.symbol}`);
      statusPill.classList.toggle("is-lit", isLit);
    }

    const toggleBtn = $("#burner-power-toggle");
    const powerLabel = $("#burner-power-label");
    if (toggleBtn) {
      toggleBtn.classList.toggle("is-lit", isLit);
      toggleBtn.setAttribute("aria-pressed", String(isLit));
    }
    if (powerLabel) {
      powerLabel.textContent = isInert ? "INERT (NO FIRE)" : (state.lit ? "IGNITION: ON" : "IGNITION: OFF");
    }

    const unitLabel = $("#burner-selected-unit");
    if (unitLabel) {
      unitLabel.textContent = burner
        ? `${burner.id} · ${burner.preset.label}`
        : "No burner on bench";
    }

    document.querySelectorAll("[data-flame-id]").forEach(chip => {
      chip.classList.toggle("is-active", chip.dataset.flameId === spec.id);
    });

    const elSelect = $("#burner-element-select");
    if (elSelect && elSelect.options.length <= 1) {
      populateBurnerSpectraSelect("", spec.id);
    } else if (elSelect && elSelect.value !== spec.id) {
      if (elSelect.querySelector(`option[value="${CSS.escape(spec.id)}"]`)) {
        elSelect.value = spec.id;
      }
    }

    const specBadge = $("#burner-spectrum-badge");
    if (specBadge) {
      specBadge.textContent = isInert
        ? `${spec.symbol} · INERT`
        : `${spec.z ? `#${spec.z} ${spec.symbol}` : spec.symbol} · ${spec.wavelengthNm.split(" ")[0]} nm`;
      specBadge.style.borderColor = spec.innerHex;
      specBadge.style.color = spec.coreHex;
    }

    const flameOrb = $("#burner-flame-orb");
    if (flameOrb) {
      flameOrb.style.background = `radial-gradient(circle at 45% 40%, ${spec.coreHex} 0%, ${spec.innerHex} 45%, ${spec.outerHex} 92%)`;
      flameOrb.style.boxShadow = isInert ? "none" : `0 0 14px ${spec.innerHex}`;
    }

    const specName = $("#burner-spectrum-name");
    if (specName) specName.textContent = spec.z ? `Element #${spec.z} · ${spec.name}` : `${spec.name} (${spec.symbol})`;
    const specDetail = $("#burner-spectrum-detail");
    if (specDetail) specDetail.textContent = spec.note || `${spec.wavelengthNm} · ${spec.flameTempC}°C`;

    const maxCEl = $("#burner-max-c");
    const maxFEl = $("#burner-max-f");
    const maxKEl = $("#burner-max-k");
    if (isInert) {
      if (maxCEl) maxCEl.textContent = "Non-Flammable";
      if (maxFEl) maxFEl.textContent = "Non-Flammable";
      if (maxKEl) maxKEl.textContent = "Inert Gas";
    } else {
      if (maxCEl) maxCEl.textContent = `${spec.flameTempC} °C`;
      if (maxFEl) maxFEl.textContent = `${Math.round(spec.flameTempC * 9 / 5 + 32)} °F`;
      if (maxKEl) maxKEl.textContent = `${Math.round(spec.flameTempC + 273.15)} K`;
    }

    const autoIgniteEl = $("#burner-autoignite-val");
    if (autoIgniteEl) {
      if (isInert) {
        autoIgniteEl.textContent = spec.boilingPointC != null ? `Inert (B.P. ${formatBurnerTemp(spec.boilingPointC, burnerTempUnit, 1)})` : "Non-Flammable";
      } else if (spec.autoIgnitionC != null) {
        autoIgniteEl.textContent = burnerTempUnit === "C"
          ? (spec.autoIgnitionRange || formatBurnerTemp(spec.autoIgnitionC, "C", 0))
          : formatBurnerTemp(spec.autoIgnitionC, burnerTempUnit, 0);
      } else {
        autoIgniteEl.textContent = spec.autoIgnitionRange || spec.role;
      }
    }

    const liveFlameC = (burner && isLit) ? computeBurnerFlameTempC(burner) : BURNER_THERMAL_MODEL.ambientC;
    const rangeValEl = $("#burner-range-val");
    if (rangeValEl) {
      if (isInert) {
        rangeValEl.textContent = `${formatBurnerTemp(BURNER_THERMAL_MODEL.ambientC, burnerTempUnit, 1)} (No Combustion)`;
      } else {
        rangeValEl.textContent = `${formatBurnerTemp(liveFlameC, burnerTempUnit, 0)} / ${formatBurnerTemp(spec.flameTempC, burnerTempUnit, 0)}`;
      }
    }

    document.querySelectorAll("[data-intensity-preset]").forEach(btn => {
      btn.classList.toggle("is-active", Math.round(state.intensity) === Number(btn.dataset.intensityPreset));
    });

    const intensitySlider = $("#burner-intensity-slider");
    const intensityVal = $("#burner-intensity-val");
    if (intensitySlider) intensitySlider.value = String(Math.round(state.intensity));
    if (intensityVal) intensityVal.textContent = `${Math.round(state.intensity)}%`;

    const fuelSlider = $("#burner-fuel-slider");
    const fuelVal = $("#burner-fuel-val");
    if (fuelSlider) fuelSlider.value = String(Math.round(state.fuelValve));
    if (fuelVal) fuelVal.textContent = `${Math.round(state.fuelValve)}%`;
  }

  const readout = $("#burner-target-readout");
  if (readout) {
    let nextHtml = "";
    if (!burner) {
      nextHtml = isInert
        ? `Selected: <strong>${spec.name}</strong> (Non-Flammable Inert Gas — does not ignite in a burner).`
        : `Selected: <strong>${spec.name}</strong> · Max <strong>${formatBurnerTemp(spec.flameTempC, burnerTempUnit, 0)}</strong>. Click <strong>IGNITION: ON</strong> to start.`;
    } else if (mounted) {
      const tempC = mounted.type === "gaschamber"
        ? (mounted.gasState?.temperatureC ?? BURNER_THERMAL_MODEL.ambientC)
        : (mounted.liquid?.temperatureC ?? BURNER_THERMAL_MODEL.ambientC);
      const vol = mounted.liquid?.volumeMl ?? 0;
      // v2.10 — the readout states the boiling point BEFORE it boils, so the
      // user knows from the temperature what will happen: "Boils at 100 °C"
      // below 90 °C, "NEAR BOILING" 90–99.2 °C, "BOILING" at 99.2 °C+.
      const phaseTxt = vol > 0
        ? (tempC >= 99.2 ? " · BOILING" : (tempC >= 90 ? " · NEAR BOILING" : " · Boils at 100 °C"))
        : "";
      // Burner readout shows the SET heat first; the vessel's own temperature is a
      // labelled second value, never the headline.
      const setFlameC = isLit ? computeBurnerFlameTempC(burner) : BURNER_THERMAL_MODEL.ambientC;
      const lowWaterTxt = vol > 0 && vol < 10 ? " · ⚠️ LOW WATER" : "";
      // v2.11 — the burst limit is written on the readout itself, so the
      // user sees "Breaks at 505 °C" BEFORE the glass gets there.
      const tLimMounted = GLASS_THERMAL_LIMITS[mounted.type];
      const breaksTxt = tLimMounted ? ` · Breaks below ${tLimMounted.minC} °C · breaks above ${tLimMounted.burstC} °C` : ""; // v2.16.1 — cold + hot limits together
      nextHtml = `Heating <strong>${getApparatusDisplayName(mounted)} (${mounted.id})</strong> with <strong>${spec.symbol}</strong> · Set <strong>${formatBurnerTemp(setFlameC, burnerTempUnit, 0)}</strong> · Vessel <strong>${formatBurnerTemp(tempC, burnerTempUnit, 1)}</strong>${vol > 0 ? ` (${formatVolume(vol)})` : " (Empty)"}${phaseTxt}${lowWaterTxt}${breaksTxt}`;
    } else if (isInert) {
      nextHtml = `Burner <strong>${burner.id}</strong> (${spec.symbol} · <strong>Non-Flammable Inert Gas</strong>). Switch to CH₄, H₂, C₃H₈, etc. to burn.`;
    } else {
      const liveFlameC = isLit ? computeBurnerFlameTempC(burner) : BURNER_THERMAL_MODEL.ambientC;
      // Persistent near-but-not-mounted warning: a vessel sitting next to a
      // lit burner warms by proximity only (cap ~339 °C) — the user must see
      // here, not just in a toast, that it is not mounted.
      const nearVessel = [...activeApparatusMap.values()].find(it => {
        if (it.deleted || !isBurnerMountableType(it.type) || it.mountedOnBurnerId || it.mountedOnScaleId) return false;
        const gap = Math.max(0, Math.hypot(it.position.x - burner.position.x, it.position.z - burner.position.z) - (burner.radiusWorld + it.radiusWorld));
        return gap <= 1.65;
      });
      nextHtml = nearVessel
        ? `⚠️ <strong>${getApparatusDisplayName(nearVessel)} (${nearVessel.id})</strong> is NEXT TO the burner, not on it — drag it onto the grate centre to mount it.${nearVessel.liquid?.volumeMl > 0 ? " It heats slowly nearby — boils fastest on the burner." : ""}`
        : `Burner <strong>${burner.id}</strong> (${spec.symbol} · ${isLit ? `${Math.round(powerW)} W · <strong>${formatBurnerTemp(liveFlameC, burnerTempUnit, 0)}</strong>` : "OFF"} · Cap <strong>${formatBurnerTemp(spec.flameTempC, burnerTempUnit, 0)}</strong>). Drag any vessel onto its 3D grate to heat.`;
    }
    if (nextHtml !== lastBurnerReadoutHtml) {
      lastBurnerReadoutHtml = nextHtml;
      readout.innerHTML = nextHtml;
    }
  }
}

function getPreferredVesselForBurner() {
  if (selectedApparatusId) {
    const sel = activeApparatusMap.get(selectedApparatusId);
    if (sel && !sel.deleted && isLiquidVesselType(sel.type)) return sel;
  }
  return getAllActiveApparatus().find(it => !it.deleted && isLiquidVesselType(it.type)) || null;
}

function ensureBurnerOnBench() {
  let burner = getPrimaryBurner();
  if (!burner) {
    burner = addApparatus("burner", 1200, { frame: false });
  }
  return burner;
}

function updateActiveBurnerSettings(patch) {
  const burner = getPrimaryBurner();
  // v2.15.11 — zero intensity/fuel means OFF, not a hidden lit flag that
  // makes the next power click turn "off" instead of igniting.
  const merged = { ...(burner?.burnerState || defaultBurnerSettings), ...patch };
  if (merged.lit && (merged.intensity <= 0 || merged.fuelValve <= 0)) patch = { ...patch, lit: false };
  Object.assign(defaultBurnerSettings, patch);
  if (burner && burner.burnerState) {
    Object.assign(burner.burnerState, patch);
    syncBurner3DVisuals(burner, simTimeSec);
  }
  syncBurnerControlRoomUI();
}

// ── Digital Balance (Tarazo) settings — mirrors the burner helper. The dock softkeys
// and the 3D TARE / UNIT / HOLD buttons both go through here, so they stay in sync. ──
function updateActiveScaleSettings(patch) {
  const scale = getPrimaryScale();
  Object.assign(defaultScaleSettings, patch);
  if (scale && scale.scaleState) {
    Object.assign(scale.scaleState, patch);
    syncScale3DVisuals(scale, true);
  }
  syncScaleControlRoomUI();
}

function applyScaleTare() {
  const { tel } = getActiveScaleTelemetry(getPrimaryScale());
  updateActiveScaleSettings({ tareOffsetG: tel.grossMassG });
}

function cycleScaleUnit() {
  const order = BALANCE_UNITS.map(u => u.id);
  const cur = defaultScaleSettings.unitId || "g";
  const next = order[(order.indexOf(cur) + 1) % order.length];
  updateActiveScaleSettings({ unitId: next });
  return next;
}


// ══════════════════════════════════════════════════════════════════════
// v2.14.7 — PHYSICAL (colour) MIXING — shared model for Hand Shake (A)
// and Magnetic Stirrer (B). Honest limit: colour + uniformity ONLY.
// No chemId, no pH, no reaction — mixing can never cause a reaction.
// Temperature is NOT layered (one temperatureC, instant-averaged as
// today), so thermometer, thermal loop, badge and shock check are untouched.
//   liquid.layers: null | { color: THREE.Color, volumeMl } — the incoming
//     liquid sits as a visible top layer; a second dispense merges into
//     the existing top layer (the top layer is itself always uniform).
//   liquid.mixedness: 0–1. 1 = uniform, no layer.
// Numbers (stated in the Lab Guide):
//   Shake: full mix in ~3–5 s of holding for a 250 mL vessel (10% layer);
//     rate scales with volume — 0.45 layer-fraction/s at 250 mL, clamped
//     0.18–0.80/s; the last 2% of a layer snaps shut (folded in exactly).
//   Stirrer: 200–1200 RPM; merge rate 0.10 + (rpm/1200)*0.35 per second
//     (200 RPM ≈ 0.16/s ≈ 6 s; 1200 RPM ≈ 0.45/s ≈ 2 s).
//   Boiling: a boiling vessel mixes itself at 0.20 layer-fraction/s.
// ══════════════════════════════════════════════════════════════════════
const MIX_BOIL_RATE = 0.20; // layer fraction merged per second while boiling
let isShaking = false;
let shakeTargetId = null;
let shakePhase = 0;
let shakeWiggleUntilMs = 0; // v2.14.10 — uniform-vessel "nothing to mix" wiggle end time
let wiggleTargetId = null; // v2.14.10 — vessel currently doing the no-layer wiggle

function getShakeRatePerSec(item) {
  const v = Math.max(1, item?.liquid?.volumeMl ?? 250);
  return Math.min(0.80, Math.max(0.18, 0.45 * Math.sqrt(250 / v)));
}

function getStirrerMixRatePerSec(rpm) {
  const r = Math.min(STIRRER_RPM_MAX, Math.max(STIRRER_RPM_MIN, Number(rpm) || 0));
  return 0.10 + (r / STIRRER_RPM_MAX) * 0.35;
}

// Incoming liquid becomes (or joins) the top layer instead of blending.
function pushLiquidLayer(item, dropletColor, addedMl, dropletComposition = null) {
  const liq = item?.liquid;
  if (!liq || addedMl <= 0) return;
  if (liq.layers) {
    const lv = liq.layers.volumeMl;
    const nv = lv + addedMl;
    liq.layers.color.setRGB(
      (liq.layers.color.r * lv + dropletColor.r * addedMl) / nv,
      (liq.layers.color.g * lv + dropletColor.g * addedMl) / nv,
      (liq.layers.color.b * lv + dropletColor.b * addedMl) / nv
    );
    liq.layers.volumeMl = nv;
    liq.layers.chemComposition = addChemComposition(liq.layers.chemComposition, dropletComposition);
  } else {
    liq.layers = { color: dropletColor.clone(), volumeMl: addedMl, chemComposition: cloneChemComposition(dropletComposition) };
  }
  syncLiquidChemistry(item);
  liq.mixedness = Math.max(0, Math.min(1, 1 - liq.layers.volumeMl / Math.max(0.001, liq.volumeMl)));
}

// Merge `fraction` of the top layer into the main body, re-blending the
// main colour by the existing volume-weighted formula. Returns true the
// moment the liquid becomes fully mixed.
function mergeLiquidLayer(item, fraction, opts = {}) {
  const liq = item?.liquid;
  if (!liq || !liq.layers || (liq.layers.volumeMl ?? 0) <= 0) return false;
  const totalV = liq.volumeMl;
  const moveMl = Math.min(liq.layers.volumeMl, Math.max(0, fraction) * liq.layers.volumeMl);
  if (moveMl <= 0) return false;
  const mainV = Math.max(0, totalV - liq.layers.volumeMl);
  const newMainV = mainV + moveMl;
  const movedComposition = takeChemComposition(
    liq.layers.chemComposition,
    liq.layers.volumeMl > 0 ? moveMl / liq.layers.volumeMl : 0
  );
  liq.chemComposition = addChemComposition(liq.chemComposition, movedComposition);
  if (newMainV > 0) {
    liq.color.setRGB(
      (liq.color.r * mainV + liq.layers.color.r * moveMl) / newMainV,
      (liq.color.g * mainV + liq.layers.color.g * moveMl) / newMainV,
      (liq.color.b * mainV + liq.layers.color.b * moveMl) / newMainV
    );
  }
  // Do NOT round the stored layer volume: rounding to 4 decimals mapped
  // 0.00655 back to 0.0066 every frame, so the layer never shrank and the
  // merge stalled forever (and pink was duplicated into the main body).
  // The layer is internal state; the 0.005 mL completion cut below ends it.
  const newLayerVol = liq.layers.volumeMl - moveMl;
  // Snap: below 2% of the total the layer is a hairline — fold the whole
  // remainder in (so the final colour is the exact weighted blend) and call
  // it mixed. Without the snap the geometric tail takes ~17 s to finish.
  if (newLayerVol <= 0.005 || newLayerVol <= totalV * 0.02) {
    const remV = newLayerVol;
    const curMainV = Math.max(0, totalV - remV);
    if (totalV > 0 && remV > 0) {
      liq.color.setRGB(
        (liq.color.r * curMainV + liq.layers.color.r * remV) / totalV,
        (liq.color.g * curMainV + liq.layers.color.g * remV) / totalV,
        (liq.color.b * curMainV + liq.layers.color.b * remV) / totalV
      );
    }
    liq.chemComposition = addChemComposition(liq.chemComposition, liq.layers.chemComposition);
    liq.layers = null;
    liq.mixedness = 1;
    syncLiquidChemistry(item);
    updateApparatusLiquid(item);
    syncShakeDockUI();
    updatePhHud();
    if (opts.announce) showToast("Mixed! — uniform colour");
    return true;
  }
  liq.layers.volumeMl = Math.max(0, newLayerVol);
  syncLiquidChemistry(item);
  liq.mixedness = Math.max(0, Math.min(1, 1 - liq.layers.volumeMl / Math.max(0.001, totalV)));
  // Rebuilding the lathe every frame is wasteful; 120 ms steps are smooth.
  const nowMs = typeof performance !== "undefined" ? performance.now() : 0;
  if (nowMs - (liq._lastMixRebuildMs || 0) > 120) {
    liq._lastMixRebuildMs = nowMs;
    updateApparatusLiquid(item);
  }
  syncShakeDockUI();
  return false;
}

// v2.14.10 — forgiving shake target: the selected vessel → the last
// vessel touched (same reselect pattern the R key uses) → the first bench
// vessel that has a layer → the first vessel with liquid. The dropper
// flow never selects a vessel, so requiring a selection hid the button.
function resolveShakeTarget() {
  const isLiquidVessel = (it) => !!(it && !it.deleted && it.liquid && (it.liquid.volumeMl ?? 0) > 0);
  const sel = selectedApparatusId ? activeApparatusMap.get(selectedApparatusId) : null;
  if (isLiquidVessel(sel)) return sel;
  const last = lastSelectedApparatusId ? activeApparatusMap.get(lastSelectedApparatusId) : null;
  if (isLiquidVessel(last)) return last;
  for (const it of activeApparatusMap.values()) {
    if (isLiquidVessel(it) && it.liquid.layers) return it;
  }
  for (const it of activeApparatusMap.values()) {
    if (isLiquidVessel(it)) return it;
  }
  return null;
}

function startShaking() {
  const item = resolveShakeTarget();
  if (!item) {
    showToast("Select a vessel with liquid first, then hold Shake (S)");
    return;
  }
  if (isLiquidFrozen(item)) {
    showToast("❄ Frozen solid — shaking cannot mix ice. Melt it first.", 3800);
    return;
  }
  if (!item.liquid.layers && solidPileTotalG(item) <= 0.001) {
    // v2.14.10 — visible "nothing to mix": a short wiggle + a toast that
    // names the missing step, instead of a silent no-op.
    wiggleTargetId = item.id;
    shakeWiggleUntilMs = performance.now() + 900;
    showToast("Already uniform — drop a different colour into the vessel first, then hold Shake");
    return;
  }
  if (wiggleTargetId === item.id) wiggleTargetId = null;
  shakeTargetId = item.id;
  isShaking = true;
}

function stopShaking(silent = false) {
  if (!isShaking && !shakeTargetId) return;
  const item = shakeTargetId ? activeApparatusMap.get(shakeTargetId) : null;
  if (item && item.group) {
    item.group.rotation.x = 0;
    item.group.rotation.z = 0;
    const mg = item.liquid?.meshGroup;
    if (mg) { mg.position.x = 0; mg.position.y = 0; }
  }
  isShaking = false;
  shakeTargetId = null;
  if (!silent) syncShakeDockUI();
}

function syncShakeDockUI() {
  const row = $("#shake-dock");
  if (!row) return;
  const item = resolveShakeTarget();
  const show = !!item;
  row.hidden = !show;
  if (!show) return;
  const line = $("#shake-mix-line");
  if (!line) return;
  if (item.liquid.layers) {
    const pct = Math.round((item.liquid.mixedness ?? 0) * 100);
    line.textContent = `Layered — Mixing… ${pct}% · hold Shake (or S) to mix`;
  } else {
    line.textContent = "Uniform colour — drop a different colour in to see layers";
  }
}

// v2.15.3 — liquid vortex: dip the recorded surface vertices into a funnel
// (centre down, wall meniscus climbs) and ride the swirl-streak disc on it.
// Depth 0 restores the exact flat base surface and hides the disc.
const _swirlTint = typeof THREE !== "undefined" ? new THREE.Color() : null;
const _swirlWhite = typeof THREE !== "undefined" ? new THREE.Color(0xffffff) : null;
function vortexProfileY(frac, depth) {
  const dip = depth * Math.pow(Math.max(0, 1 - frac * frac), 1.5);
  const t = Math.min(1, Math.max(0, (frac - 0.78) / 0.22));
  const climb = depth * 0.38 * t * t * (3 - 2 * t);
  return climb - dip;
}
function applyVortex(item, depth, swirlAngle = 0, swirlOpacity = 0) {
  const mg = item?.liquid?.meshGroup;
  const ud = mg?.userData;
  if (!ud?.vortexSurfaces) return;
  if (Math.abs(depth - (ud._appliedVortexDepth ?? 0)) > 0.0004 || (depth === 0 && ud._appliedVortexDepth !== 0)) {
    for (const surf of ud.vortexSurfaces) {
      const pos = surf.mesh.geometry.attributes.position;
      for (let k = 0; k < surf.idx.length; k++) {
        pos.setY(surf.idx[k], surf.baseY[k] + vortexProfileY(surf.frac[k], depth));
      }
      pos.needsUpdate = true;
      surf.mesh.geometry.computeVertexNormals();
    }
    if (ud.swirl) {
      const pos = ud.swirl.mesh.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) pos.setY(i, vortexProfileY(ud.swirl.frac[i], depth));
      pos.needsUpdate = true;
    }
    ud._appliedVortexDepth = depth;
  }
  if (ud.swirl) {
    const show = swirlOpacity > 0.02;
    ud.swirl.mesh.visible = show;
    if (show) {
      ud.swirl.mesh.rotation.y = swirlAngle;
      ud.swirl.mat.opacity = swirlOpacity;
      // v2.15.4 — foam stays pure white: tinting toward the liquid colour
      // (v2.15.3) made it vanish against light-blue liquid.
      ud.swirl.mat.color.setHex(0xffffff);
    }
  }
  // v2.15.4 — side-wall streaks rotate with the swirl (same direction,
  // slightly slower than the surface foam, like real wall shear).
  if (ud.wallSwirl) {
    const show = swirlOpacity > 0.02;
    ud.wallSwirl.mesh.visible = show;
    if (show) {
      ud.wallSwirl.mesh.rotation.y = swirlAngle * 0.85;
      ud.wallSwirl.mat.opacity = Math.min(0.85, swirlOpacity * 0.8);
    }
  }
}

// Per-frame mixing. Hand shake stays REAL time (dt — a hand is not scaled
// by the Time Machine); the magnetic stirrer runs on LAB time (simDt,
// v2.14.22) so 50× time spins and mixes 50×, and pause freezes it.
function tickMixing(dt, simDt = dt) {
  if (isShaking && shakeTargetId) {
    const item = activeApparatusMap.get(shakeTargetId);
    if (!item || item.deleted || !item.liquid || (item.liquid.volumeMl ?? 0) <= 0 || (!item.liquid.layers && solidPileTotalG(item) <= 0.001)) {
      stopShaking(true);
    } else {
      shakePhase += dt * 6.5;
      const tilt = 0.14; // ~8° tilt, circling
      item.group.rotation.z = Math.sin(shakePhase) * tilt;
      item.group.rotation.x = Math.cos(shakePhase * 0.9) * tilt * 0.7;
      const mg = item.liquid.meshGroup;
      if (mg) {
        mg.position.x = Math.sin(shakePhase * 1.3) * 0.05; // slosh, ~5 cm
        mg.position.y = 0.02 + Math.abs(Math.sin(shakePhase)) * 0.03;
      }
      if (item.liquid.layers) mergeLiquidLayer(item, getShakeRatePerSec(item) * dt, { announce: true }); // v2.17.0 shake also speeds dissolving (tickDissolving reads isShaking)
    }
  }
  // v2.14.10 — uniform-vessel wiggle: a short visible "I heard you,
  // nothing to mix" tilt, then restore the vessel upright.
  if (wiggleTargetId) {
    const wItem = activeApparatusMap.get(wiggleTargetId);
    if (!wItem || wItem.deleted || !wItem.group) {
      wiggleTargetId = null;
    } else if (performance.now() < shakeWiggleUntilMs) {
      const remain = (shakeWiggleUntilMs - performance.now()) / 900;
      const amp = 0.05 * Math.max(0, remain);
      const t = performance.now() / 90;
      wItem.group.rotation.z = Math.sin(t) * amp;
      wItem.group.rotation.x = Math.cos(t * 0.9) * amp * 0.7;
    } else {
      wItem.group.rotation.x = 0;
      wItem.group.rotation.z = 0;
      wiggleTargetId = null;
    }
  }
  for (const st of getActiveStirrers()) {
    const state = st.stirrerState;
    if (!state) continue;
    if (state.rpmCurrent == null) state.rpmCurrent = 0;
    if (state.angle == null) state.angle = 0;
    // Spin inertia (v2.14.22): the plate/bar/hum follow rpmCurrent, which
    // ramps toward the setpoint (or 0 when off) with a ~0.8 s lab-time
    // constant — real spin-up/down instead of an instant jump. Paused
    // (simDt = 0) freezes the ramp with the rest of the lab.
    const targetRpm = state.on ? state.rpm : 0;
    if (simDt > 0) {
      const k = 1 - Math.exp(-simDt / 0.8);
      state.rpmCurrent += (targetRpm - state.rpmCurrent) * k;
      if (Math.abs(state.rpmCurrent - targetRpm) < 0.5) state.rpmCurrent = targetRpm;
    }
    const vessel = getVesselMountedOnStirrer(st.id);
    if (vessel) syncStirBarForVessel(vessel);
    // Rotation (v2.15.1 — visibility fix): the old 0.25× visual speed spun
    // the broad wedge at 5 rev/s at 1200 RPM (30°/frame at 60 fps) with
    // only ~0.15 blur opacity, so with a beaker mounted the protruding
    // sector strobed and read as a static green flag — Abuzer reported
    // "ON but top layer not rotating". Visible speed is now 0.125× true
    // (200 RPM ≈ 0.42 rev/s, 600 ≈ 1.25, 1200 ≈ 2.5): still strictly
    // proportional to RPM and lab time, but the comet marker's orbit is
    // trackable by eye at every setting. Cap keeps 50× time from
    // strobing backwards; the blur disc is only a supplement.
    // The plate spinner and the vessel stir bar share ONE angle — the
    // magnetic coupling is visible, with or without a vessel mounted.
    const visRadPerLabSec = state.rpmCurrent * Math.PI * 2 / 60 * 0.125;
    const inc = Math.min(visRadPerLabSec * simDt, 28 * dt);
    state.angle = (state.angle + inc) % (Math.PI * 2);
    const refs = st.group?.userData?.stirrerRefs;
    if (refs?.spinner) refs.spinner.rotation.y = state.angle;
    const bar = vessel?.stirBarMesh;
    // v2.16.0 — stir bar stalls in ice: plate spins, bar cannot.
    if (bar && !isLiquidFrozen(vessel)) bar.rotation.y = state.angle;
    if (refs?.blurMat) {
      const visRadPerRealSec = visRadPerLabSec * Math.max(0, timeScale);
      refs.blurMat.opacity = Math.min(0.32, Math.max(0, (visRadPerRealSec - 10) / 60));
    }
    // v2.15.3 — stir-bar motion trail: ghost bars + blur disc fade in with
    // speed so the bar's rotation reads through the liquid at every RPM.
    if (bar?.userData?.ghostMats) {
      const amp = Math.min(1, state.rpmCurrent / 900);
      bar.userData.ghostMats[0].opacity = 0.55 * amp;
      bar.userData.ghostMats[1].opacity = 0.32 * amp;
      if (bar.userData.blurMat) bar.userData.blurMat.opacity = 0.34 * amp;
    }
    // v2.15.3 — liquid vortex + swirl: depth follows the inertia rpmCurrent
    // (smooth spin-up/down, frozen when paused since rpmCurrent freezes).
    // Shallow dimple at 200 RPM, deep clear funnel at 1200, capped by the
    // liquid depth so low volumes never expose the vessel bottom.
    let vortexDepth = 0;
    if (state.swirlAngle == null) state.swirlAngle = 0;
    // v2.15.4 — foam rotates at 0.4× the bar's visible speed (~1 rev/s at
    // 1200 RPM): fast enough to read as violent stirring, slow enough that
    // the asymmetric foam arms never strobe into a static pattern.
    state.swirlAngle = (state.swirlAngle + inc * 0.4) % (Math.PI * 2);
    if (vessel?.liquid && (vessel.liquid.volumeMl ?? 0) > 0 && !isLiquidFrozen(vessel)) {
      const ud = vessel.liquid.meshGroup?.userData;
      // v2.15.4 — deeper funnel (was 0.58R/0.62H): at Abuzer's bench angle
      // the surface ellipse is thin, so the dip must be dramatic to read.
      const depthMax = Math.min(0.85 * (ud?.surfR ?? 0.4), 0.78 * (ud?.surfH ?? 0.2));
      vortexDepth = depthMax * Math.pow(Math.min(1, state.rpmCurrent / STIRRER_RPM_MAX), 1.0);
      const swirlOpacity = state.rpmCurrent > 25
        ? 0.55 + 0.45 * Math.min(1, state.rpmCurrent / STIRRER_RPM_MAX)
        : 0;
      applyVortex(vessel, vortexDepth, state.swirlAngle, swirlOpacity);
    }
    // v2.15.3 — ON/OFF unmistakable on the object: gold light rings burn
    // bright with a gentle pulse while running, fully dark when OFF.
    let ringOpacity = 0.04;
    if (refs?.ledRingMat) {
      // Pulse phase on lab time: freezes when paused, like everything else.
      ringOpacity = state.on && state.rpmCurrent > 20
        ? 0.78 + 0.22 * Math.sin(simTimeSec * 6)
        : (state.on ? 0.45 : 0.04);
      refs.ledRingMat.opacity = ringOpacity;
    }
    // v2.15.3 — subtle body vibration at speed (tiny, tasteful; lab time).
    if (st.group) {
      const vibAmp = state.rpmCurrent > 20 ? Math.min(1, state.rpmCurrent / STIRRER_RPM_MAX) : 0;
      st.group.rotation.x = Math.sin(simTimeSec * 72) * 0.0013 * vibAmp;
      st.group.rotation.z = Math.cos(simTimeSec * 63) * 0.0011 * vibAmp;
    }
    // Read-only verification hook (probe samples the live spinner angle).
    if (typeof window !== "undefined") {
      window.__labStirrer = {
        id: st.id, on: !!state.on, rpm: state.rpm, rpmCurrent: state.rpmCurrent,
        angle: state.angle, vortexDepth, swirlAngle: state.swirlAngle, ringOpacity
      };
    }
    // Mixing merge on true lab time (at 50× a layered vessel homogenises
    // in a few frames — 50 lab-seconds really pass per real second).
    if (vessel?.liquid?.layers && state.rpmCurrent > 5 && !isLiquidFrozen(vessel)) {
      const mg = vessel.liquid.meshGroup;
      if (mg) mg.position.x = Math.sin(state.angle * 3) * 0.012 * Math.min(1, state.rpmCurrent / 600);
      const rate = (Math.min(STIRRER_RPM_MAX, state.rpmCurrent) / STIRRER_RPM_MAX) * 0.45; // v2.15.11 no 23%-at-idle floor
      mergeLiquidLayer(vessel, rate * simDt, { announce: true });
    } else if (vessel?.liquid) {
      const mg = vessel.liquid.meshGroup;
      if (mg) mg.position.x = 0;
    }
    syncStirrerHum(st, vessel);
  }
}

// Mint stir bar inside the vessel: created when the vessel sits on a
// stirrer, removed when it leaves (or is empty). Spun by tickMixing.
function syncStirBarForVessel(item) {
  if (!item || !item.group) return;
  const mounted = !!item.mountedOnStirrerId && !item.deleted && (item.liquid?.volumeMl ?? 0) > 0;
  if (mounted && !item.stirBarMesh) {
    const hW = item.preset.heightMm * SCALE_FACTOR;
    const barLen = Math.max(0.12, Math.min(0.55, (item.preset.diameterMm / 2) * SCALE_FACTOR * 1.1));
    const geo = new THREE.CapsuleGeometry(0.045, barLen, 4, 12);
    geo.rotateZ(Math.PI / 2); // lie flat on the vessel bottom
    // v2.15.3 — brighter bar + ghost trail + blur disc (opacity by RPM in
    // tickMixing) so rotation is unmistakable through the liquid.
    const grp = new THREE.Group();
    grp.name = "StirBar";
    grp.position.y = Math.max(0.035, hW * 0.075);
    grp.userData.isStirBar = true;
    // v2.15.4 — real stir bars are white PTFE; white reads best through
    // blue liquid. Gold ghost trail keeps the rotation direction obvious.
    const mat = new THREE.MeshStandardMaterial({ color: 0xf5f2ea, emissive: 0xffffff, emissiveIntensity: 0.38, roughness: 0.3, metalness: 0.05 });
    grp.add(new THREE.Mesh(geo, mat));
    const ghostMats = [];
    for (const lag of [0.55, 1.1]) {
      const gm = new THREE.MeshBasicMaterial({ color: 0xf5c542, transparent: true, opacity: 0, depthWrite: false });
      const ghost = new THREE.Mesh(geo, gm);
      ghost.rotation.y = -lag;
      ghost.renderOrder = 2.4;
      grp.add(ghost);
      ghostMats.push(gm);
    }
    const blurMat = new THREE.MeshBasicMaterial({ color: 0xf5c542, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
    const blur = new THREE.Mesh(new THREE.CircleGeometry(barLen * 0.68, 40), blurMat);
    blur.rotation.x = -Math.PI / 2;
    blur.position.y = -0.012;
    blur.renderOrder = 2.4;
    grp.add(blur);
    grp.userData.ghostMats = ghostMats;
    grp.userData.blurMat = blurMat;
    item.group.add(grp);
    item.stirBarMesh = grp;
  } else if (!mounted && item.stirBarMesh) {
    item.group.remove(item.stirBarMesh);
    item.stirBarMesh.traverse?.(c => { c.geometry?.dispose?.(); c.material?.dispose?.(); });
    item.stirBarMesh = null;
    applyVortex(item, 0); // surface back to exact flat when it leaves the plate
  }
}

function syncStirrer3DVisuals(stirrer) {
  const refs = stirrer?.group?.userData?.stirrerRefs;
  if (!refs) return;
  const state = stirrer.stirrerState || {};
  const on = !!state.on;
  if (refs.ledMat) {
    refs.ledMat.color.setHex(on ? 0xffd34d : 0x3a434e);
    if (refs.ledMat.emissive) refs.ledMat.emissive.setHex(on ? 0xe8a91c : 0x0d1117);
  }
  // v2.14.22 — on-object controls mirror state: power button glow and the
  // speed knob pointer angle, so dock slider, presets and the 3D knob
  // always agree whichever one the hand used.
  // v2.15.3 — power button + brand ring + status LED glow hard when ON,
  // near-dark when OFF: state readable from the object alone.
  if (refs.powerMat) refs.powerMat.emissiveIntensity = on ? 1.15 : 0.06;
  if (refs.accentMat) refs.accentMat.emissiveIntensity = on ? 0.95 : 0.18;
  if (refs.ledMat) refs.ledMat.emissiveIntensity = on ? 1.6 : 0.2;
  if (refs.knobFaceMat) refs.knobFaceMat.emissiveIntensity = on ? 0.3 : 0.08;
  if (refs.knobSpin) refs.knobSpin.rotation.z = stirrerKnobRotationZ(state.rpm ?? STIRRER_RPM_DEFAULT);
}

function syncStirrerControlRoomUI() {
  const stirrer = getPrimaryStirrer();
  const state = stirrer?.stirrerState || { on: false, rpm: STIRRER_RPM_DEFAULT };
  const statusEl = $("#stirrer-status");
  if (statusEl) {
    statusEl.textContent = stirrer
      ? (state.on ? `STIRRING · ${state.rpm} RPM` : `STANDBY · ${state.rpm} RPM`)
      : "No stirrer on bench";
    statusEl.classList.toggle("is-lit", !!state.on);
  }
  const toggleBtn = $("#stirrer-power-toggle");
  if (toggleBtn) {
    toggleBtn.classList.toggle("is-lit", !!state.on);
    toggleBtn.setAttribute("aria-pressed", String(!!state.on));
    const label = $("#stirrer-power-label");
    if (label) label.textContent = state.on ? "STOP STIRRING" : "START STIRRING";
  }
  const unitEl = $("#stirrer-selected-unit");
  if (unitEl) unitEl.textContent = stirrer ? `${stirrer.id} · ${stirrer.preset.label}` : "No stirrer on bench";
  const slider = $("#stirrer-rpm-slider");
  if (slider && Number(slider.value) !== state.rpm) slider.value = String(state.rpm);
  const valEl = $("#stirrer-rpm-val");
  if (valEl) valEl.textContent = `${state.rpm} RPM`;
  const vesselEl = $("#stirrer-vessel-tag");
  if (vesselEl) {
    const vessel = stirrer ? getVesselMountedOnStirrer(stirrer.id) : null;
    vesselEl.textContent = vessel
      ? `Vessel: ${getApparatusDisplayName(vessel)} (${vessel.id})`
      : "No vessel on the plate — drag a vessel onto it";
  }
  if (stirrer) syncStirrer3DVisuals(stirrer);
  syncLabSoundUI(); // v2.15.4 — sound chip always shows the true mute state
}

function updateApparatusLiquid(item) {
  if (!item.liquid) return;
  const { preset, group, liquid } = item;
  const oldGroup = group.children.find(c => c.name === "ApparatusLiquidGroup");
  if (oldGroup) {
    group.remove(oldGroup);
    oldGroup.traverse(c => {
      if (c.geometry) c.geometry.dispose();
      // v2.15.12 — meniscus ring / surface shade materials are per-build.
      if (c.name === "LiquidMeniscusRing" || c.name === "LiquidSurfaceShade") c.material?.dispose?.();
    });
  }

  // v2.14.7 — the main body is built from the main volume only; the top
  // layer (if any) renders as its own lathe on top of it.
  if (oldGroup?.userData?.layerMaterial && oldGroup.userData.layerMaterial !== liquid.material) {
    oldGroup.userData.layerMaterial.dispose?.();
  }
  oldGroup?.userData?.swirl?.mat?.dispose?.();
  const layerVol = liquid.layers?.volumeMl ?? 0;
  const mainVol = Math.max(0, liquid.volumeMl - layerVol);
  const layerArg = liquid.layers ? { colorHex: liquid.layers.color.getHex(), volumeMl: layerVol } : null;
  const { group: newLiqGroup, material } = createLiquidMesh(preset, mainVol, liquid.color, liquid.material, layerArg);
  group.add(newLiqGroup);
  liquid.meshGroup = newLiqGroup;
  liquid.material = material;
  syncIceVisual(item); // v2.16.0 — ice surface follows volume rebuilds
}

// --- HIGHLIGHTED SUBTLE UPPER-COLLAR THERMAL READOUT ON EVERY VESSEL ---
function drawVesselThermalCanvas(canvas, ctx, item) {
  if (!canvas || !ctx || !item) return;
  const w = 512;
  const h = 236; // v2.16.2 — was 212: limits line at y196/28px crossed the capsule edge (bottom 202) and read vertically clipped when zoomed
  ctx.setTransform(2, 0, 0, 2, 0, 0); // v2.15.6 HD badge (design 512x236)
  ctx.clearRect(0, 0, w, h);

  const unit = getActiveLabTempUnit();
  const isGasChamber = item.type === "gaschamber";
  const gasMix = isGasChamber ? getGasMixtureTelemetry(item) : null;
  // v2.14.5 — explicit empty branch: an empty chamber has no dominant gas,
  // and the fallback telemetry would otherwise show nitrogen (the default
  // spec for a null id). Neutral grey, no gas symbol.
  const isEmptyChamber = isGasChamber && (!gasMix || (gasMix.components?.length ?? 0) === 0);
  const gasTel = isEmptyChamber ? null : (gasMix?.dominant || (isGasChamber
    ? computeGasChamberState({
        specId: item.gasState?.specId,
        volumeMl: item.preset.capacityMl,
        tempC: item.gasState?.temperatureC ?? BURNER_THERMAL_MODEL.ambientC,
        moles: item.gasState?.moles,
        hvIonizerOn: item.gasState?.hvIonizerOn
      })
    : null));
  const tempC = isGasChamber
    ? (gasTel?.tempC ?? item.gasState?.temperatureC ?? BURNER_THERMAL_MODEL.ambientC)
    : (item.liquid?.temperatureC ?? BURNER_THERMAL_MODEL.ambientC);
  const hasLiquid = isGasChamber ? true : (item.liquid?.volumeMl ?? 0) > 0.005;
  const zone = isGasChamber
    ? (isEmptyChamber
      ? {
          label: "EMPTY · — · 0.0 atm",
          colorHex: "#94a3b8",
          bgTint: "rgba(148, 163, 184, 0.34)"
        }
      : {
          label: `${gasMix?.summary || gasTel.spec.symbol} · ${gasMix?.phaseSummary || gasTel.phase} · ${(gasMix?.totalPressureAtm ?? gasTel.pressureAtm).toFixed(1)} atm`,
          colorHex: gasMix?.anyPlasma ? "#e879f9" : (gasTel.phase === "SOLID" ? "#cbd5e1" : (gasTel.phase === "LIQUID" ? "#38bdf8" : gasTel.spec.innerHex)),
          bgTint: gasMix?.anyPlasma ? "rgba(147, 51, 234, 0.36)" : "rgba(14, 116, 144, 0.34)"
        })
    : getThermalZoneInfo(tempC, hasLiquid);

  // Subtle frosted sapphire-obsidian glass capsule blended smoothly over glassware
  const bgGrad = ctx.createLinearGradient(0, 8, w, h - 8);
  bgGrad.addColorStop(0, "rgba(15, 25, 46, 0.86)");
  bgGrad.addColorStop(0.5, "rgba(7, 13, 26, 0.82)");
  bgGrad.addColorStop(1, "rgba(10, 18, 36, 0.88)");
  ctx.fillStyle = bgGrad;
  ctx.beginPath();
  ctx.roundRect(10, 10, w - 20, h - 20, 38);
  ctx.fill();

  // Subtle upper glass specular sheen
  const sheenGrad = ctx.createLinearGradient(0, 10, 0, h * 0.48);
  sheenGrad.addColorStop(0, "rgba(255, 255, 255, 0.14)");
  sheenGrad.addColorStop(1, "rgba(255, 255, 255, 0)");
  ctx.fillStyle = sheenGrad;
  ctx.beginPath();
  ctx.roundRect(12, 12, w - 24, h * 0.42, 34);
  ctx.fill();

  // Highlighted luminous outer halo (fast double-stroke glow without CPU blur)
  ctx.save();
  ctx.globalAlpha = 0.28;
  ctx.strokeStyle = zone.colorHex;
  ctx.lineWidth = 11;
  ctx.beginPath();
  ctx.roundRect(10, 10, w - 20, h - 20, 38);
  ctx.stroke();
  ctx.restore();

  ctx.strokeStyle = zone.colorHex;
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.roundRect(10, 10, w - 20, h - 20, 38);
  ctx.stroke();

  // Inner soft highlight frame
  ctx.strokeStyle = "rgba(255, 255, 255, 0.20)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(17, 17, w - 34, h - 34, 31);
  ctx.stroke();

  // Crisp luminous temperature digits
  const tempVal = formatBurnerTemp(tempC, unit, Math.abs(tempC) >= 200 ? 0 : 1, false);
  const totalElectrons = isGasChamber ? (gasMix?.totalElectronsReleased ?? gasTel?.electronsReleased ?? 0) : 0;
  const heroLine = isGasChamber && totalElectrons > 1e6
    ? `${tempVal} · ${gasMix?.totalElectronsFormatted || gasTel.electronsFormatted}`
    : tempVal;
  ctx.textBaseline = "middle";
  ctx.textAlign = "center";
  ctx.lineWidth = 9;
  ctx.strokeStyle = "rgba(2, 6, 16, 0.96)";
  // v2.13.2 — rebalanced fonts: the hero was 68 px with 28/21 px sub-lines
  // (41% / 31% of the hero), and the 0.62 world shrink pushed the pill and
  // "Breaks at" below legibility at any normal zoom. Now pill = 62% and
  // "Breaks at" = 48% of the hero; hero itself drops a little to fit.
  ctx.font = heroLine.length > 14 ? "900 34px ui-monospace, monospace" : (heroLine.length > 9 ? "900 48px ui-monospace, monospace" : "900 58px ui-monospace, monospace");
  ctx.strokeText(heroLine, w / 2, 62);
  ctx.fillStyle = "#ffffff";
  ctx.fillText(heroLine, w / 2, 62);

  // Highlighted tinted status pill with glowing status dot
  ctx.fillStyle = zone.bgTint;
  ctx.strokeStyle = zone.colorHex;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(30, 100, w - 60, 56, 28);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = "center";
  ctx.font = zone.label.length > 16 ? "900 28px Inter, -apple-system, sans-serif" : "900 36px Inter, -apple-system, sans-serif";
  const labelW = ctx.measureText(zone.label).width;
  const dotX = w / 2 - labelW / 2 - 16;
  ctx.save();
  ctx.globalAlpha = 0.35;
  ctx.fillStyle = zone.colorHex;
  ctx.beginPath();
  ctx.arc(dotX, 130, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = zone.colorHex;
  ctx.beginPath();
  ctx.arc(dotX, 130, 6.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#f8fafc";
  ctx.fillText(zone.label, w / 2 + 8, 130);

  // v2.17.0 — undissolved solid label (honest: excess solid is named).
  const pileLabel = !isGasChamber ? solidPileLabel(item) : "";
  if (pileLabel) {
    ctx.textAlign = "center";
    let pileFont = 25;
    ctx.font = `800 ${pileFont}px Inter, -apple-system, sans-serif`;
    const pileText = `🧂 Solid: ${pileLabel}`;
    while (ctx.measureText(pileText).width > w - 36 && pileFont > 16) {
      pileFont -= 1;
      ctx.font = `800 ${pileFont}px Inter, -apple-system, sans-serif`;
    }
    ctx.fillStyle = "#7dd3fc";
    ctx.fillText(pileText, w / 2, 178);
  }

  // v2.11 — burst limit, always visible on the badge (third line, under the
  // zone pill). v2.16.1 (Abuzer) — cold break point too, directly with the
  // hot one: "⚠ Breaks below −196 °C · above 505 °C", auto-fit to width.
  const tLimBadge = GLASS_THERMAL_LIMITS[item.type];
  if (tLimBadge) {
    ctx.textAlign = "center";
    const limText = `⚠ Breaks below ${tLimBadge.minC} °C · above ${tLimBadge.burstC} °C`;
    let limFont = 28;
    ctx.font = `700 ${limFont}px Inter, -apple-system, sans-serif`;
    while (ctx.measureText(limText).width > w - 36 && limFont > 17) {
      limFont -= 1;
      ctx.font = `700 ${limFont}px Inter, -apple-system, sans-serif`;
    }
    ctx.fillStyle = "#fbbf24";
    ctx.fillText(limText, w / 2, 202); // v2.16.2 — clear of capsule bottom (226) at max 28px font
  }
}

function attachVesselThermalBadge(group, preset, assets, id) {
  if (!group || !assets) return;
  const r = Math.max(0.08, assets.radius || 0.4);
  const h = Math.max(0.16, assets.height || 0.8);
  const isFlask = preset?.type === "flask";
  const isRoundFlask = preset?.type === "roundflask";
  const isNecked = isFlask || isRoundFlask;
  const isTube = preset?.type === "testtube";

  // Anchor directly on upper collar / neck wall of each vessel (below lip, above mL graduations).
  // Gas chambers are different: the steel top manifold (0.80h-0.88h) would swallow a badge
  // at 0.865h, so anchor the badge on the clear glass wall at mid-height instead.
  const isGasChamber = preset?.type === "gaschamber";
  const collarRadius = isNecked ? Math.max(0.06, (assets.neckRadius || r * 0.42) * 1.04) : r;
  const yCollar = isGasChamber ? h * 0.55 : (isRoundFlask ? h * 0.855 : (isFlask ? h * 0.835 : h * 0.865));

  let badgeW = isNecked || isTube
    ? Math.max(0.28, Math.min(0.68, Math.max(collarRadius * 1.95, h * 0.24)))
    : Math.max(0.32, Math.min(0.84, Math.max(collarRadius * 1.24, h * 0.28)));
  let badgeH = badgeW * (236 / 512); // v2.16.2 — design height 236 (was 212, limits line clipped)
  const maxBandH = isNecked ? h * 0.145 : h * 0.165;
  if (badgeH > maxBandH && maxBandH > 0.05) {
    badgeH = maxBandH;
    badgeW = badgeH * (512 / 236);
  }
  // v2.13.2 — BADGE_SCALE 0.72 (was 0.62): 0.327 wide on a 0.84 beaker =
  // 39% of the diameter — still clearly small vs the original 54% Abuzer
  // objected to, but +16% text size. The font rebalance above does the
  // heavy lifting; the scale buys the last legibility margin. All three
  // lines (temp, zone pill, "Breaks at") shrink together — nothing re-hidden.
  const BADGE_SCALE = 0.72;
  badgeW *= BADGE_SCALE;
  badgeH *= BADGE_SCALE;

  const pivot = new THREE.Group();
  pivot.name = "VesselThermalBadgePivot";

  const surfaceClearance = Math.max(0.009, collarRadius * 0.03);
  const bendRadius = Math.max(collarRadius + surfaceClearance, badgeW / 1.15);

  const geo = new THREE.PlaneGeometry(badgeW, badgeH, 16, 2);
  const posAttr = geo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const xFlat = posAttr.getX(i);
    const theta = xFlat / bendRadius;
    posAttr.setX(i, Math.sin(theta) * bendRadius);
    posAttr.setZ(i, -bendRadius * (1 - Math.cos(theta)));
  }
  geo.computeVertexNormals();

  const mount = new THREE.Group();
  mount.position.set(0, yCollar, collarRadius + surfaceClearance);
  mount.rotation.x = -0.04;

  const canvas = document.createElement("canvas");
  canvas.width = 1024; // v2.15.6 HD — 512x236 design at 2x (was 384x159 at 0.75x)
  canvas.height = 472;
  const ctx = canvas.getContext("2d");
  const tex = hdDisplayTexture(new THREE.CanvasTexture(canvas));

  const face = new THREE.Mesh(
    geo,
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false, depthWrite: false, side: THREE.DoubleSide })
  );
  face.renderOrder = 8;
  face.userData.beakerId = id;
  face.frustumCulled = false;

  mount.add(face);
  pivot.add(mount);
  group.add(pivot);

  group.userData.thermalBadgeRefs = {
    pivot,
    canvas,
    ctx,
    tex,
    face,
    backing: null,
    lastSig: "",
    lastMetaSig: "",
    lastRedrawMs: 0
  };
}

function syncVesselThermalBadge(item, forceRedraw = false) {
  if (!item || item.type === "burner" || !item.group) return;
  const refs = item.group.userData?.thermalBadgeRefs;
  if (!refs || !refs.canvas || !refs.ctx || !refs.tex) return;

  const unit = getActiveLabTempUnit();
  const isGasChamber = item.type === "gaschamber";
  const tempC = isGasChamber
    ? (item.gasState?.temperatureC ?? BURNER_THERMAL_MODEL.ambientC)
    : (item.liquid?.temperatureC ?? BURNER_THERMAL_MODEL.ambientC);
  const vol = item.liquid?.volumeMl ?? 0;
  const hasLiquid = isGasChamber ? true : vol > 0.005;
  const zoneLabel = isGasChamber
    ? `${ensureGasComponents(item.gasState, item.preset.capacityMl).map((c) => `${c.specId}:${(Number(c.moles) || 0).toFixed(4)}`).join(";")}|${!!item.gasState?.hvIonizerOn}|${item.gasState?.coldTargetC ?? "off"}`
    : getThermalZoneInfo(tempC, hasLiquid).label;
  const solidSig = isGasChamber ? "" : solidPileLabel(item); // v2.17.0 badge solid line
  const metaSig = `${unit}|${vol.toFixed(2)}|${zoneLabel}|${solidSig}`;
  const tempKey = Math.abs(tempC) >= 200 ? String(Math.round(tempC)) : (Math.round(tempC * 2) / 2).toFixed(1);
  const sig = `${metaSig}|${tempKey}`;
  if (!forceRedraw && sig === refs.lastSig) return;

  const nowMs = performance.now();
  const metaChanged = metaSig !== refs.lastMetaSig;
  // v2.15.9 — one temperature everywhere: a fast rise (50x Time Machine)
  // must never leave the badge hundreds of degrees behind the panel/HUD,
  // so a >=1 °C jump bypasses the pacing throttle entirely.
  const bigJump = refs.lastDrawnTempC == null || Math.abs(tempC - refs.lastDrawnTempC) >= 1;
  if (!forceRedraw && !metaChanged && !bigJump && refs.lastRedrawMs > 0 && (nowMs - refs.lastRedrawMs < 200 || nowMs - lastLiveTexUploadMs < 60)) {
    return;
  }

  drawVesselThermalCanvas(refs.canvas, refs.ctx, item);
  refs.tex.needsUpdate = true;
  refs.lastSig = sig;
  refs.lastDrawnTempC = tempC;
  refs.lastMetaSig = metaSig;
  refs.lastRedrawMs = nowMs;
  lastLiveTexUploadMs = nowMs;
}

function syncAllVesselThermalBadges(forceRedraw = false) {
  for (const item of activeApparatusMap.values()) {
    if (item && !item.deleted && item.type !== "burner") {
      syncVesselThermalBadge(item, forceRedraw);
    }
  }
}

function orientVesselBadgesToCamera() {
  if (!camera) return;
  for (const item of activeApparatusMap.values()) {
    if (item.deleted || item.type === "burner" || !item.group) continue;
    const pivot = item.group.userData?.thermalBadgeRefs?.pivot;
    if (!pivot) continue;
    const dx = camera.position.x - item.group.position.x;
    const dz = camera.position.z - item.group.position.z;
    pivot.rotation.y = Math.atan2(dx, dz) - item.group.rotation.y;
  }
}

const _electronDummy = new THREE.Object3D();
const _particleColor = new THREE.Color("#ffffff");

function create3DGasChamberGroup(preset, id) {
  const r = (preset.diameterMm / 2) * SCALE_FACTOR;
  const h = preset.heightMm * SCALE_FACTOR;
  const baseCapH = Math.max(0.045, h * 0.11);
  const topCapY = h * 0.80;
  const bodyBottomY = baseCapH;
  const bodyTopY = topCapY;
  const innerR = r * 0.86;
  const chamberH = Math.max(0.12, bodyTopY - bodyBottomY);

  const group = new THREE.Group();
  group.name = `Gas Chamber ${id} · ${preset.label}`;
  group.userData.beakerId = id;
  group.userData.apparatusType = "gaschamber";
  group.userData.capacityMl = preset.capacityMl;

  const steelMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.88, roughness: 0.24 });
  const darkMetalMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.72, roughness: 0.34 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.85, roughness: 0.25 });

  // 1. Heavy Conductive Stainless Base Flange (absorbs burner flame heat)
  const basePlate = new THREE.Mesh(
    new THREE.CylinderGeometry(r * 1.06, r * 1.12, baseCapH, 48),
    darkMetalMat
  );
  basePlate.position.y = baseCapH * 0.5;
  basePlate.castShadow = true;
  basePlate.receiveShadow = true;
  group.add(basePlate);

  const baseTrim = new THREE.Mesh(
    new THREE.TorusGeometry(r * 1.03, Math.max(0.008, r * 0.03), 10, 48),
    steelMat
  );
  baseTrim.rotation.x = Math.PI / 2;
  baseTrim.position.y = baseCapH;
  group.add(baseTrim);

  // 2. Thick-Walled Quartz-Borosilicate Pressure Chamber Cylinder
  const { glassMat } = createBorosilicateGlassMaterials(r);
  const glassWall = new THREE.Mesh(
    new THREE.CylinderGeometry(r, r, chamberH, 56, 1, true),
    glassMat
  );
  glassWall.position.y = bodyBottomY + chamberH * 0.5;
  glassWall.renderOrder = 2.2;
  group.add(glassWall);

  // 3. Top Sealed Steel Manifold + Pressure Relief Gauge + Brass Stopcock Valve
  const topCapH = Math.max(0.04, h * 0.08);
  const topCap = new THREE.Mesh(
    new THREE.CylinderGeometry(r * 1.04, r * 1.06, topCapH, 48),
    steelMat
  );
  topCap.position.y = bodyTopY + topCapH * 0.5;
  topCap.castShadow = true;
  group.add(topCap);

  const valveStem = new THREE.Mesh(
    new THREE.CylinderGeometry(r * 0.14, r * 0.16, h * 0.10, 20),
    brassMat
  );
  valveStem.position.y = bodyTopY + topCapH + h * 0.05;
  group.add(valveStem);

  const valveWheel = new THREE.Mesh(
    new THREE.TorusGeometry(r * 0.28, Math.max(0.008, r * 0.035), 10, 24),
    brassMat
  );
  valveWheel.rotation.x = Math.PI / 2;
  valveWheel.position.y = bodyTopY + topCapH + h * 0.095;
  group.add(valveWheel);

  // Mini side pressure gauge housing
  const gaugeDial = new THREE.Mesh(
    new THREE.CylinderGeometry(r * 0.22, r * 0.22, r * 0.10, 24),
    darkMetalMat
  );
  gaugeDial.rotation.x = Math.PI / 2;
  // Mounted proud of the steel cap face so the dial is visible instead of embedded in the cap
  gaugeDial.position.set(0, bodyTopY + topCapH * 0.5, r * 1.04);
  group.add(gaugeDial);

  // 4. Dual Internal Tungsten Ionization Electrodes (Cathode & Anode)
  const electrodeH = chamberH * 0.72;
  const electrodeR = Math.max(0.008, r * 0.042);
  const electrodeMat = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    emissive: 0x000000,
    emissiveIntensity: 0,
    metalness: 0.9,
    roughness: 0.2
  });
  const leftElec = new THREE.Mesh(new THREE.CylinderGeometry(electrodeR, electrodeR * 0.75, electrodeH, 14), electrodeMat);
  leftElec.position.set(-r * 0.34, bodyTopY - electrodeH * 0.5, 0);
  group.add(leftElec);

  const rightElec = new THREE.Mesh(new THREE.CylinderGeometry(electrodeR, electrodeR * 0.75, electrodeH, 14), electrodeMat);
  rightElec.position.set(r * 0.34, bodyTopY - electrodeH * 0.5, 0);
  group.add(rightElec);

  // 5. Phase Visualizations inside chamber: Solid Crystal Core | Liquid Pool | Volumetric Gas Glow
  const solidMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.25,
    metalness: 0.12,
    transparent: true,
    opacity: 0.92
  });
  const solidCore = new THREE.Mesh(
    new THREE.IcosahedronGeometry(innerR * 0.52, 1),
    solidMat
  );
  solidCore.position.y = bodyBottomY + innerR * 0.44;
  solidCore.visible = false;
  group.add(solidCore);

  const liquidPoolMat = new THREE.MeshPhysicalMaterial({
    color: 0x38bdf8,
    roughness: 0.05,
    ior: 1.33,
    transparent: true,
    opacity: 0.78,
    depthWrite: false
  });
  const liquidPoolH = chamberH * 0.30;
  const liquidPool = new THREE.Mesh(
    new THREE.CylinderGeometry(innerR * 0.96, innerR * 0.96, liquidPoolH, 36),
    liquidPoolMat
  );
  liquidPool.position.y = bodyBottomY + liquidPoolH * 0.5 + 0.004;
  liquidPool.visible = false;
  liquidPool.renderOrder = 2.0;
  group.add(liquidPool);

  // v2.10.1 — NormalBlending, not Additive: an additive wash over the
  // bright bench can never saturate — O₂ read as pale cyan-white at any
  // opacity. A translucent coloured body reads as the gas's true colour.
  const gasGlowMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.30,
    blending: THREE.NormalBlending,
    depthWrite: false,
    side: THREE.DoubleSide
  });
  const gasGlow = new THREE.Mesh(
    new THREE.CylinderGeometry(innerR * 0.88, innerR * 0.88, chamberH * 0.90, 24),
    gasGlowMat
  );
  gasGlow.position.y = bodyBottomY + chamberH * 0.5;
  gasGlow.renderOrder = 2.1;
  group.add(gasGlow);

  // 6. Instanced Free-Electron (e-) & Excited Molecule Particle Swarm
  // v2.10 — 40 larger particles (was 24 tiny ones): the gas must be VISIBLE
  // as a coloured cloud, not a few white specks.
  const particleCount = 40;
  const electronGeo = new THREE.SphereGeometry(Math.max(0.016, r * 0.11), 8, 8);
  // v2.10.1 — solid coloured beads (NormalBlending): additive dots over the
  // bright bench washed to pale cyan/white. The material colour stays white
  // so the per-particle instance colours show true.
  const electronMat = new THREE.MeshBasicMaterial({
    color: 0x7dd3fc,
    transparent: true,
    opacity: 0.95,
    blending: THREE.NormalBlending,
    depthWrite: false
  });
  const electronInst = new THREE.InstancedMesh(electronGeo, electronMat, particleCount);
  electronInst.frustumCulled = false;
  electronInst.renderOrder = 3.0;
  group.add(electronInst);

  // v2.13 — molecule layer: ball-and-stick molecules drift inside the chamber
  // (populated by syncMoleculeLayer from the dominant gases; visual only).
  const moleculeLayer = new THREE.Group();
  moleculeLayer.name = "MoleculeLayer";
  group.add(moleculeLayer);

  const particles = [];
  for (let i = 0; i < particleCount; i++) {
    particles.push({
      angle: (i / particleCount) * Math.PI * 2,
      radFrac: 0.22 + ((i * 37) % 100) / 145,
      yFrac: 0.12 + ((i * 53) % 100) / 128,
      speedMult: 0.7 + ((i * 19) % 100) / 110,
      phase: i * 0.91
    });
  }

  // 7. Grounded Contact Shadow + Selection Highlight Ring
  const shadowTex = createContactShadowTexture();
  if (shadowTex) {
    const contactDisc = new THREE.Mesh(
      new THREE.CircleGeometry(r * 1.18, 48),
      new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, opacity: 0.76, depthWrite: false })
    );
    contactDisc.rotation.x = -Math.PI / 2;
    contactDisc.position.y = 0.002;
    contactDisc.renderOrder = 0;
    group.add(contactDisc);
  }

  const indMaterial = new THREE.MeshBasicMaterial({
    color: COLOR_MINT,
    transparent: true,
    opacity: 0.88,
    side: THREE.DoubleSide,
    depthWrite: false
  });
  const selectionMesh = new THREE.Mesh(new THREE.RingGeometry(1, 1.14, 64), indMaterial);
  selectionMesh.rotation.x = -Math.PI / 2;
  selectionMesh.scale.set(r * 1.22, r * 1.22, 1);
  selectionMesh.position.y = 0.006;
  selectionMesh.visible = false;
  selectionMesh.renderOrder = 1;
  selectionMesh.userData.isHighlightRing = true;
  group.add(selectionMesh);

  attachVesselThermalBadge(group, preset, { radius: r, neckRadius: r * 0.94, height: h }, id);

  group.traverse(child => {
    if (child.isMesh) {
      child.userData.beakerId = id;
      child.frustumCulled = false;
    }
  });

  group.userData.gasChamberRefs = {
    innerR,
    bodyBottomY,
    chamberH,
    solidCore,
    solidMat,
    liquidPool,
    liquidPoolMat,
    gasGlow,
    gasGlowMat,
    electrodeMat,
    electronInst,
    electronMat,
    particles,
    valveWheel,
    moleculeLayer,
    molecules: [],
    _moleculeSig: "",
    _molAnim: null,
    lastPhase: ""
  };

  return group;
}

// ── v2.8 REAL BOILING VISUALS: steam plume + bubbles + surface churn ──
// The physics (temperature pin at 100 °C, boil-off = net power / 2260 J/g)
// already existed; what was missing was anything to SEE. Steam and bubbles
// run on LAB time (simDt), so Time Machine 10×/50× boils visibly faster
// and STOP freezes the plume like everything else. The steam emission rate
// is tied to the real boil rate (≈100 puffs per gram boiled), so a gentle
// simmer wisps and a full-power boil pours steam.
let steamSpriteTex = null;
function getSteamSpriteTexture() {
  if (steamSpriteTex) return steamSpriteTex;
  const c = document.createElement("canvas");
  c.width = 64; c.height = 64;
  const x = c.getContext("2d");
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, "rgba(255,255,255,0.85)");
  g.addColorStop(0.5, "rgba(255,255,255,0.32)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  x.fillStyle = g;
  x.fillRect(0, 0, 64, 64);
  steamSpriteTex = new THREE.CanvasTexture(c);
  return steamSpriteTex;
}

// Liquid surface geometry, mirroring createLiquidMesh so bubbles sit inside
// the liquid and steam starts at its surface. Local (vessel-group) coords.
function getLiquidSurfaceInfo(item) {
  const p = item.preset;
  const vol = item.liquid?.volumeMl ?? 0;
  const rBase = (p.diameterMm / 2) * SCALE_FACTOR;
  const h = p.heightMm * SCALE_FACTOR;
  const fill = Math.max(0, Math.min(1, vol / p.capacityMl));
  if (p.type === "roundflask") {
    const rLiq = rBase * 0.94;
    const footElevation = Math.max(0.016, rBase * 0.14);
    const cy = footElevation + rBase;
    const yBottom = cy - rLiq;
    const yFull = cy + rBase * 0.70;
    const curY = yBottom + Math.max(0.003, (yFull - yBottom) * fill);
    const sinTop = THREE.MathUtils.clamp((curY - cy) / rLiq, -0.96, 0.88);
    const rTop = Math.max(0.008, Math.cos(Math.asin(sinTop)) * rLiq);
    return { surfaceY: curY, surfaceR: rTop, mouthY: h, bottomY: yBottom };
  }
  if (p.type === "testtube") {
    const baseLiqY = Math.max(0.025, rBase * 0.16) + rBase * 0.04;
    const fullLiqH = (h * 0.82) - baseLiqY;
    return { surfaceY: baseLiqY + Math.max(0.002, fullLiqH * fill), surfaceR: rBase * 0.92, mouthY: h, bottomY: baseLiqY };
  }
  if (p.type === "flask") {
    const baseLiqY = h * 0.052;
    const maxConeH = (h * 0.68) - baseLiqY;
    const curH = Math.max(0.002, maxConeH * fill);
    const rBottom = rBase * 0.91;
    const rTop = Math.max(0.01, rBottom * (1 - (curH / (h * 0.72)) * 0.62));
    return { surfaceY: baseLiqY + curH, surfaceR: rTop, mouthY: h, bottomY: baseLiqY };
  }
  // Beaker (default)
  const baseLiqY = h * 0.062;
  const fullLiqH = (h * 0.76) - baseLiqY;
  return { surfaceY: baseLiqY + Math.max(0.002, fullLiqH * fill), surfaceR: rBase * 0.94, mouthY: h, bottomY: baseLiqY };
}

const BOIL_STEAM_COUNT = 96; // v2.11 — was 48; steam read as faint wisps
const BOIL_BUBBLE_COUNT = 18;
const _boilMatrix = new THREE.Matrix4();
const _boilVec = new THREE.Vector3();
const _boilQuat = new THREE.Quaternion();
const _boilScale = new THREE.Vector3();

// v2.13.2 — rim-keyed clear-gap steam alpha (Maxwell/Tyndall): real steam
// is invisible as it leaves the mouth and only becomes a white cloud a
// short distance ABOVE it, then melts away. v2.13 keyed the gap to spawn
// AGE, but puffs spawn at the liquid surface ~0.75 below the rim, so the
// whole invisible window happened inside the beaker where nobody could
// see it — and puffs crossed the rim already visible. Now the gap is
// keyed to HEIGHT ABOVE THE RIM: invisible until 0.05 above the mouth,
// ramping in over 0.05–0.35 above it, then fading with age.
function steamAlpha(p) {
  const t = Math.min(1, p.age / p.life);
  const mouthY = p.mouthY !== undefined ? p.mouthY : -1e9;
  const gapK = THREE.MathUtils.smoothstep(p.y, mouthY + 0.05, mouthY + 0.35);
  return p.peak * gapK * (1 - t);
}

// v2.13 — spawn one steam puff into the first dead slot (burst coupling +
// pre-boil wisps). Returns false when all 96 slots are alive.
function spawnSteamPuff(fx, info, opts = {}) {
  for (let i = 0; i < BOIL_STEAM_COUNT; i++) {
    const p = fx.steamData[i];
    if (p.age < p.life) continue;
    const a = opts.angle !== undefined ? opts.angle : Math.random() * Math.PI * 2;
    const rr = opts.radius !== undefined ? opts.radius : Math.random() * info.surfaceR * 0.55;
    p.x = opts.x !== undefined ? opts.x : Math.cos(a) * rr;
    p.z = opts.z !== undefined ? opts.z : Math.sin(a) * rr;
    p.y = info.surfaceY + 0.02;
    p.mouthY = info.mouthY; // v2.13.2 — rim datum for the clear-gap alpha
    p.vy = opts.vy !== undefined ? opts.vy : (0.4 + Math.random() * 0.2);
    p.drift = (Math.random() - 0.5) * 2; // -1..1 direction; speed grows with age
    p.life = opts.life !== undefined ? opts.life : (3.5 + Math.random() * 1.5);
    p.age = 0;
    p.size = opts.size !== undefined ? opts.size : (0.20 + Math.random() * 0.10);
    p.peak = opts.peak !== undefined ? opts.peak : 0.75;
    return true;
  }
  return false;
}

function getBoilFx(vessel) {
  if (vessel.boilFx) return vessel.boilFx;
  // Steam: one THREE.Points cloud with per-particle size + alpha.
  const sGeo = new THREE.BufferGeometry();
  sGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(BOIL_STEAM_COUNT * 3), 3).setUsage(THREE.DynamicDrawUsage));
  sGeo.setAttribute("aSize", new THREE.BufferAttribute(new Float32Array(BOIL_STEAM_COUNT), 1).setUsage(THREE.DynamicDrawUsage));
  sGeo.setAttribute("aAlpha", new THREE.BufferAttribute(new Float32Array(BOIL_STEAM_COUNT), 1).setUsage(THREE.DynamicDrawUsage));
  const sMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uTex: { value: getSteamSpriteTexture() } },
    vertexShader: `
      attribute float aSize; attribute float aAlpha; varying float vA;
      void main() {
        vA = aAlpha;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = aSize * (240.0 / max(0.1, -mv.z));
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform sampler2D uTex; varying float vA;
      void main() {
        vec4 t = texture2D(uTex, gl_PointCoord);
        float a = t.a * vA;
        if (a < 0.01) discard;
        gl_FragColor = vec4(vec3(0.96, 0.98, 1.0), a);
      }`
  });
  const steam = new THREE.Points(sGeo, sMat);
  steam.frustumCulled = false;
  steam.renderOrder = 3;
  // Bubbles: small white spheres rising through the liquid (same
  // InstancedMesh pattern as the gas-chamber electron swarm).
  const bGeo = new THREE.SphereGeometry(1, 10, 8);
  // v2.13.2 — white + 0.8 alpha: the old 0xeaf6ff at 0.5 was invisible
  // inside the saturated blue liquid (bottom bubbles were 1.5–3.6 px).
  const bMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8, depthWrite: false });
  const bubbles = new THREE.InstancedMesh(bGeo, bMat, BOIL_BUBBLE_COUNT);
  bubbles.frustumCulled = false;
  bubbles.renderOrder = 2.6;
  vessel.group.add(steam);
  vessel.group.add(bubbles);
  // v2.13 — nucleation sites: 8 fixed spots on the heated bottom where
  // bubbles are born (real boiling starts at imperfections on the bottom,
  // not anywhere in the liquid). Each bubble respawns at its own site.
  const sites = Array.from({ length: 8 }, (_, i) => ({
    angle: (i / 8) * Math.PI * 2 + 0.35 * (((i * 13) % 10) / 10),
    rFrac: 0.15 + 0.45 * (((i * 37) % 100) / 100)
  }));
  const fx = {
    steam, bubbles,
    steamData: Array.from({ length: BOIL_STEAM_COUNT }, () => ({ age: 9e9, life: 1, x: 0, y: -10, z: 0, vy: 0, drift: 0, size: 0, peak: 0.75 })),
    bubbleData: Array.from({ length: BOIL_BUBBLE_COUNT }, (_, i) => ({ x: 0, z: 0, y: -10, speed: 0.3, size: 0.02, seed: Math.random() * 10, siteIdx: i % 8, baseSize: 0.02, baseSpeed: 0.3 })),
    sites,
    spawnAcc: 0,
    idleTime: 0,
    churn: 0, // v2.13 — surface-churn pulse level (0–1), kicked by bursting bubbles, decays over 0.4 s
    phase: Math.random() * 10
  };
  vessel.boilFx = fx;
  return fx;
}

function disposeBoilFx(vessel) {
  const fx = vessel.boilFx;
  if (!fx) return;
  vessel.group?.remove(fx.steam);
  vessel.group?.remove(fx.bubbles);
  fx.steam.geometry.dispose();
  fx.steam.material.dispose();
  fx.bubbles.geometry.dispose();
  fx.bubbles.material.dispose();
  vessel.boilFx = null;
  const mg = vessel.liquid?.meshGroup;
  if (mg) { mg.position.y = 0; mg.scale.set(1, 1, 1); }
}

// Called every frame for every vessel with liquid (from the thermal loop).
// simDt is LAB time: steam and bubbles speed up with the Time Machine and
// freeze on STOP, exactly like the boil-off they visualise.
function syncBoilingVisuals(vessel, simDt) {
  if (!vessel.liquid || vessel.type === "gaschamber" || !vessel.group) return;
  const dt = Math.max(simDt, 0.0005);
  const boiling = vessel.isBoiling === true && (vessel.liquid.volumeMl ?? 0) > 0.005;
  let fx = vessel.boilFx;
  if (!boiling) {
    // Not boiling: clear the "started" toast flag once cooled, fade the FX out.
    if ((vessel.liquid.temperatureC ?? 0) < 98) vessel.boilingNotified = false;
    // v2.13.2 — lazy fx when hot: getBoilFx used to be created only by the
    // boiling branch, so on a first heat-up fx was null and this branch
    // returned before ever spawning a wisp — zero wisps until the vessel
    // had boiled once. Cold vessels still skip the allocation.
    if (!fx) {
      if ((vessel.liquid.temperatureC ?? 0) <= 70) return;
      fx = getBoilFx(vessel);
    }
    fx.idleTime += dt;
    // v2.13 — pre-boil wisps: hot (not boiling) water already steams.
    // Above 70 °C, thin wisps rise at 8% of the boil rate, no bubbles.
    const tempC = vessel.liquid.temperatureC ?? 0;
    if (tempC > 70 && (vessel.liquid.volumeMl ?? 0) > 0.005) { // v2.15.11 empty glass does not steam
      const wispInfo = getLiquidSurfaceInfo(vessel);
      fx.spawnAcc += 0.6 * 0.08 * dt * 100;
      if (fx.spawnAcc > 5) fx.spawnAcc = 5; // v2.13.2 — cap runaway credit
      while (fx.spawnAcc >= 1) {
        if (!spawnSteamPuff(fx, wispInfo, { size: 0.14 + Math.random() * 0.06, peak: 0.4, vy: 0.3 + Math.random() * 0.15 })) break;
        fx.spawnAcc -= 1;
      }
    }
    let anyAlive = false;
    const pos = fx.steam.geometry.attributes.position;
    const siz = fx.steam.geometry.attributes.aSize;
    const alp = fx.steam.geometry.attributes.aAlpha;
    for (let i = 0; i < BOIL_STEAM_COUNT; i++) {
      const p = fx.steamData[i];
      if (p.age < p.life) {
        p.age += dt;
        p.vy += 0.15 * dt;
        p.y += p.vy * dt;
        p.x += p.drift * (0.05 + 0.10 * p.age) * dt + Math.sin(p.age * 3 + i) * 0.02 * dt;
        const t = Math.min(1, p.age / p.life);
        pos.setXYZ(i, p.x, p.y, p.z);
        siz.setX(i, p.size * (1 + t * 3.5));
        alp.setX(i, steamAlpha(p));
        anyAlive = true;
      } else {
        alp.setX(i, 0);
      }
    }
    pos.needsUpdate = true;
    siz.needsUpdate = true;
    alp.needsUpdate = true;
    for (let i = 0; i < BOIL_BUBBLE_COUNT; i++) {
      _boilMatrix.makeScale(0.0001, 0.0001, 0.0001);
      _boilMatrix.setPosition(0, -10, 0);
      fx.bubbles.setMatrixAt(i, _boilMatrix);
    }
    fx.bubbles.instanceMatrix.needsUpdate = true;
    // v2.13 — settle the liquid surface flat once boiling stops.
    const mg0 = vessel.liquid.meshGroup;
    if (mg0) { mg0.position.y = 0; mg0.scale.set(1, 1, 1); }
    if (!anyAlive && fx.idleTime > 0.5) disposeBoilFx(vessel);
    return;
  }
  const info = getLiquidSurfaceInfo(vessel);
  fx = getBoilFx(vessel);
  fx.idleTime = 0;
  const rate = vessel.boilRateGPerSec || 0;
  const hasDepth = info.surfaceY - info.bottomY > 0.05;
  // ── Steam: spawn rate ∝ real boil rate (≈100 puffs per gram boiled) ──
  // v2.13 — simmer/rolling floors: simmer (rate < 0.3 g/s) spawns at a 0.3
  // floor, rolling at the 0.6 floor (v2.11.1). 1× real rate (~0.17 g/s)
  // alone spawned only ~18 puffs/s.
  const steamFloor = rate < 0.3 ? 0.3 : 0.6;
  fx.spawnAcc += Math.max(rate, steamFloor) * dt * 100;
  if (fx.spawnAcc > 5) fx.spawnAcc = 5; // v2.13.2 — cap runaway credit (was unbounded at rolling boil)
  while (fx.spawnAcc >= 1) {
    if (!spawnSteamPuff(fx, info, {})) break;
    fx.spawnAcc -= 1;
  }
  const pos = fx.steam.geometry.attributes.position;
  const siz = fx.steam.geometry.attributes.aSize;
  const alp = fx.steam.geometry.attributes.aAlpha;
  for (let i = 0; i < BOIL_STEAM_COUNT; i++) {
    const p = fx.steamData[i];
    if (p.age >= p.life) { alp.setX(i, 0); continue; }
    p.age += dt;
    p.vy += 0.15 * dt; // v2.13 — buoyant rise: older puffs accelerate upward
    p.y += p.vy * dt;
    p.x += p.drift * (0.05 + 0.10 * p.age) * dt + Math.sin(p.age * 3 + i) * 0.02 * dt; // v2.13 — cone spread: drift grows with age
    const t = Math.min(1, p.age / p.life);
    pos.setXYZ(i, p.x, p.y, p.z);
    siz.setX(i, p.size * (1 + t * 3.5)); // v2.13 — size grows ×4.5 over life (was ×3.2)
    alp.setX(i, steamAlpha(p)); // v2.13.2 — rim-keyed clear-gap alpha (was age-ramped)
  }
  pos.needsUpdate = true;
  siz.needsUpdate = true;
  alp.needsUpdate = true;
  // ── Bubbles: born at fixed nucleation sites on the heated bottom, grow
  // and accelerate as they rise, and BURST at the surface (v2.13) ──
  const intensity = Math.min(1.6, 0.6 + rate * 4);
  // v2.13 — simmer vs rolling, from the real boil rate: simmer shows 6
  // bubbles, mid 12, rolling all 18 (rest hidden with the zero-scale matrix).
  const activeBubbleCount = rate < 0.3 ? 6 : rate < 1 ? 12 : 18;
  const bubbleSizeMult = rate > 1 ? 1.3 : 1; // v2.13.2 — was 1.5 (with the bigger base, 1.5 oversized the surface)
  for (let i = 0; i < BOIL_BUBBLE_COUNT; i++) {
    const b = fx.bubbleData[i];
    if (i >= activeBubbleCount || !hasDepth) {
      _boilMatrix.makeScale(0.0001, 0.0001, 0.0001);
      _boilMatrix.setPosition(0, -10, 0);
      fx.bubbles.setMatrixAt(i, _boilMatrix);
      continue;
    }
    if (b.y <= info.bottomY + 0.01 || b.y > info.surfaceY) {
      if (b.y > info.surfaceY) {
        // v2.13 — BURST: the bubble pops at the surface, throws the water
        // (churn pulse) and releases its vapour as one steam puff.
        spawnSteamPuff(fx, info, { x: b.x, z: b.z, size: 0.16 + Math.random() * 0.06 });
        fx.churn = Math.min(1, fx.churn + 0.4);
      }
      // Respawn at the bubble's OWN nucleation site (fixed angle + radius,
      // ±0.05 jitter) — not at a random disc point.
      const site = fx.sites[b.siteIdx % fx.sites.length];
      const rr = Math.max(0.01, info.surfaceR * site.rFrac + (Math.random() - 0.5) * 0.05);
      b.x = Math.cos(site.angle) * rr;
      b.z = Math.sin(site.angle) * rr;
      b.y = info.bottomY + 0.02;
      b.baseSpeed = (0.22 + Math.random() * 0.2) * intensity;
      // v2.13.2 — bigger base (was 0.014–0.034): bottom bubbles were
      // 1.5–3.6 px and invisible until the surface; now 3.2–5.8 px at birth.
      b.baseSize = 0.030 + Math.random() * 0.025;
    }
    // v2.13 — growth + acceleration: bubbles grow as vapour evaporates into
    // them, and bigger bubbles rise faster (buoyancy).
    const frac = Math.max(0, Math.min(1, (b.y - info.bottomY) / Math.max(0.001, info.surfaceY - info.bottomY)));
    b.y += b.baseSpeed * (1 + 1.5 * frac) * dt;
    b.size = b.baseSize * (1 + 1.5 * frac) * bubbleSizeMult; // v2.13.2 — growth 2.0× → 1.5× (bigger base)
    if (frac > 0.9) b.size *= 1.4; // v2.13.2 — pre-surface pop: the burst reads in stills, not just in motion
    const wob = Math.sin(b.y * 22 + b.seed) * 0.008;
    _boilVec.set(b.x + wob, b.y, b.z);
    _boilScale.set(b.size, b.size, b.size);
    _boilMatrix.compose(_boilVec, _boilQuat, _boilScale);
    fx.bubbles.setMatrixAt(i, _boilMatrix);
  }
  fx.bubbles.instanceMatrix.needsUpdate = true;
  // ── Surface churn: localised pulses from bursting bubbles (v2.13) ──
  // Replaces the old uniform whole-mesh wobble: each burst kicks the surface
  // +0.02 (v2.13.2 — was +0.012, invisible in stills), decaying over 0.4 s;
  // a rolling boil keeps the surface broken.
  fx.churn = Math.max(0, fx.churn - dt / 0.4);
  const mg = vessel.liquid.meshGroup;
  if (mg) {
    mg.position.y = 0.02 * fx.churn;
    const s = 1 + 0.008 * fx.churn;
    mg.scale.set(s, 1, s);
  }
}

// ── v2.13 — MOLECULE LAYER: ball-and-stick molecules in the gas chamber ──
// The chamber used to show only a coloured glow + 40 free-electron dots —
// no atoms, no bonds, nothing to break. This layer adds 6 representative
// molecules (CPK atom colours, covalent-radius spheres, shared-pair electron
// dots) that drift on lab time, vibrate harder as they heat, and play a
// 3-phase break-and-reform animation when a reaction fires. VISUAL ONLY:
// it never changes mole bookkeeping, flash, toast or telemetry.
//   Homolytic split note: the break phase shows each shared electron dot
// following one atom (homolytic split) — a simplification of the real
// H₂+O₂ radical-chain mechanism, not a claim about the full pathway.
const MOLECULE_ATOM_STYLE = {
  H: { r: 0.05, color: "#f8fafc" },
  O: { r: 0.08, color: "#ef4444" },
  N: { r: 0.08, color: "#3b82f6" },
  Cl: { r: 0.11, color: "#22c55e" },
};
const MOLECULE_COUNT = 6;
const MOLECULE_BOND_R = 0.02;
const MOLECULE_DOT_R = 0.018;
const _molUp = new THREE.Vector3(0, 1, 0);
const _molTmpA = new THREE.Vector3();
const _molTmpB = new THREE.Vector3();
const _molTmpDir = new THREE.Vector3();

// Local atom layout for a molecule: bond length ~0.14–0.18 world units
// (v2.13.2 — layout ×1.6 from v2.13 so molecules read as ball-and-stick
// at normal zoom instead of blending into the electron-swarm dots).
// H2O is bent (~104.5°); NH3 is a shallow pyramid; diatomics are linear.
function moleculeAtomPositions(atoms) {
  if (atoms.length === 2) {
    return [new THREE.Vector3(-0.08, 0, 0), new THREE.Vector3(0.08, 0, 0)];
  }
  if (atoms.length === 3 && atoms[1] === "O") { // H2O: O centre, H bent up
    return [new THREE.Vector3(-0.12, 0.088, 0), new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.12, 0.088, 0)];
  }
  if (atoms.length === 4 && atoms[0] === "N") { // NH3: N centre, 3 H pyramid
    return [
      new THREE.Vector3(0, 0.032, 0),
      new THREE.Vector3(0.128, -0.064, 0),
      new THREE.Vector3(-0.064, -0.064, 0.1104),
      new THREE.Vector3(-0.064, -0.064, -0.1104),
    ];
  }
  // Fallback: small ring.
  return atoms.map((_, i) => {
    const a = (i / atoms.length) * Math.PI * 2;
    return new THREE.Vector3(Math.cos(a) * 0.08, Math.sin(a) * 0.08, 0);
  });
}

function moleculeBondPairs(atoms) {
  if (atoms.length === 2) return [[0, 1]];
  if (atoms.length === 3 && atoms[1] === "O") return [[0, 1], [1, 2]];
  if (atoms.length === 4 && atoms[0] === "N") return [[0, 1], [0, 2], [0, 3]];
  return atoms.map((_, i) => [i, (i + 1) % atoms.length]);
}

// Build one molecule object. `reuse` is an optional pool of { el, mesh }
// atom meshes to reparent (reaction reform reuses the reactant atoms).
// Every mesh owns its own geometry/material, so a traverse-dispose on the
// group is always safe (no shared assets to kill twice).
function buildMoleculeObject(specId, atoms, reuse = null) {
  const group = new THREE.Group();
  group.name = `Molecule ${specId}`;
  const positions = moleculeAtomPositions(atoms);
  const molAtoms = atoms.map((el, i) => {
    const style = MOLECULE_ATOM_STYLE[el] || MOLECULE_ATOM_STYLE.H;
    let mesh = null;
    if (reuse) {
      const ri = reuse.findIndex((r) => r.el === el);
      if (ri >= 0) mesh = reuse.splice(ri, 1)[0].mesh;
    }
    if (!mesh) {
      mesh = new THREE.Mesh(
        new THREE.SphereGeometry(style.r, 16, 12),
        new THREE.MeshStandardMaterial({ color: style.color, roughness: 0.35, metalness: 0.05 })
      );
    }
    mesh.frustumCulled = false;
    mesh.position.copy(positions[i]);
    group.add(mesh);
    return { el, mesh, basePos: positions[i].clone(), kick: new THREE.Vector3() };
  });
  const pairs = moleculeBondPairs(atoms);
  const bonds = pairs.map(([a, b]) => {
    const mesh = new THREE.Mesh(
      new THREE.CylinderGeometry(MOLECULE_BOND_R, MOLECULE_BOND_R, 1, 8),
      // v2.13.2 — unlit bonds read against the coloured glow like the
      // electron swarm does (lit Standard bonds were dimmer than the dots).
      new THREE.MeshBasicMaterial({ color: 0xe2e8f0 })
    );
    mesh.frustumCulled = false;
    group.add(mesh);
    const dots = [0, 1].map(() => {
      const d = new THREE.Mesh(
        new THREE.SphereGeometry(MOLECULE_DOT_R, 8, 6),
        new THREE.MeshBasicMaterial({ color: 0xfde047 })
      );
      d.frustumCulled = false;
      d.userData.escapeUntil = 0;
      group.add(d);
      return d;
    });
    return { mesh, a, b, dots };
  });
  return {
    species: specId, group, atoms: molAtoms, bonds,
    drift: {
      angle: Math.random() * Math.PI * 2,
      radFrac: 0.2 + Math.random() * 0.5,
      yFrac: 0.15 + Math.random() * 0.65,
      speedMult: 0.6 + Math.random() * 0.7,
      phase: Math.random() * Math.PI * 2
    }
  };
}

function disposeMoleculeObject(mol) {
  mol.group.traverse((c) => {
    if (c.geometry) c.geometry.dispose();
    if (c.material) c.material.dispose();
  });
  mol.group.removeFromParent();
}

// Place a bond cylinder between two atom positions (group-local space),
// stretched by `scale` (1 = full bond, 0 = broken).
function updateMoleculeBond(bond, posA, posB, scale) {
  _molTmpDir.subVectors(posB, posA);
  const len = Math.max(0.0001, _molTmpDir.length());
  bond.mesh.position.copy(posA).addScaledVector(_molTmpDir, 0.5);
  bond.mesh.quaternion.setFromUnitVectors(_molUp, _molTmpDir.normalize());
  bond.mesh.scale.set(1, len * scale, 1);
  bond.mesh.visible = scale > 0.02;
}

// Shared electron pair: two dots at the bond midpoint, offset perpendicular
// (bonds live in the molecule's local XY plane, so +Z is perpendicular).
// splitK 0 → pair at the midpoint; 1 → one dot follows each atom.
function updateMoleculeDots(bond, posA, posB, splitK, ionizerOn, timeSec) {
  _molTmpA.addVectors(posA, posB).multiplyScalar(0.5); // midpoint
  bond.dots.forEach((d, k) => {
    const off = k === 0 ? 0.028 : -0.028;
    _molTmpB.set(_molTmpA.x, _molTmpA.y, _molTmpA.z + off);
    if (splitK > 0) {
      _molTmpB.lerp(k === 0 ? posA : posB, splitK);
    }
    if (ionizerOn) {
      // Ionizer: the pair jitters, and a dot occasionally "escapes" into the
      // free-electron swarm (it hides briefly — the swarm is right there).
      if (Math.random() < 0.002) d.userData.escapeUntil = timeSec + 0.5;
      d.position.set(
        _molTmpB.x + (Math.random() - 0.5) * 0.012,
        _molTmpB.y + (Math.random() - 0.5) * 0.012,
        _molTmpB.z + (Math.random() - 0.5) * 0.012
      );
      d.visible = timeSec < d.userData.escapeUntil ? false : true;
    } else {
      d.position.copy(_molTmpB);
      d.visible = true;
    }
  });
}

// Advance one molecule: drift + tumble + bond vibration.
// `pose` (from a reaction animation) overrides position/stretch/bonds.
function updateMoleculeObject(mol, refs, timeSec, tempC, ionizerOn, pose) {
  const g = mol.group;
  if (pose && pose.pos) {
    g.position.copy(pose.pos);
  } else {
    // Drift (lab time, same absolute-time pattern as the electron swarm).
    const ang = mol.drift.angle + timeSec * 0.05 * mol.drift.speedMult;
    const rad = refs.innerR * mol.drift.radFrac;
    const y = refs.bodyBottomY + 0.05 + (((mol.drift.yFrac + timeSec * 0.01 * mol.drift.speedMult) % 1) * refs.chamberH * 0.8);
    g.position.set(Math.cos(ang) * rad, y, Math.sin(ang) * rad);
  }
  g.rotation.y = timeSec * 0.15 * mol.drift.speedMult + mol.drift.phase;
  g.rotation.x = 0.2 * Math.sin(timeSec * 0.1 + mol.drift.phase);
  // Vibration: bonds strain with heat; ×3 near the reaction threshold.
  const nearThreshold = tempC >= 500 || ionizerOn;
  const amp = (0.02 + Math.max(0, tempC) / 5000) * (nearThreshold ? 3 : 1);
  const stretch = pose && pose.stretch ? pose.stretch : 1;
  const bondScale = pose && pose.bondScale !== undefined ? pose.bondScale : 1;
  const splitK = pose && pose.splitK !== undefined ? pose.splitK : 0;
  const pos = [];
  mol.atoms.forEach((a, i) => {
    const vib = 1 + amp * Math.sin(timeSec * 10 + mol.drift.phase + i * 1.7);
    _molTmpA.copy(a.basePos).multiplyScalar(vib * stretch).add(a.kick);
    a.mesh.position.copy(_molTmpA);
    pos.push(_molTmpA.clone());
  });
  mol.bonds.forEach((bond) => {
    updateMoleculeBond(bond, pos[bond.a], pos[bond.b], bondScale);
    updateMoleculeDots(bond, pos[bond.a], pos[bond.b], splitK, ionizerOn, timeSec);
  });
}

function addMoleculeToLayer(refs, specId) {
  const atoms = GAS_MOLECULE_COMPOSITION[specId];
  if (!atoms) return null;
  const mol = buildMoleculeObject(specId, atoms);
  refs.moleculeLayer.add(mol.group);
  return mol;
}

// 3-phase reaction animation driver (LAB time, ~1.5 s total):
// (a) approach + stretch 0.5 s, (b) break 0.3 s, (c) reform 0.7 s.
function advanceMoleculeReactionAnim(refs, anim, e, timeSec, tempC, ionizerOn) {
  if (e < 0.5) {
    // (a) approach + stretch: drift together, bonds stretch +30%, vibrate hard.
    const k = THREE.MathUtils.smoothstep(e / 0.5, 0, 1);
    anim.mols.forEach((mol, i) => {
      _molTmpA.copy(anim.center).add(anim.offsets[i]);
      const pos = anim.startPos[i].clone().lerp(_molTmpA, k);
      updateMoleculeObject(mol, refs, timeSec, tempC, ionizerOn, { pos, stretch: 1 + 0.3 * k, bondScale: 1, splitK: 0 });
    });
  } else if (e < 0.8) {
    // (b) break: bonds scale to 0, atoms kick apart, electron dots split.
    const k = (e - 0.5) / 0.3;
    anim.mols.forEach((mol, i) => {
      mol.atoms.forEach((a) => {
        const dir = a.basePos.lengthSq() > 1e-8 ? _molTmpB.copy(a.basePos).normalize() : _molTmpB.set(0, 1, 0);
        a.kick.copy(dir).multiplyScalar(0.09 * k); // v2.13.2 — scaled with the bigger atoms (was 0.06)
      });
      _molTmpA.copy(anim.center).add(anim.offsets[i]);
      updateMoleculeObject(mol, refs, timeSec, tempC, ionizerOn, { pos: _molTmpA.clone(), stretch: 1.3, bondScale: 1 - k, splitK: k });
    });
  } else {
    // (c) reform: atoms regroup into product molecules, new bonds grow 0 → full.
    if (!anim.reformed) {
      const pool = [];
      anim.mols.forEach((m) => m.atoms.forEach((a) => pool.push({ el: a.el, mesh: a.mesh })));
      anim.reformed = [];
      for (let gi = 0; gi < anim.productCoeff; gi++) {
        const mol = buildMoleculeObject(anim.productId, anim.prodAtoms, pool);
        refs.moleculeLayer.add(mol.group);
        anim.reformed.push(mol);
      }
      anim.mols.forEach((m) => { m.group.visible = false; });
    }
    const k = Math.min(1, (e - 0.8) / 0.7);
    anim.reformed.forEach((mol, i) => {
      // v2.13.2 — spacing ×1.6 with the bigger layout (was 0.12): two
      // 0.34-wide H₂O molecules would overlap at 0.12 apart.
      _molTmpA.copy(anim.center).add(new THREE.Vector3((i - (anim.reformed.length - 1) / 2) * 0.19, 0, 0));
      updateMoleculeObject(mol, refs, timeSec, tempC, ionizerOn, { pos: _molTmpA.clone(), stretch: 1, bondScale: k, splitK: 0 });
    });
  }
}

// Start the break-and-reform animation for a fired reaction. Called from
// react() after the mole bookkeeping; the flash + toast still happen as
// before. Visual only — it never touches the chemistry numbers.
function startMoleculeReactionAnim(chamber, reactants, productId, productCoeff) {
  const refs = chamber?.group?.userData?.gasChamberRefs;
  if (!refs || !refs.moleculeLayer || refs._molAnim) return;
  const prodAtoms = GAS_MOLECULE_COMPOSITION[productId];
  if (!prodAtoms || !productCoeff) return;
  // Pick the reacting molecules out of the layer (2 H₂ + 1 O₂, or 1 H₂ + 1 Cl₂).
  const picked = [];
  for (const r of reactants) {
    if (!GAS_MOLECULE_COMPOSITION[r.id]) continue;
    const found = refs.molecules.filter((m) => m.species === r.id && !picked.includes(m));
    for (let i = 0; i < Math.min(r.coeff, found.length); i++) picked.push(found[i]);
  }
  if (!picked.length) return;
  refs.molecules = refs.molecules.filter((m) => !picked.includes(m));
  const center = new THREE.Vector3();
  picked.forEach((m) => center.add(m.group.position));
  center.multiplyScalar(1 / picked.length);
  refs._molAnim = {
    t0: simTimeSec,
    mols: picked,
    productId, prodAtoms, productCoeff,
    center,
    startPos: picked.map((m) => m.group.position.clone()),
    // v2.13.2 — approach offsets ×1.6 with the bigger layout (was
    // ±0.05 / ±0.06): the reacting molecules would overlap on approach.
    offsets: picked.map((_, i) => new THREE.Vector3((i % 2 === 0 ? -1 : 1) * 0.08, 0, (Math.floor(i / 2) - 0.5) * 0.1)),
    reformed: null
  };
}

// Per-frame molecule layer sync (called from syncGasChamberVisuals).
function syncMoleculeLayer(item, timeSec, mix, showParticles) {
  const refs = item?.group?.userData?.gasChamberRefs;
  if (!refs || !refs.moleculeLayer) return;
  const gs = item.gasState;
  const tempC = gs?.temperatureC ?? BURNER_THERMAL_MODEL.ambientC;
  const ionizerOn = !!gs?.hvIonizerOn;
  refs.moleculeLayer.visible = showParticles;
  if (!showParticles) return;

  // Reaction animation first: while it runs, the normal layer rebuild is
  // suppressed so the animation owns the molecules.
  const anim = refs._molAnim;
  if (anim) {
    const e = simTimeSec - anim.t0;
    if (e >= 1.5) {
      // Done: remove the animation groups; the normal layer rebuilds from
      // the post-reaction mixture on the next frame.
      anim.mols.forEach((m) => disposeMoleculeObject(m));
      (anim.reformed || []).forEach((m) => disposeMoleculeObject(m));
      refs._molAnim = null;
    } else {
      advanceMoleculeReactionAnim(refs, anim, e, timeSec, tempC, ionizerOn);
    }
  }

  if (!refs._molAnim) {
    // Normal layer: show only the dominant 1–2 gases that have a composition.
    // v2.13.2 — telemetry components carry `spec`, NOT `specId`
    // (computeGasChamberState returns { spec, ... }); the old c.specId was
    // always undefined, so this filter dropped everything and the layer
    // never built. The swarm next door already uses c.spec.id.
    const comps = (mix?.components || [])
      .filter((c) => (Number(c.moles) || 0) > 0.00001 && GAS_MOLECULE_COMPOSITION[c.spec?.id])
      .sort((a, b) => (Number(b.moles) || 0) - (Number(a.moles) || 0))
      .slice(0, 2);
    const sig = comps.map((c) => c.spec?.id).join("|");
    if (refs._moleculeSig !== sig) {
      refs._moleculeSig = sig;
      refs.molecules.forEach((m) => disposeMoleculeObject(m));
      refs.molecules = [];
      if (comps.length === 1) {
        for (let i = 0; i < MOLECULE_COUNT; i++) {
          const mol = addMoleculeToLayer(refs, comps[0].spec.id);
          if (mol) refs.molecules.push(mol);
        }
      } else if (comps.length === 2) {
        const m0 = Number(comps[0].moles) || 0;
        const m1 = Number(comps[1].moles) || 0;
        const f0 = m0 / Math.max(0.00001, m0 + m1);
        const n0 = Math.max(2, Math.min(4, Math.round(MOLECULE_COUNT * f0)));
        for (let i = 0; i < n0; i++) {
          const mol = addMoleculeToLayer(refs, comps[0].spec.id);
          if (mol) refs.molecules.push(mol);
        }
        for (let i = n0; i < MOLECULE_COUNT; i++) {
          const mol = addMoleculeToLayer(refs, comps[1].spec.id);
          if (mol) refs.molecules.push(mol);
        }
      }
    }
  }
  for (const mol of refs.molecules) {
    updateMoleculeObject(mol, refs, timeSec, tempC, ionizerOn, null);
  }
}

function syncGasChamberVisuals(item, timeSec = 0) {
  if (!item || item.type !== "gaschamber" || !item.group || !item.gasState) return;
  const refs = item.group.userData?.gasChamberRefs;
  if (!refs) return;

  const gs = item.gasState;
  // Mixture telemetry (v2.3): per-gas phase / partial pressure / electrons,
  // Dalton total pressure, mole-weighted glow colour. `tel` stays the dominant
  // (largest-moles) component for the single-value displays.
  const mix = getGasMixtureTelemetry(item);
  const tel = mix?.dominant || computeGasChamberState({
    specId: gs.specId,
    volumeMl: item.preset.capacityMl,
    tempC: gs.temperatureC,
    moles: gs.moles,
    hvIonizerOn: gs.hvIonizerOn
  });
  gs.lastTelemetry = tel;
  gs.lastMixtureTelemetry = mix;

  const isPlasma = !!mix?.anyPlasma;
  const isGas = !!mix && mix.components.some((c) => c.phase === "GAS" || c.phase === "PLASMA");
  const isLiquid = !!mix?.anyLiquid;
  const isSolid = !!mix?.anySolid;
  const liquidComp = mix?.components.filter((c) => c.phase === "LIQUID").sort((a, b) => b.moles - a.moles)[0] || null;
  const solidComp = mix?.components.filter((c) => c.phase === "SOLID").sort((a, b) => b.moles - a.moles)[0] || null;

  refs.solidCore.visible = isSolid;
  refs.liquidPool.visible = isLiquid;
  refs.gasGlow.visible = isGas || isPlasma;

  if (isLiquid && liquidComp) {
    refs.liquidPoolMat.color.set(liquidComp.spec.innerHex);
  }
  if (isSolid && solidComp) {
    refs.solidMat.color.set(solidComp.spec.coreHex);
  }

  // Electrode & plasma emission glow
  if (gs.hvIonizerOn || isPlasma) {
    refs.electrodeMat.emissive.set(mix?.mixtureHex || tel.spec.innerHex);
    refs.electrodeMat.emissiveIntensity = isPlasma ? 2.2 : 1.0;
  } else {
    refs.electrodeMat.emissive.setHex(0x000000);
    refs.electrodeMat.emissiveIntensity = 0;
  }

  // Reaction flash (v2.3): a fresh reaction lights the chamber for ~1.5 s.
  // The flash is a real-time alert, so it reads the real clock even though
  // the particle motion above runs on lab time (v2.6).
  const flashing = gs.reactionFlashUntil && performance.now() / 1000 < gs.reactionFlashUntil;
  if (refs.gasGlow.visible) {
    // v2.10 — the glow now uses the DEEPER outer-mix (mixtureOuterHex): the
    // old pale innerHex wash at 0.13–0.30 additive read as white for every
    // gas. O₂ now glows strong blue, N₂ violet, Cl₂ green. Plasma keeps its
    // white-hot core colour; the reaction flash stays 0.55.
    refs.gasGlowMat.color.set(isPlasma ? (mix?.dominant?.spec.coreHex || tel.spec.coreHex) : (mix?.mixtureOuterHex || tel.spec.outerHex));
    refs.gasGlowMat.opacity = flashing
      ? 0.55
      : (isPlasma
        ? 0.28 + Math.min(0.32, tel.ionizationPct / 160)
        : Math.min(0.55, 0.30 + (mix?.totalPressureAtm ?? tel.pressureAtm) * 0.04));
    // Frost haze while frozen: the glow turns faintly brighter below 0 °C.
    if (gs.temperatureC <= 0) {
      refs.gasGlowMat.opacity = Math.min(0.6, refs.gasGlowMat.opacity + 0.08);
    }
  }

  // Animate free-electron (e-) & kinetic molecule swarm.
  // Particles are split across the gases by mole fraction, each in its own
  // gas's colour — that is how you SEE the mixture. A single gas keeps its
  // own colour exactly as before.
  const showParticles = isGas || isLiquid;
  refs.electronInst.visible = showParticles;
  if (showParticles) {
    refs.electronMat.color.set("#ffffff");
    const speedFactor = prefersReducedMotion ? 0.25 : Math.min(6.5, Math.max(0.5, tel.rmsSpeedMs / 320));
    const totalIonPct = mix ? Math.max(...mix.components.map((c) => c.ionizationPct)) : tel.ionizationPct;
    // v2.10 — at least 20 particles visible even when cold (was 10): the gas
    // colour must be visible, not just implied by the glow.
    const activeCount = isLiquid && !isGas
      ? 8
      : (isPlasma ? refs.particles.length : Math.min(refs.particles.length, Math.max(20, Math.round(20 + totalIonPct * 0.3))));

    // Assign each particle to a gas (by mole fraction) when the mixture changes.
    const mixSig = mix ? mix.components.map((c) => `${c.spec.id}:${c.moleFraction.toFixed(2)}`).join("|") : "";
    if (refs._particleMixSig !== mixSig) {
      refs._particleMixSig = mixSig;
      const comps = mix?.components || [];
      let acc = 0;
      const bounds = comps.map((c) => { acc += c.moleFraction; return acc; });
      for (let i = 0; i < refs.particles.length; i++) {
        const f = refs.particles.length > 1 ? i / (refs.particles.length - 1) : 0;
        let idx = bounds.findIndex((b) => f < b);
        if (idx < 0) idx = comps.length - 1;
        refs.particles[i].speciesIdx = Math.max(0, idx);
      }
    }

    for (let i = 0; i < refs.particles.length; i++) {
      if (i >= activeCount) {
        _electronDummy.position.set(0, -10, 0);
        _electronDummy.scale.setScalar(0.0001);
        _electronDummy.updateMatrix();
        refs.electronInst.setMatrixAt(i, _electronDummy.matrix);
        continue;
      }
      const p = refs.particles[i];
      const pComp = mix?.components[p.speciesIdx ?? 0] || null;
      // v2.10 — particles wear the gas's DEEP colour (outerHex), not the pale
      // innerHex: O₂ dots are strong blue, N₂ violet, Cl₂ green.
      refs.electronInst.setColorAt(i, _particleColor.set(isPlasma ? "#fef08a" : (pComp?.spec.outerHex || tel.spec.outerHex)));
      const ang = p.angle + timeSec * speedFactor * p.speedMult;
      const rad = refs.innerR * p.radFrac * (isPlasma ? (0.85 + 0.2 * Math.sin(timeSec * 5 + p.phase)) : 1.0);
      const ySpan = isLiquid ? refs.chamberH * 0.26 : refs.chamberH * 0.82;
      const py = refs.bodyBottomY + 0.03 + (((p.yFrac + timeSec * 0.14 * speedFactor * p.speedMult) % 1) * ySpan);
      _electronDummy.position.set(Math.cos(ang) * rad, py, Math.sin(ang) * rad);
      const eScale = isPlasma ? (1.1 + 0.45 * Math.sin(timeSec * 12 + p.phase)) : 0.72;
      _electronDummy.scale.setScalar(eScale);
      _electronDummy.updateMatrix();
      refs.electronInst.setMatrixAt(i, _electronDummy.matrix);
    }
    refs.electronInst.instanceMatrix.needsUpdate = true;
    if (refs.electronInst.instanceColor) refs.electronInst.instanceColor.needsUpdate = true;
  }

  // Spin brass valve wheel gently when venting/loading or pressurizing
  if (refs.valveWheel) {
    const totalFill = mix ? mix.components.reduce((s, c) => s + (c.moles > 0 ? 1 : 0), 0) : (gs.fillMult || 1);
    refs.valveWheel.rotation.z = Math.max(0.65, totalFill * 0.65);
  }

  // v2.13 — molecule layer (ball-and-stick): visual only, follows the particle toggle.
  syncMoleculeLayer(item, timeSec, mix, showParticles);
}

function getSelectedOrPrimaryGasChamber() {
  if (selectedApparatusId) {
    const sel = activeApparatusMap.get(selectedApparatusId);
    if (sel && !sel.deleted && sel.type === "gaschamber") return sel;
  }
  for (const it of activeApparatusMap.values()) {
    if (!it.deleted && it.type === "gaschamber") return it;
  }
  return null;
}

// v2.14.5 — gas-selection helpers removed with the Gas field (chamber starts empty).

let lastGasChamberUiSig = "";
let lastGcTempC = null; // previous chamber temperature, for the heating/cooling electron behaviour line

// Discharge (glow) colour of each lab gas, from standard discharge-tube colours.
// Short 1–3 word names on purpose (v2.3): the old full sentences crowded the panel.
// Elements fall back to a generic line; the 3D glow itself always uses the spec's own hex.
// v2.10.1 — DISPLAY names: what the chamber actually shows (the teaching
// colours), not the spectral names. O₂ shows strong blue, H₂ white, N₂
// violet — the panel's "Gas Colour" row must agree with the 3D view.
const GAS_CHAMBER_GLOW_COLOUR_NAMES = {
  "gas:nitrogen": "Violet",
  "gas:oxygen": "Blue",
  "gas:hydrogen": "White",
  "gas:helium": "Orange",
  "gas:neon": "Red",
  "gas:argon": "Indigo",
  "gas:krypton": "Lavender-white",
  "gas:xenon": "Blue",
  "gas:co2": "Grey",
  "gas:carbon-dioxide": "Grey",
  "gas:co": "Grey",
  "gas:carbon-monoxide": "Grey",
  "gas:methane": "Amber",
  "gas:propane": "Purple",
  "gas:butane": "Pink",
  "gas:acetylene": "Orange",
  "gas:oxyacetylene": "Teal",
  "gas:ammonia": "Green",
  "gas:nitrous": "Pink",
  "gas:nitrous-oxide": "Pink",
  "gas:cyanogen": "Violet",
  "gas:chlorine": "Green",
  "gas:water": "Cyan",
  "gas:hcl": "Lime"
};

function getGasChamberGlowColourName(spec) {
  if (!spec) return "—";
  return GAS_CHAMBER_GLOW_COLOUR_NAMES[spec.id] || "Spectral glow";
}

// Plain-words electron behaviour: heating speeds electrons up (more escape, glow rises),
// cooling slows them back down. One word only (v2.3) — the panel shows a state chip,
// not a sentence. Matches the thermionic-emission physics in the model.
function getGasChamberElectronBehaviour(tel, prevTempC, hvOn) {
  if (!tel) return "—";
  if (tel.phase === "PLASMA") return "Plasma";
  if (hvOn) return "Ionizer";
  if (prevTempC != null && tel.tempC - prevTempC > 0.02) return "Heating";
  if (prevTempC != null && prevTempC - tel.tempC > 0.02) return "Cooling";
  if (tel.tempC > 320) return "Hot";
  if (tel.ionizationPct >= 1.5) return "Excited";
  return "Calm";
}

function syncGasChamberControlRoomUI(force = false) {
  const dock = $("#gaschamber-control-dock");
  if (!dock) return;
  const chamber = getSelectedOrPrimaryGasChamber();
  // v2.14.5 — no chamber on the bench means NO gas preview: the fallback is
  // an honest empty state, never a fabricated nitrogen fill.
  const gs = chamber?.gasState || {
    specId: null,
    fillMult: 1,
    hvIonizerOn: false,
    temperatureC: BURNER_THERMAL_MODEL.ambientC,
    moles: 0,
    components: [],
    coldTargetC: null
  };
  const volMl = chamber?.preset?.capacityMl || Number($("#gaschamber-capacity-select")?.value || 250);
  const comps = ensureGasComponents(gs, volMl);
  const mix = chamber
    ? getGasMixtureTelemetry(chamber)
    : computeGasChamberMixtureState({
        components: comps,
        volumeMl: volMl,
        tempC: gs.temperatureC,
        hvIonizerOn: !!gs.hvIonizerOn
      });
  // v2.14.5 — an empty chamber has no dominant gas: never fall back to a
  // nitrogen telemetry (getGasChamberSpecById(null) returns N₂).
  const tel = comps.length === 0 ? null : (mix?.dominant || computeGasChamberState({
    specId: gs.specId,
    volumeMl: volMl,
    tempC: gs.temperatureC,
    moles: gs.moles,
    hvIonizerOn: gs.hvIonizerOn
  }));

  const compSig = comps.map((c) => `${c.specId}:${(Number(c.moles) || 0).toFixed(4)}:${c.fillMult ?? 1}`).join(";");
  const sig = `${chamber?.id || "preview"}|${volMl}|${compSig}|${gs.hvIonizerOn}|${(tel?.tempC ?? gs.temperatureC).toFixed(1)}|${gs.coldTargetC ?? "off"}|${burnerTempUnit}`;
  if (!force && sig === lastGasChamberUiSig) return;
  lastGasChamberUiSig = sig;

  // v2.14.5 — the 4 gas slots (species + fill + remove) and the Add gas button
  // were removed with the Gas field; nothing here syncs them any more.

  // Freeze buttons: 0 °C (ice) / −78 °C (dry ice) / −196 °C (liquid N₂) / off.
  document.querySelectorAll(".gaschamber-freeze-btn").forEach((btn) => {
    const target = btn.getAttribute("data-freeze-target");
    const active = target === "off" ? gs.coldTargetC == null : Number(target) === gs.coldTargetC;
    btn.classList.toggle("is-active", active);
    btn.setAttribute("aria-pressed", String(active));
  });

  const ionBtn = $("#gaschamber-ionizer-btn");
  if (ionBtn) {
    // v2.14.5 — no gas, no ionizer: disabled on an empty chamber (and with no
    // chamber at all) so the empty cell never glows grey as if ionising.
    const ionDisabled = !chamber || comps.length === 0;
    ionBtn.classList.toggle("is-active", !!gs.hvIonizerOn && !ionDisabled);
    ionBtn.setAttribute("aria-pressed", String(!!gs.hvIonizerOn && !ionDisabled));
    ionBtn.disabled = ionDisabled;
    ionBtn.title = ionDisabled ? "Chamber is empty — no gas to ionize" : "HV discharge";
    ionBtn.textContent = "⚡ Ionizer";
  }

  // v2.14.5 — EMPTY live card: honest zeros, no nitrogen anywhere.
  if (comps.length === 0) {
    const tempStr = formatBurnerTemp(gs.temperatureC ?? BURNER_THERMAL_MODEL.ambientC, burnerTempUnit, 1);
    const emptyTitleEl = $("#gc-live-title");
    if (emptyTitleEl) emptyTitleEl.textContent = `EMPTY (${tempStr})`;
    const emptyPhasesEl = $("#gc-live-phases");
    if (emptyPhasesEl) emptyPhasesEl.innerHTML = "";
    const emptyPhaseEl = $("#gc-live-phase");
    if (emptyPhaseEl) {
      emptyPhaseEl.textContent = "—";
      emptyPhaseEl.classList.remove("is-plasma", "is-liquid", "is-solid");
    }
    const emptyTotalEl = $("#gc-live-total");
    if (emptyTotalEl) emptyTotalEl.textContent = "0 gases · 0.000 mol · 0.00 atm";
    const emptyMpbpEl = $("#gc-live-mpbp");
    if (emptyMpbpEl) emptyMpbpEl.textContent = "—";
    const emptyPressEl = $("#gc-live-press");
    if (emptyPressEl) emptyPressEl.textContent = "0.00 atm";
    const emptyIeEl = $("#gc-live-ie");
    if (emptyIeEl) emptyIeEl.textContent = "—";
    const emptyElEl = $("#gc-live-electrons");
    if (emptyElEl) emptyElEl.textContent = "0 e⁻";
    const emptySpdEl = $("#gc-live-speed");
    if (emptySpdEl) emptySpdEl.textContent = "—";
    const emptyLamEl = $("#gc-live-lambda");
    if (emptyLamEl) emptyLamEl.textContent = "—";
    const emptyPartialsEl = $("#gc-live-partials");
    if (emptyPartialsEl) emptyPartialsEl.textContent = "—";
    const emptyColourTextEl = $("#gc-live-colour-text");
    if (emptyColourTextEl) emptyColourTextEl.textContent = "—";
    const emptyColourDotEl = $("#gc-live-colour-dot");
    if (emptyColourDotEl) emptyColourDotEl.style.background = "#94a3b8";
    const emptyStructEl = $("#gc-live-structure");
    if (emptyStructEl) emptyStructEl.textContent = "—";
    const emptyBehEl = $("#gc-live-behaviour");
    if (emptyBehEl) emptyBehEl.textContent = "Empty";
    const emptyNoteEl = $("#gc-live-note");
    if (emptyNoteEl) emptyNoteEl.hidden = true;
    return;
  }

  // Live card: 1 hero line (mixture + temperature), per-gas phase chips, then
  // 4 key numbers. Everything else lives behind the Details toggle.
  const titleEl = $("#gc-live-title");
  if (titleEl) {
    titleEl.textContent = `${mix?.summary || tel.spec.symbol} (${formatBurnerTemp(tel.tempC, burnerTempUnit, 1)})`;
  }
  const phasesEl = $("#gc-live-phases");
  if (phasesEl && mix) {
    phasesEl.innerHTML = mix.components.map((c) => {
      const cls = c.phase === "PLASMA" ? "is-plasma" : (c.phase === "LIQUID" ? "is-liquid" : (c.phase === "SOLID" ? "is-solid" : ""));
      return `<span class="gc-phase-pill ${cls}">${c.spec.symbol} ${c.phase}</span>`;
    }).join("");
  }
  const phaseEl = $("#gc-live-phase");
  if (phaseEl) {
    phaseEl.textContent = tel.phase;
    phaseEl.classList.remove("is-plasma", "is-liquid", "is-solid");
    if (tel.phase === "PLASMA") phaseEl.classList.add("is-plasma");
    else if (tel.phase === "LIQUID") phaseEl.classList.add("is-liquid");
    else if (tel.phase === "SOLID") phaseEl.classList.add("is-solid");
  }
  const totalEl = $("#gc-live-total");
  if (totalEl && mix) {
    totalEl.textContent = `${mix.components.length} gas${mix.components.length > 1 ? "es" : ""} · ${mix.totalMoles.toFixed(3)} mol · ${mix.totalPressureAtm.toFixed(2)} atm`;
  }

  const mpStr = tel.spec.meltingC != null ? formatBurnerTemp(tel.spec.meltingC, burnerTempUnit, 0, true) : "—";
  const bpStr = formatBurnerTemp(tel.spec.boilingC, burnerTempUnit, 0, true);
  const mpbpEl = $("#gc-live-mpbp");
  if (mpbpEl) mpbpEl.textContent = `${mpStr} / ${bpStr}`;
  const pressEl = $("#gc-live-press");
  if (pressEl) pressEl.textContent = `${(mix?.totalPressureAtm ?? tel.pressureAtm).toFixed(2)} atm`;
  const ieEl = $("#gc-live-ie");
  if (ieEl) ieEl.textContent = `${tel.spec.ionizationEv.toFixed(2)} eV (${tel.spec.valenceElectrons} val e⁻)`;
  const elEl = $("#gc-live-electrons");
  if (elEl) elEl.textContent = formatScientificCount(mix?.totalElectronsReleased ?? tel.electronsReleased);
  const spdEl = $("#gc-live-speed");
  if (spdEl) spdEl.textContent = `${Math.round(tel.rmsSpeedMs)} m/s`;
  const lamEl = $("#gc-live-lambda");
  if (lamEl) lamEl.textContent = tel.spec.wavelengthNm;
  const partialsEl = $("#gc-live-partials");
  if (partialsEl && mix) {
    partialsEl.textContent = mix.components.map((c) => `${c.spec.symbol} ${c.partialPressureAtm.toFixed(2)} atm`).join(" · ");
  }
  const colourTextEl = $("#gc-live-colour-text");
  if (colourTextEl) colourTextEl.textContent = getGasChamberGlowColourName(tel.spec);
  const colourDotEl = $("#gc-live-colour-dot");
  // v2.10 — legend dot matches the 3D glow: the deeper outer-mix.
  if (colourDotEl) colourDotEl.style.background = mix?.mixtureOuterHex || tel.spec.outerHex;
  // v2.10 — atomic structure of the dominant gas: protons / neutrons /
  // electrons, derived from the spec (protons = total electrons for a
  // neutral molecule, or Z for an element; neutrons = mass − protons).
  const structEl = $("#gc-live-structure");
  if (structEl) {
    const s = tel.spec;
    const protons = s.z ?? s.totalElectrons;
    const electrons = s.totalElectrons;
    const neutrons = Math.max(0, Math.round(s.molarMassG) - protons);
    structEl.textContent = `${s.symbol} · ${protons}p · ${neutrons}n · ${electrons}e⁻`;
  }
  const behEl = $("#gc-live-behaviour");
  if (behEl) {
    behEl.textContent = getGasChamberElectronBehaviour(tel, lastGcTempC, !!gs.hvIonizerOn);
    lastGcTempC = tel.tempC;
  }
  // Honest Haber note: N₂ + 3H₂ → 2NH₃ needs an iron catalyst and ~300 bar.
  // This chamber has neither, so the mixture simply does not react — say so.
  const noteEl = $("#gc-live-note");
  if (noteEl) {
    const ids = new Set(comps.map((c) => c.specId));
    const haber = ids.has("gas:nitrogen") && ids.has("gas:hydrogen");
    noteEl.hidden = !haber;
    if (haber) noteEl.textContent = "Haber: N₂ + 3H₂ → 2NH₃ needs iron catalyst + ~300 bar — too slow here.";
  }
}

const balanceHoldSnapshots = new Map(); // v2.15.11 HOLD really freezes
function getActiveScaleTelemetry(scaleItem = getPrimaryScale()) {
  const mounted = scaleItem ? getVesselMountedOnScale(scaleItem.id) : null;
  const st = scaleItem?.scaleState || defaultScaleSettings;
  const capG = scaleItem?.preset?.capacityMl || Number($("#scale-capacity-select")?.value || 2200);
  const readG = scaleItem?.preset?.readabilityG || (capG <= 500 ? 0.0001 : capG <= 2200 ? 0.001 : capG <= 5000 ? 0.01 : 0.1);
  // v2.15.11 — a mounted vessel is weighed by its ACTUAL contents, not the
  // dock substance select (selecting H2SO4 used to make water weigh 1.84x,
  // and 0.1 M HCl showed 55 M). Solution mass ≈ water + dissolved solute.
  let formula = st.formula || "H2O";
  let substanceName = st.substanceName || "Water (Pure Distilled)";
  let molarMassG = st.molarMassG || 18.015;
  let densityGml = st.densityGml || 0.998;
  let soluteMoles = null;
  if (mounted?.liquid && mounted.liquid.volumeMl > 0) {
    const comp = totalLiquidComposition(mounted);
    const MOLAR = { hcl: 36.46, naoh: 40.0, nacl: 58.44, agno3: 169.87, cuso4: 159.61, sugar: 342.30 };
    let soluteMassG = 0; soluteMoles = 0; let dominant = null;
    for (const k of CHEM_SPECIES) {
      soluteMassG += (comp[k] || 0) * MOLAR[k];
      soluteMoles += comp[k] || 0;
      if (!dominant || comp[k] > comp[dominant]) dominant = k;
    }
    const vol = mounted.liquid.volumeMl;
    // v2.17.0 — undissolved solid pile in the vessel weighs too (exact g).
    densityGml = (0.998 * vol + soluteMassG + solidPileTotalG(mounted)) / vol;
    if (soluteMoles > 1e-12 && dominant && comp[dominant] > 1e-12) {
      formula = CHEM_LABEL_BY_SPECIES[dominant];
      substanceName = `${chemCompositionLabel(comp, vol)} solution (vessel contents)`;
      molarMassG = soluteMassG / soluteMoles;
    } else {
      formula = "H₂O"; substanceName = "Water (vessel contents)"; molarMassG = 18.015; soluteMoles = null;
    }
  }
  // v2.17.0 — solid dropped straight on the pan, and a solid-only vessel
  // (0 mL, density trick cannot carry it), add their exact grams here.
  const panSolidG = scaleItem?.scaleState?.panSolid?.grams || 0;
  const pileOnlyG = (mounted && !(mounted.liquid?.volumeMl > 0)) ? solidPileTotalG(mounted) : 0;
  if (pileOnlyG > 0 && mounted) {
    substanceName = `${solidPileLabel(mounted)} (undissolved solid in vessel)`;
    formula = SOLID_STOCK[dominantSolidId(mounted)]?.formula || formula;
    molarMassG = SOLID_STOCK[dominantSolidId(mounted)]?.molarMassG || molarMassG;
  }
  const tel = computeBalanceTelemetry({
    maxCapacityG: capG,
    readabilityG: readG,
    unitId: st.unitId || "g",
    formula, substanceName, molarMassG, densityGml,
    tareOffsetG: st.tareOffsetG || 0,
    addedMassG: (st.addedMassG || 0) + panSolidG + pileOnlyG,
    mountedVessel: mounted
  });
  if (soluteMoles != null && mounted?.liquid?.volumeMl > 0) {
    tel.moles = soluteMoles;
    tel.mmol = soluteMoles * 1000;
    tel.molarityM = soluteMoles / (mounted.liquid.volumeMl / 1000);
    tel.primaryFormulaLine = `n = ${soluteMoles.toFixed(4)} mol solute in vessel`;
    tel.secondaryFormulaLine = `C = n/V = ${tel.molarityM.toFixed(3)} M · W = ${tel.weightN.toFixed(4)} N`;
  }
  // v2.15.11 — HOLD snapshots the reading; panel + LCD render the snapshot
  // until released (it used to only change the label).
  const holdKey = scaleItem?.id || "default";
  if (st.hold) {
    if (!balanceHoldSnapshots.has(holdKey)) balanceHoldSnapshots.set(holdKey, tel);
    return { scaleItem, mounted, st, tel: balanceHoldSnapshots.get(holdKey) };
  }
  balanceHoldSnapshots.delete(holdKey);
  return { scaleItem, mounted, st, tel };
}

function renderScaleLcdCanvas(canvas, ctx, scaleItem, tel, mounted) {
  if (!canvas || !ctx || !tel) return;
  const w = 1024; // design width (canvas is 2048x512 HD, v2.15.6)
  const h = 256;
  ctx.setTransform(2, 0, 0, 2, 0, 0);
  ctx.clearRect(0, 0, w, h);

  // Backlit analytical LCD — brighter than before so it reads at normal zoom.
  // Canvas is 1024x256 and the plane matches its aspect, so nothing stretches.
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, tel.overload ? "#450a0a" : "#0a2e26");
  grad.addColorStop(1, tel.overload ? "#220707" : "#051914");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = tel.overload ? "rgba(248, 113, 113, 0.7)" : "rgba(52, 211, 153, 0.55)";
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, w - 8, h - 8);

  // Top row: colour-coded status pill (psychology — colour tells the state
  // before the user reads any word) + brand / model on the right.
  const st = scaleItem?.scaleState;
  const status = tel.overload
    ? { text: "OVERLOAD", bg: "#dc2626" }
    : st?.hold
      ? { text: "HOLD", bg: "#d97706" }
      : (tel.tareOffsetG > 0
        ? { text: "NET · TARE", bg: "#0284c7" }
        : { text: "STABLE", bg: "#059669" });
  ctx.font = "bold 22px ui-monospace, monospace";
  const pillW = ctx.measureText(status.text).width + 28;
  ctx.fillStyle = status.bg;
  if (ctx.roundRect) { ctx.beginPath(); ctx.roundRect(20, 14, pillW, 34, 17); ctx.fill(); }
  else ctx.fillRect(20, 14, pillW, 34);
  ctx.fillStyle = "#ffffff";
  ctx.textAlign = "left";
  ctx.fillText(status.text, 34, 38);

  ctx.fillStyle = "#94a3b8";
  ctx.textAlign = "right";
  const capStr = tel.maxCapacityG >= 1000 ? `${tel.maxCapacityG / 1000} kg` : `${tel.maxCapacityG} g`;
  ctx.fillText(`BALANCE ${scaleItem?.id || "S001"} · MAX ${capStr}`, w - 20, 38);

  // Hero digital measurement readout — big enough to read at normal zoom.
  ctx.textAlign = "right";
  ctx.fillStyle = tel.overload ? "#fca5a5" : "#ecfdf5";
  ctx.font = "bold 100px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
  const heroTxt = tel.overload ? "ERR -- HI" : tel.displayFormatted;
  ctx.fillText(heroTxt, w - 110, 138);

  ctx.fillStyle = "#34d399";
  ctx.font = "bold 36px ui-monospace, monospace";
  ctx.fillText(tel.overload ? "MAX" : tel.unit.symbol, w - 20, 138);

  // Divider
  ctx.strokeStyle = "rgba(148, 163, 184, 0.25)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(20, 158);
  ctx.lineTo(w - 20, 158);
  ctx.stroke();

  // Footer line 1: stoichiometry & itemised vessel breakdown.
  ctx.textAlign = "left";
  ctx.fillStyle = "#bae6fd";
  ctx.font = "bold 20px ui-monospace, monospace";
  const targetLabel = mounted ? `${getApparatusDisplayName(mounted)} (${mounted.id})` : `Sample ${tel.formula}`;
  ctx.fillText(`${targetLabel} · M=${tel.molarMassG.toFixed(2)} g/mol`, 20, 188);

  ctx.fillStyle = "#6ee7b7";
  ctx.font = "18px ui-monospace, monospace";
  ctx.fillText(mounted
    ? `Vessel ${tel.vesselMassG.toFixed(2)} g + Sample ${tel.sampleMassG.toFixed(2)} g = ${tel.grossMassG.toFixed(2)} g`
    : `n=${tel.moles.toFixed(4)} mol | ${tel.massKg.toFixed(4)} kg | W=${tel.weightN.toFixed(3)} N`, 20, 216);

  // Footer line 2: plain-language hint — the display teaches the next step,
  // so a first-time user never has to guess what the buttons do.
  const hint = tel.overload
    ? "Over capacity — remove weight from the pan"
    : st?.hold
      ? "Reading frozen — press HOLD again to release"
      : tel.tareOffsetG > 0
        ? "NET weight — vessel zeroed by TARE"
        : mounted
          ? "Press TARE to zero the vessel · UNIT to change unit"
          : "Place a vessel on the pan to weigh it";
  ctx.fillStyle = "#7dd3fc";
  ctx.font = "17px ui-monospace, monospace";
  ctx.fillText(hint, 20, 242);
  ctx.textAlign = "left";
}

// Label printed on a 3D balance button: icon + word + tiny sub-label, drawn on
// a transparent canvas so the button itself explains what it does. The old
// buttons were plain coloured boxes with no text at all — a first-time user
// could not tell TARE from UNIT from HOLD.
const SCALE_BUTTON_LABELS = {
  tare: { icon: "↺", word: "TARE", sub: "ZERO", wordColor: "#34d399", help: "TARE — zero the vessel (net weight)" },
  unit: { icon: "⇄", word: "UNIT", sub: "g → kg", wordColor: "#38bdf8", help: "UNIT — change unit (g → kg → mg …)" },
  hold: { icon: "II", word: "HOLD", sub: "FREEZE", wordColor: "#fbbf24", help: "HOLD — freeze the reading" }
};
function createScaleButtonLabelTexture(ctrl) {
  const cfg = SCALE_BUTTON_LABELS[ctrl] || SCALE_BUTTON_LABELS.tare;
  const c = document.createElement("canvas");
  // 512×160 matches the button face aspect (3.2:1) so the text is never
  // stretched, and the bigger canvas keeps the word crisp at glancing angles.
  c.width = 512;
  c.height = 160;
  const x = c.getContext("2d");
  if (!x) return null;
  // v2.7.1 — dark label plate behind the text. The face colour washes pale
  // under the bright key light, so white text on the bare face only reads
  // ~2:1; on this near-black plate the bright psychology-coloured word reads
  // 7:1+ and the white sub-label 15:1, whatever the light does to the face.
  x.clearRect(0, 0, 512, 160);
  x.fillStyle = "rgba(6,12,20,0.94)";
  x.beginPath();
  x.roundRect(4, 4, 504, 152, 20);
  x.fill();
  x.textAlign = "center";
  x.textBaseline = "middle";
  x.fillStyle = cfg.wordColor;
  x.font = "bold 64px ui-sans-serif, system-ui, sans-serif";
  x.fillText(`${cfg.icon} ${cfg.word}`, 256, 60);
  x.fillStyle = "rgba(255,255,255,0.95)";
  x.font = "bold 30px ui-sans-serif, system-ui, sans-serif";
  x.fillText(cfg.sub, 256, 124);
  return hdDisplayTexture(new THREE.CanvasTexture(c));
}

function create3DScaleGroup(preset, id) {
  const group = new THREE.Group();
  group.name = `${preset.label} Digital Balance ${id}`;
  group.userData.beakerId = id;
  group.userData.apparatusType = "scale";
  group.userData.capacityMl = preset.capacityMl;

  const capScale = Math.max(0.84, Math.min(1.58, (preset.diameterMm || 196) / 196));
  const bodyW = 2.15 * capScale;
  const bodyD = 2.48 * capScale;
  const bodyH = 0.34 * capScale;

  // Modern two-tone analytical balance: light silver body (reads as a real
  // lab instrument, not a black box) + dark graphite console + emerald accent.
  const lightHousingMat = new THREE.MeshStandardMaterial({
    color: 0xdde3ea,
    metalness: 0.35,
    roughness: 0.38
  });
  const plinthMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    metalness: 0.5,
    roughness: 0.42
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: 0x10b981,
    emissive: 0x059669,
    emissiveIntensity: 0.35,
    metalness: 0.3,
    roughness: 0.35
  });
  const darkHousingMat = new THREE.MeshStandardMaterial({
    color: 0x111827,
    metalness: 0.42,
    roughness: 0.44
  });
  const brushedSteelMat = new THREE.MeshStandardMaterial({
    color: 0x8a97a5, // v2.15.11 darker steel, never reads white
    metalness: 0.86,
    roughness: 0.30
  });
  const satinTrimMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    metalness: 0.55,
    roughness: 0.36
  });
  // Psychology colour language, readable at a glance (v2.7, hardened in
  // v2.7.1): each button keeps its meaning colour — green TARE = zero/safe,
  // blue UNIT = change/info, amber HOLD = pause/attention — on a DEEP face
  // with a low emissive glow (the bright key light washed the v2.7 faces
  // pale). The word itself carries the bright colour on a dark plate (see
  // createScaleButtonLabelTexture), so it reads whatever the light does.
  const emeraldBtnMat = new THREE.MeshStandardMaterial({
    color: 0x065f46,
    emissive: 0x10b981,
    emissiveIntensity: 0.18,
    roughness: 0.42
  });
  const amberBtnMat = new THREE.MeshStandardMaterial({
    color: 0x92400e,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.18,
    roughness: 0.42
  });
  const cyanBtnMat = new THREE.MeshStandardMaterial({
    color: 0x075985,
    emissive: 0x0284c7,
    emissiveIntensity: 0.18,
    roughness: 0.42
  });

  // 1. Adjustable Rubber Leveling Feet
  const footGeo = new THREE.CylinderGeometry(0.11 * capScale, 0.13 * capScale, 0.08 * capScale, 16);
  const footMat = new THREE.MeshStandardMaterial({ color: 0x090d14, roughness: 0.85, metalness: 0.1 });
  const fx = bodyW * 0.41;
  const fz = bodyD * 0.41;
  [[-fx, -fz], [fx, -fz], [-fx, fz], [fx, fz]].forEach(([x, z]) => {
    const foot = new THREE.Mesh(footGeo, footMat);
    foot.position.set(x, 0.04 * capScale, z);
    foot.castShadow = true;
    group.add(foot);
  });

  // 2. Heavy Die-Cast Aluminum Lower Chassis — light two-tone body with a
  // dark plinth underneath and a thin emerald brand strip on the front edge.
  const chassis = new THREE.Mesh(
    createChamferBoxGeometry(bodyW, bodyH, bodyD * 0.78, 0.035 * capScale),
    lightHousingMat
  );
  chassis.position.set(0, 0.08 * capScale + bodyH * 0.5, -bodyD * 0.09);
  chassis.castShadow = true;
  chassis.receiveShadow = true;
  group.add(chassis);

  const plinth = new THREE.Mesh(
    createChamferBoxGeometry(bodyW * 0.98, 0.07 * capScale, bodyD * 0.76, 0.02 * capScale),
    plinthMat
  );
  plinth.position.set(0, 0.045 * capScale, -bodyD * 0.09);
  plinth.castShadow = true;
  group.add(plinth);

  // 3. Load-Cell Pedestal + Brushed Stainless Weighing Platter
  const chassisTopY = 0.08 * capScale + bodyH;
  const neckCol = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32 * capScale, 0.38 * capScale, 0.09 * capScale, 28),
    satinTrimMat
  );
  neckCol.position.set(0, chassisTopY + 0.045 * capScale, -bodyD * 0.09);
  group.add(neckCol);

  const panRadius = bodyW * (preset.panRadiusFrac || 0.42);
  const panThickness = 0.055 * capScale;
  const panWorldY = chassisTopY + 0.09 * capScale + panThickness;

  const panRim = new THREE.Mesh(
    new THREE.CylinderGeometry(panRadius, panRadius * 0.96, panThickness, 48),
    brushedSteelMat
  );
  panRim.position.set(0, panWorldY - panThickness * 0.5, -bodyD * 0.09);
  panRim.castShadow = true;
  panRim.receiveShadow = true;
  group.add(panRim);

  // Subtle concentric weighing target engraving ring on pan
  const panGuide = new THREE.Mesh(
    new THREE.RingGeometry(panRadius * 0.62, panRadius * 0.66, 40),
    new THREE.MeshBasicMaterial({ color: 0x475569, side: THREE.DoubleSide })
  );
  panGuide.rotation.x = -Math.PI / 2;
  panGuide.position.set(0, panWorldY + 0.002, -bodyD * 0.09);
  group.add(panGuide);

  // 3-wall clear glass Draft Shield — on every analytical model up to 5 kg,
  // so the balance reads as a real analytical balance at a glance (the old
  // code only gave the shield to the 500 g model, so the default 2.2 kg
  // balance looked like a plain dark box).
  if (preset.capacityMl <= 5000) {
    const shieldH = 1.45 * capScale;
    const shieldW = bodyW * 0.92;
    const shieldMat = new THREE.MeshPhysicalMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.28,
      roughness: 0.08,
      metalness: 0.05,
      transmission: 0.72,
      depthWrite: false
    });
    const backGlass = new THREE.Mesh(new THREE.BoxGeometry(shieldW, shieldH, 0.024), shieldMat);
    backGlass.position.set(0, chassisTopY + shieldH * 0.5, -bodyD * 0.09 - shieldW * 0.5);
    group.add(backGlass);
    const leftGlass = new THREE.Mesh(new THREE.BoxGeometry(0.024, shieldH, shieldW), shieldMat);
    leftGlass.position.set(-shieldW * 0.5, chassisTopY + shieldH * 0.5, -bodyD * 0.09);
    group.add(leftGlass);
    const rightGlass = new THREE.Mesh(new THREE.BoxGeometry(0.024, shieldH, shieldW), shieldMat);
    rightGlass.position.set(shieldW * 0.5, chassisTopY + shieldH * 0.5, -bodyD * 0.09);
    group.add(rightGlass);
    // v2.7.1 — the glass must never eat a click: a vessel sitting on the pan
    // has to stay grabbable through the shield, or it can never be dragged off.
    for (const g of [backGlass, leftGlass, rightGlass]) g.raycast = () => {};
  }

  // 4. Tilted Front LCD Console & Tactile 3D Buttons — bigger console, bigger
  // LCD (canvas 1024x256, plane aspect matches the canvas so text never
  // stretches), and buttons that are ~45% larger, LABELED in 3D, with a
  // generous invisible hit-plane so a near-miss still clicks the button.
  const consoleGroup = new THREE.Group();
  consoleGroup.position.set(0, 0.08 * capScale + bodyH * 0.52, bodyD * 0.34);
  consoleGroup.rotation.x = -0.48;

  const consoleHousing = new THREE.Mesh(
    createChamferBoxGeometry(bodyW * 0.96, 0.78 * capScale, 0.30 * capScale, 0.025 * capScale),
    darkHousingMat
  );
  consoleHousing.castShadow = true;
  consoleGroup.add(consoleHousing);

  const lcdCanvas = document.createElement("canvas");
  lcdCanvas.width = 2048; // v2.15.6 HD (design stays 1024x256 via transform)
  lcdCanvas.height = 512;
  const lcdCtx = lcdCanvas.getContext("2d");
  const lcdTex = hdDisplayTexture(new THREE.CanvasTexture(lcdCanvas));

  const lcdMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(bodyW * 0.86, 0.46 * capScale),
    new THREE.MeshBasicMaterial({ map: lcdTex, toneMapped: false })
  );
  lcdMesh.position.set(0, 0.14 * capScale, 0.155 * capScale);
  consoleGroup.add(lcdMesh);

  // Tactile 3D buttons: TARE | UNIT | HOLD — each with its own cloned
  // material (so a press flash on one scale never flashes another scale),
  // a printed label on its face, and a larger invisible hit-plane.
  const btnW = bodyW * 0.30;
  const btnH = 0.20 * capScale; // v2.7: taller face (was 0.17) — bigger target, room for the larger label
  const btnDepth = 0.04 * capScale;
  const scaleButtons = {};
  [
    { ctrl: "tare", x: -bodyW * 0.32, mat: emeraldBtnMat },
    { ctrl: "unit", x: 0, mat: cyanBtnMat },
    { ctrl: "hold", x: bodyW * 0.32, mat: amberBtnMat }
  ].forEach(bCfg => {
    const mat = bCfg.mat.clone();
    const btn = new THREE.Mesh(new THREE.BoxGeometry(btnW, btnH, btnDepth), mat);
    btn.position.set(bCfg.x, -0.24 * capScale, 0.155 * capScale);
    btn.userData.scaleControl = bCfg.ctrl;
    const labelTex = createScaleButtonLabelTexture(bCfg.ctrl);
    if (labelTex) {
      const label = new THREE.Mesh(
        new THREE.PlaneGeometry(btnW * 0.94, btnH * 0.92),
        new THREE.MeshBasicMaterial({ map: labelTex, transparent: true, toneMapped: false })
      );
      label.position.set(0, 0, btnDepth * 0.5 + 0.002);
      btn.add(label);
    }
    const hit = new THREE.Mesh(
      new THREE.PlaneGeometry(btnW * 1.05, btnH * 1.6),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
    );
    hit.position.set(0, 0, btnDepth * 0.5 + 0.012);
    hit.userData.scaleControl = bCfg.ctrl;
    btn.add(hit);
    scaleButtons[bCfg.ctrl] = { mesh: btn, mat, baseEmissive: mat.emissiveIntensity ?? 0.2, baseZ: btn.position.z };
    consoleGroup.add(btn);
  });

  // Thin emerald brand line under the buttons.
  const accentStrip = new THREE.Mesh(
    new THREE.BoxGeometry(bodyW * 0.9, 0.02 * capScale, 0.006),
    accentMat
  );
  accentStrip.position.set(0, -0.365 * capScale, 0.152 * capScale);
  consoleGroup.add(accentStrip);

  group.add(consoleGroup);

  // 5. Floor Highlight Selection Ring
  const hlRing = new THREE.Mesh(
    new THREE.RingGeometry(1.06, 1.15, 64),
    new THREE.MeshBasicMaterial({ color: COLOR_MINT, transparent: true, opacity: 0.9, side: THREE.DoubleSide })
  );
  hlRing.rotation.x = -Math.PI / 2;
  hlRing.position.y = 0.008;
  hlRing.visible = false;
  hlRing.userData.isHighlightRing = true;
  group.add(hlRing);

  group.userData.scaleRefs = {
    lcdCanvas,
    lcdCtx,
    lcdTex,
    panWorldY,
    panOffsetZ: -bodyD * 0.09,
    lastLcdSig: "",
    buttons: scaleButtons,
    pressTimer: null
  };

  return group;
}

function syncScale3DVisuals(scaleItem, force = false) {
  if (!scaleItem || scaleItem.type !== "scale" || !scaleItem.group || !scaleItem.scaleState) return;
  const refs = scaleItem.group.userData?.scaleRefs;
  if (!refs || !refs.lcdCanvas || !refs.lcdCtx || !refs.lcdTex) return;

  const { tel, mounted } = getActiveScaleTelemetry(scaleItem);
  const sig = `${tel.displayFormatted}|${tel.unit.id}|${tel.formula}|${tel.overload}|${scaleItem.scaleState.hold}|${mounted?.id || "none"}|${tel.tareOffsetG}`;
  if (!force && sig === refs.lastLcdSig) return;
  refs.lastLcdSig = sig;
  renderScaleLcdCanvas(refs.lcdCanvas, refs.lcdCtx, scaleItem, tel, mounted);
  refs.lcdTex.needsUpdate = true;
}

// Press feedback for a 3D balance button: the button physically dips and
// flashes brighter, then springs back after ~180 ms. Without this a click
// feels dead even when it worked — that was half of the "buttons don't work"
// complaint (the other half: no labels, tiny targets).
function pressScale3DButton(scaleItem, ctrl) {
  const refs = scaleItem?.group?.userData?.scaleRefs;
  const entry = refs?.buttons?.[ctrl];
  if (!entry) return;
  const btn = entry.mesh;
  if (refs.pressTimer) clearTimeout(refs.pressTimer);
  btn.position.z = entry.baseZ - 0.022;
  entry.mat.emissiveIntensity = Math.min(1.4, (entry.baseEmissive || 0.2) + 0.9);
  refs.pressTimer = setTimeout(() => {
    btn.position.z = entry.baseZ;
    entry.mat.emissiveIntensity = entry.baseEmissive || 0.2;
    refs.pressTimer = null;
  }, 180);
}

// Hover feedback for a 3D balance button: pointer cursor + a small tooltip
// that says what the button does + a gentle emissive lift on the button.
// Called from the throttled bench-hover section of updatePointerInteractions.
let scaleBtnTooltipEl = null;
let lastScaleHover = { refs: null, ctrl: null };
function updateScaleButtonHover(hovered, evt) {
  const ctrl = hovered?.hitObject?.userData?.scaleControl || null;
  const record = hovered?.record;
  const refs = record?.type === "scale" ? record.group?.userData?.scaleRefs : null;
  // Restore the previously lit button whenever the hover leaves it.
  if (lastScaleHover.ctrl && (lastScaleHover.ctrl !== ctrl || lastScaleHover.refs !== refs)) {
    const pe = lastScaleHover.refs?.buttons?.[lastScaleHover.ctrl];
    if (pe) pe.mat.emissiveIntensity = pe.baseEmissive || 0.2;
  }
  lastScaleHover = { refs: ctrl ? refs : null, ctrl };
  if (!scaleBtnTooltipEl) {
    scaleBtnTooltipEl = document.createElement("div");
    scaleBtnTooltipEl.id = "scale-btn-tooltip";
    scaleBtnTooltipEl.style.display = "none";
    document.body.appendChild(scaleBtnTooltipEl);
  }
  if (ctrl && refs?.buttons?.[ctrl]) {
    const entry = refs.buttons[ctrl];
    entry.mat.emissiveIntensity = Math.min(1.2, (entry.baseEmissive || 0.2) + 0.55);
    scaleBtnTooltipEl.textContent = SCALE_BUTTON_LABELS[ctrl].help;
    scaleBtnTooltipEl.style.display = "block";
    scaleBtnTooltipEl.style.left = `${(evt?.clientX || 0) + 14}px`;
    scaleBtnTooltipEl.style.top = `${(evt?.clientY || 0) + 16}px`;
    if (renderer?.domElement) renderer.domElement.style.cursor = "pointer";
  } else {
    scaleBtnTooltipEl.style.display = "none";
    if (renderer?.domElement) renderer.domElement.style.cursor = "";
  }
}

// v2.14.22 — press feedback for the stirrer power button: dips + flashes,
// then springs back (same psychology as the balance buttons).
function pressStirrerPowerButton(stirrer) {
  const refs = stirrer?.group?.userData?.stirrerRefs;
  if (!refs?.powerBtn) return;
  if (refs.pressTimer) clearTimeout(refs.pressTimer);
  refs.powerBtn.position.z = refs.powerBtnBaseZ - 0.02;
  if (refs.powerMat) refs.powerMat.emissiveIntensity = 1.2;
  refs.pressTimer = setTimeout(() => {
    refs.powerBtn.position.z = refs.powerBtnBaseZ;
    refs.pressTimer = null;
    syncStirrer3DVisuals(stirrer);
  }, 180);
}

// v2.14.22 — hover feedback for stirrer on-object controls: pointer cursor
// + tooltip + emissive lift, mirroring updateScaleButtonHover. Returns
// true when a stirrer control is hovered (caller then skips scale hover).
let lastStirrerHover = { record: null, ctrl: null };
function updateStirrerControlHover(hovered, evt) {
  const ctrl = hovered?.hitObject?.userData?.stirrerControl || null;
  const record = hovered?.record;
  const active = !!(ctrl && record?.type === "stirrer");
  if (lastStirrerHover.ctrl && (!active || lastStirrerHover.ctrl !== ctrl || lastStirrerHover.record !== record)) {
    if (lastStirrerHover.record) syncStirrer3DVisuals(lastStirrerHover.record);
  }
  lastStirrerHover = { record: active ? record : null, ctrl: active ? ctrl : null };
  if (!active) return false;
  updateScaleButtonHover(null, evt); // restore any lit balance button first
  const refs = record.group?.userData?.stirrerRefs;
  if (ctrl === "power" && refs?.powerMat) refs.powerMat.emissiveIntensity = 1.0;
  if (ctrl === "dimmer" && refs?.knobFaceMat) refs.knobFaceMat.emissiveIntensity = 0.6;
  if (!scaleBtnTooltipEl) {
    scaleBtnTooltipEl = document.createElement("div");
    scaleBtnTooltipEl.id = "scale-btn-tooltip";
    scaleBtnTooltipEl.style.display = "none";
    document.body.appendChild(scaleBtnTooltipEl);
  }
  scaleBtnTooltipEl.textContent = ctrl === "power"
    ? (record.stirrerState?.on ? "Stirrer power — click to stop" : "Stirrer power — click to start")
    : `Speed knob — drag up/down · ${record.stirrerState?.rpm ?? STIRRER_RPM_DEFAULT} RPM`;
  scaleBtnTooltipEl.style.display = "block";
  scaleBtnTooltipEl.style.left = `${(evt?.clientX || 0) + 14}px`;
  scaleBtnTooltipEl.style.top = `${(evt?.clientY || 0) + 16}px`;
  if (renderer?.domElement) renderer.domElement.style.cursor = "pointer";
  return true;
}

function populateBalanceControls() {
  const unitSel = $("#balance-unit-select");
  if (unitSel && unitSel.options.length === 0) {
    const groups = new Map();
    for (const u of BALANCE_UNITS) {
      if (!groups.has(u.category)) groups.set(u.category, []);
      groups.get(u.category).push(u);
    }
    const frag = document.createDocumentFragment();
    for (const [cat, list] of groups.entries()) {
      const og = document.createElement("optgroup");
      og.label = cat;
      for (const u of list) {
        const opt = document.createElement("option");
        opt.value = u.id;
        opt.textContent = `${u.symbol} · ${u.name} (${u.formulaNote})`;
        og.appendChild(opt);
      }
      frag.appendChild(og);
    }
    unitSel.appendChild(frag);
  }
  if (unitSel) unitSel.value = defaultScaleSettings.unitId;

  const subSel = $("#balance-substance-select");
  if (subSel && subSel.options.length === 0) {
    const groups = new Map();
    for (const s of BALANCE_SUBSTANCES) {
      if (!groups.has(s.category)) groups.set(s.category, []);
      groups.get(s.category).push(s);
    }
    const frag = document.createDocumentFragment();
    for (const [cat, list] of groups.entries()) {
      const og = document.createElement("optgroup");
      og.label = cat;
      for (const s of list) {
        const opt = document.createElement("option");
        opt.value = s.id;
        opt.textContent = `${s.formula} · ${s.name} (M = ${s.molarMassG} g/mol)`;
        og.appendChild(opt);
      }
      frag.appendChild(og);
    }
    subSel.appendChild(frag);
  }
  if (subSel) subSel.value = defaultScaleSettings.substanceId;
}

let lastScaleUiSig = "";
function syncScaleControlRoomUI(force = false) {
  const studio = $("#balance-controls-studio");
  if (!studio) return;

  const scaleItem = getPrimaryScale();
  const { st, tel, mounted } = getActiveScaleTelemetry(scaleItem);
  const sig = `${scaleItem?.id || "virt"}|${tel.displayFormatted}|${tel.unit.id}|${tel.formula}|${tel.molarMassG}|${tel.tareOffsetG}|${tel.addedMassG}|${tel.overload}|${st.hold}|${mounted?.id || "none"}`;
  if (!force && sig === lastScaleUiSig) return;
  lastScaleUiSig = sig;


  const heroVal = $("#balance-hero-val");
  if (heroVal) heroVal.textContent = tel.overload ? "OVERLOAD" : tel.displayFormatted;
  const heroUnit = $("#balance-hero-unit");
  if (heroUnit) heroUnit.textContent = tel.overload ? "ERR" : tel.unit.symbol;

  const pill = $("#balance-status-pill");
  if (pill) {
    pill.textContent = tel.overload ? "OVERLOAD" : (st.hold ? "HOLD" : (tel.tareOffsetG > 0 ? "NET (TARE)" : "STABLE"));
    pill.classList.remove("is-overload", "is-hold");
    if (tel.overload) pill.classList.add("is-overload");
    else if (st.hold) pill.classList.add("is-hold");
  }

  const tgtTag = $("#balance-target-tag");
  if (tgtTag) {
    tgtTag.textContent = mounted
      ? `${getApparatusDisplayName(mounted)} (${mounted.id}) · Glass ${tel.vesselMassG} g`
      : (scaleItem ? `${scaleItem.id} Pan Ready · ${tel.formula}` : `Drag the Balance card onto the bench`);
  }

  const metaEl = $("#balance-tare-meta");
  if (metaEl) {
    const capTxt = tel.maxCapacityG >= 1000 ? `${tel.maxCapacityG / 1000} kg` : `${tel.maxCapacityG} g`;
    // Itemised breakdown: every vessel's own weight + its contents, then the total.
    metaEl.textContent = `Vessel ${tel.vesselMassG.toFixed(2)} g + Sample ${tel.sampleMassG.toFixed(2)} g = Gross ${tel.grossMassG.toFixed(2)} g · Tare ${tel.tareOffsetG.toFixed(2)} g · Max ${capTxt} (d = ${tel.readabilityG} g)`;
  }

  const holdBtn = $("#balance-hold-btn");
  if (holdBtn) {
    holdBtn.classList.toggle("is-active", !!st.hold);
    holdBtn.setAttribute("aria-pressed", String(!!st.hold));
  }

  const unitSel = $("#balance-unit-select");
  if (unitSel && unitSel.value !== tel.unit.id) unitSel.value = tel.unit.id;
  document.querySelectorAll("[data-bal-unit]").forEach(btn => {
    btn.classList.toggle("is-active", btn.dataset.balUnit === tel.unit.id);
  });

  const molarPill = $("#balance-molar-mass-pill");
  if (molarPill) molarPill.textContent = `M = ${tel.molarMassG.toFixed(3)} g/mol`;

  const formulaInput = $("#balance-formula-input");
  if (formulaInput && document.activeElement !== formulaInput && formulaInput.value !== tel.formula) {
    formulaInput.value = tel.formula;
  }

  const addedPill = $("#balance-added-mass-pill");
  if (addedPill) addedPill.textContent = `+${tel.addedMassG.toFixed(2)} g`;

  const setText = (sel, txt) => {
    const el = $(sel);
    if (el) el.textContent = txt;
  };
  setText("#bal-val-g", `${tel.massG.toFixed(tel.readabilityG <= 0.001 ? 3 : 2)} g`);
  setText("#bal-val-kg", `${tel.massKg.toFixed(5)} kg`);
  setText("#bal-val-mg", `${tel.massMg.toFixed(1)} mg`);
  setText("#bal-val-ug", `${Math.abs(tel.massUg) >= 1e6 ? (tel.massUg / 1e6).toFixed(2) + "×10⁶" : Math.round(tel.massUg)} µg`);
  setText("#bal-val-mol", `${tel.moles.toFixed(4)} mol`);
  setText("#bal-val-mmol", `${tel.mmol.toFixed(3)} mmol`);
  setText("#bal-val-molecules", tel.moleculesFormatted);
  setText("#bal-val-force", `${tel.weightN.toFixed(4)} N`);
  setText("#bal-val-molarity", tel.molarityM != null ? `${tel.molarityM.toFixed(3)} M` : "—");
  setText("#bal-val-imperial", `${tel.ounces.toFixed(3)} oz · ${tel.pounds.toFixed(4)} lb`);
  setText("#bal-formula-line-1", tel.primaryFormulaLine);
  setText("#bal-formula-line-2", tel.secondaryFormulaLine);
}

// Assemble full 3D group for apparatus
// v2.14.6 — Gas label texture: the gas symbol on a white band, curved to
// the cylinder body (open cylinder segment, not a flat floating plane).
function createGasLabelTexture(symbol) {
  const canvas = document.createElement("canvas");
  canvas.width = 512; // v2.15.6 HD (draw uses canvas.width/height + font below)
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "rgba(248,250,252,0.96)";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "#0f172a";
  ctx.font = "bold 124px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(symbol, canvas.width / 2, canvas.height / 2 + 4);
  return hdDisplayTexture(new THREE.CanvasTexture(canvas));
}

// ── v2.14.22 — Magnetic Stirrer 3D model, rebuilt to match the lab.
// v2.15.4 recolour (Abuzer: real-world lab colour like the burner; violet
// and lavender/white plate removed): graphite enamel body, brushed-steel
// top plate with dark printed rings, satin-steel front console carrying a
// CLICKABLE power button, status LED and a draggable speed knob (burner
// control pattern), gold/brass trim, and a rotating spinner layer on the
// plate — one large gold comet + long trail + direction arrow locked to
// the stir-bar angle, so the user SEES it spinning even with no vessel.
// plateTopY is where a mounted vessel sits; the stir bar itself lives on
// the vessel (syncStirBarForVessel), not on the plate.

// Knob pointer angle: -135° at 200 RPM .. +135° at 1200 RPM, clockwise
// viewed from the front (same tick language as the burner dial).
function stirrerKnobRotationZ(rpm) {
  const frac = Math.min(1, Math.max(0,
    ((Number(rpm) || STIRRER_RPM_DEFAULT) - STIRRER_RPM_MIN) / (STIRRER_RPM_MAX - STIRRER_RPM_MIN)));
  return -THREE.MathUtils.degToRad(-135 + frac * 270);
}

// Ceramic top print: concentric guide rings + centre cross (canvas, like
// the balance LCD / burner OLED prints). Cap UVs map the circle into the
// texture, so rings drawn here land centred on the plate.
function createStirrerTopTexture(preset) {
  const c = document.createElement("canvas");
  c.width = 1024; // v2.15.6 HD (design 512 via transform)
  c.height = 1024;
  const x = c.getContext("2d");
  if (!x) return null;
  x.setTransform(2, 0, 0, 2, 0, 0);
  // v2.15.4 — brushed-steel plate (burner family): mid metallic grey that
  // must never read white against the teal floor, dark printed rings.
  const steelGrad = x.createRadialGradient(256, 256, 40, 256, 256, 256);
  steelGrad.addColorStop(0, "#707c8a");
  steelGrad.addColorStop(0.7, "#5c6774");
  steelGrad.addColorStop(1, "#454f5a");
  x.fillStyle = steelGrad;
  x.fillRect(0, 0, 512, 512);
  const cx = 256, cy = 256;
  const ring = (r, style, w) => {
    x.beginPath();
    x.arc(cx, cy, r, 0, Math.PI * 2);
    x.strokeStyle = style;
    x.lineWidth = w;
    x.stroke();
  };
  ring(240, "#232a34", 5);
  ring(222, "rgba(200,164,100,0.95)", 6);
  ring(196, "#93a1b0", 3);
  ring(152, "#232a34", 3);
  ring(108, "#93a1b0", 3);
  ring(64, "#232a34", 3);
  x.strokeStyle = "#232a34";
  x.lineWidth = 3;
  x.beginPath();
  x.moveTo(cx - 34, cy); x.lineTo(cx + 34, cy);
  x.moveTo(cx, cy - 34); x.lineTo(cx, cy + 34);
  x.stroke();
  x.fillStyle = "#232a34";
  x.font = "bold 30px ui-sans-serif, system-ui, sans-serif";
  x.textAlign = "center";
  x.textBaseline = "middle";
  // Cap UV: canvas top edge lands on the plate's front rim, so print the
  // size rotated 180° to read upright for the user standing at the bench.
  x.save();
  x.translate(cx, 108);
  x.rotate(Math.PI);
  x.fillText(`${preset.diameterMm} mm`, 0, 0);
  x.restore();
  return hdDisplayTexture(new THREE.CanvasTexture(c));
}

// Satin-steel console print (v2.15.4, burner family): brand + labels. Curved
// arc segment (theta -1.02..+1.02 rad, 0 = front centre); canvas x maps
// linearly to theta, so label x positions are computed from the same
// angles the 3D controls mount at (power -0.30, LED +0.02, knob +0.34).
function createStirrerConsoleTexture() {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 256;
  const x = c.getContext("2d");
  if (!x) return null;
  const grad = x.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, "#5c6774");
  grad.addColorStop(1, "#454f5a");
  x.fillStyle = grad;
  x.fillRect(0, 0, 1024, 256);
  x.fillStyle = "rgba(200,164,100,0.8)";
  x.fillRect(0, 8, 1024, 3);
  x.fillRect(0, 245, 1024, 3);
  const uOf = theta => ((theta + 1.02) / 2.04) * 1024;
  x.textAlign = "center";
  x.textBaseline = "middle";
  try { x.letterSpacing = "5px"; } catch {}
  x.fillStyle = "#f2f5f8";
  x.font = "bold 42px ui-sans-serif, system-ui, sans-serif";
  x.fillText("MAGNETIC STIRRER", 400, 38);
  try { x.letterSpacing = "2px"; } catch {}
  x.fillStyle = "#c2ccd8";
  x.font = "bold 23px ui-sans-serif, system-ui, sans-serif";
  x.fillText("SPEED 200–1200 RPM · STIR ONLY", 400, 70);
  x.fillStyle = "#e8c987";
  x.font = "bold 27px ui-sans-serif, system-ui, sans-serif";
  x.fillText("POWER", uOf(-0.30), 216);
  x.fillStyle = "#f2f5f8";
  x.font = "bold 30px ui-sans-serif, system-ui, sans-serif";
  x.fillText("200", uOf(0.34) - 108, 192);
  x.fillText("1200", uOf(0.34) + 108, 192);
  return hdDisplayTexture(new THREE.CanvasTexture(c));
}

// Power symbol printed on the button face (graphite on the brass button, toneMapped
// false like the balance button labels so it reads under the key light).
function createStirrerPowerSymbolTexture() {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 192;
  const x = c.getContext("2d");
  if (!x) return null;
  x.clearRect(0, 0, 256, 192);
  x.strokeStyle = "#232a34";
  x.lineWidth = 17;
  x.lineCap = "round";
  x.beginPath();
  x.arc(128, 104, 52, -Math.PI * 0.32, Math.PI * 1.32);
  x.stroke();
  x.beginPath();
  x.moveTo(128, 34);
  x.lineTo(128, 96);
  x.stroke();
  return hdDisplayTexture(new THREE.CanvasTexture(c));
}

function create3DStirrerGroup(preset, id) {
  const group = new THREE.Group();
  group.name = `Magnetic Stirrer ${id} · ${preset.label}`;
  group.userData.beakerId = id;
  group.userData.apparatusType = "stirrer";
  group.userData.capacityMl = preset.capacityMl;

  const R = (preset.diameterMm / 2) * SCALE_FACTOR; // plate radius (220 mm → 1.32)
  const H = Math.max(0.4, preset.heightMm * SCALE_FACTOR * 0.85);
  const plateTopY = H + 0.11;

  // Burner-family palette (v2.15.4, Abuzer: real-world lab colour like the
  // burner — violet + lavender/white plate removed). Same values as
  // create3DBurnerGroup: graphite body (lifted 0x232a34 so it reads
  // graphite, not pure black), brushed steel, satin steel, gold/brass trim.
  const enamelMat = new THREE.MeshStandardMaterial({ color: 0x232a34, metalness: 0.58, roughness: 0.36 });
  const plinthMat = new THREE.MeshStandardMaterial({ color: 0x1b212a, metalness: 0.58, roughness: 0.42 });
  const brushedSteel = new THREE.MeshStandardMaterial({ color: 0x8a97a5, metalness: 0.90, roughness: 0.26 }); // v2.15.9 — darker steel collar
  const accentMat = new THREE.MeshStandardMaterial({ color: 0xc8a464, emissive: 0xc8a464, emissiveIntensity: 0.35, metalness: 0.9, roughness: 0.22 });
  const powerMat = new THREE.MeshStandardMaterial({ color: 0xd8b978, emissive: 0xe8c987, emissiveIntensity: 0.18, metalness: 0.6, roughness: 0.35 });
  const knobFaceMat = new THREE.MeshStandardMaterial({ color: 0x5c6774, emissive: 0xc8a464, emissiveIntensity: 0.08, metalness: 0.82, roughness: 0.28 });

  // Plinth + gold brand ring: grounds the instrument on the bench.
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(R * 1.04, R * 1.09, 0.09, 64), plinthMat);
  plinth.position.y = 0.045;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  group.add(plinth);
  const brandRing = new THREE.Mesh(new THREE.TorusGeometry(R * 1.045, 0.014, 10, 72), accentMat);
  brandRing.rotation.x = Math.PI / 2;
  brandRing.position.y = 0.095;
  group.add(brandRing);

  // Graphite enamel body (burner family).
  const body = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.99, R * 1.05, H, 64), enamelMat);
  body.position.y = 0.05 + H / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  // Brushed-steel shoulder collar under the plate.
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(R * 1.0, R * 1.0, 0.035, 64), brushedSteel);
  collar.position.y = 0.05 + H - 0.008;
  group.add(collar);

  // Brushed-steel top plate with dark printed guide rings (v2.15.4).
  // Texture is authored mid-grey; white multiplier keeps it metallic grey,
  // never white (verified in probe screenshot against the teal floor).
  const topTex = createStirrerTopTexture(preset);
  const ceramicSide = new THREE.MeshStandardMaterial({ color: 0x5c6774, metalness: 0.82, roughness: 0.3 });
  const ceramicTop = new THREE.MeshStandardMaterial({
    // v2.15.9 — darkened steel (was 0xd8dee6, read white/pale-blue under
    // lab light in Abuzer's screenshot): mid metallic grey, never white.
    color: 0x7e8b99, map: topTex || null, metalness: 0.72, roughness: 0.34,
    envMapIntensity: 0.35
  });
  const plate = new THREE.Mesh(
    new THREE.CylinderGeometry(R * 0.97, R * 0.97, 0.06, 64),
    [ceramicSide, ceramicTop, plinthMat]
  );
  plate.position.y = plateTopY - 0.03;
  plate.castShadow = true;
  plate.receiveShadow = true;
  group.add(plate);

  // ── Psychology spinner layer (v2.15.4): the v2.15.1 alternating
  // gold/violet segment ring read as a STATIC pattern in Abuzer's
  // screenshot — 18-fold symmetry at 2.5 rev/s strobes into stillness.
  // Now: a plain dark graphite track annulus (static, part of the plate
  // look) + ONE large bright gold comet with a long fading trail — a
  // single asymmetric marker can never strobe; its orbit is the motion.
  // Outer annulus 0.80R–0.97R stays outside every vessel footprint. ──
  const track = new THREE.Mesh(
    new THREE.RingGeometry(R * 0.82, R * 0.97, 72),
    new THREE.MeshBasicMaterial({
      color: 0x232a34, transparent: true, opacity: 0.55,
      side: THREE.DoubleSide, depthWrite: false
    })
  );
  track.rotation.x = -Math.PI / 2;
  track.position.y = plateTopY + 0.006;
  track.renderOrder = 2;
  group.add(track);
  const spinner = new THREE.Group();
  spinner.position.y = plateTopY + 0.014;
  // Comet marker: big bright raised head + long fading trail behind it.
  const cometR = R * 0.895;
  const headMat = new THREE.MeshBasicMaterial({ color: 0xffd34d, transparent: true, opacity: 1, depthWrite: false });
  const cometHead = new THREE.Mesh(new THREE.SphereGeometry(0.085, 24, 16), headMat);
  cometHead.position.set(cometR, 0.05, 0);
  cometHead.renderOrder = 4;
  spinner.add(cometHead);
  const halo = new THREE.Mesh(
    new THREE.CircleGeometry(0.16, 32),
    new THREE.MeshBasicMaterial({ color: 0xffd34d, transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false })
  );
  halo.rotation.x = -Math.PI / 2;
  halo.position.set(cometR, 0.01, 0);
  halo.renderOrder = 3;
  spinner.add(halo);
  for (let i = 1; i <= 16; i++) {
    const a = -i * 0.14;
    const trailMat = new THREE.MeshBasicMaterial({
      color: 0xe8a91c, transparent: true, opacity: 0.9 * (1 - i / 18), depthWrite: false
    });
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.075 * (1 - i / 22), 16, 12), trailMat);
    dot.position.set(Math.cos(a) * cometR, 0.04, -Math.sin(a) * cometR);
    dot.renderOrder = 4;
    spinner.add(dot);
  }
  // Direction arrowhead just ahead of the comet head, pointing along travel.
  // Spinner rotation.y increases counter-clockwise seen from above; in the
  // spinner's local frame the head sits at angle 0 (+x) and travel is -z.
  const arrowShape = new THREE.Shape();
  arrowShape.moveTo(0.16, 0);
  arrowShape.lineTo(-0.08, 0.10);
  arrowShape.lineTo(-0.08, -0.10);
  arrowShape.closePath();
  const arrow = new THREE.Mesh(
    new THREE.ShapeGeometry(arrowShape),
    new THREE.MeshBasicMaterial({ color: 0xffd34d, transparent: true, opacity: 0.95, side: THREE.DoubleSide, depthWrite: false })
  );
  arrow.rotation.x = -Math.PI / 2;
  arrow.rotation.z = Math.PI / 2; // shape +x -> local -z travel direction after flattening
  arrow.position.set(cometR, 0.004, -0.24);
  arrow.renderOrder = 3;
  spinner.add(arrow);
  const hub = new THREE.Mesh(
    new THREE.CircleGeometry(R * 0.07, 32),
    new THREE.MeshBasicMaterial({ color: 0x232a34, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false })
  );
  hub.rotation.x = -Math.PI / 2;
  hub.renderOrder = 3;
  spinner.add(hub);
  group.add(spinner);

  const blurMat = new THREE.MeshBasicMaterial({
    color: 0xf5c542, transparent: true, opacity: 0,
    side: THREE.DoubleSide, depthWrite: false
  });
  const blurDisc = new THREE.Mesh(new THREE.RingGeometry(R * 0.80, R * 0.97, 64), blurMat);
  blurDisc.rotation.x = -Math.PI / 2;
  blurDisc.position.y = plateTopY + 0.004;
  blurDisc.renderOrder = 2;
  group.add(blurDisc);

  // Gold light rings (v2.15.3): plate rim + body waist share one material —
  // bright gold pulse while running, fully dark when OFF, so the state is
  // readable from the object alone with the panel closed (tickMixing).
  const ledRingMat = new THREE.MeshBasicMaterial({ color: 0xf5c542, transparent: true, opacity: 0.04, depthWrite: false });
  const ledRing = new THREE.Mesh(new THREE.TorusGeometry(R * 0.985, 0.02, 10, 72), ledRingMat);
  ledRing.rotation.x = Math.PI / 2;
  ledRing.position.y = plateTopY - 0.015;
  ledRing.renderOrder = 2;
  group.add(ledRing);
  const bodyRing = new THREE.Mesh(new THREE.TorusGeometry(R * 1.055, 0.016, 10, 72), ledRingMat);
  bodyRing.rotation.x = Math.PI / 2;
  bodyRing.position.y = 0.05 + H * 0.16;
  bodyRing.renderOrder = 2;
  group.add(bodyRing);

  // ── Satin-steel front console (curved arc segment) with printed labels ──
  const consoleH = H * 0.70;
  const consoleY = 0.05 + H * 0.47;
  const consoleTex = createStirrerConsoleTexture();
  const consoleMat = new THREE.MeshStandardMaterial({
    color: 0xffffff, map: consoleTex || null,
    metalness: 0.42, roughness: 0.44, side: THREE.DoubleSide
  });
  if (!consoleTex) consoleMat.color.setHex(0x5c6774);
  const consoleArc = new THREE.Mesh(
    new THREE.CylinderGeometry(R * 1.025, R * 1.065, consoleH, 64, 1, true, -1.02, 2.04),
    consoleMat
  );
  consoleArc.position.y = consoleY;
  consoleArc.castShadow = true;
  group.add(consoleArc);

  // Mount a control group on the console arc: theta 0 = front centre,
  // local +z points radially outward.
  const mountOnConsole = (theta) => {
    const g = new THREE.Group();
    const rMount = R * 1.04;
    g.position.set(Math.sin(theta) * rMount, consoleY, Math.cos(theta) * rMount);
    g.rotation.y = theta;
    group.add(g);
    return g;
  };
  const tagControl = (mesh, ctrl) => { mesh.userData.stirrerControl = ctrl; return mesh; };

  // Power button (clickable): steel collar + gold rocker + printed
  // power symbol + oversized invisible hit proxy (burner pattern).
  const powerMount = mountOnConsole(-0.30);
  const powerCollar = tagControl(new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.19, 0.022), brushedSteel), "power");
  powerCollar.position.z = -0.008;
  powerMount.add(powerCollar);
  const powerBtn = tagControl(new THREE.Mesh(createChamferBoxGeometry(0.21, 0.155, 0.055, 0.01), powerMat), "power");
  powerBtn.position.z = 0.028;
  powerBtn.castShadow = true;
  powerMount.add(powerBtn);
  const powerSymTex = createStirrerPowerSymbolTexture();
  if (powerSymTex) {
    const sym = tagControl(new THREE.Mesh(
      new THREE.PlaneGeometry(0.15, 0.112),
      new THREE.MeshBasicMaterial({ map: powerSymTex, transparent: true, toneMapped: false })
    ), "power");
    sym.position.z = 0.058;
    powerMount.add(sym);
  }
  const powerHit = tagControl(new THREE.Mesh(
    new THREE.BoxGeometry(0.36, 0.28, 0.20),
    new THREE.MeshBasicMaterial({ visible: false })
  ), "power");
  powerHit.position.z = 0.04;
  powerMount.add(powerHit);

  // Status LED with steel bezel (colour follows on/off in sync).
  const ledMount = mountOnConsole(0.02);
  const ledBezel = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.062, 0.03, 24), brushedSteel);
  ledBezel.rotation.x = Math.PI / 2;
  ledMount.add(ledBezel);
  const ledMat = new THREE.MeshStandardMaterial({ color: 0x3a434e, roughness: 0.3, metalness: 0.2, emissive: 0x0d1117 });
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.042, 16, 12), ledMat);
  led.position.z = 0.022;
  ledMount.add(led);

  // Speed knob (draggable dimmer): tick ring + brushed-steel knob with
  // satin-steel face and gold pointer; knobSpin rotation mirrors RPM.
  const knobMount = mountOnConsole(0.34);
  for (let i = 0; i < 7; i++) {
    const a = THREE.MathUtils.degToRad(-135 + (270 * i) / 6);
    const tick = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.032, 0.012), brushedSteel);
    tick.position.set(Math.sin(a) * 0.152, Math.cos(a) * 0.152, 0.006);
    tick.rotation.z = -a;
    knobMount.add(tick);
  }
  const knobSpin = new THREE.Group();
  knobSpin.position.z = 0.03;
  knobSpin.rotation.z = stirrerKnobRotationZ(STIRRER_RPM_DEFAULT);
  knobMount.add(knobSpin);
  const knobBody = tagControl(new THREE.Mesh(new THREE.CylinderGeometry(0.108, 0.118, 0.075, 36), brushedSteel), "dimmer");
  knobBody.rotation.x = Math.PI / 2;
  knobBody.castShadow = true;
  knobSpin.add(knobBody);
  const knobFace = tagControl(new THREE.Mesh(new THREE.CylinderGeometry(0.086, 0.086, 0.082, 36), knobFaceMat), "dimmer");
  knobFace.rotation.x = Math.PI / 2;
  knobSpin.add(knobFace);
  const knobPointer = tagControl(new THREE.Mesh(
    new THREE.BoxGeometry(0.018, 0.062, 0.026),
    new THREE.MeshStandardMaterial({ color: 0xf5c542, emissive: 0xd99a16, emissiveIntensity: 0.5, roughness: 0.35 })
  ), "dimmer");
  knobPointer.position.set(0, 0.058, 0.045);
  knobSpin.add(knobPointer);
  const knobHit = tagControl(new THREE.Mesh(
    new THREE.CylinderGeometry(0.20, 0.20, 0.22, 24),
    new THREE.MeshBasicMaterial({ visible: false })
  ), "dimmer");
  knobHit.rotation.x = Math.PI / 2;
  knobHit.position.z = 0.04;
  knobMount.add(knobHit);

  // Selection ring (unchanged language).
  const ringMat = new THREE.MeshBasicMaterial({ color: COLOR_MINT, transparent: true, opacity: 0.88, side: THREE.DoubleSide, depthWrite: false });
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.96, 1.05, 64), ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.scale.set(R * 1.15, R * 1.15, 1);
  ring.position.y = 0.006;
  ring.visible = false;
  ring.renderOrder = 1;
  ring.userData.isHighlightRing = true;
  group.add(ring);

  group.userData.stirrerRefs = {
    plateTopY, ledMat, powerMat, knobFaceMat, knobSpin, accentMat,
    spinner, blurMat, ledRingMat,
    powerBtn, powerBtnBaseZ: powerBtn.position.z, pressTimer: null
  };
  group.traverse(child => {
    if (child.isMesh) {
      child.userData.beakerId = id;
      child.frustumCulled = false;
    }
  });
  return group;
}


// ── v2.16.0 — Lab Freezer: builder, display, visuals, panel, hum ──
// Graphite/steel/gold family like burner+stirrer. Open-top chest with a
// cold plate the vessel sits on, an open lid at the back, frost vapour
// when cold, and an HD front display (set + actual, exact °C/°F/K).
function freezerZoneLabel(setpointC) {
  if (setpointC <= -260) return "HELIUM CRYO";
  if (setpointC <= -180) return "LIQUID N₂ ZONE";
  if (setpointC <= -60) return "ULTRA-LOW";
  if (setpointC <= -5) return "FREEZER";
  if (setpointC <= 2) return "ICE POINT";
  return "CHILLER";
}
// Freezing point of the vessel contents. Pure water 0.00 °C exact; 0.1 M
// solutions freeze a little below 0 (freezing-point depression, Kf=1.86:
// 0.1 M NaCl i≈2 → −0.37, HCl/NaOH similar, CuSO4/AgNO3 i≈2 → −0.37).
// Labelled typical — school-lab approximation, not analytical data.
function liquidFreezingPointC(item) {
  const comp = item?.liquid?.chemComposition;
  if (!comp) return { fpC: 0, label: "Water · 0.0 °C (exact)" };
  const solute = (comp.hcl || 0) + (comp.naoh || 0) + (comp.nacl || 0) + (comp.agno3 || 0) + (comp.cuso4 || 0);
  const volL = Math.max(0.001, (item.liquid.volumeMl || 0) / 1000);
  const molality = solute / volL;
  if (molality < 0.005) return { fpC: 0, label: "Water · 0.0 °C (exact)" };
  const fpC = -1.86 * 2 * molality;
  return { fpC, label: `Solution · ${fpC.toFixed(2)} °C (typical, freezing-point depression)` };
}
function isLiquidFrozen(item) {
  return (item?.liquid?.frozenFraction ?? 0) > 0.5;
}
function drawFreezerDisplay(item) {
  const refs = item?.group?.userData?.freezerRefs;
  if (!refs?.dispCtx) return;
  const st = item.freezerState;
  const ctx = refs.dispCtx;
  const W = 640, H = 400;
  ctx.setTransform(2, 0, 0, 2, 0, 0);
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = "#0b1622";
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = "#c8a464";
  ctx.lineWidth = 5;
  ctx.strokeRect(7, 7, W - 14, H - 14);
  // v2.16.1 — bigger, bolder type (Abuzer: freezer display blurry/small).
  ctx.fillStyle = "#7dd3fc";
  ctx.font = "800 40px system-ui, sans-serif";
  ctx.textAlign = "left";
  ctx.fillText("LAB FREEZER", 28, 58);
  ctx.textAlign = "right";
  const defrosting = simTimeSec < (st.defrostUntilSec || 0);
  ctx.fillStyle = st.alarmActive ? "#f87171" : (st.on ? "#4ade80" : "#94a3b8");
  ctx.fillText(st.alarmActive ? "⚠ ALARM" : (defrosting ? "DEFROST" : (st.on ? "● COOLING" : "○ OFF")), W - 28, 58);
  ctx.textAlign = "left";
  ctx.fillStyle = "#e2e8f0";
  ctx.font = "600 32px system-ui, sans-serif";
  const vesselIn = getVesselMountedOnFreezer(item.id);
  const showSample = st.displaySample && vesselIn;
  ctx.fillText(showSample ? "Sample" : "Chamber air", 28, 122);
  ctx.font = "800 104px system-ui, sans-serif";
  ctx.fillStyle = "#bae6fd";
  const shownC = showSample
    ? (vesselIn.liquid?.temperatureC ?? vesselIn.gasState?.temperatureC ?? st.actualC)
    : st.actualC;
  ctx.fillText(formatBurnerTemp(shownC, burnerTempUnit, 1), 28, 226);
  ctx.fillStyle = "#e2e8f0";
  ctx.font = "600 33px system-ui, sans-serif";
  ctx.fillText(`Set ${formatBurnerTemp(st.setpointC, burnerTempUnit, 1)} · ${freezerZoneLabel(st.setpointC)}`, 28, 284);
  ctx.font = "600 30px system-ui, sans-serif";
  ctx.fillStyle = "#cbd5e1";
  ctx.fillText(`${st.setpointC.toFixed(2)} °C = ${(st.setpointC * 9 / 5 + 32).toFixed(2)} °F = ${(st.setpointC + 273.15).toFixed(2)} K`, 28, 332);
  ctx.fillStyle = "#94a3b8";
  ctx.font = "600 28px system-ui, sans-serif";
  ctx.fillText(`Power ${Math.round(st.powerPct ?? 100)}%${st.eco ? " · ECO" : ""} · Lid ${st.lidOpen ? "OPEN" : "CLOSED"}${st.locked ? " · 🔒" : ""}`, 28, 374);
  refs.dispTex.needsUpdate = true;
  refs.dispRedraws = (refs.dispRedraws || 0) + 1;
}
function create3DFreezerGroup(preset, id) {
  const group = new THREE.Group();
  group.name = `Lab Freezer ${id} · ${preset.label}`;
  group.userData.beakerId = id;
  group.userData.apparatusType = "freezer";
  group.userData.capacityMl = preset.capacityMl;
  const R = (preset.diameterMm / 2) * SCALE_FACTOR; // 220 mm → 1.32
  const W = R * 2, D = R * 1.72, H = 0.92;
  const plateTopY = 0.58;
  const graphite = new THREE.MeshStandardMaterial({ color: 0x232a34, metalness: 0.58, roughness: 0.36 });
  const plinthMat = new THREE.MeshStandardMaterial({ color: 0x1b212a, metalness: 0.58, roughness: 0.42 });
  const brushedSteel = new THREE.MeshStandardMaterial({ color: 0x8a97a5, metalness: 0.90, roughness: 0.26 });
  const satinSteel = new THREE.MeshStandardMaterial({ color: 0x5c6774, metalness: 0.82, roughness: 0.30 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xc8a464, emissive: 0xc8a464, emissiveIntensity: 0.30, metalness: 0.9, roughness: 0.22 });
  const coldMat = new THREE.MeshStandardMaterial({ color: 0x9fc6d8, metalness: 0.55, roughness: 0.38, emissive: 0x1d4e63, emissiveIntensity: 0.25 });
  const add = (mesh, x, y, z) => { mesh.position.set(x, y, z); mesh.castShadow = true; mesh.receiveShadow = true; group.add(mesh); return mesh; };
  // Plinth + body shell (open top: floor + 4 walls so the vessel sits IN)
  add(new THREE.Mesh(new THREE.BoxGeometry(W * 1.04, 0.09, D * 1.04), plinthMat), 0, 0.045, 0);
  add(new THREE.Mesh(new THREE.BoxGeometry(W, plateTopY - 0.06, D), graphite), 0, (plateTopY - 0.06) / 2 + 0.06, 0);
  const wallT = 0.09, wallH = H - plateTopY;
  add(new THREE.Mesh(new THREE.BoxGeometry(W, wallH, wallT), graphite), 0, plateTopY + wallH / 2, D / 2 - wallT / 2);
  add(new THREE.Mesh(new THREE.BoxGeometry(W, wallH, wallT), graphite), 0, plateTopY + wallH / 2, -D / 2 + wallT / 2);
  add(new THREE.Mesh(new THREE.BoxGeometry(wallT, wallH, D), graphite), -W / 2 + wallT / 2, plateTopY + wallH / 2, 0);
  add(new THREE.Mesh(new THREE.BoxGeometry(wallT, wallH, D), graphite), W / 2 - wallT / 2, plateTopY + wallH / 2, 0);
  // Cold plate (seat) + frost ring + gold rim trim
  const plate = add(new THREE.Mesh(new THREE.CylinderGeometry(R * 0.78, R * 0.78, 0.05, 56), coldMat), 0, plateTopY - 0.025, 0);
  // v2.16.1 — frost/vapour use soft radial-gradient alpha textures. Flat
  // hard-edged translucent discs read as milky BLUR over the whole
  // freezer (Abuzer); a gradient puff + speckled frost stays crisp.
  const puffCanvas = document.createElement("canvas");
  puffCanvas.width = 256; puffCanvas.height = 256;
  const puffCtx = puffCanvas.getContext("2d");
  const puffGrad = puffCtx.createRadialGradient(128, 128, 8, 128, 128, 126);
  puffGrad.addColorStop(0, "rgba(224,242,254,0.85)");
  puffGrad.addColorStop(0.55, "rgba(186,230,253,0.38)");
  puffGrad.addColorStop(1, "rgba(186,230,253,0)");
  puffCtx.fillStyle = puffGrad;
  puffCtx.fillRect(0, 0, 256, 256);
  const puffTex = hdDisplayTexture(new THREE.CanvasTexture(puffCanvas));
  const frostCanvas = document.createElement("canvas");
  frostCanvas.width = 512; frostCanvas.height = 512;
  const frostCtx = frostCanvas.getContext("2d");
  frostCtx.clearRect(0, 0, 512, 512);
  for (let i = 0; i < 2600; i++) {
    const a = Math.random() * Math.PI * 2;
    const rr = Math.sqrt(Math.random()) * 248;
    const x = 256 + Math.cos(a) * rr, y = 256 + Math.sin(a) * rr;
    frostCtx.fillStyle = `rgba(240,249,255,${0.25 + Math.random() * 0.65})`;
    frostCtx.beginPath();
    frostCtx.arc(x, y, 0.8 + Math.random() * 2.4, 0, Math.PI * 2);
    frostCtx.fill();
  }
  const frostTex = hdDisplayTexture(new THREE.CanvasTexture(frostCanvas));
  const frostMat = new THREE.MeshBasicMaterial({ map: frostTex, transparent: true, opacity: 0, depthWrite: false });
  const frost = new THREE.Mesh(new THREE.CircleGeometry(R * 0.80, 56), frostMat);
  frost.rotation.x = -Math.PI / 2;
  frost.position.y = plateTopY + 0.004;
  frost.renderOrder = 2;
  group.add(frost);
  // Gold rim FRAME (4 bars) — never a solid slab over the well.
  add(new THREE.Mesh(new THREE.BoxGeometry(W + 0.04, 0.035, 0.10), goldMat), 0, H + 0.01, D / 2 - 0.03);
  add(new THREE.Mesh(new THREE.BoxGeometry(W + 0.04, 0.035, 0.10), goldMat), 0, H + 0.01, -D / 2 + 0.03);
  add(new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.035, D + 0.04), goldMat), -W / 2 + 0.03, H + 0.01, 0);
  add(new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.035, D + 0.04), goldMat), W / 2 - 0.03, H + 0.01, 0);
  // Open lid hinged at the back, steel inside face
  const lid = new THREE.Group();
  lid.position.set(0, H, -D / 2);
  const lidPanel = new THREE.Mesh(new THREE.BoxGeometry(W, 0.07, D * 0.92), graphite);
  lidPanel.position.set(0, 0.035, D * 0.46);
  lidPanel.castShadow = true;
  lid.add(lidPanel);
  const lidInner = new THREE.Mesh(new THREE.BoxGeometry(W * 0.92, 0.02, D * 0.84), satinSteel);
  lidInner.position.set(0, -0.005, D * 0.46);
  lid.add(lidInner);
  lid.rotation.x = -1.92; // open, leaning back
  group.add(lid);
  // Cold vapour: soft gradient puffs drifting up from the well when cold
  const vapourMat = new THREE.MeshBasicMaterial({ map: puffTex, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
  const vapour = [];
  for (let i = 0; i < 7; i++) {
    const disc = new THREE.Mesh(new THREE.CircleGeometry(0.30 + (i % 3) * 0.12, 24), vapourMat);
    disc.rotation.x = -Math.PI / 2;
    disc.position.set(Math.cos(i * 2.4) * R * 0.45, plateTopY + 0.10 + i * 0.07, Math.sin(i * 2.4) * R * 0.38);
    disc.renderOrder = 3;
    disc.userData.phase = i * 0.9;
    group.add(disc);
    vapour.push(disc);
  }
  // Front HD display + power button + LED
  const dispCanvas = document.createElement("canvas");
  dispCanvas.width = 1280; dispCanvas.height = 800;
  const dispCtx = dispCanvas.getContext("2d");
  const dispTex = hdDisplayTexture(new THREE.CanvasTexture(dispCanvas));
  const bezel = add(new THREE.Mesh(new THREE.BoxGeometry(1.14, 0.74, 0.04), satinSteel), -0.28, 0.34, D / 2 + 0.01);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(1.06, 0.66), new THREE.MeshBasicMaterial({ map: dispTex, toneMapped: false }));
  screen.position.set(-0.28, 0.34, D / 2 + 0.035);
  group.add(screen);
  const powerMat = new THREE.MeshStandardMaterial({ color: 0xd8b978, emissive: 0xe8c987, emissiveIntensity: 0.18, metalness: 0.6, roughness: 0.35 });
  const powerBtn = new THREE.Mesh(createChamferBoxGeometry(0.30, 0.22, 0.07, 0.01), powerMat);
  powerBtn.position.set(0.72, 0.42, D / 2 + 0.03);
  powerBtn.castShadow = true;
  powerBtn.userData.freezerControl = "power";
  group.add(powerBtn);
  const powerHit = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.38, 0.24), new THREE.MeshBasicMaterial({ visible: false }));
  powerHit.position.set(0.72, 0.42, D / 2 + 0.05);
  powerHit.userData.freezerControl = "power";
  group.add(powerHit);
  const ledMat = new THREE.MeshStandardMaterial({ color: 0x3a434e, roughness: 0.3, metalness: 0.2, emissive: 0x0d1117 });
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.055, 16, 12), ledMat);
  led.position.set(0.72, 0.16, D / 2 + 0.03);
  group.add(led);
  // Selection ring (direct child, stirrer pattern)
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.96, 1.05, 64),
    new THREE.MeshBasicMaterial({ color: COLOR_MINT, transparent: true, opacity: 0.88, side: THREE.DoubleSide, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2;
  ring.scale.set(R * 1.22, R * 1.22, 1);
  ring.position.y = 0.006;
  ring.visible = false;
  ring.renderOrder = 1;
  ring.userData.isHighlightRing = true;
  group.add(ring);
  group.userData.freezerRefs = { plateTopY, lidHingeY: H, lidDepth: D, dispCanvas, dispCtx, dispTex, ledMat, powerMat, frostMat, frost, vapourMat, vapour, coldMat, lid, lastDispSig: "", lastDispRedrawMs: 0, dispRedraws: 0, lastHumSig: "" };
  group.traverse(child => {
    if (child.isMesh) {
      child.userData.beakerId = id;
      child.frustumCulled = false;
    }
  });
  return group;
}
function syncFreezer3DVisuals(item, labTimeSec = simTimeSec, dtReal = 1 / 60) {
  const refs = item?.group?.userData?.freezerRefs;
  if (!refs || !item.freezerState) return;
  const st = item.freezerState;
  const coldFrac = Math.max(0, Math.min(1, (10 - st.actualC) / 90));
  // v2.16.1 — lighter frost/vapour (was milky blur), skipped entirely
  // when invisible so orbit/zoom never pays for hidden transparency.
  const frostOpacity = (st.on ? coldFrac * 0.55 : coldFrac * 0.25) * (0.35 + 0.65 * (st.frostLevel ?? 0));
  refs.frostMat.opacity = frostOpacity;
  if (refs.frost) refs.frost.visible = frostOpacity > 0.01;
  const vapourOpacity = st.on && st.lidOpen ? coldFrac * 0.16 : 0;
  refs.vapourMat.opacity = vapourOpacity;
  for (const disc of refs.vapour) {
    disc.visible = vapourOpacity > 0.005;
    if (!disc.visible) continue;
    const bob = Math.sin(labTimeSec * 0.9 + disc.userData.phase) * 0.05;
    disc.position.y = st.plateTopY + 0.16 + ((disc.userData.phase * 0.13 + labTimeSec * 0.05) % 0.45) + bob;
    disc.rotation.z = labTimeSec * 0.15 + disc.userData.phase;
  }
  // Lid eases open/closed (real freezer: closed lid cools far faster).
  // v2.16.2 — a tall vessel pokes above the chest rim, so a fully flat
  // closed lid visually intersected it. Like a real chest freezer, the
  // lid now RESTS on the vessel rim: closed angle stops where the lid
  // underside meets the rim's back edge (most restrictive point).
  if (refs.lid) {
    let lidTarget = st.lidOpen ? -1.92 : -0.04;
    if (!st.lidOpen) {
      const vesselInLid = getVesselMountedOnFreezer(item.id);
      if (vesselInLid?.preset) {
        const vesselTopY = (st.plateTopY ?? refs.plateTopY ?? 0.58) + vesselInLid.preset.heightMm * SCALE_FACTOR;
        const vesselR = (vesselInLid.preset.diameterMm / 2) * SCALE_FACTOR;
        const hingeY = refs.lidHingeY ?? 0.92;
        const runToBackRim = Math.max(0.15, (refs.lidDepth ?? 2.27) / 2 - vesselR);
        const restAngle = Math.atan2(Math.max(0, vesselTopY + 0.03 - hingeY), runToBackRim);
        lidTarget = -Math.max(0.04, Math.min(1.55, restAngle));
      }
    }
    // v2.16.3 — real-time easing (tau 0.35 s): lid fully lowers in
    // ~1.5 s of wall-clock at ANY frame rate and any Time Machine
    // speed (incl. paused) — it is a physical lid, not chemistry.
    const lidK = 1 - Math.exp(-Math.max(0.001, dtReal) / 0.35);
    refs.lid.rotation.x += (lidTarget - refs.lid.rotation.x) * lidK;
    if (Math.abs(lidTarget - refs.lid.rotation.x) < 0.002) refs.lid.rotation.x = lidTarget;
  }
  refs.ledMat.emissive.setHex(st.alarmActive ? 0xef4444 : (st.on ? 0x38bdf8 : 0x0d1117));
  refs.ledMat.color.setHex(st.alarmActive ? 0xfca5a5 : (st.on ? 0x7dd3fc : 0x3a434e));
  refs.powerMat.emissiveIntensity = st.on ? 0.65 : 0.18;
  refs.coldMat.emissiveIntensity = st.on ? 0.25 + coldFrac * 0.55 : 0.12;
  // v2.16.1 HANG FIX: the display used to redraw its 1280×800 canvas +
  // re-upload the texture (with mipmap regen) EVERY frame while cooling
  // (actualC changed 0.1 °C constantly) — orbit/zoom hung. Same throttle
  // pattern as the burner OLED: ≤1 redraw / 240 ms + global upload gate.
  const vesselIn = st.displaySample ? getVesselMountedOnFreezer(item.id) : null;
  const shownC = vesselIn ? (vesselIn.liquid?.temperatureC ?? vesselIn.gasState?.temperatureC ?? st.actualC) : st.actualC;
  const sig = `${st.on}|${st.setpointC.toFixed(2)}|${shownC.toFixed(1)}|${burnerTempUnit}|${Math.round(st.powerPct ?? 100)}|${st.lidOpen}|${st.eco}|${st.locked}|${st.alarmActive}|${simTimeSec < (st.defrostUntilSec || 0)}|${st.displaySample}`;
  if (sig !== refs.lastDispSig) {
    const nowMs = performance.now();
    if (refs.lastDispRedrawMs === 0 || (nowMs - refs.lastDispRedrawMs >= 240 && nowMs - lastLiveTexUploadMs >= 60)) {
      refs.lastDispSig = sig;
      refs.lastDispRedrawMs = nowMs;
      lastLiveTexUploadMs = nowMs;
      drawFreezerDisplay(item);
    }
  }
}
// Compressor hum — stirrer-hum shape: low triangle + harmonics, gain
// follows cooling load, silent when off/paused/muted.
const freezerHumNodes = new Map();
function ensureFreezerHumNode(fz) {
  if (!fz || freezerHumNodes.has(fz.id)) return freezerHumNodes.get(fz?.id) || null;
  if (!isSceneBooted || typeof window === "undefined" || !isLabSoundOn()) return null;
  try {
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return null;
    if (!labAudioCtx) labAudioCtx = new AudioCtor();
    if (labAudioCtx.state === "suspended") labAudioCtx.resume().catch(() => {});
    const ctx = labAudioCtx;
    const master = ctx.createGain();
    master.gain.setValueAtTime(0, ctx.currentTime);
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 512;
    master.connect(analyser);
    analyser.connect(ctx.destination);
    const osc = ctx.createOscillator();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(72, ctx.currentTime);
    const oscGain = ctx.createGain();
    oscGain.gain.setValueAtTime(0.85, ctx.currentTime);
    osc.connect(oscGain).connect(master);
    const harm = ctx.createOscillator();
    harm.type = "sine";
    harm.frequency.setValueAtTime(144, ctx.currentTime);
    const harmGain = ctx.createGain();
    harmGain.gain.setValueAtTime(0.45, ctx.currentTime);
    harm.connect(harmGain).connect(master);
    osc.start();
    harm.start();
    const node = { osc, harm, master, analyser };
    freezerHumNodes.set(fz.id, node);
    return node;
  } catch { return null; }
}
function startFreezerHum(fz) {
  if (!fz?.freezerState?.on) return;
  ensureFreezerHumNode(fz);
  if (labAudioCtx && labAudioCtx.state !== "running") labAudioCtx.resume().catch(() => {});
  syncFreezerHum(fz);
}
function syncFreezerHum(fz) {
  const node = freezerHumNodes.get(fz?.id);
  if (!node || !labAudioCtx) return;
  const st = fz.freezerState;
  const running = st.on && isLabSoundOn() && timeScale > 0;
  const load = Math.max(0, Math.min(1, Math.abs(st.actualC - st.setpointC) / 60));
  const target = running ? (0.03 + load * 0.10) * ((st.powerPct ?? 100) / 100) : 0;
  const freq = 66 + load * 26;
  // v2.16.1 — audio params only when they actually change (was 3
  // setTargetAtTime calls every frame, forever).
  const sig = `${running}|${target.toFixed(3)}|${Math.round(freq)}`;
  if (sig === node.lastHumSig) return;
  node.lastHumSig = sig;
  node.master.gain.setTargetAtTime(target, labAudioCtx.currentTime, 0.25);
  node.osc.frequency.setTargetAtTime(freq, labAudioCtx.currentTime, 0.3);
  node.harm.frequency.setTargetAtTime(freq * 2, labAudioCtx.currentTime, 0.3);
}
function stopFreezerHum(fz) {
  const node = freezerHumNodes.get(typeof fz === "string" ? fz : fz?.id);
  if (!node) return;
  try {
    node.master.gain.setTargetAtTime(0, labAudioCtx.currentTime, 0.08);
    const n = node;
    setTimeout(() => { try { n.osc.stop(); n.harm.stop(); n.master.disconnect(); } catch {} }, 350);
  } catch {}
  freezerHumNodes.delete(typeof fz === "string" ? fz : fz?.id);
}
function stopAllFreezerHums() {
  for (const fz of getActiveFreezers()) stopFreezerHum(fz);
}
function setFreezerSetpoint(fz, setpointC, { announce = false } = {}) {
  if (!fz?.freezerState) return null;
  if (fz.freezerState.locked) { showToast("🔒 Freezer controls are locked — tap Lock to unlock"); return fz.freezerState.setpointC; }
  const raw = Number(setpointC);
  if (!Number.isFinite(raw)) return null;
  const clamped = Math.max(FREEZER_MIN_C, Math.min(FREEZER_MAX_C, raw));
  if (raw < FREEZER_MIN_C) {
    showToast("⚠️ Absolute zero is −273.15 °C (0 K) — nothing can be colder. Setpoint held at −273.15 °C.", 4200);
  }
  fz.freezerState.setpointC = clamped;
  syncFreezer3DVisuals(fz);
  syncFreezerControlRoomUI();
  if (announce && raw >= FREEZER_MIN_C) showToast(`Freezer setpoint ${formatBurnerTemp(clamped, burnerTempUnit, 1)} (${freezerZoneLabel(clamped)})`);
  return clamped;
}
function syncFreezerControlRoomUI() {
  const fz = getPrimaryFreezer();
  const statusEl = $("#freezer-status");
  const unitEl = $("#freezer-selected-unit");
  const powerLabel = $("#freezer-power-label");
  const powerBtn = $("#freezer-power-toggle");
  const slider = $("#freezer-temp-slider");
  const valEl = $("#freezer-temp-val");
  const readout = $("#freezer-target-readout");
  const fpEl = $("#freezer-freezing-point");
  if (!statusEl && !readout) return;
  if (!fz) {
    if (statusEl) statusEl.textContent = "No freezer on bench";
    if (unitEl) unitEl.textContent = "No freezer on bench";
    if (powerLabel) powerLabel.textContent = "START COOLING";
    if (readout) readout.textContent = "Add a Lab Freezer, drag a vessel into it, then start cooling.";
    if (fpEl) fpEl.textContent = "Freezing points: He −272.2 °C (needs pressure) · H₂ −259.2 · Ne −248.6 · O₂ −218.8 · N₂ −210.0 · Hg −38.8 · Water 0.0 °C";
    syncLabSoundUI();
    return;
  }
  const st = fz.freezerState;
  const vessel = getVesselMountedOnFreezer(fz.id);
  if (statusEl) statusEl.textContent = st.on
    ? `${freezerZoneLabel(st.setpointC)} · ${formatBurnerTemp(st.actualC, burnerTempUnit, 1)}`
    : "STANDBY";
  if (unitEl) unitEl.textContent = `Freezer ${fz.id}`;
  if (powerLabel) powerLabel.textContent = st.on ? "STOP COOLING" : "START COOLING";
  if (powerBtn) powerBtn.setAttribute("aria-pressed", String(st.on));
  const led = $("#freezer-power-led");
  if (led) led.classList.toggle("is-on", st.on);
  if (slider && document.activeElement !== slider) slider.value = String(Math.round(st.setpointC));
  if (valEl) valEl.textContent = formatBurnerTemp(st.setpointC, burnerTempUnit, 1);
  const input = $("#freezer-temp-input");
  if (input && document.activeElement !== input) input.value = st.setpointC.toFixed(2);
  document.querySelectorAll("[data-freezer-preset]").forEach(btn => {
    btn.classList.toggle("is-active", Math.abs(Number(btn.dataset.freezerPreset) - st.setpointC) < 0.01);
  });
  // v2.16.1 — dimmer + real settings sync
  const dimmer = $("#freezer-power-slider");
  if (dimmer && document.activeElement !== dimmer) dimmer.value = String(Math.round(st.powerPct ?? 100));
  const dimmerVal = $("#freezer-power-val");
  if (dimmerVal) dimmerVal.textContent = `${Math.round(st.powerPct ?? 100)}%${st.eco ? " · ECO" : ""}`;
  const setToggle = (sel, active, label) => {
    const el = $(sel);
    if (!el) return;
    el.classList.toggle("is-active", !!active);
    el.setAttribute("aria-pressed", String(!!active));
    if (label) el.textContent = label;
  };
  setToggle("#freezer-lid-btn", !st.lidOpen, st.lidOpen ? "Lid: OPEN" : "Lid: CLOSED");
  setToggle("#freezer-eco-btn", st.eco, st.eco ? "Eco: ON" : "Eco: OFF");
  setToggle("#freezer-lock-btn", st.locked, st.locked ? "🔒 Locked" : "Lock");
  setToggle("#freezer-display-btn", st.displaySample, st.displaySample ? "Display: SAMPLE" : "Display: AIR");
  setToggle("#freezer-alarm-btn", st.alarmEnabled, st.alarmActive ? "🚨 ALARM!" : (st.alarmEnabled ? "Alarm: ON" : "Alarm: OFF"));
  const alarmInput = $("#freezer-alarm-input");
  if (alarmInput && document.activeElement !== alarmInput) alarmInput.value = String(st.alarmC);
  if (statusEl && st.alarmActive) statusEl.textContent = `🚨 ALARM · ${formatBurnerTemp(st.actualC, burnerTempUnit, 1)}`;
  if (readout) {
    const vesselLine = vessel
      ? `${getApparatusDisplayName(vessel)} inside · ${formatBurnerTemp(vessel.liquid?.temperatureC ?? vessel.gasState?.temperatureC ?? 21.5, burnerTempUnit, 1)}${isLiquidFrozen(vessel) ? " · FROZEN ❄" : ""} · ${equipmentLimitsText(vessel.type)}`
      : "No vessel inside — drag a vessel into the freezer";
    const frostTxt = (st.frostLevel ?? 0) > 0.25 ? ` · Frost ${Math.round(st.frostLevel * 100)}% (defrost to clear)` : "";
    readout.textContent = `Set ${st.setpointC.toFixed(2)} °C = ${(st.setpointC * 9 / 5 + 32).toFixed(2)} °F = ${(st.setpointC + 273.15).toFixed(2)} K · Actual ${formatBurnerTemp(st.actualC, burnerTempUnit, 1)} · Power ${Math.round(st.powerPct ?? 100)}% · Lid ${st.lidOpen ? "OPEN" : "CLOSED"}${frostTxt} · ${vesselLine}`;
  }
  if (fpEl) {
    const contents = vessel?.liquid && vessel.liquid.volumeMl > 0.005
      ? `Contents freezing point: ${liquidFreezingPointC(vessel).label}. `
      : "";
    fpEl.textContent = `${contents}Element freezing points: He −272.2 °C (needs pressure) · H₂ −259.2 · Ne −248.6 · O₂ −218.8 · N₂ −210.0 · Hg −38.8 · Water 0.0 °C.`;
  }
  const limEl = $("#freezer-equipment-limits");
  if (limEl) {
    limEl.textContent = "Equipment break limits (real world): glass beaker/flask breaks below −196 °C (liquid N₂) · above 455–505 °C · pH probe below 0 °C (bulb cracks — never freeze it) · dropper/syringe plastic below −20 °C (brittle) · PTFE stir bar −200…+260 °C · balance works +10…+30 °C. Cool and warm glass slowly (steps under 100 °C).";
  }
  syncLabSoundUI();
}

// ── v2.16.0 — freezing / melting phase physics ──
// Sensible cooling: exponential approach to the cold plate (fast when
// far, slow when near — real heat transfer). At the freezing point the
// temperature PINS and latent heat (334 J/g for water) is removed /
// added as frozenFraction 0→1, exactly like boiling pins at 100 °C.
function syncIceVisual(item) {
  if (!item?.group || !item.liquid) return;
  const frac = item.liquid.frozenFraction ?? 0;
  // v2.16.1 — cached refs (was children.find every frame while freezing).
  let ice = item.group.userData.iceSurface || null;
  if (frac <= 0.01 || item.liquid.volumeMl <= 0.005) {
    if (ice) ice.visible = false;
    return;
  }
  const info = getLiquidSurfaceInfo(item);
  if (!ice) {
    ice = new THREE.Group();
    ice.name = "IceSurface";
    const disc = new THREE.Mesh(
      new THREE.CircleGeometry(1, 48),
      new THREE.MeshStandardMaterial({ color: 0xdbeafe, roughness: 0.55, metalness: 0.05, transparent: true, opacity: 0.92 })
    );
    disc.rotation.x = -Math.PI / 2;
    disc.name = "IceDisc";
    ice.add(disc);
    const frost = new THREE.Mesh(
      new THREE.RingGeometry(0.72, 1.0, 48),
      new THREE.MeshBasicMaterial({ color: 0xf0f9ff, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false })
    );
    frost.rotation.x = -Math.PI / 2;
    frost.position.y = 0.004;
    frost.name = "IceFrost";
    ice.add(frost);
    ice.userData.disc = disc;
    item.group.add(ice);
    item.group.userData.iceSurface = ice;
  }
  ice.visible = true;
  // Slight expansion on freezing (water ~9%): surface rises a touch.
  ice.position.y = info.surfaceY + 0.006 + frac * info.surfaceR * 0.03;
  ice.scale.set(info.surfaceR * 0.99, 1, info.surfaceR * 0.99);
  const disc = ice.userData.disc;
  if (disc) disc.material.opacity = 0.35 + frac * 0.60;
}
function advanceVesselPhase(item, targetC, simDt) {
  const liq = item.liquid;
  if (!liq || simDt <= 0) return liq?.temperatureC ?? targetC;
  const curT = liq.temperatureC ?? BURNER_THERMAL_MODEL.ambientC;
  const vol = liq.volumeMl ?? 0;
  if (vol <= 0.005) {
    const tau = 26;
    liq.temperatureC = curT + (targetC - curT) * (1 - Math.exp(-simDt / tau));
    if (Math.abs(liq.temperatureC - targetC) < 0.05) liq.temperatureC = targetC;
    return liq.temperatureC;
  }
  const { fpC } = liquidFreezingPointC(item);
  liq.frozenFraction = Math.max(0, Math.min(1, liq.frozenFraction ?? 0));
  const massG = vol * 0.998;
  // Cooling power proxy (W): plate coupling grows with ΔT, capped.
  const powerW = Math.min(1500, 26 * Math.abs(targetC - fpC) + 30);
  const latentRate = powerW / Math.max(1, massG * 334); // fraction / sim-second
  if (targetC < fpC - 0.01 && curT <= fpC + 0.01 && liq.frozenFraction < 1) {
    liq.temperatureC = fpC;
    liq.frozenFraction = Math.min(1, liq.frozenFraction + latentRate * simDt);
    if (liq.frozenFraction >= 1 && !item.frozenNotified) {
      item.frozenNotified = true;
      item.meltedNotified = false;
      showToast(`❄ ${getApparatusDisplayName(item)} is FROZEN solid at ${formatBurnerTemp(fpC, burnerTempUnit, 1)} — ice expands ~9%, dropper and pH probe cannot read it.`, 4600);
    }
  } else if (targetC > fpC + 0.01 && curT >= fpC - 0.01 && liq.frozenFraction > 0) {
    liq.temperatureC = fpC;
    liq.frozenFraction = Math.max(0, liq.frozenFraction - latentRate * simDt);
    if (liq.frozenFraction <= 0 && !item.meltedNotified) {
      item.meltedNotified = true;
      item.frozenNotified = false;
      showToast(`💧 ${getApparatusDisplayName(item)} has melted — liquid again.`);
    }
  } else {
    const tau = 16 + vol * 0.07; // 100 mL ≈ 23 s sensible time constant (cold-plate contact)
    let nextT = curT + (targetC - curT) * (1 - Math.exp(-simDt / tau));
    // Never jump across the freezing point in one frame: pin and let
    // the latent-heat branch above convert the phase first.
    if (targetC < fpC && curT > fpC && nextT < fpC && liq.frozenFraction < 1) nextT = fpC;
    if (targetC > fpC && curT < fpC && nextT > fpC && liq.frozenFraction > 0) nextT = fpC;
    if (Math.abs(nextT - targetC) < 0.05 && (liq.frozenFraction >= 1 || liq.frozenFraction <= 0)) nextT = targetC;
    liq.temperatureC = Math.max(FREEZER_MIN_C, nextT);
    if (liq.temperatureC > fpC + 2) item.frozenNotified = false;
    if (liq.temperatureC < fpC - 2) item.meltedNotified = false;
  }
  syncIceVisual(item);
  return liq.temperatureC;
}

function create3DApparatusGroup(preset, id, camera, renderer, initialLiquidMl = 0, initialColor = CHEMICAL_BLUE) {
  if (preset.type === "burner") {
    return create3DBurnerGroup(preset, id);
  }
  if (preset.type === "scale") {
    return create3DScaleGroup(preset, id);
  }
  if (preset.type === "stirrer") {
    return create3DStirrerGroup(preset, id);
  }
  if (preset.type === "freezer") {
    return create3DFreezerGroup(preset, id);
  }
  if (preset.type === "gaschamber") {
    return create3DGasChamberGroup(preset, id);
  }
  if (preset.type === "funnel") {
    return create3DFunnelGroup(preset, id);
  }
  if (preset.type === "dish") {
    return create3DDishGroup(preset, id);
  }
  const isFlask = preset.type === "flask";
  const isRoundFlask = preset.type === "roundflask";
  const isTestTube = preset.type === "testtube";
  const assets = isFlask
    ? buildFlaskModelAssets(preset, camera, renderer)
    : (isRoundFlask
      ? buildRoundFlaskModelAssets(preset, camera, renderer)
      : (isTestTube ? buildTestTubeModelAssets(preset, camera, renderer) : buildBeakerModelAssets(preset, camera, renderer)));

  const group = new THREE.Group();
  group.name = `${isFlask ? "Conical Flask" : (isRoundFlask ? "Round Flask" : (isTestTube ? "Test Tube" : "Beaker"))} ${id} · ${preset.label}`;
  group.userData.beakerId = id;
  group.userData.apparatusType = preset.type;
  group.userData.capacityMl = preset.capacityMl;

  // 1. Clean Single-Layer Borosilicate Glass Body (flared lip & polished heel integrated directly, zero stacked white rings!)
  const bodyMesh = new THREE.Mesh(assets.glassGeometry, assets.glassMaterial);
  bodyMesh.castShadow = false;
  bodyMesh.receiveShadow = false;
  bodyMesh.renderOrder = 2;
  bodyMesh.userData.beakerId = id;
  group.add(bodyMesh);

  // Compact brushed-titanium pedestal collar for round-bottom Test Tubes & Round-Bottom Flasks so they sit stably upright
  if ((isTestTube || isRoundFlask) && assets.holderGeometry) {
    const holderMesh = new THREE.Mesh(assets.holderGeometry, assets.holderMaterial);
    holderMesh.castShadow = true;
    holderMesh.receiveShadow = true;
    holderMesh.renderOrder = 1.8;
    holderMesh.userData.beakerId = id;
    group.add(holderMesh);
  }

  // Subtle Grounded Contact Shadow Anchoring the Vessel Bottom on Iron Bench
  const shadowTex = createContactShadowTexture();
  if (shadowTex) {
    const contactR = (assets.standRadius || assets.radius) * 1.12;
    const contactDisc = new THREE.Mesh(
      new THREE.CircleGeometry(contactR, 48),
      new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, opacity: 0.72, depthWrite: false })
    );
    contactDisc.rotation.x = -Math.PI / 2;
    contactDisc.position.y = 0.002;
    contactDisc.renderOrder = 0;
    group.add(contactDisc);
  }

  // 2. Integrated Pour Spout for Beakers (Crystal clear glass matching vessel)
  if (!isFlask && !isRoundFlask && !isTestTube && assets.spoutGeometry) {
    const spoutMesh = new THREE.Mesh(assets.spoutGeometry, assets.edgeMaterial);
    spoutMesh.renderOrder = 3.5;
    spoutMesh.userData.beakerId = id;
    group.add(spoutMesh);
  }

  // 5. Graduations printed surface — four outward strips at 90° steps
  // (v2.15.6 added one opposite strip; live test v2.15.7: orbiting behind
  // a vessel whose strips sat edge-on left only the far strip's reversed
  // numbers showing through the glass. Four FrontSide strips guarantee a
  // correctly-reading scale within 45° of any camera azimuth, and the far
  // strips' back faces are culled so no reversed glyphs dominate.)
  const labelMatFront = assets.labelMaterial.clone();
  labelMatFront.side = THREE.FrontSide;
  for (let k = 0; k < 4; k++) {
    const strip = new THREE.Mesh(assets.labelGeometry, labelMatFront);
    strip.rotation.y = k * Math.PI / 2;
    strip.renderOrder = 5;
    strip.userData.beakerId = id;
    group.add(strip);
  }

  // 6. Highlight / Warning Ground Ring
  const indMaterial = new THREE.MeshBasicMaterial({
    color: COLOR_MINT,
    transparent: true,
    opacity: 0.88,
    side: THREE.DoubleSide,
    depthWrite: false
  });
  const selectionMesh = new THREE.Mesh(assets.selectionGeometry, indMaterial);
  selectionMesh.rotation.x = -Math.PI / 2;
  const selRadius = assets.standRadius || assets.radius;
  selectionMesh.scale.set(selRadius * 1.15, selRadius * 1.15, 1);
  selectionMesh.position.y = 0.006;
  selectionMesh.visible = false;
  selectionMesh.renderOrder = 1;
  selectionMesh.userData.beakerId = id;
  selectionMesh.userData.isHighlightRing = true;
  group.add(selectionMesh);

  attachVesselThermalBadge(group, preset, assets, id);

  group.traverse(child => {
    if (child.isMesh) {
      child.userData.beakerId = id;
      child.frustumCulled = false; // Prevent rotated meshes/bottoms from culling near viewport edges
    }
  });

  return group;
}

// v2.24.0 — CLASSIC REAL filtration setup (Abuzer repeated: "bowl
// filter paper kya hai, colours design ko real aur lab ke tarha bana
// do" — v2.23 glass/cream still read as a bowl). Instantly recognisable
// school-lab filtration: clear borosilicate funnel (rolled rim, long
// narrow stem with angled tip) + white PLEATED (fluted) filter paper
// whose folded rim sits ABOVE the glass rim + dark retort stand
// (heavy base plate, rod, boss, ring) when resting on the bench.
// Proportions (group units): glass cone y .80→1.60 (h .80, r .48),
// stem y .12→.82 (len .70 ≈ cone height), paper y .86→1.68.
function buildPleatedFilterPaperGeometry() {
  const SEG = 144, RINGS = 16, PLEATS = 18;
  const pos = [], col = [], uv = [], idx = [];
  for (let j = 0; j <= RINGS; j++) {
    const t = j / RINGS;
    const yBase = 0.86 + 0.82 * t;
    const rBase = 0.035 + 0.415 * t;
    const amp = 0.005 + 0.030 * t; // folds deepen toward the rim
    for (let i = 0; i <= SEG; i++) {
      const th = (i / SEG) * Math.PI * 2;
      const fold = Math.cos(th * PLEATS);
      const r = rBase + amp * fold;
      // Scalloped folded top edge, like hand-pleated paper.
      const y = yBase + (j === RINGS ? 0.010 * Math.sin(th * PLEATS) : 0);
      pos.push(Math.cos(th) * r, y, Math.sin(th) * r);
      // Warm-white paper, pleat valleys shaded so folds read at a glance.
      const shade = 0.74 + 0.26 * (0.5 + 0.5 * fold);
      col.push(shade, shade * 0.975, shade * 0.905);
      uv.push((i / SEG) * 6, t);
    }
  }
  for (let j = 0; j < RINGS; j++) for (let i = 0; i < SEG; i++) {
    const a = j * (SEG + 1) + i, b = a + 1, c = a + SEG + 1, d = c + 1;
    idx.push(a, c, b, b, c, d);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}
let _filterPaperTexture = null;
function filterPaperTexture() {
  if (_filterPaperTexture) return _filterPaperTexture;
  const cv = document.createElement("canvas"); cv.width = cv.height = 256;
  const ctx = cv.getContext("2d");
  ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, 256, 256);
  // Subtle paper fibres — matte, never glossy plastic.
  for (let i = 0; i < 2600; i++) {
    const x = Math.random() * 256, y = Math.random() * 256, l = 3 + Math.random() * 7;
    ctx.strokeStyle = `rgba(176,164,140,${0.05 + Math.random() * 0.10})`;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + l, y + (Math.random() - 0.5) * 3); ctx.stroke();
  }
  _filterPaperTexture = new THREE.CanvasTexture(cv);
  _filterPaperTexture.wrapS = _filterPaperTexture.wrapT = THREE.RepeatWrapping;
  return _filterPaperTexture;
}
// Wet paper darkens during/after filtration (real filter paper does).
function setFilterPaperWet(funnel, w) {
  const paper = funnel?.group?.children.find(c => c.name === "FilterPaper");
  if (!paper) return;
  const dry = new THREE.Color(0xf5edda), wet = new THREE.Color(0xb3a284);
  paper.material.color.copy(dry).lerp(wet, Math.max(0, Math.min(1, w)));
  paper.material.roughness = 0.95 - 0.35 * Math.max(0, Math.min(1, w));
}
function create3DFunnelGroup(preset, id) {
  const group = new THREE.Group();
  group.name = `Filter Funnel ${id} · ${preset.label}`;
  group.userData.beakerId = id;
  group.userData.apparatusType = "funnel";
  group.userData.capacityMl = preset.capacityMl;
  const rTop = (preset.diameterMm / 2) * SCALE_FACTOR; // 0.48
  const { glassMat: glass } = createBorosilicateGlassMaterials(rTop);
  glass.color.setHex(0xcfe4ee); // pale blue-grey borosilicate tint
  glass.opacity = 0.34;
  const edgeGlass = new THREE.MeshBasicMaterial({ color: 0xbfe0ee, transparent: true, opacity: 0.55, depthWrite: false });
  const steel = new THREE.MeshStandardMaterial({ color: 0x707c8a, roughness: 0.35, metalness: 0.88 });
  const graphite = new THREE.MeshStandardMaterial({ color: 0x232a34, roughness: 0.55, metalness: 0.35 });
  // ── Retort stand (bench rest): heavy base plate + rod + boss + ring.
  const stand = new THREE.Group(); stand.name = "FunnelStand";
  const base = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.07, 0.66), graphite);
  base.position.set(-0.16, 0.045, -0.05); base.castShadow = true; base.receiveShadow = true; stand.add(base);
  const baseTrim = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.016, 0.58), steel);
  baseTrim.position.set(-0.16, 0.088, -0.05); stand.add(baseTrim);
  [[-0.58, -0.30], [0.26, -0.30], [-0.58, 0.20], [0.26, 0.20]].forEach(([fx, fz]) => {
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.025, 14),
      new THREE.MeshStandardMaterial({ color: 0x14181f, roughness: 0.9 }));
    foot.position.set(fx, 0.012, fz); stand.add(foot);
  });
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.030, 0.030, 1.92, 16), steel);
  rod.position.set(-0.54, 1.03, -0.24); rod.castShadow = true; stand.add(rod);
  const rodCap = new THREE.Mesh(new THREE.SphereGeometry(0.042, 16, 12), graphite);
  rodCap.position.set(-0.54, 2.0, -0.24); stand.add(rodCap);
  const boss = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.13, 0.13), graphite);
  boss.position.set(-0.54, 1.28, -0.24); boss.castShadow = true; stand.add(boss);
  const screw = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.10, 14), steel);
  screw.rotation.z = Math.PI / 2; screw.position.set(-0.65, 1.28, -0.24); stand.add(screw);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.335, 0.024, 12, 56), steel);
  ring.rotation.x = Math.PI / 2; ring.position.y = 1.28; ring.castShadow = true; stand.add(ring);
  const cork = new THREE.Mesh(new THREE.TorusGeometry(0.322, 0.011, 8, 56),
    new THREE.MeshStandardMaterial({ color: 0xa9805a, roughness: 0.95 }));
  cork.rotation.x = Math.PI / 2; cork.position.y = 1.28; stand.add(cork);
  const armDir = new THREE.Vector3(0.54, 0, 0.24);
  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.021, armDir.length(), 12), steel);
  arm.position.set(-0.27, 1.28, -0.12);
  arm.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), armDir.clone().normalize());
  stand.add(arm);
  stand.traverse(c => { c.userData.isFunnelStand = true; });
  group.add(stand);
  // ── Glass funnel: double-wall cone with rolled rim (lathe profile
  // goes up the outside, over the rim, back down the inside).
  const conePts = [
    new THREE.Vector2(0.050, 0.80), new THREE.Vector2(rTop * 0.55, 1.20),
    new THREE.Vector2(rTop, 1.60), new THREE.Vector2(rTop + 0.014, 1.618),
    new THREE.Vector2(rTop - 0.016, 1.588), new THREE.Vector2(rTop * 0.52, 1.22),
    new THREE.Vector2(0.072, 0.865),
  ];
  const cone = new THREE.Mesh(new THREE.LatheGeometry(conePts, 64), glass);
  cone.renderOrder = 3; group.add(cone);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(rTop + 0.004, 0.015, 10, 64), edgeGlass);
  rim.rotation.x = Math.PI / 2; rim.position.y = 1.612; rim.renderOrder = 3.2; group.add(rim);
  const throat = new THREE.Mesh(new THREE.TorusGeometry(0.056, 0.013, 10, 32), edgeGlass);
  throat.rotation.x = Math.PI / 2; throat.position.y = 0.825; throat.renderOrder = 3.2; group.add(throat);
  // Long narrow stem, angled (bevelled) tip like a real funnel.
  const stemGeo = new THREE.CylinderGeometry(0.044, 0.036, 0.70, 24, 1, true);
  const sp = stemGeo.attributes.position;
  for (let i = 0; i < sp.count; i++) {
    if (sp.getY(i) < -0.30) sp.setY(i, sp.getY(i) + sp.getX(i) * 0.9);
  }
  stemGeo.computeVertexNormals();
  const stem = new THREE.Mesh(stemGeo, glass);
  stem.position.y = 0.47; stem.renderOrder = 3; group.add(stem);
  // Glass highlight streaks down the cone so the transparent wall reads.
  [0.65, 2.5, 4.4].forEach(az => {
    const pts = [0.88, 1.12, 1.36, 1.56].map(y => {
      const r = 0.05 + (rTop - 0.05) * ((y - 0.80) / 0.80) + 0.004;
      return new THREE.Vector3(Math.cos(az) * r, y, Math.sin(az) * r);
    });
    const streak = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, 0.006, 6, false),
      new THREE.MeshBasicMaterial({ color: 0xeaf7ff, transparent: true, opacity: 0.42, depthWrite: false }));
    streak.renderOrder = 3.3; group.add(streak);
  });
  // ── Pleated filter paper: folded cone, rim ABOVE the glass rim.
  const paper = new THREE.Mesh(buildPleatedFilterPaperGeometry(),
    new THREE.MeshStandardMaterial({ color: 0xf5edda, map: filterPaperTexture(), vertexColors: true,
      roughness: 0.95, metalness: 0, side: THREE.DoubleSide, flatShading: true }));
  paper.name = "FilterPaper"; paper.renderOrder = 2.4; paper.castShadow = true; group.add(paper);
  // Invisible grab sleeve (v2.23.0): fat invisible cylinder over cone
  // zone makes the seated funnel easy to pick up; raycast hits it.
  const grab = new THREE.Mesh(new THREE.CylinderGeometry(rTop * 1.65, 0.30, 1.05, 12),
    new THREE.MeshBasicMaterial({ visible: false }));
  grab.position.y = 1.22; grab.name = "FunnelGrab"; // cone zone only: receiver below stays clickable
  group.add(grab);
  // Selection ring.
  const sel = new THREE.Mesh(new THREE.RingGeometry(0.96, 1.05, 64),
    new THREE.MeshBasicMaterial({ color: COLOR_MINT, transparent: true, opacity: 0.88, side: THREE.DoubleSide, depthWrite: false }));
  sel.rotation.x = -Math.PI / 2; sel.scale.set(0.62, 0.62, 1); sel.position.y = 0.006;
  sel.visible = false; sel.userData.isHighlightRing = true; group.add(sel);
  group.traverse(c => { if (c.isMesh) { c.userData.beakerId = id; c.frustumCulled = false; } });
  return group;
}

// Residue on filter paper: coloured pile cone inside the funnel.
function syncFilterResidueVisual(item) {
  if (!item?.group || item.type !== "funnel") return;
  const piles = ensureSolidPiles(item);
  const entries = Object.entries(piles).filter(([, g]) => g > 0.005);
  const sig = entries.map(([k, g]) => `${k}:${Math.round(g * 20)}`).join("|");
  if (sig === item._residueSig) return;
  item._residueSig = sig;
  let g = item.group.children.find(c => c.name === "FilterResidueGroup");
  if (g) { item.group.remove(g); g.traverse(c => { c.geometry?.dispose?.(); c.material?.dispose?.(); }); }
  if (!entries.length) return;
  g = new THREE.Group(); g.name = "FilterResidueGroup";
  entries.forEach(([sid, grams], idx) => {
    const solid = SOLID_STOCK[sid]; if (!solid) return;
    const radius = Math.min(0.34, 0.12 + 0.16 * Math.cbrt(grams / 5)); // v2.24 readable pile
    // v2.23.0 — white residue (NaCl) on cream paper needs a warm tint +
    // flat shading or it vanishes against the paper.
    const residueColor = new THREE.Color(solid.colorHex);
    if (residueColor.r > 0.9 && residueColor.g > 0.9 && residueColor.b > 0.85) residueColor.setHex(0xd9bd85);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(radius, radius * 0.7, 36),
      new THREE.MeshStandardMaterial({ color: residueColor, roughness: 0.95, flatShading: true }));
    cone.position.set(idx ? 0.12 : 0, 1.30 + radius * 0.3, idx ? 0.08 : 0); // v2.24.0 pile visible inside pleated paper from above
    cone.renderOrder = 2.6; g.add(cone);
  });
  g.traverse(c => { if (c.isMesh) { c.userData.beakerId = item.id; c.frustumCulled = false; } });
  item.group.add(g);
}

// v2.21.0 — porcelain evaporating dish: shallow white bowl + pouring lip,
// thermal badge like other vessels. Liquid uses the default cylinder mesh.
function create3DDishGroup(preset, id) {
  const group = new THREE.Group();
  group.name = `Evaporating Dish ${id} · ${preset.label}`;
  group.userData.beakerId = id;
  group.userData.apparatusType = "dish";
  group.userData.capacityMl = preset.capacityMl;
  const r = (preset.diameterMm / 2) * SCALE_FACTOR;
  const h = preset.heightMm * SCALE_FACTOR;
  const porcelain = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.32, metalness: 0.02, side: THREE.DoubleSide });
  const pts = [
    new THREE.Vector2(0, 0.012), new THREE.Vector2(r * 0.45, 0.012),
    new THREE.Vector2(r * 0.72, h * 0.35), new THREE.Vector2(r * 0.94, h * 0.8),
    new THREE.Vector2(r, h), new THREE.Vector2(r * 0.96, h),
    new THREE.Vector2(r * 0.88, h * 0.72), new THREE.Vector2(r * 0.6, h * 0.3),
    new THREE.Vector2(0, h * 0.22),
  ];
  const bowl = new THREE.Mesh(new THREE.LatheGeometry(pts, 64), porcelain);
  bowl.castShadow = true; bowl.receiveShadow = true; bowl.renderOrder = 1.5; group.add(bowl);
  const sel = new THREE.Mesh(new THREE.RingGeometry(0.96, 1.05, 64),
    new THREE.MeshBasicMaterial({ color: COLOR_MINT, transparent: true, opacity: 0.88, side: THREE.DoubleSide, depthWrite: false }));
  sel.rotation.x = -Math.PI / 2; sel.scale.set(r * 1.18, r * 1.18, 1); sel.position.y = 0.006;
  sel.visible = false; sel.userData.isHighlightRing = true; group.add(sel);
  attachVesselThermalBadge(group, preset, { radius: r, height: Math.max(h, 0.42) }, id);
  group.traverse(c => { if (c.isMesh) { c.userData.beakerId = id; c.frustumCulled = false; } });
  return group;
}

function getPipetteScaleForCapacity(capMl) {
  const cap = Number(capMl) || 1.0;
  if (cap <= 0.05) return 0.38; // 1 Drop micro pipette
  if (cap <= 0.1) return 0.42;  // 2 Drops micro pipette
  if (cap <= 0.25) return 0.46; // 5 Drops micro pipette
  if (cap <= 0.5) return 0.52;  // 10 Drops micro pipette
  if (cap <= 1.0) return 0.58;  // 1 mL micro pipette
  if (cap <= 5.0) return 0.72;  // 5 mL pipette
  if (cap <= 10.0) return 0.84; // 10 mL pipette
  if (cap <= 25.0) return 0.96; // 25 mL pipette
  if (cap <= 50.0) return 1.08; // 50 mL pipette
  if (cap <= 100.0) return 1.20; // 100 mL transfer tool
  if (cap <= 250.0) return 1.30; // 250 mL
  if (cap <= 500.0) return 1.40; // 500 mL
  if (cap <= 1000.0) return 1.48; // 1000 mL / 1 L
  return 1.56;                    // 2 L - 15 L large transfer barrel
}

// --- 3D GRADUATED PIPETTE DROPPER MODEL (REALISTIC BLOWN-GLASS + KNURLED COLLAR + RIBBED SILICONE BULB) ---
function initPipette3DModel() {
  pipette3DGroup = new THREE.Group();
  pipette3DGroup.name = "GraduatedPipetteDropper";
  pipette3DGroup.userData.beakerId = "dropper";

  const stemLength = 1.62;
  const stemRadius = 0.088;
  const tipLength = 0.38;

  // 1. Unified Blown-Glass Pipette Body (Precision Capillary Tip -> Shoulder -> Graduated Barrel -> Flared Collar)
  const glassPoints = [
    new THREE.Vector2(0.016, -tipLength),
    new THREE.Vector2(0.025, -tipLength),
    new THREE.Vector2(0.032, -tipLength * 0.65),
    new THREE.Vector2(0.056, -tipLength * 0.22),
    new THREE.Vector2(stemRadius, 0.04),
    new THREE.Vector2(stemRadius, stemLength - 0.08),
    new THREE.Vector2(stemRadius * 1.18, stemLength - 0.02),
    new THREE.Vector2(stemRadius * 1.24, stemLength + 0.02),
    new THREE.Vector2(stemRadius * 0.92, stemLength + 0.02),
    new THREE.Vector2(stemRadius * 0.85, stemLength - 0.06),
    new THREE.Vector2(stemRadius * 0.85, 0.05),
    new THREE.Vector2(0.028, -tipLength * 0.35),
    new THREE.Vector2(0.015, -tipLength)
  ];
  const glassGeo = new THREE.LatheGeometry(glassPoints, 64);
  glassGeo.computeVertexNormals();

  const { glassMat } = createBorosilicateGlassMaterials(stemRadius * 1.4);
  const stemMesh = new THREE.Mesh(glassGeo, glassMat);
  stemMesh.castShadow = true;
  stemMesh.userData.beakerId = "dropper";
  pipette3DGroup.add(stemMesh);

  // 2. Anodized Titanium & Solar-Gold Compression Ferrule Ring
  const collarGeo = new THREE.CylinderGeometry(stemRadius * 1.32, stemRadius * 1.28, 0.11, 48);
  const collarMat = new THREE.MeshStandardMaterial({
    color: 0x181a22,
    roughness: 0.26,
    metalness: 0.88
  });
  const collarMesh = new THREE.Mesh(collarGeo, collarMat);
  collarMesh.position.y = stemLength + 0.03;
  collarMesh.castShadow = true;
  collarMesh.userData.beakerId = "dropper";
  pipette3DGroup.add(collarMesh);

  const goldBandGeo = new THREE.TorusGeometry(stemRadius * 1.33, 0.011, 12, 48);
  goldBandGeo.rotateX(Math.PI / 2);
  const goldBandMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    roughness: 0.22,
    metalness: 0.92
  });
  const goldBand = new THREE.Mesh(goldBandGeo, goldBandMat);
  goldBand.position.y = stemLength + 0.03;
  goldBand.userData.beakerId = "dropper";
  pipette3DGroup.add(goldBand);

  // 3. Ergonomic Ribbed Silicone Suction Bulb (Teardrop Lathe Profile)
  const bulbPoints = [
    new THREE.Vector2(stemRadius * 1.16, 0),
    new THREE.Vector2(stemRadius * 1.42, 0.04),
    new THREE.Vector2(stemRadius * 1.56, 0.09),
    new THREE.Vector2(stemRadius * 1.44, 0.14),
    new THREE.Vector2(stemRadius * 1.72, 0.24),
    new THREE.Vector2(stemRadius * 1.80, 0.34),
    new THREE.Vector2(stemRadius * 1.66, 0.44),
    new THREE.Vector2(stemRadius * 1.22, 0.54),
    new THREE.Vector2(stemRadius * 0.56, 0.60),
    new THREE.Vector2(0, 0.62)
  ];
  const bulbGeo = new THREE.LatheGeometry(bulbPoints, 48);
  bulbGeo.computeVertexNormals();
  const bulbMat = new THREE.MeshStandardMaterial({
    color: 0x1b2230,
    roughness: 0.62,
    metalness: 0.08
  });
  pipetteBulbMesh = new THREE.Mesh(bulbGeo, bulbMat);
  pipetteBulbMesh.position.y = stemLength + 0.08;
  pipetteBulbMesh.castShadow = true;
  pipetteBulbMesh.userData.beakerId = "dropper";
  pipette3DGroup.add(pipetteBulbMesh);

  // 4. Internal Liquid Column (scales physically with drawn mL)
  const liqColumnH = 1.24;
  const liqGeo = new THREE.CylinderGeometry(stemRadius * 0.84, stemRadius * 0.84, liqColumnH, 32);
  const liqMat = new THREE.MeshPhysicalMaterial({
    color: CHEMICAL_BLUE,
    roughness: 0.02,
    ior: 1.333,
    reflectivity: 0.96,
    clearcoat: 1.0,
    clearcoatRoughness: 0.015,
    specularIntensity: 1.0,
    envMapIntensity: 2.3,
    transparent: true,
    opacity: 0.88,
    depthWrite: false
  });
  pipetteInternalLiquidMesh = new THREE.Mesh(liqGeo, liqMat);
  pipetteInternalLiquidMesh.position.y = 0.14 + (liqColumnH / 2);
  pipetteInternalLiquidMesh.scale.set(1, 0.001, 1);
  pipetteInternalLiquidMesh.visible = false;
  pipetteInternalLiquidMesh.userData.beakerId = "dropper";
  pipette3DGroup.add(pipetteInternalLiquidMesh);

  // 5. 3D Calibrated Graduation Sleeve with Printed mL Numbers & Ticks
  const gradTexture = createPipetteGraduationTexture(pipetteMaxCapacityMl, renderer);
  const sleeveGeo = new THREE.CylinderGeometry(stemRadius * 1.028, stemRadius * 1.028, liqColumnH, 32, 1, true, -Math.PI * 0.52, Math.PI * 1.04);
  const sleeveMat = new THREE.MeshBasicMaterial({
    map: gradTexture,
    color: 0xffffff,
    transparent: true,
    alphaTest: 0.02,
    depthWrite: false,
    depthTest: true,
    side: THREE.DoubleSide
  });
  pipetteGraduationMesh = new THREE.Mesh(sleeveGeo, sleeveMat);
  pipetteGraduationMesh.position.y = 0.14 + (liqColumnH / 2);
  pipetteGraduationMesh.renderOrder = 4;
  pipetteGraduationMesh.userData.beakerId = "dropper";
  pipette3DGroup.add(pipetteGraduationMesh);

  // 6. Highlight Selection Ring for Dropper (Visible when dropper is clicked/selected)
  const ringGeo = new THREE.RingGeometry(0.18, 0.22, 48);
  ringGeo.rotateX(-Math.PI / 2);
  const ringMat = new THREE.MeshBasicMaterial({
    color: COLOR_MINT,
    transparent: true,
    opacity: 0.85,
    side: THREE.DoubleSide,
    depthWrite: false
  });
  const dropperRing = new THREE.Mesh(ringGeo, ringMat);
  dropperRing.position.y = -tipLength + 0.005;
  dropperRing.visible = false;
  dropperRing.userData.beakerId = "dropper";
  dropperRing.userData.isHighlightRing = true;
  pipette3DGroup.add(dropperRing);

  const initScale = getPipetteScaleForCapacity(selectedTransferDoseMl);
  pipette3DGroup.scale.set(initScale, initScale, initScale);

  pipette3DGroup.visible = false;
  scene.add(pipette3DGroup);
}

function updatePipetteLiquidVisuals() {
  if (!pipetteInternalLiquidMesh) return;
  // v2.14.9 — under the "all" dose the barrel is a 15 L barrel, so a normal
  // pick rendered as a 1–2 px sliver. The barrel shows what you hold.
  const denom = selectedTransferDoseMl === "all" ? Math.max(pipetteVolumeMl, 1) : pipetteMaxCapacityMl;
  const ratio = Math.max(0, Math.min(1.0, pipetteVolumeMl / denom));
  const fullColumnH = 1.24;
  const curH = Math.max(0.001, fullColumnH * ratio);

  pipetteInternalLiquidMesh.scale.set(1, curH / fullColumnH, 1);
  pipetteInternalLiquidMesh.position.y = 0.14 + (curH / 2);
  pipetteInternalLiquidMesh.material.color.copy(pipetteLiquidColor);
  if (pipetteInternalLiquidMesh.material.attenuationColor) {
    pipetteInternalLiquidMesh.material.attenuationColor.copy(pipetteLiquidColor);
  }
  pipetteInternalLiquidMesh.visible = pipetteVolumeMl > 0;
}

function setTransferDose(dose, announce = false) {
  let tierCap = pipetteMaxCapacityMl;
  let exactVal = null;
  if (dose === "all") {
    selectedTransferDoseMl = "all";
    tierCap = 15000.0; // Supports full single-shot transfer up to 15 L vessels
  } else {
    const num = Number(dose);
    if (!Number.isFinite(num) || num <= 0) return;
    exactVal = roundVolumeMl(Math.min(15000, Math.max(0.01, num)));
    selectedTransferDoseMl = exactVal;
    tierCap = exactVal; // Calibrate dropper barrel cleanly to the exact selected transfer volume
  }
  pipetteMaxCapacityMl = pipetteVolumeMl > tierCap ? Math.max(pipetteMaxCapacityMl, pipetteVolumeMl) : tierCap;

  // Dynamically scale dropper 3D model according to mL capacity
  const targetScale = getPipetteScaleForCapacity(selectedTransferDoseMl === "all" ? 1000 : selectedTransferDoseMl);
  if (pipette3DGroup) {
    pipette3DGroup.scale.set(targetScale, targetScale, targetScale);
  }

  // Update pipette 3D graduation markings (keep graduationTextureCache intact — disposed on stage exit)
  if (pipetteGraduationMesh) {
    const newTex = createPipetteGraduationTexture(pipetteMaxCapacityMl, renderer);
    if (newTex) {
      pipetteGraduationMesh.material.map = newTex;
      pipetteGraduationMesh.material.needsUpdate = true;
    }
  }

  const doseStr = selectedTransferDoseMl === "all" ? "All Solution" : formatVolume(selectedTransferDoseMl, false);
  const badge = $("#pipette-dock-badge");
  if (badge) badge.textContent = `${doseStr} Dose`;

  const capHint = $("#transfer-capacity-hint");
  if (capHint) capHint.textContent = `Barrel: ${formatVolume(pipetteMaxCapacityMl, false)} Exact`;

  const valStr = String(selectedTransferDoseMl);
  const ensureOptionAndSelect = sel => {
    if (!sel) return;
    if (![...sel.options].some(o => o.value === valStr) && exactVal != null) {
      const opt = document.createElement("option");
      opt.value = valStr;
      opt.textContent = `${formatVolume(exactVal, false)} (Exact)`;
      sel.insertBefore(opt, sel.querySelector('option[value="all"]') || null);
    }
    sel.value = valStr;
  };

  ensureOptionAndSelect($("#dropper-dose-select"));
  if (activeApparatusType === "dropper") {
    ensureOptionAndSelect($("#apparatus-capacity-select"));
  }

  if (exactVal != null) {
    const customInput = $("#custom-dose-input");
    if (customInput) customInput.value = String(exactVal);
  }

  const pickVal = $("#dock-pick-val");
  if (pickVal) pickVal.textContent = doseStr;

  const dropVal = $("#dock-drop-val");
  if (dropVal) dropVal.textContent = doseStr;

  document.querySelectorAll(".dose-pill").forEach(pill => {
    const d = pill.dataset.dose;
    const isActive = (d === "all" && selectedTransferDoseMl === "all") || (Number(d) === selectedTransferDoseMl);
    pill.classList.toggle("is-active", isActive);
  });

  updatePipetteLiquidVisuals();
  if (announce) {
    showToast(`Dropper Exact Volume: ${doseStr}`);
  }
}

function getActiveTransferAmount(availableInContainer, isAspirate = true) {
  if (selectedTransferDoseMl === "all") {
    return isAspirate
      ? Math.min(availableInContainer, pipetteMaxCapacityMl - pipetteVolumeMl)
      : Math.min(pipetteVolumeMl, availableInContainer);
  }
  return selectedTransferDoseMl;
}

function flushPipette() {
  if (pipetteVolumeMl <= 0) { showToast("Pipette is already empty", 2000); return; }
  pipetteVolumeMl = 0;
  pipetteChemComposition = emptyChemComposition();
  pipetteTemperatureC = BURNER_THERMAL_MODEL.ambientC;
  lastAspiratedFromId = null;
  syncPipetteChemistry();
  updatePipetteLiquidVisuals();
  updateUI();
  showToast("🧪 Pipette flushed — empty", 2500);
}

// ── v2.14.6 — GAS SYRINGE (dropper twin, sealed, moles) ────────────────────
// The dropper cannot hold gas (open barrel, liquid-only state), so the
// syringe is a separate tool that twins the dropper's gestures exactly:
// left-click Draw, right-click Inject, dose pills, dock buttons, 3D tool
// in hand. One species at a time, in moles — never mL, never a blend.
function setSyringeDose(dose, announce = false) {
  if (dose === "all") {
    selectedSyringeDoseMol = "all";
  } else {
    const num = Number(dose);
    if (!Number.isFinite(num) || num <= 0) return;
    selectedSyringeDoseMol = Math.min(GAS_SYRINGE_MAX_MOL, Math.max(0.001, num));
  }
  const doseStr = selectedSyringeDoseMol === "all" ? "All Gas" : formatMoles(selectedSyringeDoseMol);
  const badge = $("#gassyringe-dock-badge");
  if (badge) badge.textContent = `${doseStr} Dose`;
  const valStr = String(selectedSyringeDoseMol);
  const ensureOptionAndSelect = sel => {
    if (!sel) return;
    if (![...sel.options].some(o => o.value === valStr)) {
      const opt = document.createElement("option");
      opt.value = valStr;
      opt.textContent = `${doseStr} (Exact)`;
      sel.insertBefore(opt, sel.querySelector('option[value="all"]') || null);
    }
    sel.value = valStr;
  };
  ensureOptionAndSelect($("#gassyringe-dose-select"));
  if (activeApparatusType === "gassyringe") {
    ensureOptionAndSelect($("#apparatus-capacity-select"));
  }
  const drawVal = $("#dock-draw-val");
  if (drawVal) drawVal.textContent = doseStr;
  const injectVal = $("#dock-inject-val");
  if (injectVal) injectVal.textContent = doseStr;
  // NOTE: syringe pills use their own .syringe-dose-pill class — the
  // dropper's setTransferDose loops .dose-pill, and the two must never
  // light each other's pills (both have an "All" pill).
  document.querySelectorAll(".syringe-dose-pill").forEach(pill => {
    const d = pill.dataset.dose;
    const isActive = (d === "all" && selectedSyringeDoseMol === "all") || (Number(d) === selectedSyringeDoseMol);
    pill.classList.toggle("is-active", isActive);
  });
  if (announce) showToast(`Gas Syringe Exact Dose: ${doseStr}`);
}

function getActiveSyringeAmount(availableMoles, isDraw = true) {
  if (selectedSyringeDoseMol === "all") {
    return isDraw
      ? Math.min(availableMoles, GAS_SYRINGE_MAX_MOL - syringeGas.moles)
      : Math.min(syringeGas.moles, availableMoles);
  }
  return selectedSyringeDoseMol;
}

function toggleGasSyringeTool(forceState) {
  const previousActive = isGasSyringeToolActive;
  isGasSyringeToolActive = typeof forceState === "boolean" ? forceState : !isGasSyringeToolActive;

  if (isGasSyringeToolActive) {
    toolPlaced.gassyringe = true; savePlacedTools(); // v2.20.0 placed = stays in lab
    // v2.14.6 — ONE tool in hand: the dropper and thermometer must go, or
    // the scene click handler (thermometer first) would steal the click.
    if (isPipetteToolActive) togglePipetteTool(false);
    if (isThermometerToolActive) toggleThermometerTool(false);
    if (isPhMeterToolActive) togglePhMeterTool(false);
    if (isSpatulaToolActive) toggleSpatulaTool(false); // v2.17.0
    if (isLitmusToolActive) toggleLitmusTool(false); // v2.21.0
    if (isPlacementActive) togglePlacementMode(false);
    // v2.14.11 — a card click re-holds even a mounted tool (see dropper).
    isGasSyringeHeld = true;
    gasSyringeMountedContainerId = null;
    syncOrbitInteractionLock();
    if (!previousActive && !gasSyringeFirstUseToastShown) {
      gasSyringeFirstUseToastShown = true;
      showToast("Gas Syringe: Left-click chamber = Draw · Right-click = Inject · Click bench to place it — it stays there", 4600);
    }
  } else {
    // v2.20.0 — park resting (bench or still in chamber), never despawn.
    restoreApparatusHighlightRing(gasSyringeTargetApparatus);
    gasSyringeTargetApparatus = null;
    parkToolResting("gassyringe");
    syncOrbitInteractionLock();
  }

  const card = $("#card-gassyringe");
  card?.classList.toggle("is-active", isGasSyringeToolActive);
  const badge = $("#badge-gassyringe");
  if (badge) badge.textContent = isGasSyringeToolActive ? "ACTIVE" : "READY";
  const cardStatus = $("#gassyringe-card-status");
  if (cardStatus) {
    cardStatus.textContent = isGasSyringeToolActive ? "ACTIVE" : "READY";
    cardStatus.classList.toggle("is-active", isGasSyringeToolActive);
  }
  const sceneElem = $("#scene");
  sceneElem?.classList.toggle("is-gassyringe", isGasSyringeToolActive);
  if (gasSyringe3DGroup) {
    gasSyringe3DGroup.visible = toolPlaced.gassyringe; // v2.20.0
  }
  const primaryLabel = $("#primary-btn-label");
  if (primaryLabel && activeApparatusType === "gassyringe") {
    primaryLabel.textContent = isGasSyringeToolActive ? "Gas Syringe Active in Lab" : "Use Gas Syringe Tool";
  }
  updateGasSyringeVisuals();
}

// Gas column inside the barrel: height follows the moles, colour follows
// the gas. The plunger rides up as the syringe fills (pulled out = full).
function updateGasSyringeVisuals() {
  if (!gasSyringeColumnMesh) return;
  const ratio = Math.max(0, Math.min(1, syringeGas.moles / GAS_SYRINGE_MAX_MOL));
  const fullH = 1.42;
  const curH = Math.max(0.001, fullH * ratio);
  gasSyringeColumnMesh.scale.set(1, curH, 1);
  gasSyringeColumnMesh.position.y = 0.22 + curH / 2;
  const spec = syringeGas.specId ? getGasChamberSpecById(syringeGas.specId) : null;
  gasSyringeColumnMesh.material.color.set(spec ? spec.innerHex : "#8b5cf6");
  gasSyringeColumnMesh.visible = syringeGas.moles > 0;
  if (gasSyringePlungerMesh) {
    gasSyringePlungerMesh.position.y = 0.22 + 1.5 + 0.12 + ratio * 0.45;
  }
}

function getMountedSyringeY(item) {
  if (!item) return 0.25;
  const hW = item.preset.heightMm * SCALE_FACTOR;
  const curScale = gasSyringe3DGroup ? (gasSyringe3DGroup.scale.y || 0.62) : 0.62;
  const tipLength = 0.22 * curScale;
  return getVesselBaseY(item) + hW * 0.72 + tipLength;
}

// Mol graduation strip on the barrel front (ticks + "mol" labels).
function createSyringeGraduationTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 256; // v2.15.6 HD (design 128x512 via transform)
  canvas.height = 1024;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.setTransform(2, 0, 0, 2, 0, 0);
  ctx.clearRect(0, 0, 128, 512);
  ctx.strokeStyle = "rgba(15,23,42,0.9)";
  ctx.fillStyle = "rgba(15,23,42,0.9)";
  ctx.lineWidth = 4;
  ctx.font = "bold 30px system-ui, sans-serif";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  // Barrel top (full, 0.010 mol) is the TOP of the strip; empty is bottom.
  const marks = [
    { frac: 0.06, label: "0.010" },
    { frac: 0.50, label: "0.005" },
    { frac: 0.78, label: "0.002" },
    { frac: 0.90, label: "0.001" }
  ];
  for (const m of marks) {
    const y = m.frac * 512; // design height (canvas is 2x HD)
    ctx.beginPath();
    ctx.moveTo(8, y);
    ctx.lineTo(52, y);
    ctx.stroke();
    ctx.fillText(m.label, 58, y);
  }
  ctx.font = "bold 26px system-ui, sans-serif";
  ctx.fillText("mol", 8, 24);
  return hdDisplayTexture(new THREE.CanvasTexture(canvas));
}

// --- 3D GAS-TIGHT SYRINGE MODEL (v2.14.6: sealed barrel + plunger + Luer tip) ---
// Origin at the tip base; the barrel extends UP from y = 0.22. Unlike the
// dropper there is no open bulb and no open top — gas cannot escape.
function initGasSyringe3DModel() {
  gasSyringe3DGroup = new THREE.Group();
  gasSyringe3DGroup.name = "GasTightSyringe";
  gasSyringe3DGroup.userData.beakerId = "gassyringe";

  const barrelLength = 1.5;
  const barrelRadius = 0.085;
  const tipLength = 0.22;

  // 1. Sealed glass barrel (closed top cap — no open bulb).
  const { glassMat } = createBorosilicateGlassMaterials(barrelRadius * 1.4);
  const barrelGeo = new THREE.CylinderGeometry(barrelRadius, barrelRadius, barrelLength, 48, 1, true);
  const barrelMesh = new THREE.Mesh(barrelGeo, glassMat);
  barrelMesh.position.y = tipLength + barrelLength / 2;
  barrelMesh.castShadow = true;
  barrelMesh.userData.beakerId = "gassyringe";
  gasSyringe3DGroup.add(barrelMesh);
  const topCap = new THREE.Mesh(new THREE.CircleGeometry(barrelRadius, 48), glassMat);
  topCap.rotation.x = -Math.PI / 2;
  topCap.position.y = tipLength + barrelLength;
  topCap.userData.beakerId = "gassyringe";
  gasSyringe3DGroup.add(topCap);

  // 2. Gas column inside the barrel (grows with moles, coloured by the gas).
  const columnGeo = new THREE.CylinderGeometry(barrelRadius * 0.78, barrelRadius * 0.78, 1, 32);
  const columnMat = new THREE.MeshBasicMaterial({ color: 0x8b5cf6, transparent: true, opacity: 0.85 });
  gasSyringeColumnMesh = new THREE.Mesh(columnGeo, columnMat);
  gasSyringeColumnMesh.visible = false;
  gasSyringeColumnMesh.userData.beakerId = "gassyringe";
  gasSyringe3DGroup.add(gasSyringeColumnMesh);

  // 3. Plunger: steel rod + thumb pad, rides up as the syringe fills.
  const plungerMat = new THREE.MeshStandardMaterial({ color: 0xc2ccd8, metalness: 0.9, roughness: 0.22 });
  gasSyringePlungerMesh = new THREE.Group();
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.7, 20), plungerMat);
  rod.userData.beakerId = "gassyringe";
  gasSyringePlungerMesh.add(rod);
  const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.03, 24), plungerMat);
  pad.position.y = 0.36;
  pad.userData.beakerId = "gassyringe";
  gasSyringePlungerMesh.add(pad);
  gasSyringePlungerMesh.position.y = tipLength + barrelLength + 0.12;
  gasSyringe3DGroup.add(gasSyringePlungerMesh);

  // 4. Luer tip (small cone pointing down) + collar.
  const tipGeo = new THREE.ConeGeometry(0.032, tipLength, 24);
  tipGeo.rotateX(Math.PI); // point down
  const tipMesh = new THREE.Mesh(tipGeo, glassMat);
  tipMesh.position.y = tipLength / 2;
  tipMesh.castShadow = true;
  tipMesh.userData.beakerId = "gassyringe";
  gasSyringe3DGroup.add(tipMesh);
  const collarMesh = new THREE.Mesh(new THREE.CylinderGeometry(barrelRadius * 1.25, barrelRadius * 1.2, 0.08, 48), plungerMat);
  collarMesh.position.y = tipLength + 0.02;
  collarMesh.userData.beakerId = "gassyringe";
  gasSyringe3DGroup.add(collarMesh);

  // 5. Mol graduation strip on the barrel front.
  const gradTex = createSyringeGraduationTexture();
  if (gradTex) {
    const gradMat = new THREE.MeshBasicMaterial({ map: gradTex, transparent: true, depthWrite: false });
    const gradMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.075, 0.85), gradMat);
    gradMesh.position.set(0, tipLength + barrelLength * 0.5, barrelRadius + 0.004);
    gradMesh.userData.beakerId = "gassyringe";
    gasSyringe3DGroup.add(gradMesh);
  }

  // 6. Highlight ring (shown when the syringe is the selected tool).
  const ringMat = new THREE.MeshBasicMaterial({ color: COLOR_MINT, transparent: true, opacity: 0.88, side: THREE.DoubleSide, depthWrite: false });
  const ring = new THREE.Mesh(new THREE.RingGeometry(1, 1.14, 64), ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.scale.set(0.42, 0.42, 1);
  ring.position.y = 0.02;
  ring.visible = false;
  ring.renderOrder = 1;
  ring.userData.isHighlightRing = true;
  gasSyringe3DGroup.add(ring);

  gasSyringe3DGroup.scale.setScalar(0.62);
  gasSyringe3DGroup.visible = false;
  scene.add(gasSyringe3DGroup);
}

// Draw exact moles from a chamber. v1 mixture rule: the syringe carries ONE
// species — the dominant one. A second, different gas into a non-empty
// syringe is REFUSED ("vent it first").
function aspirateGasFromChamber(item, requestedMoles = null) {
  // v2.14.13 — no silent returns on the Draw path: say why it cannot draw.
  if (!item || !item.gasState || item.type === "burner") {
    showToast("Cannot draw gas from that chamber");
    console.warn("[lab-draw] blocked: no gas chamber", { itemId: item ? item.id : null });
    return false;
  }
  const comps = ensureGasComponents(item.gasState, item.preset.capacityMl);
  if (comps.length === 0) {
    showToast(`${getApparatusDisplayName(item)} (${item.id}) is empty — no gas to draw`);
    return false;
  }
  const spaceLeft = GAS_SYRINGE_MAX_MOL - syringeGas.moles;
  if (spaceLeft <= 0.00001) {
    showToast(`Syringe full (${formatMoles(GAS_SYRINGE_MAX_MOL)}) — right-click a chamber to Inject`);
    return false;
  }
  const dominant = comps.reduce((a, b) => ((Number(b.moles) || 0) > (Number(a.moles) || 0) ? b : a), comps[0]);
  if (syringeGas.moles > 0 && syringeGas.specId && syringeGas.specId !== dominant.specId) {
    const heldSpec = getGasChamberSpecById(syringeGas.specId);
    showToast(`Syringe holds ${heldSpec.symbol} — vent it first.`);
    return false;
  }
  const targetAmount = requestedMoles != null
    ? requestedMoles
    : getActiveSyringeAmount(dominant.moles, true);
  const drawAmount = Math.min(targetAmount, dominant.moles, spaceLeft);
  // v2.14.13 — no silent returns on the Draw path: show the numbers.
  if (!(drawAmount > 0.00001)) {
    showToast(`Cannot draw: dose ${formatMoles(targetAmount)} · in chamber ${formatMoles(dominant.moles)} · space ${formatMoles(spaceLeft)}`);
    console.warn("[lab-draw] blocked: drawAmount too small", { itemId: item.id, targetAmount, chamberMoles: dominant.moles, spaceLeft });
    return false;
  }
  const taken = removeGasFromChamber(item, dominant.specId, drawAmount);
  if (taken <= 0) return false;
  const sourceTemp = item.gasState.temperatureC ?? BURNER_THERMAL_MODEL.ambientC;
  if (syringeGas.moles <= 0) {
    syringeGas.specId = dominant.specId;
    syringeGas.tempC = sourceTemp;
  } else {
    // Same gas only (see the refuse above): mole-weighted temperature.
    syringeGas.tempC = (syringeGas.tempC * syringeGas.moles + sourceTemp * taken) / (syringeGas.moles + taken);
  }
  syringeGas.moles = Math.min(GAS_SYRINGE_MAX_MOL, syringeGas.moles + taken);
  updateGasSyringeVisuals();
  updateUI();
  const spec = getGasChamberSpecById(dominant.specId);
  if (taken < targetAmount && selectedSyringeDoseMol !== "all") {
    showToast(`Drew ${formatMoles(taken)} ${spec.symbol} from ${item.id} (only ${formatMoles(taken)} available)`);
  } else {
    showToast(`Drew ${formatMoles(taken)} ${spec.symbol} from ${getApparatusDisplayName(item)} (${item.id})`);
  }
  return true;
}

// Inject exact moles into a chamber. The reaction check inside
// addGasToChamber runs at the chamber's CURRENT temperature (before the
// blend below), so H₂ into a ≥ 550 °C O₂ chamber fires on inject — the
// mole-weighted blend afterwards only moves the badge temperature.
function injectGasIntoChamber(item, requestedMoles = null) {
  if (!item || !item.gasState || item.type === "burner") return false;
  if (syringeGas.moles <= 0) {
    showToast("Syringe is empty — left-click a chamber to Draw");
    return false;
  }
  const targetAmount = requestedMoles != null
    ? requestedMoles
    : getActiveSyringeAmount(syringeGas.moles, false);
  const injectAmount = Math.min(targetAmount, syringeGas.moles);
  if (!(injectAmount > 0.00001)) return false;
  const oldMoles = (item.gasState.components || []).reduce((s, c) => s + (Number(c.moles) || 0), 0);
  const oldTemp = item.gasState.temperatureC ?? BURNER_THERMAL_MODEL.ambientC;
  const spec = getGasChamberSpecById(syringeGas.specId);
  if (!addGasToChamber(item, syringeGas.specId, injectAmount, { warnOnPressure: true })) return false;
  if (oldMoles <= 0.00001) {
    item.gasState.temperatureC = syringeGas.tempC;
  } else {
    item.gasState.temperatureC = (oldTemp * oldMoles + syringeGas.tempC * injectAmount) / (oldMoles + injectAmount);
  }
  syringeGas.moles = Math.max(0, syringeGas.moles - injectAmount);
  if (syringeGas.moles <= 0.00001) {
    syringeGas.specId = null;
    syringeGas.tempC = BURNER_THERMAL_MODEL.ambientC;
  }
  // Short glow pulse in the target chamber — gas is invisible in transit,
  // so the flash is the visible "it arrived" cue (same timer as reactions).
  item.gasState.reactionFlashUntil = performance.now() / 1000 + 0.6;
  updateGasSyringeVisuals();
  updateUI();
  showToast(`Injected ${formatMoles(injectAmount)} ${spec.symbol} → ${getApparatusDisplayName(item)} (${item.id})`);
  return true;
}

// Direct Draw & Inject Action Handlers (targets gas chambers only)
function executeDirectDraw() {
  const chambers = getAllActiveApparatus().filter(it => !it.deleted && it.gasState);
  if (!chambers.length) {
    showToast("Add a Gas Chamber to the bench first");
    return;
  }
  const hovered = gasSyringeTargetApparatus?.gasState && !gasSyringeTargetApparatus.deleted ? gasSyringeTargetApparatus : null;
  const selected = (selectedApparatusId && activeApparatusMap.get(selectedApparatusId)?.gasState)
    ? activeApparatusMap.get(selectedApparatusId)
    : null;
  const target = hovered || selected || chambers.find(v => (v.gasState.components?.length ?? 0) > 0) || chambers[0];

  if (!isGasSyringeToolActive) toggleGasSyringeTool(true);
  if (aspirateGasFromChamber(target)) {
    lastSyringeDrawFromId = target.id;
  }
}

function executeDirectInject() {
  const chambers = getAllActiveApparatus().filter(it => !it.deleted && it.gasState);
  if (!chambers.length) {
    showToast("Add a destination Gas Chamber first");
    return;
  }
  const hovered = gasSyringeTargetApparatus?.gasState && !gasSyringeTargetApparatus.deleted ? gasSyringeTargetApparatus : null;
  const selected = (selectedApparatusId && activeApparatusMap.get(selectedApparatusId)?.gasState)
    ? activeApparatusMap.get(selectedApparatusId)
    : null;
  let target = hovered;
  if (!target) {
    if (selected && (selected.id !== lastSyringeDrawFromId || chambers.length === 1)) {
      target = selected;
    } else {
      target = chambers.find(v => v.id !== lastSyringeDrawFromId) || selected || chambers[0];
    }
  }

  if (!isGasSyringeToolActive) toggleGasSyringeTool(true);
  injectGasIntoChamber(target);
  if (syringeGas.moles <= 0) {
    lastSyringeDrawFromId = null;
  }
}

function ventGasSyringe() {
  if (syringeGas.moles <= 0) { showToast("Syringe is already empty", 2000); return; }
  syringeGas = { specId: null, moles: 0, tempC: BURNER_THERMAL_MODEL.ambientC };
  lastSyringeDrawFromId = null;
  updateGasSyringeVisuals();
  updateUI();
  showToast("💨 Syringe vented — empty", 2500);
}

// Animate a falling liquid droplet into container
function spawnDroplet(fromPos, toY, colorHex, onHit, actualMl = null) {
  // v2.15.11 — size from ACTUAL transferred volume, not the selected dose
  const volMl = actualMl != null ? actualMl : (selectedTransferDoseMl === "all" ? 5 : Number(selectedTransferDoseMl) || 1);
  const radius = volMl <= 0.1 ? 0.013 : (volMl <= 1.0 ? 0.018 : 0.026);
  const dropGeo = new THREE.SphereGeometry(radius, 16, 16);
  // v2.14.15 — BEFORE: full saturated bulk colour at opacity 0.92 with no
  // transmission = a glossy solid blue marble. AFTER: the colour is
  // lightened 50% toward white (a ~2 mm drop has a tiny light path, so it
  // shows far less colour than the bulk), opacity 0.5, transmission 0.9
  // (the balance-shield glass pattern) — the drop reads as water, not a bead.
  const dropColor = new THREE.Color(colorHex).lerp(new THREE.Color(0xffffff), 0.5);
  const dropMat = new THREE.MeshPhysicalMaterial({
    color: dropColor.getHex(),
    roughness: 0.02,
    ior: 1.333,
    reflectivity: 0.96,
    clearcoat: 0.95,
    clearcoatRoughness: 0.015,
    transparent: true,
    opacity: 0.5,
    transmission: 0.9,
    depthWrite: false
  });
  const dropMesh = new THREE.Mesh(dropGeo, dropMat);
  // v2.14.15 — teardrop stretch while falling: elongated (tall, narrow),
  // not a perfect sphere. Set once at spawn; updateDroplets only moves it.
  dropMesh.scale.set(0.8, 1.8, 0.8);
  dropMesh.position.copy(fromPos);
  scene.add(dropMesh);

  activeDroplets.push({
    mesh: dropMesh,
    targetY: toY,
    velocityY: -0.9, // world units per lab-second (v2.15.11 dt-based)
    onHit
  });
}

function updateDroplets(dtSec = 1 / 60) {
  // v2.15.11 — integrate with real dt × lab timeScale (was per-frame, so a
  // 120 Hz screen fell twice as fast as 60 Hz). Substep cap at high scale.
  const simDt = Math.min(0.25, Math.max(0, dtSec) * timeScale);
  for (let i = activeDroplets.length - 1; i >= 0; i--) {
    const d = activeDroplets[i];
    d.velocityY -= 6.5 * simDt; // gravity, world units/s²
    d.mesh.position.y += d.velocityY * simDt;

    if (d.mesh.position.y <= d.targetY) {
      // v2.14.15 — the drop must not just pop out of existence: a ripple
      // ring + a few specks at the impact point (real time, so it shows
      // even when the Time Machine is paused). onHit itself is unchanged.
      spawnDropletImpactFx(d.mesh.position.x, d.targetY, d.mesh.position.z, d.mesh.material.color.getHex());
      scene.remove(d.mesh);
      d.mesh.geometry.dispose();
      d.mesh.material.dispose();
      d.onHit?.();
      activeDroplets.splice(i, 1);
    }
  }
}

// ── v2.14.15 — droplet impact FX: one expanding ripple ring + 4 tiny
// specks that arc up and fall back. ~0.4 s, real time (performance.now(),
// not timeScale), then disposed. Minimal on purpose — no splash crown.
// ──
const activeDropletFx = []; // { kind, mesh, bornAt, lastT, vx, vy, vz, baseOpacity, targetY }

function spawnDropletImpactFx(x, y, z, colorHex) {
  if (!scene) return;
  const ringGeo = new THREE.RingGeometry(0.02, 0.036, 32);
  ringGeo.rotateX(-Math.PI / 2);
  const ringMat = new THREE.MeshBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity: 0.55,
    side: THREE.DoubleSide,
    depthWrite: false
  });
  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.position.set(x, y + 0.002, z);
  scene.add(ring);
  activeDropletFx.push({ kind: "ring", mesh: ring, bornAt: performance.now(), baseOpacity: 0.55 });

  for (let k = 0; k < 4; k++) {
    const speckGeo = new THREE.SphereGeometry(0.006, 8, 8);
    const speckMat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.7,
      depthWrite: false
    });
    const speck = new THREE.Mesh(speckGeo, speckMat);
    speck.position.set(x + (Math.random() - 0.5) * 0.02, y + 0.004, z + (Math.random() - 0.5) * 0.02);
    scene.add(speck);
    activeDropletFx.push({
      kind: "speck",
      mesh: speck,
      bornAt: performance.now(),
      lastT: performance.now(),
      vx: (Math.random() - 0.5) * 0.3,
      vy: 0.25 + Math.random() * 0.2,
      vz: (Math.random() - 0.5) * 0.3,
      baseOpacity: 0.7,
      targetY: y
    });
  }
}

function updateDropletFx() {
  if (!activeDropletFx.length || !scene) return;
  const now = performance.now();
  for (let i = activeDropletFx.length - 1; i >= 0; i--) {
    const fx = activeDropletFx[i];
    const ageS = (now - fx.bornAt) / 1000;
    if (fx.kind === "ring") {
      if (ageS >= 0.4) {
        scene.remove(fx.mesh);
        fx.mesh.geometry.dispose();
        fx.mesh.material.dispose();
        activeDropletFx.splice(i, 1);
        continue;
      }
      const f = ageS / 0.4;
      const s = 1 + f * 3; // grows to ~4× its start size
      fx.mesh.scale.set(s, 1, s);
      fx.mesh.material.opacity = fx.baseOpacity * (1 - f);
    } else {
      if (ageS >= 0.45 || fx.mesh.position.y < fx.targetY) {
        scene.remove(fx.mesh);
        fx.mesh.geometry.dispose();
        fx.mesh.material.dispose();
        activeDropletFx.splice(i, 1);
        continue;
      }
      const dt = Math.min(0.05, (now - fx.lastT) / 1000);
      fx.lastT = now;
      fx.vy -= 1.2 * dt;
      fx.mesh.position.x += fx.vx * dt;
      fx.mesh.position.y += fx.vy * dt;
      fx.mesh.position.z += fx.vz * dt;
      fx.mesh.material.opacity = fx.baseOpacity * Math.max(0, 1 - ageS / 0.45);
    }
  }
}

// --- STATE MANAGEMENT ---
const activeApparatusMap = new Map();
const recycledApparatusMap = new Map();
let selectedApparatusId = null;
let activeDragSession = null;
let isPlacementActive = false;

// Three.js instances
let renderer, scene, camera, controls;
let raycaster, mouseCoords;
const _benchPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0); // bench-top plane for pointer aim assist
let animFrameId;
const prefersReducedMotion = typeof window !== "undefined"
  ? window.matchMedia("(prefers-reduced-motion: reduce)").matches
  : false;

// 3D Floor Placement Reticle
let placementReticle = null;
let reticleRingMesh = null;
let reticleDiscMesh = null;
let isCurrentDropValid = true;
let collidingTargetId = null;
let dockDragSession = null;

const $ = sel => document.querySelector(sel);

function getAllActiveApparatus() {
  return [...activeApparatusMap.values()];
}

function generateNextId(type) {
  if (type === "flask") {
    const id = `F${String(flaskSeq).padStart(3, "0")}`;
    flaskSeq++;
    return id;
  }
  if (type === "roundflask") {
    const id = `RF${String(roundflaskSeq).padStart(3, "0")}`;
    roundflaskSeq++;
    return id;
  }
  if (type === "testtube") {
    const id = `T${String(testtubeSeq).padStart(3, "0")}`;
    testtubeSeq++;
    return id;
  }
  if (type === "gaschamber") {
    const id = `GC${String(gaschamberSeq).padStart(3, "0")}`;
    gaschamberSeq++;
    return id;
  }
  if (type === "burner") {
    const id = `E${String(burnerSeq).padStart(3, "0")}`;
    burnerSeq++;
    return id;
  }
  if (type === "scale") {
    const id = `S${String(scaleSeq).padStart(3, "0")}`;
    scaleSeq++;
    return id;
  }
  if (type === "stirrer") {
    const id = `ST${String(stirrerSeq).padStart(3, "0")}`;
    stirrerSeq++;
    return id;
  }
  if (type === "freezer") {
    const id = `FZ${String(freezerSeq).padStart(3, "0")}`;
    freezerSeq++;
    return id;
  }
  if (type === "funnel") {
    const id = `FN${String(funnelSeq).padStart(3, "0")}`;
    funnelSeq++;
    return id;
  }
  if (type === "dish") {
    const id = `ED${String(dishSeq).padStart(3, "0")}`;
    dishSeq++;
    return id;
  }
  const id = `B${String(beakerSeq).padStart(3, "0")}`;
  beakerSeq++;
  return id;
}

function initPlacementReticle() {
  placementReticle = new THREE.Group();
  placementReticle.name = "FloorPlacementReticle";
  placementReticle.position.y = 0.005;

  const ringGeo = new THREE.RingGeometry(0.96, 1.05, 64);
  ringGeo.rotateX(-Math.PI / 2);
  const ringMat = new THREE.MeshBasicMaterial({
    color: COLOR_MINT,
    transparent: true,
    opacity: 0.88,
    depthWrite: false,
    side: THREE.DoubleSide
  });
  reticleRingMesh = new THREE.Mesh(ringGeo, ringMat);
  placementReticle.add(reticleRingMesh);

  const discGeo = new THREE.CircleGeometry(0.96, 64);
  discGeo.rotateX(-Math.PI / 2);
  const discMat = new THREE.MeshBasicMaterial({
    color: COLOR_MINT,
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
    side: THREE.DoubleSide
  });
  reticleDiscMesh = new THREE.Mesh(discGeo, discMat);
  placementReticle.add(reticleDiscMesh);

  placementReticle.visible = false;
  scene.add(placementReticle);
}

function updateReticleVisuals(isValid, hitApparatusId = null) {
  isCurrentDropValid = isValid;
  const targetColor = isValid ? COLOR_MINT : COLOR_RED;

  if (reticleRingMesh) {
    reticleRingMesh.material.color.setHex(targetColor);
    reticleRingMesh.material.opacity = isValid ? 0.85 : 0.98;
  }
  if (reticleDiscMesh) {
    reticleDiscMesh.material.color.setHex(targetColor);
    reticleDiscMesh.material.opacity = isValid ? 0.22 : 0.45;
  }

  if (collidingTargetId && collidingTargetId !== hitApparatusId) {
    const prevItem = activeApparatusMap.get(collidingTargetId);
    if (prevItem) {
      const ring = prevItem.group.children.find(c => c.userData.isHighlightRing);
      if (ring) {
        ring.visible = prevItem.id === selectedApparatusId;
        ring.material.color.setHex(COLOR_MINT);
      }
    }
    collidingTargetId = null;
  }

  if (!isValid && hitApparatusId) {
    collidingTargetId = hitApparatusId;
    const item = activeApparatusMap.get(hitApparatusId);
    if (item) {
      const ring = item.group.children.find(c => c.userData.isHighlightRing);
      if (ring) {
        ring.visible = true;
        ring.material.color.setHex(COLOR_RED);
      }
    }
  }
}

// --- DOCK TO BENCH DRAG & DROP WITH LIVE RETICLE CLEARANCE ---
function startDockDrag(evt, type = activeApparatusType, capacity = $("#capacity-select")?.value || 250) {
  if (evt.button !== 0) return;
  const isDropper = type === "dropper";
  const isThermometer = type === "thermometer";
  const isPhMeter = type === "phmeter";
  const isGasSyringe = type === "gassyringe";
  const preset = (isDropper || isThermometer || isGasSyringe || isPhMeter || type === "spatula") ? null : getPreset(type, capacity); // v2.17.0
  const rEff = preset ? getApparatusWorldRadius(preset) : 0.42;

  dockDragSession = {
    startX: evt.clientX,
    startY: evt.clientY,
    hasMoved: false,
    type,
    capacity,
    preset,
    rEff,
  };
}

function isPointerOverRightControlDock(evt) {
  const panel = $("#control-panel");
  if (!panel || panel.classList.contains("is-hidden")) return false;
  const r = panel.getBoundingClientRect();
  return r.width > 0 && evt.clientX >= r.left && evt.clientX <= r.right && evt.clientY >= r.top && evt.clientY <= r.bottom;
}

function handleDockDragMove(evt) {
  if (!dockDragSession) return;
  const dx = evt.clientX - dockDragSession.startX;
  const dy = evt.clientY - dockDragSession.startY;

  if (!dockDragSession.hasMoved && Math.hypot(dx, dy) > 5) {
    dockDragSession.hasMoved = true;
    const ghost = $("#drag-ghost");
    if (ghost) {
      ghost.hidden = false;
      ghost.classList.add("is-visible");
      const icon = $("#drag-ghost-icon");
      const title = $("#drag-ghost-title");
      if (icon) icon.innerHTML = getApparatusSVGIcon(dockDragSession.type);
      if (title) {
        title.textContent = dockDragSession.type === "dropper"
          ? "Dropper Tool"
          : (dockDragSession.type === "thermometer"
            ? "Lab Thermometer"
            : (dockDragSession.type === "gassyringe"
              ? "Gas Syringe Tool"
                : (dockDragSession.type === "burner"
                  ? `${dockDragSession.capacity} W Electric Burner`
                  : (dockDragSession.type === "scale"
                    ? `${dockDragSession.capacity >= 1000 ? (dockDragSession.capacity / 1000) + " kg" : dockDragSession.capacity + " g"} Digital Balance`
                    : (dockDragSession.type === "funnel"
                      ? "Filter Funnel + Paper — vessel ke munh par rakho"
                      : (dockDragSession.type === "gaschamber"
                      ? `${dockDragSession.capacity} mL Gas Chamber`
                      : `${dockDragSession.capacity} mL ${dockDragSession.type === "flask" ? "Flask" : (dockDragSession.type === "roundflask" ? "Round Flask" : (dockDragSession.type === "testtube" ? "Test Tube" : "Beaker"))}`))))));
      }
    }
  }

  if (!dockDragSession.hasMoved) return;

  const ghost = $("#drag-ghost");
  const sceneElem = $("#scene");
  const sceneRect = sceneElem?.getBoundingClientRect();
  const isOverScene = sceneRect &&
    !isPointerOverRightControlDock(evt) &&
    evt.clientX >= sceneRect.left && evt.clientX <= sceneRect.right &&
    evt.clientY >= sceneRect.top && evt.clientY <= sceneRect.bottom;

  if (isOverScene && renderer && camera) {
    // In 3D Lab Bench: Hide 2D ghost capsule, show real 3D floor reticle!
    if (ghost) ghost.style.opacity = "0";

    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const hitPt = raycastPlaneIntersection(evt, plane);

    if (hitPt && placementReticle) {
      placementReticle.position.set(hitPt.x, 0.005, hitPt.z);
      placementReticle.visible = true;
      placementReticle.scale.set(dockDragSession.rEff, 1, dockDragSession.rEff);

      // v2.22.0 — funnel card dragged over a vessel mouth: valid seat
      // target (was a red collision, so the drop was rejected — Abuzer's
      // "kisi equipment mein set nahi ho raha"). Reticle rings the mouth.
      const funnelSeat = dockDragSession.type === "funnel"
        ? findFunnelSeatCandidateAtPointer(evt) : null;
      dockDragSession.funnelSeatVesselId = funnelSeat && !funnelSeat.occupiedBy ? funnelSeat.vessel.id : null;
      if (dockDragSession.type === "funnel") {
        updateFilterHoverLine(funnelSeat
          ? (funnelSeat.occupiedBy
            ? `${funnelSeat.vessel.id} par pehle se funnel set hai — doosra vessel choose karo`
            : `Set funnel here: ${getApparatusDisplayName(funnelSeat.vessel)} (${funnelSeat.vessel.id}) — chhoro, funnel munh par set ho jayega`)
          : "Funnel ko beaker / flask / test tube / round flask / dish ke munh par le jao — ya bench par chhoro, stand par rest karega");
      }
      if (funnelSeat && !funnelSeat.occupiedBy) {
        const v = funnelSeat.vessel;
        const mouthR = Math.max(0.16, (vesselMouthDiameterMm(v) / 2) * SCALE_FACTOR);
        placementReticle.position.set(v.position.x, vesselTopWorldY(v) + 0.01, v.position.z);
        placementReticle.scale.set(mouthR * 1.25, 1, mouthR * 1.25);
        updateReticleVisuals(true, null);
      } else if (funnelSeat?.occupiedBy) {
        updateReticleVisuals(false, funnelSeat.vessel.id);
      } else {
      const canMountOnStation = isBurnerMountableType(dockDragSession.type);
      const snapStation = canMountOnStation ? findAvailableMountStation(hitPt.x, hitPt.z, null, dockDragSession.rEff) : null;

      if (snapStation?.kind === "burner" && snapStation.item.burnerState) {
        placementReticle.position.set(
          snapStation.item.position.x,
          snapStation.item.burnerState.crownWorldY + 0.006,
          snapStation.item.position.z
        );
        updateReticleVisuals(true, null);
      } else if (snapStation?.kind === "scale" && snapStation.item.scaleState) {
        const pan = getScalePanWorldXZ(snapStation.item);
        placementReticle.position.set(
          pan.x,
          snapStation.item.scaleState.panWorldY + 0.006,
          pan.z
        );
        updateReticleVisuals(true, null);
      } else {
        // Check clearance against bench items (dropper/thermometer handle their own mounting)
        let hasCollision = false;
        let hitObsId = null;
        for (const item of getAllActiveApparatus()) {
          if (item.deleted || !item.position) continue;
          const dist = Math.hypot(hitPt.x - item.position.x, hitPt.z - item.position.z);
          const minDist = dockDragSession.rEff + item.radiusWorld + CLEARANCE_PAD;
          if (dist < minDist) {
            hasCollision = true;
            hitObsId = item.id;
            break;
          }
        }
        updateReticleVisuals(!hasCollision, hitObsId);
      }
      }
    }
  } else {
    // In Control Room Dock: Show 2D capsule preview under cursor!
    if (ghost) {
      ghost.style.opacity = "1";
      ghost.style.left = `${evt.clientX}px`;
      ghost.style.top = `${evt.clientY}px`;
    }
    if (placementReticle) {
      placementReticle.visible = false;
    }
    updateReticleVisuals(true, null);
  }
}

function handleDockDragEnd(evt) {
  if (!dockDragSession) return;
  const ghost = $("#drag-ghost");
  if (ghost) {
    ghost.hidden = true;
    ghost.classList.remove("is-visible");
    ghost.style.opacity = "1";
  }

  const isCancelOrBlur = !evt || evt.type === "pointercancel" || typeof evt.clientX !== "number";
  if (dockDragSession.hasMoved) {
    const sceneElem = $("#scene");
    const sceneRect = sceneElem?.getBoundingClientRect();
    const isOverScene = !isCancelOrBlur && sceneRect &&
      !isPointerOverRightControlDock(evt) &&
      evt.clientX >= sceneRect.left && evt.clientX <= sceneRect.right &&
      evt.clientY >= sceneRect.top && evt.clientY <= sceneRect.bottom;

    if (isOverScene && isCurrentDropValid) {
      const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
      const hitPt = raycastPlaneIntersection(evt, plane);
      if (hitPt) {
        if (dockDragSession.type === "dropper") {
          togglePipetteTool(true);
          const hitApp = findApparatusUnderPointer(evt);
          if (hitApp) {
            isPipetteHeld = false;
            pipetteMountedContainerId = hitApp.record.id;
            pipetteTargetApparatus = hitApp.record;
            const hW = hitApp.record.preset.heightMm * SCALE_FACTOR;
            const curScale = pipette3DGroup ? (pipette3DGroup.scale.y || 0.6) : 0.6;
            const tipLength = 0.38 * curScale;
            if (pipette3DGroup) {
              pipette3DGroup.position.set(hitApp.record.position.x, getMountedPipetteY(hitApp.record), hitApp.record.position.z);
              pipette3DGroup.rotation.z = 0.08;
              pipette3DGroup.visible = true;
            }
            showToast(`Dropper placed in ${getApparatusDisplayName(hitApp.record)} (Left-click to pick up)`);
            syncPipetteCardStatus(); // v2.14.12 — pill follows the new parked state after a dock-drag mount
          } else {
            isPipetteHeld = false;
            pipetteMountedContainerId = null;
            const curScale = pipette3DGroup ? (pipette3DGroup.scale.y || 0.6) : 0.6;
            const tipLength = 0.38 * curScale;
            if (pipette3DGroup) {
              pipette3DGroup.position.set(hitPt.x, 0.04 + tipLength * 0.5, hitPt.z);
              pipette3DGroup.rotation.z = 0.25;
              pipetteBenchPos.copy(pipette3DGroup.position);
              pipette3DGroup.visible = true;
            }
            showToast("Dropper placed on lab bench (Left-click to pick up)");
            syncPipetteCardStatus(); // v2.14.12 — pill follows the new bench state after a dock-drag place
          }
        } else if (dockDragSession.type === "gassyringe") {
          toggleGasSyringeTool(true);
          const hitApp = findApparatusUnderPointer(evt);
          if (hitApp) {
            isGasSyringeHeld = false;
            gasSyringeMountedContainerId = hitApp.record.id;
            gasSyringeTargetApparatus = hitApp.record;
            if (gasSyringe3DGroup) {
              gasSyringe3DGroup.position.set(hitApp.record.position.x, getMountedSyringeY(hitApp.record), hitApp.record.position.z);
              gasSyringe3DGroup.rotation.z = 0.08;
              gasSyringe3DGroup.visible = true;
            }
            showToast(`Gas Syringe placed in ${getApparatusDisplayName(hitApp.record)} (Left-click to pick up)`);
          } else {
            isGasSyringeHeld = false;
            gasSyringeMountedContainerId = null;
            if (gasSyringe3DGroup) {
              gasSyringe3DGroup.position.set(hitPt.x, 0.06, hitPt.z);
              gasSyringe3DGroup.rotation.z = 0.25;
              gasSyringeBenchPos.copy(gasSyringe3DGroup.position);
              gasSyringe3DGroup.visible = true;
            }
            showToast("Gas Syringe placed on lab bench (Left-click to pick up)");
          }
        } else if (dockDragSession.type === "thermometer") {
          toggleThermometerTool(true);
          const hitApp = findApparatusUnderPointer(evt);
          if (hitApp) {
            hitApp.record = redirectThermometerHit(hitApp.record); // v2.15.10
            isThermometerHeld = false;
            thermometerMountedContainerId = hitApp.record.id;
            thermometerTargetApparatus = hitApp.record;
            const dipY = getMountedThermometerY(hitApp.record);
            if (thermometer3DGroup) {
              thermometer3DGroup.position.set(hitApp.record.position.x, dipY, hitApp.record.position.z);
              thermometer3DGroup.rotation.z = 0.12;
              thermometer3DGroup.visible = true;
            }
            if (hitApp.record.type === "gaschamber" && hitApp.record.gasState) {
              currentMeasuredTempC = hitApp.record.gasState.temperatureC ?? 21.5;
            } else if (hitApp.record.liquid && hitApp.record.liquid.volumeMl > 0) {
              currentMeasuredTempC = hitApp.record.liquid.temperatureC ?? 21.5;
            }
            showToast(`Thermometer placed in ${getApparatusDisplayName(hitApp.record)} (Left-click to pick up)`);
          } else {
            isThermometerHeld = false;
            thermometerMountedContainerId = null;
            if (thermometer3DGroup) {
              thermometer3DGroup.position.set(hitPt.x, 0.08, hitPt.z);
              thermometer3DGroup.rotation.z = 0.22;
              thermometerBenchPos.copy(thermometer3DGroup.position);
              thermometer3DGroup.visible = true;
            }
            showToast("Thermometer placed on lab bench (Left-click to pick up)");
          }
        } else if (dockDragSession.type === "phmeter") {
          togglePhMeterTool(true);
          const hitApp = findApparatusUnderPointer(evt);
          if (hitApp?.record?.liquid) {
            mountPhProbe(hitApp.record);
          } else if (hitApp) {
            showToast("pH probe needs a liquid vessel — drop it on a beaker or flask");
            placePhProbeOnBench(hitPt, { announce: false });
          } else {
            placePhProbeOnBench(hitPt);
          }
          selectApparatus("phmeter");
        } else if (dockDragSession.type === "funnel") {
          // v2.22.0 — dropped on a vessel mouth: create + seat there.
          // Dropped on open bench: rests on its ring stand.
          const seatVessel = dockDragSession.funnelSeatVesselId
            ? activeApparatusMap.get(dockDragSession.funnelSeatVesselId) : null;
          const funnel = addApparatus("funnel", 100, {
            position: seatVessel ? { x: seatVessel.position.x, z: seatVessel.position.z } : { x: hitPt.x, z: hitPt.z },
            exactPosition: !!seatVessel,
            frame: false,
          });
          if (funnel && seatVessel) seatFunnelOnVessel(funnel, seatVessel);
          else if (funnel) {
            selectApparatus(funnel.id, { focus: false });
            showToast("Filter Funnel bench par hai — use drag karke kisi vessel ke munh par rakho, wahi set ho jayega", 5200);
          }
          syncFilterPanel();
        } else {
          addApparatus(dockDragSession.type, dockDragSession.capacity, {
            position: { x: hitPt.x, z: hitPt.z },
            frame: false,
          });
        }
      }
    }
    if (placementReticle) placementReticle.visible = false;
    updateReticleVisuals(true, null);
    updateFilterHoverLine(null); // v2.22.0
  }
  dockDragSession = null;
}

// --- ACTIONS: ADD / REMOVE / RESTORE / SELECT ---
function addApparatus(type = activeApparatusType, capacity = $("#capacity-select")?.value || 250, options = {}) {
  const preset = getPreset(type, capacity);
  if (!preset) return;

  const id = options.forceId && !activeApparatusMap.has(options.forceId) ? options.forceId : generateNextId(type);
  if (options.forceId) bumpSeqForId(type, id); // v2.20.1 restored ids never collide
  const rEff = getApparatusWorldRadius(preset);
  const allActive = getAllActiveApparatus();

  let targetPos = options.position;
  const snapStation = !options.exactPosition && isBurnerMountableType(preset.type) && targetPos
    ? findAvailableMountStation(targetPos.x, targetPos.z, null, rEff)
    : null;
  const snapBurner = snapStation?.kind === "burner" ? snapStation.item : null;
  const snapScale = snapStation?.kind === "scale" ? snapStation.item : null;
  const snapStirrer = snapStation?.kind === "stirrer" ? snapStation.item : null;
  const snapFreezer = snapStation?.kind === "freezer" ? snapStation.item : null;

  if (snapBurner) {
    targetPos = { x: snapBurner.position.x, z: snapBurner.position.z };
  } else if (snapScale) {
    targetPos = getScalePanWorldXZ(snapScale);
  } else if (snapStirrer) {
    targetPos = { x: snapStirrer.position.x, z: snapStirrer.position.z };
  } else if (snapFreezer) {
    targetPos = { x: snapFreezer.position.x, z: snapFreezer.position.z };
  } else if (!targetPos || (!options.exactPosition && !checkClearance(targetPos, rEff, allActive))) {
    targetPos = findOpenSpot(allActive, rEff);
  }

  const initialLiquidMl = options.liquidMl ?? 0;
  const initialChemId = options.chemId ?? "water";
  const initialColor = options.liquidColor ?? (initialLiquidMl > 0 && REAGENT_STOCK[initialChemId]
    ? REAGENT_STOCK[initialChemId].colorHex
    : (type === "flask" ? CHEMICAL_PINK : (type === "roundflask" ? 0xa855f7 : (type === "testtube" ? 0x06b6d4 : CHEMICAL_BLUE))));

  const group = create3DApparatusGroup(preset, id, camera, renderer, initialLiquidMl, initialColor);
  const crownY = options.baseY ?? snapBurner?.burnerState?.crownWorldY ?? snapScale?.scaleState?.panWorldY ?? snapStirrer?.stirrerState?.plateTopY ?? snapFreezer?.freezerState?.plateTopY ?? 0;
  group.position.set(targetPos.x, crownY, targetPos.z);
  group.userData.beakerId = id;
  scene.add(group);

  const record = {
    id,
    type: preset.type,
    preset,
    capacityMl: preset.capacityMl,
    radiusWorld: rEff,
    position: { x: targetPos.x, z: targetPos.z },
    baseY: crownY,
    mountedOnBurnerId: snapBurner ? snapBurner.id : null,
    mountedOnScaleId: snapScale ? snapScale.id : null,
    mountedOnStirrerId: snapStirrer ? snapStirrer.id : null,
    mountedOnFreezerId: snapFreezer ? snapFreezer.id : null,
    seatedOnVesselId: null, // v2.22.0 — funnel seated on a vessel mouth
    group,
    deleted: false,
    burnerState: preset.type === "burner"
      ? {
          lit: false, // v2.15.11 a new burner never spawns already burning
          intensity: defaultBurnerSettings.intensity,
          fuelValve: defaultBurnerSettings.fuelValve,
          airValve: defaultBurnerSettings.airValve,
          fuelSpecId: defaultBurnerSettings.fuelSpecId || "gas:methane",
          crownWorldY: group.userData?.burnerRefs?.crownWorldY ?? 1.48
        }
      : null,
    scaleState: preset.type === "scale"
      ? {
          unitId: defaultScaleSettings.unitId,
          substanceId: defaultScaleSettings.substanceId,
          formula: defaultScaleSettings.formula,
          substanceName: defaultScaleSettings.substanceName,
          molarMassG: defaultScaleSettings.molarMassG,
          densityGml: defaultScaleSettings.densityGml,
          addedMassG: defaultScaleSettings.addedMassG,
          tareOffsetG: defaultScaleSettings.tareOffsetG,
          hold: defaultScaleSettings.hold,
          panSolid: null, // v2.17.0 — { solidId, grams } dropped straight on the pan
          panWorldY: group.userData?.scaleRefs?.panWorldY ?? 0.52,
          panOffsetZ: group.userData?.scaleRefs?.panOffsetZ ?? -0.22
        }
      : null,
    stirrerState: preset.type === "stirrer"
      ? {
          on: false,
          rpm: STIRRER_RPM_DEFAULT,
          rpmCurrent: 0, // v2.14.22 — inertia speed the plate/bar/hum follow
          angle: 0,      // v2.14.22 — shared spinner + stir-bar angle
          plateTopY: group.userData?.stirrerRefs?.plateTopY ?? 0.56
        }
      : null,
    freezerState: preset.type === "freezer"
      ? {
          on: false,
          setpointC: FREEZER_DEFAULT_C,
          actualC: BURNER_THERMAL_MODEL.ambientC,
          plateTopY: group.userData?.freezerRefs?.plateTopY ?? 0.58,
          // v2.16.1 — real lab-freezer settings (Abuzer): cooling-power
          // dimmer, lid, defrost, high-temp alarm, air/sample display,
          // eco mode, control lock. All affect the simulation honestly.
          powerPct: 100,        // compressor dimmer 10–100 %
          lidOpen: true,        // open lid = slower cooling + frost builds
          frostLevel: 0,        // 0–1, insulates the plate until defrost
          defrostUntilSec: 0,   // sim-time when defrost cycle ends
          alarmEnabled: true,
          alarmC: -10,          // high-temperature alarm setpoint
          alarmArmed: false,    // arms once actual first reaches ≤ alarmC
          alarmActive: false,
          displaySample: false, // false = chamber air, true = sample (vessel)
          eco: false,           // eco caps compressor at 50 % power
          locked: false         // control lock (real ULT freezers have it)
        }
      : null,
    liquid: (preset.type === "burner" || preset.type === "scale" || preset.type === "stirrer" || preset.type === "freezer" || preset.type === "gaschamber" || preset.type === "funnel")
      ? null
      : {
          volumeMl: initialLiquidMl,
          color: new THREE.Color(initialColor),
          temperatureC: options.temperatureC ?? 21.5,
          meshGroup: null,
          material: null,
          layers: null, // v2.14.7 — top layer { color, volumeMl, chemComposition } (null = uniform)
          mixedness: 1, // v2.14.7 — 0–1, 1 = uniform, no layer
          frozenFraction: 0, // v2.16.0 — 0 liquid … 1 fully frozen solid
          chemId: initialChemId, // v2.15 — derived from chemComposition by syncLiquidChemistry
          pH: 7,
          indicator: null,
          chemComposition: stockChemComposition(initialChemId, initialLiquidMl)
        },
    solidPiles: {}, // v2.17.0 — undissolved solid grams per SOLID_STOCK id
    gasState: preset.type === "gaschamber"
      ? {
          // v2.14.5 — a chamber is born EMPTY: no nitrogen, no moles, no
          // ionizer. Gas arrives only by transfer (coming).
          specId: null,
          fillMult: 1,
          hvIonizerOn: false,
          temperatureC: options.temperatureC ?? 21.5,
          moles: 0,
          // Multi-gas (v2.3): up to 4 gases stored in the chamber, each with its
          // own amount. coldTargetC is the Freeze target (null = no cooling);
          // reactionFlashUntil marks a reaction flash for the 3D glow.
          components: [],
          coldTargetC: null,
          reactionFlashUntil: 0,
          lastTelemetry: null,
          lastMixtureTelemetry: null
        }
      : null
  };

  if (options.restored) applyRestoredApparatusState(record, options.restored); // v2.20.1
  if (record.liquid) syncLiquidChemistry(record);
  if (preset.type === "burner") {
    syncBurner3DVisuals(record, simTimeSec);
  } else if (preset.type === "scale") {
    syncScale3DVisuals(record, true);
  } else if (preset.type === "stirrer") {
    syncStirrer3DVisuals(record);
    syncStirrerControlRoomUI();
  } else if (preset.type === "freezer") {
    syncFreezer3DVisuals(record);
    syncFreezerControlRoomUI();
  } else if (preset.type === "gaschamber") {
    syncGasChamberVisuals(record, performance.now() / 1000);
    syncVesselThermalBadge(record, true);
  } else {
    updateApparatusLiquid(record);
    syncVesselThermalBadge(record, true);
  }
  activeApparatusMap.set(id, record);
  selectApparatus(id, { focus: false, render: false });
  updateUI();
  playLabImpactSound((preset.type === "burner" || preset.type === "scale" || preset.type === "freezer") ? "metal_metal" : "glass_metal");
  if (snapBurner) {
    showToast(`${getApparatusDisplayName(record)} placed on Electric Burner for heating`);
  } else if (snapScale) {
    showToast(`${getApparatusDisplayName(record)} placed on Digital Balance ${snapScale.id} for weighing`);
  } else if (snapStirrer) {
    showToast(`${getApparatusDisplayName(record)} placed on Magnetic Stirrer ${snapStirrer.id} — stir bar inside`);
  } else if (snapFreezer) {
    showToast(`${getApparatusDisplayName(record)} placed in Lab Freezer ${snapFreezer.id} for cooling`);
  }
  syncStirBarForVessel(record);

  if (options.frame === true) {
    autoFrameScene({ animate: !prefersReducedMotion });
  }
  markShadowMapDirty();
  saveBenchApparatus(); // v2.20.1 bench survives reload

  return record;
}

// v2.14.18 — highlight rings follow selectedApparatusId. Extracted from
// selectApparatus so a card-click re-select (direct assignment —
// selectApparatus() would recurse via setApparatusType) can refresh them
// too. Behaviour identical to the inline loop it replaces.
function refreshSelectionRings() {
  for (const item of activeApparatusMap.values()) {
    const isSel = item.id === selectedApparatusId;
    const ring = item.group.children.find(c => c.userData.isHighlightRing);
    if (ring) {
      ring.visible = isSel;
      ring.material.color.setHex(COLOR_MINT);
      const r = getApparatusWorldRadius(item.preset) / 1.12;
      ring.scale.set(r * 1.15, r * 1.15, 1);
    }
  }
}

function selectApparatus(id, { focus = true, render = true } = {}) {
  stopShaking(true); // a shake belongs to the previously selected vessel
  const syncToolRings = (selId) => {
    if (pipette3DGroup) {
      const ring = pipette3DGroup.children.find(c => c.userData.isHighlightRing);
      if (ring) {
        ring.visible = selId === "dropper";
        if (selId === "dropper") ring.material.color.setHex(COLOR_MINT);
      }
    }
    if (thermometer3DGroup) {
      const ring = thermometer3DGroup.children.find(c => c.userData.isHighlightRing);
      if (ring) {
        ring.visible = selId === "thermometer";
        if (selId === "thermometer") ring.material.color.setHex(0xf43f5e);
      }
    }
    if (gasSyringe3DGroup) {
      const ring = gasSyringe3DGroup.children.find(c => c.userData.isHighlightRing);
      if (ring) {
        ring.visible = selId === "gassyringe";
        if (selId === "gassyringe") ring.material.color.setHex(COLOR_MINT);
      }
    }
    if (phMeter3DGroup) {
      const ring = phMeter3DGroup.children.find(c => c.userData.isHighlightRing);
      if (ring) {
        ring.visible = selId === "phmeter";
        if (selId === "phmeter") ring.material.color.setHex(0x22c55e);
      }
    }
    if (spatula3DGroup) { // v2.17.0
      const ring = spatula3DGroup.children.find(c => c.userData.isHighlightRing);
      if (ring) {
        ring.visible = selId === "spatula";
        if (selId === "spatula") ring.material.color.setHex(0xd8b978);
      }
    }
  };

  if (id === "thermometer") {
    selectedApparatusId = "thermometer";
    for (const item of activeApparatusMap.values()) {
      const ring = item.group.children.find(c => c.userData.isHighlightRing);
      if (ring) ring.visible = false;
    }
    syncToolRings("thermometer");
    if (render) updateUI();
    return;
  }

  if (id === "dropper") {
    selectedApparatusId = "dropper";
    for (const item of activeApparatusMap.values()) {
      const ring = item.group.children.find(c => c.userData.isHighlightRing);
      if (ring) ring.visible = false;
    }
    syncToolRings("dropper");
    if (render) updateUI();
    return;
  }

  if (id === "phmeter") {
    selectedApparatusId = "phmeter";
    for (const item of activeApparatusMap.values()) {
      const ring = item.group.children.find(c => c.userData.isHighlightRing);
      if (ring) ring.visible = false;
    }
    syncToolRings("phmeter");
    if (render) updateUI();
    return;
  }

  if (id === "spatula") { // v2.17.0
    selectedApparatusId = "spatula";
    for (const item of activeApparatusMap.values()) {
      const ring = item.group.children.find(c => c.userData.isHighlightRing);
      if (ring) ring.visible = false;
    }
    syncToolRings("spatula");
    if (render) updateUI();
    return;
  }

  if (id === "gassyringe") {
    selectedApparatusId = "gassyringe";
    for (const item of activeApparatusMap.values()) {
      const ring = item.group.children.find(c => c.userData.isHighlightRing);
      if (ring) ring.visible = false;
    }
    syncToolRings("gassyringe");
    if (render) updateUI();
    return;
  }

  selectedApparatusId = activeApparatusMap.has(id) ? id : null;
  if (selectedApparatusId) lastSelectedApparatusId = selectedApparatusId;

  refreshSelectionRings();

  syncToolRings(null);

  const selectedItem = selectedApparatusId ? activeApparatusMap.get(selectedApparatusId) : null;

  // Keep the dock in step with the 3D selection: clicking a gas chamber in the scene
  // must reveal its gas controls, just like clicking its card does.
  if (selectedItem && selectedItem.type) {
    setApparatusType(selectedItem.type, false);
  }

  if (selectedApparatusId && focus) {
    focusCameraOnApparatus(selectedItem);
  }
  syncBurnerControlRoomUI();
  syncGasChamberControlRoomUI();
  if (render) updateUI();
  // v2.15.8 — vessel switching while dipped: probe follows to the newly
  // selected liquid vessel so the display always matches the selection.
  if (isPhMeterToolActive && phMeterMountedContainerId && selectedItem?.liquid
      && selectedItem.liquid.volumeMl > 0 && selectedItem.id !== phMeterMountedContainerId) {
    mountPhProbe(selectedItem, { announce: false });
  }
}

let activeCameraAnimId = 0;

// v2.21.3 — exact boot camera. Reset must restore THIS, not autoFrameScene:
// autoFrame frames whatever apparatus spread exists (never the boot view),
// and OrbitControls damping residuals (_sphericalDelta/_panOffset/_scale)
// keep gliding the camera after the lerp, so the old reset landed somewhere
// different every click (live FAIL twice 2026-12-16, reproduced locally:
// reset1/reset2 screen positions both != boot and != each other).
const BOOT_CAMERA_POS = { x: 7.8, y: 6.2, z: 9.7 };
const BOOT_CAMERA_TARGET = { x: 0, y: 0.48, z: 0 };
const BOOT_CAMERA_FOV = 38;
// The view the user actually sees at load is the boot autoFrame result
// (measured pos [5.41,4.52,6.86] target [0.05,0.47,0] for default bench),
// not the raw init constants — capture that end state at boot and reset to it.
let bootCameraState = null;

function cancelCameraAnimation() {
  if (activeCameraAnimId) {
    cancelAnimationFrame(activeCameraAnimId);
    activeCameraAnimId = 0;
  }
}

// Kill leftover orbit/pan/zoom inertia so controls.update() in the render
// loop cannot fight a programmatic camera move.
function clearControlsDampingResiduals() {
  if (!controls) return;
  controls._sphericalDelta?.set(0, 0, 0);
  controls._panOffset?.set(0, 0, 0);
  if ("_scale" in controls) controls._scale = 1;
  if ("_performCursorZoom" in controls) controls._performCursorZoom = false;
}

// One click smoothly restores the exact boot position/target/FOV.
function resetCameraToBoot() {
  if (!camera || !controls) return;
  cancelCameraAnimation();
  clearControlsDampingResiduals();
  const endPos = bootCameraState ? bootCameraState.pos.clone()
    : new THREE.Vector3(BOOT_CAMERA_POS.x, BOOT_CAMERA_POS.y, BOOT_CAMERA_POS.z);
  const endTarget = bootCameraState ? bootCameraState.target.clone()
    : new THREE.Vector3(BOOT_CAMERA_TARGET.x, BOOT_CAMERA_TARGET.y, BOOT_CAMERA_TARGET.z);
  const snap = () => {
    clearControlsDampingResiduals();
    camera.position.copy(endPos);
    controls.target.copy(endTarget);
    camera.fov = BOOT_CAMERA_FOV;
    camera.updateProjectionMatrix();
    camera.lookAt(endTarget);
    controls.update();
  };
  if (prefersReducedMotion) { snap(); return; }
  const startPos = camera.position.clone();
  const startTarget = controls.target.clone();
  const startFov = camera.fov;
  const startTime = performance.now();
  const easeOut = t => 1 - Math.pow(1 - t, 3);
  const anim = now => {
    const progress = Math.min(1, (now - startTime) / 450);
    const eased = easeOut(progress);
    clearControlsDampingResiduals();
    camera.position.lerpVectors(startPos, endPos, eased);
    controls.target.lerpVectors(startTarget, endTarget, eased);
    camera.fov = startFov + (BOOT_CAMERA_FOV - startFov) * eased;
    camera.updateProjectionMatrix();
    controls.update();
    if (progress < 1) {
      activeCameraAnimId = requestAnimationFrame(anim);
    } else {
      activeCameraAnimId = 0;
      snap(); // exact boot state, no residual glide
    }
  };
  activeCameraAnimId = requestAnimationFrame(anim);
}

function syncOrbitInteractionLock() {
  if (!controls) return;
  controls.enabled = true;
  const isPointerLocked = Boolean(activeDragSession) || isPipetteHeld || isThermometerHeld || isGasSyringeHeld || isPhMeterHeld || isSpatulaHeld || isLitmusHeld; // v2.21.1
  controls.enableRotate = !isPointerLocked;
  controls.enablePan = !isPointerLocked;
  // Always allow mouse-wheel zoom unless actively mid-drag on a 3D apparatus
  controls.enableZoom = !activeDragSession;
}

function focusCameraOnApparatus(record) {
  if (!record || !camera || !controls) return;
  cancelCameraAnimation();
  const offset = camera.position.clone().sub(controls.target);
  const hW = record.preset.heightMm * SCALE_FACTOR;
  const rW = (record.preset.diameterMm / 2) * SCALE_FACTOR;
  // Aim at the middle of the vessel where it actually stands: a chamber on a burner
  // starts at crown height, not at the bench, or its top leaves the frame.
  const baseY = getVesselBaseY(record);
  const targetPt = new THREE.Vector3(record.position.x, baseY + hW * 0.45, record.position.z);

  // Proportional focus distance for micro vs macro glassware (Ultra Close-up view)
  const targetDist = Math.max(0.65, rW * 4.2 + hW * 2.2);
  if (offset.length() < 0.1) {
    offset.set(targetDist * 0.8, targetDist * 0.6, targetDist * 0.9);
  } else {
    offset.setLength(targetDist);
  }

  if (prefersReducedMotion) {
    controls.target.copy(targetPt);
    camera.position.copy(targetPt).add(offset);
    controls.update();
    return;
  }

  const startTarget = controls.target.clone();
  const startCam = camera.position.clone();
  const endCam = targetPt.clone().add(offset);
  const startTime = performance.now();
  const easeOut = t => 1 - Math.pow(1 - t, 3);

  const anim = now => {
    const progress = Math.min(1, (now - startTime) / 360);
    const eased = easeOut(progress);
    controls.target.lerpVectors(startTarget, targetPt, eased);
    camera.position.lerpVectors(startCam, endCam, eased);
    controls.update();
    if (progress < 1) {
      activeCameraAnimId = requestAnimationFrame(anim);
    } else {
      activeCameraAnimId = 0;
    }
  };
  activeCameraAnimId = requestAnimationFrame(anim);
}

function autoFrameScene({ animate = true, captureBoot = false } = {}) {
  if (!camera || !controls) return;
  cancelCameraAnimation();
  const items = getAllActiveApparatus();
  if (!items.length) {
    if (captureBoot) bootCameraState = {
      pos: new THREE.Vector3(BOOT_CAMERA_POS.x, BOOT_CAMERA_POS.y, BOOT_CAMERA_POS.z),
      target: new THREE.Vector3(BOOT_CAMERA_TARGET.x, BOOT_CAMERA_TARGET.y, BOOT_CAMERA_TARGET.z),
    };
    if (!animate || prefersReducedMotion) {
      controls.target.set(0, 0.35, 0);
      controls.update();
    }
    return;
  }

  let minX = Infinity, maxX = -Infinity;
  let minZ = Infinity, maxZ = -Infinity;
  let maxH = 0;

  for (const it of items) {
    minX = Math.min(minX, it.position.x - it.radiusWorld);
    maxX = Math.max(maxX, it.position.x + it.radiusWorld);
    minZ = Math.min(minZ, it.position.z - it.radiusWorld);
    maxZ = Math.max(maxZ, it.position.z + it.radiusWorld);
    maxH = Math.max(maxH, (it.baseY || 0) + it.preset.heightMm * SCALE_FACTOR);
  }

  const center = new THREE.Vector3((minX + maxX) / 2, Math.max(0.35, maxH * 0.28), (minZ + maxZ) / 2);
  const span = Math.max(maxX - minX, maxZ - minZ);
  const distance = Math.max(6.5, span * 1.45 + maxH * 0.55 + 3.4);
  const dir = new THREE.Vector3(0.82, 0.62, 1.05).normalize();
  const endPos = center.clone().addScaledVector(dir, distance);
  if (captureBoot) bootCameraState = { pos: endPos.clone(), target: center.clone() }; // v2.21.3

  if (!animate || prefersReducedMotion) {
    controls.target.copy(center);
    camera.position.copy(endPos);
    camera.lookAt(center);
    controls.update();
    return;
  }

  const startTarget = controls.target.clone();
  const startCam = camera.position.clone();
  const startTime = performance.now();
  const easeOut = t => 1 - Math.pow(1 - t, 3);

  const anim = now => {
    const progress = Math.min(1, (now - startTime) / 420);
    const eased = easeOut(progress);
    controls.target.lerpVectors(startTarget, center, eased);
    camera.position.lerpVectors(startCam, endPos, eased);
    controls.update();
    if (progress < 1) {
      activeCameraAnimId = requestAnimationFrame(anim);
    } else {
      activeCameraAnimId = 0;
    }
  };
  activeCameraAnimId = requestAnimationFrame(anim);
}

function removeToRecycleBin(id, { skipAutoFrame = false } = {}) {
  const item = activeApparatusMap.get(id);
  if (!item) return;

  if (item.type === "burner") {
    const mounted = getVesselMountedOnBurner(id);
    if (mounted) {
      mounted.mountedOnBurnerId = null;
      mounted.baseY = 0;
      mounted.group.position.y = 0;
    }
  }
  if (item.type === "stirrer") {
    stopStirrerHum(id); // v2.14.22 — hum teardown on recycle / storage
    const mounted = getVesselMountedOnStirrer(id);
    if (mounted) {
      mounted.mountedOnStirrerId = null;
      mounted.baseY = 0;
      mounted.group.position.y = 0;
      syncStirBarForVessel(mounted);
    }
  }
  if (item.type === "freezer") {
    stopFreezerHum(id);
    const mounted = getVesselMountedOnFreezer(id);
    if (mounted) {
      mounted.mountedOnFreezerId = null;
      mounted.baseY = 0;
      mounted.group.position.y = 0;
    }
  }

  if (thermometerMountedContainerId === id) {
    thermometerMountedContainerId = null;
    isThermometerHeld = true;
    syncOrbitInteractionLock();
  }
  if (thermometerTargetApparatus?.id === id) {
    thermometerTargetApparatus = null;
  }
  if (phMeterMountedContainerId === id) {
    phMeterMountedContainerId = null;
    isPhMeterHeld = true;
    syncOrbitInteractionLock();
  }
  if (phMeterTargetApparatus?.id === id) {
    phMeterTargetApparatus = null;
  }
  updatePhHud();
  if (pipetteMountedContainerId === id) {
    pipetteMountedContainerId = null;
    isPipetteHeld = true;
    syncOrbitInteractionLock();
  }
  if (pipetteTargetApparatus?.id === id) {
    pipetteTargetApparatus = null;
  }
  // v2.14.6 — syringe parked in this vessel returns to the hand (covers
  // delete AND shatter: shatterVessel funnels through removeToRecycleBin).
  if (gasSyringeMountedContainerId === id) {
    gasSyringeMountedContainerId = null;
    isGasSyringeHeld = true;
    syncOrbitInteractionLock();
  }
  if (gasSyringeTargetApparatus?.id === id) {
    gasSyringeTargetApparatus = null;
  }

  // v2.22.0 — funnel seat cleanup: deleting the vessel unseats its
  // funnel to a bench rest (never deleted/stuck); deleting the funnel
  // leaves the vessel untouched.
  const seatedFunnel = getFunnelSeatedOn(id);
  if (seatedFunnel) unseatFunnelToBench(seatedFunnel, item.position.x, item.position.z);
  if (item.type === "funnel") { item.seatedOnVesselId = null; item.group.scale.setScalar(1); setFunnelStandVisible(item, true); }

  scene.remove(item.group);
  item.deleted = true;
  item.mountedOnBurnerId = null;
  item.mountedOnScaleId = null;
  item.mountedOnStirrerId = null;
  item.mountedOnFreezerId = null;
  item.baseY = 0;
  activeApparatusMap.delete(id);
  recycledApparatusMap.set(id, item);

  if (selectedApparatusId === id) {
    selectedApparatusId = null;
  }

  updateUI();
  if (!skipAutoFrame) {
    autoFrameScene({ animate: !prefersReducedMotion });
  }
  markShadowMapDirty();

  const hub = $("#recycle-trigger");
  if (hub) {
    hub.classList.remove("is-bumped");
    void hub.offsetWidth;
    hub.classList.add("is-bumped");
    setTimeout(() => hub.classList.remove("is-bumped"), 300);
  }
}

function returnApparatusToStorage(id) {
  const item = activeApparatusMap.get(id);
  if (!item) return;

  if (item.type === "burner") {
    const mounted = getVesselMountedOnBurner(id);
    if (mounted) {
      mounted.mountedOnBurnerId = null;
      mounted.baseY = 0;
      mounted.group.position.y = 0;
    }
  }
  if (item.type === "stirrer") {
    stopStirrerHum(id); // v2.14.22 — hum teardown on recycle / storage
    const mounted = getVesselMountedOnStirrer(id);
    if (mounted) {
      mounted.mountedOnStirrerId = null;
      mounted.baseY = 0;
      mounted.group.position.y = 0;
      syncStirBarForVessel(mounted);
    }
  }
  if (item.type === "freezer") {
    stopFreezerHum(id);
    const mounted = getVesselMountedOnFreezer(id);
    if (mounted) {
      mounted.mountedOnFreezerId = null;
      mounted.baseY = 0;
      mounted.group.position.y = 0;
    }
  }

  if (thermometerMountedContainerId === id) {
    thermometerMountedContainerId = null;
    isThermometerHeld = true;
  }
  if (thermometerTargetApparatus?.id === id) {
    thermometerTargetApparatus = null;
  }
  if (phMeterMountedContainerId === id) {
    phMeterMountedContainerId = null;
    isPhMeterHeld = true;
    syncOrbitInteractionLock();
  }
  if (phMeterTargetApparatus?.id === id) {
    phMeterTargetApparatus = null;
  }
  updatePhHud();
  if (pipetteMountedContainerId === id) {
    pipetteMountedContainerId = null;
    isPipetteHeld = true;
  }
  if (pipetteTargetApparatus?.id === id) {
    pipetteTargetApparatus = null;
  }
  // v2.14.6 — same syringe cleanup as removeToRecycleBin.
  if (gasSyringeMountedContainerId === id) {
    gasSyringeMountedContainerId = null;
    isGasSyringeHeld = true;
  }
  if (gasSyringeTargetApparatus?.id === id) {
    gasSyringeTargetApparatus = null;
  }

  // v2.22.0 — funnel seat cleanup: deleting the vessel unseats its
  // funnel to a bench rest (never deleted/stuck); deleting the funnel
  // leaves the vessel untouched.
  const seatedFunnel = getFunnelSeatedOn(id);
  if (seatedFunnel) unseatFunnelToBench(seatedFunnel, item.position.x, item.position.z);
  if (item.type === "funnel") { item.seatedOnVesselId = null; item.group.scale.setScalar(1); setFunnelStandVisible(item, true); }

  scene.remove(item.group);
  item.deleted = true;
  item.mountedOnBurnerId = null;
  item.mountedOnScaleId = null;
  item.mountedOnStirrerId = null;
  item.mountedOnFreezerId = null;
  item.baseY = 0;
  activeApparatusMap.delete(id);
  recycledApparatusMap.set(id, item);

  if (selectedApparatusId === id) {
    selectedApparatusId = null;
  }

  updateUI();
  autoFrameScene({ animate: !prefersReducedMotion });
  markShadowMapDirty();
  showToast(`${getApparatusDisplayName(item)} returned to storage dock`);
}

function restoreFromRecycleBin(id) {
  const item = recycledApparatusMap.get(id);
  if (!item) return;

  const allActive = getAllActiveApparatus();
  if (!checkClearance(item.position, item.radiusWorld, allActive)) {
    item.position = findOpenSpot(allActive, item.radiusWorld);
  }

  item.mountedOnBurnerId = null;
  item.mountedOnScaleId = null;
  item.mountedOnStirrerId = null;
  item.mountedOnFreezerId = null;
  item.seatedOnVesselId = null; // v2.22.0 restored funnel rests on bench
  if (item.type === "funnel") { item.group.scale.setScalar(1); setFunnelStandVisible(item, true); }
  item.baseY = 0;
  item.shattered = false;
  syncStirBarForVessel(item);
  item.thermalStressWarned = false;
  item.wasBurnerHeated = false;
  if (item.liquid) {
    const tLim = GLASS_THERMAL_LIMITS[item.type];
    const curT = item.liquid.temperatureC ?? BURNER_THERMAL_MODEL.ambientC;
    if (tLim && (curT >= tLim.warnC || curT <= tLim.minC)) {
      item.liquid.temperatureC = BURNER_THERMAL_MODEL.ambientC;
    }
  }
  if (item.gasState) {
    const tLim = GLASS_THERMAL_LIMITS[item.type];
    const curT = item.gasState.temperatureC ?? BURNER_THERMAL_MODEL.ambientC;
    if (tLim && (curT >= tLim.warnC || curT <= tLim.minC)) {
      item.gasState.temperatureC = BURNER_THERMAL_MODEL.ambientC;
    }
  }
  item.group.position.set(item.position.x, 0, item.position.z);
  item.deleted = false;
  recycledApparatusMap.delete(id);
  activeApparatusMap.set(id, item);
  scene.add(item.group);

  if (item.type === "gaschamber") {
    syncGasChamberVisuals(item, performance.now() / 1000);
  }
  syncVesselThermalBadge(item, true);
  selectApparatus(id, { focus: false, render: false });
  updateUI();
  autoFrameScene({ animate: !prefersReducedMotion });
  markShadowMapDirty();
}

function disposeItemCustomGpuResources(item) {
  if (!item?.group) return;
  item.group.userData?.burnerRefs?.oledTex?.dispose?.();
  const badgeRefs = item.group.userData?.thermalBadgeRefs;
  if (badgeRefs) {
    badgeRefs.tex?.dispose?.();
    badgeRefs.face?.geometry?.dispose?.();
    badgeRefs.face?.material?.dispose?.();
    badgeRefs.backing?.geometry?.dispose?.();
    badgeRefs.backing?.material?.dispose?.();
  }
  if (item.liquid?.material) item.liquid.material.dispose?.();
}

function permanentlyDelete(id) {
  const item = recycledApparatusMap.get(id);
  if (!item) return;

  disposeItemCustomGpuResources(item);
  item.group.traverse(child => {
    if (!child.isMesh) return;
    if (item.type === "burner" || item.type === "gaschamber") {
      child.geometry?.dispose?.();
      const mats = Array.isArray(child.material) ? child.material : [child.material];
      mats.forEach(m => m?.dispose?.());
    } else if (child.userData?.isHighlightRing && child.material) {
      child.material.dispose?.();
    } else if (child.name === "ApparatusLiquidGroup" || child.parent?.name === "ApparatusLiquidGroup") {
      child.geometry?.dispose?.();
    }
  });
  item.group.clear();
  recycledApparatusMap.delete(id);
  updateUI();
}

function emptyRecycleBin() {
  for (const id of [...recycledApparatusMap.keys()]) {
    permanentlyDelete(id);
  }
  updateUI();
}

function restoreApparatusHighlightRing(item) {
  if (!item?.group) return;
  const ring = item.group.children.find(c => c.userData.isHighlightRing);
  if (ring) {
    ring.visible = item.id === selectedApparatusId;
    ring.material.color.setHex(COLOR_MINT);
  }
}

// --- PIPETTE LIQUID TRANSFER MECHANICS (ASPIRATE & DISPENSE) ---
// v2.14.11 — the Dropper card pill must say whether the tool is IN HAND or
// PARKED: "ACTIVE" alone lies when the dropper sits mounted in a vessel or
// on the bench while the card still reads ACTIVE. NOTE: #dropper-card-status
// does not exist in the markup; the live pill on the card is #badge-dropper.
const PIPETTE_PARKED_TYPE_LABELS = { beaker: "BEAKER", flask: "FLASK", testtube: "TEST TUBE", roundflask: "ROUND FLASK", gaschamber: "CHAMBER" };
function syncPipetteCardStatus() {
  const badgeDropper = $("#badge-dropper");
  if (!badgeDropper) return;
  let label = "READY";
  if (isPipetteToolActive) {
    if (isPipetteHeld) {
      label = "ACTIVE · IN HAND";
    } else if (pipetteMountedContainerId) {
      const mounted = activeApparatusMap.get(pipetteMountedContainerId);
      const typeLabel = mounted ? (PIPETTE_PARKED_TYPE_LABELS[mounted.type] || "VESSEL") : "VESSEL";
      label = `ACTIVE · PARKED IN ${typeLabel}`;
    } else {
      label = "ACTIVE · ON BENCH";
    }
  }
  badgeDropper.textContent = label;
}

function syncPipetteChemistry() {
  pipetteChemComposition = normalizeChemComposition(pipetteChemComposition);
  pipetteLiquidChemId = pipetteVolumeMl > 0
    ? deriveChemId(pipetteChemComposition, pipetteVolumeMl)
    : selectedReagentChemId;
  pipetteLiquidPh = pipetteVolumeMl > 0
    ? computePhFromComposition(pipetteChemComposition, pipetteVolumeMl)
    : computePhFromComposition(stockChemComposition(selectedReagentChemId, 100), 100);
  const hint = $("#dropper-liquid-hint");
  if (hint) {
    const stock = REAGENT_STOCK[selectedReagentChemId] || REAGENT_STOCK.water;
    hint.textContent = pipetteVolumeMl > 0
      ? `Dropper holds ${formatVolume(pipetteVolumeMl, false)} · ${chemCompositionLabel(pipetteChemComposition, pipetteVolumeMl)} · pH ${pipetteLiquidPh.toFixed(2)}`
      : `Select a liquid to load the dropper from stock (${stock.label}). Pick still draws from a vessel.`;
  }
  return pipetteLiquidChemId;
}

function loadDropperFromStock(chemId, { announce = true } = {}) {
  const stock = REAGENT_STOCK[chemId] || REAGENT_STOCK.water;
  selectedReagentChemId = stock.chemId;
  const select = $("#dropper-liquid-select");
  if (select && select.value !== stock.chemId) select.value = stock.chemId;
  const doseMl = selectedTransferDoseMl === "all" ? 250 : Number(selectedTransferDoseMl) || 1;
  const loadMl = roundVolumeMl(Math.min(doseMl, pipetteMaxCapacityMl));
  const replacedMl = pipetteVolumeMl;
  pipetteVolumeMl = loadMl;
  pipetteChemComposition = stockChemComposition(stock.chemId, loadMl);
  pipetteLiquidColor.setHex(stock.colorHex);
  pipetteTemperatureC = BURNER_THERMAL_MODEL.ambientC;
  lastAspiratedFromId = null;
  if (!isPipetteToolActive) togglePipetteTool(true);
  syncPipetteChemistry();
  updatePipetteLiquidVisuals();
  updateApparatusActionDock(activeApparatusType);
  if (announce) {
    showToast(replacedMl > 0
      ? `Dropper loaded ${formatVolume(loadMl, false)} ${stock.label} from stock (previous ${formatVolume(replacedMl, false)} replaced)`
      : `Dropper loaded ${formatVolume(loadMl, false)} ${stock.label} from stock`);
  }
  return true;
}

function togglePipetteTool(forceState) {
  const previousActive = isPipetteToolActive;
  isPipetteToolActive = typeof forceState === "boolean" ? forceState : !isPipetteToolActive;

  if (isPipetteToolActive) {
    toolPlaced.dropper = true; savePlacedTools(); // v2.20.0
    if (isPlacementActive) togglePlacementMode(false);
    // v2.14.6 — one tool in hand: activating the dropper parks the syringe.
    if (isGasSyringeToolActive) toggleGasSyringeTool(false);
    // v2.14.8 — symmetric one-tool-in-hand: activating the dropper also
    // parks the thermometer, or it steals the scene click (thermometer first).
    if (isThermometerToolActive) toggleThermometerTool(false);
    if (isPhMeterToolActive) togglePhMeterTool(false);
    if (isSpatulaToolActive) toggleSpatulaTool(false); // v2.17.0
    if (isLitmusToolActive) toggleLitmusTool(false); // v2.21.0
    // v2.14.11 — a card click re-holds even a mounted tool: the card is the
    // recovery path; "click the 12 px stem in the scene" is not one. The
    // scene pickup stays as well.
    // v2.14.17 — pickup must also lift the model out of the neck: a card
    // click happens over the dock, so no scene pointermove fires to move it,
    // and the model would otherwise keep its parked pose (tip in the neck)
    // while the pill says IN HAND. Lift straight up from the parked spot
    // until the tip clears the vessel rim; the next scene pointermove takes
    // over with the normal held-follow positioning.
    const mountedBeforePickup = pipetteMountedContainerId
      ? activeApparatusMap.get(pipetteMountedContainerId)
      : null;
    isPipetteHeld = true;
    pipetteMountedContainerId = null;
    if (mountedBeforePickup && pipette3DGroup) {
      const hW = mountedBeforePickup.preset.heightMm * SCALE_FACTOR;
      const tipLength = 0.38 * (pipette3DGroup.scale.y || 0.6);
      const rimClearY = getVesselBaseY(mountedBeforePickup) + hW + tipLength + 0.05;
      if (pipette3DGroup.position.y < rimClearY) pipette3DGroup.position.y = rimClearY;
    }
    syncOrbitInteractionLock();
    // v2.12 — first-use hint (floating bar removed; dose + buttons live in the dock)
    if (!previousActive && !pipetteFirstUseToastShown) {
      pipetteFirstUseToastShown = true;
      showToast("Dropper: Left-click vessel = Pick · Right-click = Drop · P/D keys · Click bench to place it — it stays there", 4600);
    }
  } else {
    // v2.20.0 — park resting (bench or still in vessel), never despawn.
    restoreApparatusHighlightRing(pipetteTargetApparatus);
    pipetteTargetApparatus = null;
    parkToolResting("dropper");
    syncOrbitInteractionLock();
  }

  const btn = $("#pipette-tool-toggle");
  const btnPill = $("#pipette-btn-state");
  const sceneElem = $("#scene");

  btn?.classList.toggle("is-active", isPipetteToolActive);
  btn?.setAttribute("aria-pressed", String(isPipetteToolActive));
  if (btnPill) btnPill.textContent = isPipetteToolActive ? "ACTIVE" : "USE";

  // v2.14.11 — the card pill says IN HAND vs PARKED (see syncPipetteCardStatus).
  syncPipetteCardStatus();

  const addDropper = $("#add-dropper");
  const dropperState = $("#place-dropper-state");
  if (addDropper) {
    addDropper.setAttribute("aria-pressed", String(isPipetteToolActive));
    addDropper.classList.toggle("is-active", isPipetteToolActive);
  }
  if (dropperState) {
    dropperState.textContent = isPipetteToolActive ? "ACTIVE" : "READY";
  }

  sceneElem?.classList.toggle("is-pipette", isPipetteToolActive);

  if (pipette3DGroup) {
    pipette3DGroup.visible = toolPlaced.dropper; // v2.20.0
  }
  const primaryLabel = $("#primary-btn-label");
  if (primaryLabel && activeApparatusType === "dropper") {
    primaryLabel.textContent = isPipetteToolActive ? "Dropper Active in Lab" : "Use Dropper Tool";
  }
  updatePipetteLiquidVisuals();
}

// Liquid Aspiration (Drawing exact requested mL from Beaker/Flask)
function aspirateLiquidFromContainer(item, requestedAmount = null) {
  // v2.14.13 — no silent returns on the Pick path: say why it cannot pick.
  if (!item || !item.liquid || item.type === "burner") {
    showToast("Cannot pick from that vessel");
    console.warn("[lab-pick] blocked: no liquid vessel", { itemId: item ? item.id : null });
    return false;
  }
  if (item.liquid.volumeMl <= 0) {
    showToast(`${getApparatusDisplayName(item)} (${item.id}) is empty (0 mL)`);
    return false;
  }
  // v2.16.0 — a dropper cannot pick a frozen solid.
  if (isLiquidFrozen(item)) {
    showToast(`❄ ${getApparatusDisplayName(item)} (${item.id}) is FROZEN solid — melt it first (warm bench or burner), then pick.`, 4200);
    return false;
  }
  const maxAllowed = roundVolumeMl(pipetteMaxCapacityMl - pipetteVolumeMl);
  if (maxAllowed <= 0) {
    showToast(`Dropper full (${formatVolume(pipetteVolumeMl, false)}) — Right-click destination vessel to Drop`);
    return false;
  }

  const targetAmount = requestedAmount != null
    ? requestedAmount
    : getActiveTransferAmount(item.liquid.volumeMl, true);

  const drawAmount = roundVolumeMl(Math.min(targetAmount, item.liquid.volumeMl, maxAllowed));
  // v2.14.13 — no silent returns on the Pick path: show the numbers.
  if (drawAmount <= 0) {
    showToast(`Cannot pick: dose ${formatVolume(targetAmount, false)} · in vessel ${formatVolume(item.liquid.volumeMl, false)} · space ${formatVolume(maxAllowed, false)}`);
    console.warn("[lab-pick] blocked: drawAmount <= 0", { targetId: item.id, targetAmount, volumeMl: item.liquid.volumeMl, maxAllowed });
    return false;
  }

  const sourceTemp = item.liquid.temperatureC ?? BURNER_THERMAL_MODEL.ambientC;
  ensureLiquidChemistry(item);
  const sourceTotalMl = item.liquid.volumeMl;
  const sourceLayerMl = item.liquid.layers?.volumeMl ?? 0;
  const sourceMainMl = Math.max(0, sourceTotalMl - sourceLayerMl);
  let pickedComposition = emptyChemComposition();

  // v2.14.7 — the dropper dips from the TOP: it takes the top layer first,
  // then the main body. The picked colour is the weighted mix of both parts.
  let remainingToDraw = drawAmount;
  let pickR = 0, pickG = 0, pickB = 0;
  if (item.liquid.layers && (item.liquid.layers.volumeMl ?? 0) > 0) {
    const fromLayer = Math.min(remainingToDraw, item.liquid.layers.volumeMl);
    pickedComposition = addChemComposition(
      pickedComposition,
      takeChemComposition(item.liquid.layers.chemComposition, sourceLayerMl > 0 ? fromLayer / sourceLayerMl : 0)
    );
    pickR += item.liquid.layers.color.r * fromLayer;
    pickG += item.liquid.layers.color.g * fromLayer;
    pickB += item.liquid.layers.color.b * fromLayer;
    const newLayerVol = item.liquid.layers.volumeMl - fromLayer;
    if (newLayerVol <= 0.005) {
      item.liquid.chemComposition = addChemComposition(item.liquid.chemComposition, item.liquid.layers.chemComposition);
      item.liquid.layers = null;
      item.liquid.mixedness = 1;
    } else {
      // v2.14.7 — store unrounded (see mergeLiquidLayer): rounding the
      // stored layer volume could re-create the same value forever.
      item.liquid.layers.volumeMl = Math.max(0, newLayerVol);
    }
    remainingToDraw -= fromLayer;
  }
  if (remainingToDraw > 0) {
    pickedComposition = addChemComposition(
      pickedComposition,
      takeChemComposition(item.liquid.chemComposition, sourceMainMl > 0 ? remainingToDraw / sourceMainMl : 0)
    );
    pickR += item.liquid.color.r * remainingToDraw;
    pickG += item.liquid.color.g * remainingToDraw;
    pickB += item.liquid.color.b * remainingToDraw;
  }
  const pickedColor = new THREE.Color(pickR / drawAmount, pickG / drawAmount, pickB / drawAmount);

  // Color & thermal blending if pipette already had liquid
  if (pipetteVolumeMl === 0) {
    pipetteLiquidColor.copy(pickedColor);
    pipetteTemperatureC = sourceTemp;
    pipetteChemComposition = cloneChemComposition(pickedComposition);
  } else {
    pipetteChemComposition = addChemComposition(pipetteChemComposition, pickedComposition);
    const totalV = pipetteVolumeMl + drawAmount;
    const r = (pipetteLiquidColor.r * pipetteVolumeMl + pickedColor.r * drawAmount) / totalV;
    const g = (pipetteLiquidColor.g * pipetteVolumeMl + pickedColor.g * drawAmount) / totalV;
    const b = (pipetteLiquidColor.b * pipetteVolumeMl + pickedColor.b * drawAmount) / totalV;
    pipetteLiquidColor.setRGB(r, g, b);
    pipetteTemperatureC = (pipetteTemperatureC * pipetteVolumeMl + sourceTemp * drawAmount) / totalV;
  }

  pipetteVolumeMl = roundVolumeMl(Math.min(pipetteMaxCapacityMl, pipetteVolumeMl + drawAmount));
  item.liquid.volumeMl = roundVolumeMl(Math.max(0, item.liquid.volumeMl - drawAmount));
  if (item.liquid.layers) {
    if (item.liquid.volumeMl <= 0) {
      item.liquid.layers = null;
      item.liquid.mixedness = 1;
    } else {
      item.liquid.mixedness = Math.max(0, Math.min(1, 1 - item.liquid.layers.volumeMl / item.liquid.volumeMl));
    }
  }

  syncLiquidChemistry(item);
  syncPipetteChemistry();
  updateApparatusLiquid(item);
  syncVesselThermalBadge(item);
  updatePipetteLiquidVisuals();
  updateUI();
  updatePhHud();

  if (drawAmount < targetAmount && selectedTransferDoseMl !== "all") {
    showToast(`Picked ${formatVolume(drawAmount, false)} from ${item.id} (only ${formatVolume(drawAmount, false)} available)`);
  } else {
    showToast(`Picked exact ${formatVolume(drawAmount, false)} from ${getApparatusDisplayName(item)} (${item.id})`);
  }

  // Realistic silicone squeeze bounce on pipette bulb
  if (pipetteBulbMesh) {
    pipetteBulbMesh.scale.set(0.84, 1.06, 0.84);
    setTimeout(() => { if (pipetteBulbMesh) pipetteBulbMesh.scale.set(1, 1, 1); }, 140);
  }
  return true;
}

// Liquid Dispense (Dropping exact mL into target Beaker/Conical Flask/etc.)
function dispenseLiquidIntoContainer(item, requestedAmount = null) {
  if (!item || !item.liquid || item.type === "burner") return false;
  if (pipetteVolumeMl <= 0) {
    showToast("Dropper is empty (0 mL) — Left-click source vessel to Pick");
    return false;
  }
  const pendingMl = item.liquid.pendingIncomingMl || 0;
  const spaceLeft = roundVolumeMl(item.capacityMl - ((item.liquid.volumeMl ?? 0) + pendingMl));
  if (spaceLeft <= 0) {
    showToast(`${getApparatusDisplayName(item)} (${item.id}) is full (${formatVolume(item.capacityMl, false)})`);
    return false;
  }

  const targetAmount = requestedAmount != null
    ? requestedAmount
    : getActiveTransferAmount(spaceLeft, false);

  const dropAmount = roundVolumeMl(Math.min(targetAmount, pipetteVolumeMl, spaceLeft));
  if (dropAmount <= 0) return false;

  const dropletColor = pipetteLiquidColor.clone();
  const dropletTempC = pipetteTemperatureC;
  ensureLiquidChemistry(item);
  const pipetteVolumeBeforeMl = pipetteVolumeMl;

  // v2.14.9 — the transfer applies SYNCHRONOUSLY here. The old code only
  // moved the liquid inside the droplet's onHit, so a paused Time Machine
  // (timeScale 0) left the droplet hanging mid-air forever and the liquid
  // was lost in neither vessel. The droplet is now a visual only.
  // (pendingIncomingMl is no longer used: the volume is already in the
  // vessel, so reserving it again would double-count the space.)
  const oldV = item.liquid.volumeMl;
  const newV = roundVolumeMl(Math.min(item.capacityMl, oldV + dropAmount));
  const actualAdded = roundVolumeMl(Math.max(0, newV - oldV));

  const dropletComposition = actualAdded > 0
    ? takeChemComposition(pipetteChemComposition, pipetteVolumeBeforeMl > 0 ? actualAdded / pipetteVolumeBeforeMl : 0)
    : emptyChemComposition();
  if (oldV === 0) {
    // v2.15.11 — thermal shock applies to empty glass too (most vulnerable)
    const tLimShockEmpty = GLASS_THERMAL_LIMITS[item.type];
    const glassT = item.liquid.temperatureC ?? BURNER_THERMAL_MODEL.ambientC;
    if (tLimShockEmpty && Math.abs(dropletTempC - glassT) > tLimShockEmpty.shockDeltaC) {
      setTimeout(() => shatterVessel(item, "shock", Math.abs(dropletTempC - glassT)), 350);
    }
    item.liquid.color.copy(dropletColor);
    item.liquid.temperatureC = dropletTempC;
    if (item.liquid.layers) {
      item.liquid.chemComposition = addChemComposition(item.liquid.chemComposition, item.liquid.layers.chemComposition);
    }
    item.liquid.chemComposition = addChemComposition(item.liquid.chemComposition, dropletComposition);
    item.liquid.layers = null;
    item.liquid.mixedness = 1;
  } else if (actualAdded > 0) {
    // v2.14.7 — temperature still blends instantly (one temperatureC),
    // but COLOUR does not: the incoming liquid sits as a visible top
    // layer until it is shaken, stirred, or boiled into the main body.
    const oldT = item.liquid.temperatureC ?? BURNER_THERMAL_MODEL.ambientC;
    item.liquid.temperatureC = (oldT * oldV + dropletTempC * actualAdded) / newV;
    item.liquid.volumeMl = newV;
    pushLiquidLayer(item, dropletColor, actualAdded, dropletComposition);

    // ── Thermal Shock Check: sudden ΔT > shockDeltaC shatters vessel ──
    const tLimShock = GLASS_THERMAL_LIMITS[item.type];
    if (tLimShock && Math.abs(dropletTempC - oldT) > tLimShock.shockDeltaC) {
      setTimeout(() => shatterVessel(item, "shock", Math.abs(dropletTempC - oldT)), 350); // slight delay for droplet animation
    }
  }

  item.liquid.volumeMl = newV;
  if (Math.abs((item.liquid.temperatureC ?? 21.5) - BURNER_THERMAL_MODEL.ambientC) > 0.05) item.wasBurnerHeated = true; // v2.15.11 drift back to ambient
  syncLiquidChemistry(item);
  updateApparatusLiquid(item);
  syncVesselThermalBadge(item);
  updatePhHud();

  const baseY = getVesselBaseY(item);
  const hW = item.preset.heightMm * SCALE_FACTOR;
  const projectedFill = Math.min(1, item.liquid.volumeMl / item.capacityMl);
  const targetSurfaceY = baseY + (hW * 0.08) + (projectedFill * hW * 0.68);
  // v2.14.15 — the droplet leaves the dropper TIP, not thin air above the
  // destination. The glass tip sits 0.38 × scale below the group origin
  // (see initPipette3DModel: the lathe tip is at local y = -0.38). The
  // droplet only falls straight down, so the tip spawn is used ONLY when
  // the tip is over the target vessel — otherwise the droplet would fall
  // into the source vessel while the transfer goes to the target, a NEW
  // visual/transfer mismatch. When the tip is not over the target (or the
  // dropper has no 3D position), the above-target spawn is kept.
  let tipPos = new THREE.Vector3(item.position.x, baseY + hW * 0.72, item.position.z);
  if (pipette3DGroup && pipette3DGroup.visible) {
    const tipScale = pipette3DGroup.scale.y || 0.6;
    const tipWorld = pipette3DGroup.position.clone();
    tipWorld.y -= 0.38 * tipScale;
    const overTarget = Math.hypot(tipWorld.x - item.position.x, tipWorld.z - item.position.z)
      <= getApparatusWorldRadius(item.preset);
    if (overTarget) {
      tipPos = tipWorld;
      // Never spawn at/below the surface: the droplet would pop with no fall.
      if (tipPos.y <= targetSurfaceY) tipPos.y = targetSurfaceY + 0.05;
    }
  }

  // Falling droplet is a visual only — the liquid is already in the vessel.
  spawnDroplet(tipPos, targetSurfaceY, dropletColor.getHex(), () => {
    if (item.deleted) return;
    updateApparatusLiquid(item);
    syncVesselThermalBadge(item);
    updateUI();
  }, actualAdded);

  pipetteVolumeMl = roundVolumeMl(Math.max(0, pipetteVolumeMl - dropAmount));
  if (pipetteVolumeMl === 0) {
    pipetteChemComposition = emptyChemComposition();
    pipetteTemperatureC = BURNER_THERMAL_MODEL.ambientC;
  }
  syncPipetteChemistry();
  updatePipetteLiquidVisuals();

  if (dropAmount < targetAmount && dropAmount === spaceLeft) {
    showToast(`Dropped ${formatVolume(dropAmount, false)} → ${item.id} (Reached ${formatVolume(item.capacityMl, false)} cap)`);
  } else {
    showToast(`Dropped exact ${formatVolume(dropAmount, false)} → ${getApparatusDisplayName(item)} (${item.id})`);
  }

  if (pipetteBulbMesh) {
    pipetteBulbMesh.scale.set(0.82, 1.08, 0.82);
    setTimeout(() => { if (pipetteBulbMesh) pipetteBulbMesh.scale.set(1, 1, 1); }, 140);
  }

  // v2.14.10 — the vessel just filled becomes the shake target: the drop
  // flow leads naturally into shake (no camera steal).
  selectApparatus(item.id, { focus: false });
  return true;
}

// Direct Pick & Drop Action Handlers (targets liquid-capable Beakers/Flasks only)
function executeDirectPick() {
  // v2.15.11 — a parked dropper must not transfer to vessel B while
  // visibly resting in vessel A (same rule right-click already used).
  if (pipetteMountedContainerId) {
    showToast(`Dropper is parked in ${pipetteMountedContainerId} — click it to pick it up first`);
    return;
  }
  const vessels = getAllActiveApparatus().filter(it => !it.deleted && it.liquid);
  if (!vessels.length) {
    showToast("Add a Beaker or Conical Flask first");
    console.warn("[lab-pick] blocked: no liquid vessels on bench");
    return;
  }
  const hovered = pipetteTargetApparatus?.liquid && !pipetteTargetApparatus.deleted ? pipetteTargetApparatus : null;
  const selectedId = activeApparatusMap.get(selectedApparatusId)?.liquid
    ? selectedApparatusId
    : lastSelectedApparatusId; // v2.15 — tool selection (dropper/pH) aims at last vessel
  const selected = (selectedId && activeApparatusMap.get(selectedId)?.liquid)
    ? activeApparatusMap.get(selectedId)
    : null;
  // v2.14.12 — selected-first, mirroring Drop (v2.14.9): the hovered vessel
  // is stale after a mount/drop, so it must never beat an explicit selection.
  const target = selected || hovered || vessels.find(v => v.liquid.volumeMl > 0) || vessels[0];

  // v2.14.13 — instrument the Pick path so a silent Pick can never happen
  // again without a console trace (settles the v2.14.12 dock-Pick paradox).
  console.info("[lab-pick]", {
    targetId: target ? target.id : null,
    targetType: target ? target.type : null,
    targetVolumeMl: target && target.liquid ? target.liquid.volumeMl : null,
    dose: selectedTransferDoseMl,
    pipetteVolumeMl,
    pipetteMaxCapacityMl,
    isPipetteHeld,
    mounted: pipetteMountedContainerId || null,
  });

  if (!isPipetteToolActive) togglePipetteTool(true);
  if (aspirateLiquidFromContainer(target)) {
    lastAspiratedFromId = target.id;
    // v2.14.15 — a pick IS a selection of the source vessel: re-aim the
    // selection at it, so select-on-drop (v2.14.10) cannot hijack the next
    // drop, and Delete / R / S / shake reselects read the right vessel.
    selectApparatus(target.id, { focus: false });
  } else {
    console.warn("[lab-pick] blocked: aspirate returned false", { targetId: target.id });
  }
}

function executeDirectDrop() {
  // v2.15.11 — a parked dropper must not transfer to vessel B while
  // visibly resting in vessel A (same rule right-click already used).
  if (pipetteMountedContainerId) {
    showToast(`Dropper is parked in ${pipetteMountedContainerId} — click it to pick it up first`);
    return;
  }
  const vessels = getAllActiveApparatus().filter(it => !it.deleted && it.liquid);
  if (!vessels.length) {
    showToast("Add a destination Beaker or Conical Flask first");
    return;
  }
  const hovered = pipetteTargetApparatus?.liquid && !pipetteTargetApparatus.deleted ? pipetteTargetApparatus : null;
  const selectedId = activeApparatusMap.get(selectedApparatusId)?.liquid
    ? selectedApparatusId
    : lastSelectedApparatusId; // v2.15 — tool selection (dropper/pH) aims at last vessel
  const selected = (selectedId && activeApparatusMap.get(selectedId)?.liquid)
    ? activeApparatusMap.get(selectedId)
    : null;
  // v2.14.15 — selected/hovered are user intent and are never stale: the
  // hover refreshes on every pointermove while the dropper is held, and a
  // selection is explicit. An aimed drop goes to the aimed vessel even
  // when it is the source vessel (pick it up, put it back). The
  // anti-source exclusion survives ONLY in the no-aim fallback below, so
  // a no-aim Drop still prefers a different vessel. This reverses the
  // v2.14.9 regression test #129 for the AIMED case (see build notes).
  let target = null;
  if (selected) {
    target = selected;
  } else if (hovered) {
    target = hovered;
  } else {
    target = vessels.find(v => v.id !== lastAspiratedFromId && (v.capacityMl - (v.liquid.volumeMl + (v.liquid.pendingIncomingMl || 0))) > 0)
      || vessels.find(v => v.id !== lastAspiratedFromId)
      || selected
      || vessels[0];
  }

  // v2.14.13 — entry log only (Drop already toasts); for correlation with [lab-pick].
  console.info("[lab-drop]", {
    targetId: target ? target.id : null,
    targetType: target ? target.type : null,
    dose: selectedTransferDoseMl,
    pipetteVolumeMl,
    isPipetteHeld,
    mounted: pipetteMountedContainerId || null,
  });

  if (!isPipetteToolActive) togglePipetteTool(true);
  dispenseLiquidIntoContainer(target);
  if (pipetteVolumeMl === 0) {
    lastAspiratedFromId = null;
  }
}

// --- 3D LABORATORY IMMERSION THERMOMETER MODEL & THERMAL ENGINE ---
function initThermometer3DModel() {
  thermometer3DGroup = new THREE.Group();
  thermometer3DGroup.name = "LaboratoryImmersionThermometer";
  thermometer3DGroup.userData.beakerId = "thermometer";

  const stemLength = 2.4;
  const stemRadius = 0.082; // Thickened borosilicate / armored sheath for crystal clear reading
  const bulbHeight = THERMO_BULB_HEIGHT;
  const fullColH = THERMO_COL_HEIGHT;

  // 1. Machined Metallic / Ceramic Sensor Probe Tip (Supports SS316L, Inconel, Alumina, W-Re & Planck Incandescent Glow!)
  const spec = MODULE_SPECS[currentSensorModule] || MODULE_SPECS.mod_b;
  const tipPoints = [
    new THREE.Vector2(0, -0.14),
    new THREE.Vector2(stemRadius * 0.42, -0.115),
    new THREE.Vector2(stemRadius * 0.78, -0.06),
    new THREE.Vector2(stemRadius * 1.12, 0.01),
    new THREE.Vector2(stemRadius * 1.12, 0.08),
    new THREE.Vector2(stemRadius * 0.96, 0.11),
    new THREE.Vector2(0, 0.11)
  ];
  const tipGeo = new THREE.LatheGeometry(tipPoints, 48);
  tipGeo.computeVertexNormals();
  const tipMat = new THREE.MeshStandardMaterial({
    color: spec.colorHex,
    metalness: spec.metalness,
    roughness: spec.roughness,
    emissive: new THREE.Color(0x000000),
    emissiveIntensity: 0
  });
  thermometerTipMesh = new THREE.Mesh(tipGeo, tipMat);
  thermometerTipMesh.position.y = 0;
  thermometerTipMesh.castShadow = true;
  thermometerTipMesh.userData.beakerId = "thermometer";
  thermometer3DGroup.add(thermometerTipMesh);

  // 2. Borosilicate Glass / Armored Sensor Stem
  const glassGeo = new THREE.CylinderGeometry(stemRadius, stemRadius, stemLength, 48);
  const { glassMat } = createBorosilicateGlassMaterials(stemRadius * 1.4);
  const solidStemMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    metalness: 0.05,
    roughness: 0.55
  });
  thermometerStemMesh = new THREE.Mesh(glassGeo, glassMat);
  thermometerStemMesh.userData.glassMat = glassMat;
  thermometerStemMesh.userData.solidMat = solidStemMat;
  thermometerStemMesh.position.y = (stemLength / 2) + 0.08;
  thermometerStemMesh.castShadow = true;
  thermometerStemMesh.userData.beakerId = "thermometer";
  thermometer3DGroup.add(thermometerStemMesh);

  // 3. Red Spirit Reservoir Bulb Encased Above Tip
  const bulbRadius = stemRadius * 1.24;
  const bulbGeo = new THREE.CylinderGeometry(bulbRadius, bulbRadius * 0.92, bulbHeight, 32);
  const bulbSphereGeo = new THREE.SphereGeometry(bulbRadius * 0.92, 32, 16, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2);
  const redSpiritMat = new THREE.MeshPhysicalMaterial({
    color: 0xef4444,
    transmission: 0,
    roughness: 0.06,
    metalness: 0.05,
    ior: 1.36, // Ethyl Alcohol / Red Spirit (Single-pass glossy render)
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    transparent: true,
    opacity: 0.96,
    depthWrite: true
  });

  thermometerBulbMesh = new THREE.Mesh(bulbGeo, redSpiritMat);
  thermometerBulbMesh.position.y = 0.08 + bulbHeight / 2;
  thermometerBulbMesh.userData.beakerId = "thermometer";
  thermometer3DGroup.add(thermometerBulbMesh);

  const bulbSphere = new THREE.Mesh(bulbSphereGeo, redSpiritMat);
  bulbSphere.position.y = 0.08;
  bulbSphere.userData.beakerId = "thermometer";
  thermometer3DGroup.add(bulbSphere);

  // 4. Central Capillary Tube with Dynamic Expanding Red Liquid Column
  const capillaryRadius = stemRadius * 0.42;
  const colGeo = new THREE.CylinderGeometry(capillaryRadius, capillaryRadius, fullColH, 24);
  thermometerLiquidColumn = new THREE.Mesh(colGeo, redSpiritMat);
  thermometerLiquidColumn.position.y = 0.08 + bulbHeight + (fullColH / 2);
  thermometerLiquidColumn.scale.set(1, 0.26, 1); // Default ~21.5°C SATP
  thermometerLiquidColumn.userData.beakerId = "thermometer";
  thermometer3DGroup.add(thermometerLiquidColumn);

  // 5. Dual Graduation Sleeve with Printed °C & °F Scales
  const gradTexture = createThermometerGraduationTexture(renderer);
  const sleeveGeo = new THREE.CylinderGeometry(stemRadius * 1.03, stemRadius * 1.03, fullColH, 32, 1, true, -Math.PI * 0.52, Math.PI * 1.04);
  const sleeveMat = new THREE.MeshBasicMaterial({
    map: gradTexture,
    color: 0xffffff,
    transparent: true,
    alphaTest: 0.02,
    depthWrite: false,
    depthTest: true,
    side: THREE.DoubleSide
  });
  thermometerGraduationMesh = new THREE.Mesh(sleeveGeo, sleeveMat);
  thermometerGraduationMesh.position.y = 0.08 + bulbHeight + (fullColH / 2);
  thermometerGraduationMesh.userData.beakerId = "thermometer";
  thermometer3DGroup.add(thermometerGraduationMesh);

  // 6. Anodized Carbon + Solar-Gold Telemetry Compression Head & Anti-Roll Hex Flange
  const headMat = new THREE.MeshStandardMaterial({
    color: 0x14151b,
    metalness: 0.85,
    roughness: 0.25
  });
  const goldAccentMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    metalness: 0.92,
    roughness: 0.20
  });

  // Hexagonal anti-roll flange (looks industrial & stabilizes probe on bench!)
  const hexFlangeGeo = new THREE.CylinderGeometry(stemRadius * 1.62, stemRadius * 1.62, 0.075, 6);
  const hexFlange = new THREE.Mesh(hexFlangeGeo, headMat);
  hexFlange.position.y = stemLength + 0.02;
  hexFlange.castShadow = true;
  hexFlange.userData.beakerId = "thermometer";
  thermometer3DGroup.add(hexFlange);

  // Solar-gold precision knurled collar ring
  const goldCollarGeo = new THREE.CylinderGeometry(stemRadius * 1.38, stemRadius * 1.38, 0.055, 32);
  const goldCollar = new THREE.Mesh(goldCollarGeo, goldAccentMat);
  goldCollar.position.y = stemLength + 0.085;
  goldCollar.userData.beakerId = "thermometer";
  thermometer3DGroup.add(goldCollar);

  // Top telemetry sensor housing cap + micro-LED dome
  const topCapGeo = new THREE.CylinderGeometry(stemRadius * 1.15, stemRadius * 1.32, 0.14, 32);
  const topCap = new THREE.Mesh(topCapGeo, headMat);
  topCap.position.y = stemLength + 0.18;
  topCap.castShadow = true;
  topCap.userData.beakerId = "thermometer";
  thermometer3DGroup.add(topCap);

  const ledGeo = new THREE.TorusGeometry(stemRadius * 0.92, 0.012, 12, 32);
  ledGeo.rotateX(Math.PI / 2);
  const ledMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });
  const ledRing = new THREE.Mesh(ledGeo, ledMat);
  ledRing.position.y = stemLength + 0.252;
  ledRing.userData.beakerId = "thermometer";
  thermometer3DGroup.add(ledRing);

  // Live 3D Sliding Meniscus Scale Pointer Collar (tracks exact level along stem!)
  const pointerCollarGeo = new THREE.TorusGeometry(stemRadius * 1.24, stemRadius * 0.16, 12, 36);
  pointerCollarGeo.rotateX(Math.PI / 2);
  const pointerCollarMat = new THREE.MeshBasicMaterial({ color: 0x4ade80, toneMapped: false });
  thermometerPointerCollar = new THREE.Mesh(pointerCollarGeo, pointerCollarMat);
  thermometerPointerCollar.position.y = 0.08 + bulbHeight + (fullColH * 0.26);
  thermometerPointerCollar.userData.beakerId = "thermometer";
  thermometer3DGroup.add(thermometerPointerCollar);



  // 7. Selection Highlight Ring
  const ringGeo = new THREE.RingGeometry(stemRadius * 1.5, stemRadius * 1.9, 32);
  ringGeo.rotateX(-Math.PI / 2);
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xf43f5e,
    transparent: true,
    opacity: 0.85,
    side: THREE.DoubleSide,
    depthWrite: false
  });
  const thermoRing = new THREE.Mesh(ringGeo, ringMat);
  thermoRing.position.y = -0.12;
  thermoRing.visible = false;
  thermoRing.userData.beakerId = "thermometer";
  thermoRing.userData.isHighlightRing = true;
  thermometer3DGroup.add(thermoRing);

  // 8. Ground circular projection reticle (Goal Daira) when picked up/held!
  const reticleGeo = new THREE.RingGeometry(0.24, 0.34, 48);
  reticleGeo.rotateX(-Math.PI / 2);
  const reticleMat = new THREE.MeshBasicMaterial({
    color: 0xf43f5e,
    transparent: true,
    opacity: 0.85,
    side: THREE.DoubleSide,
    depthWrite: false
  });
  thermometerGroundReticle = new THREE.Mesh(reticleGeo, reticleMat);
  thermometerGroundReticle.position.y = 0.006;
  thermometerGroundReticle.visible = false;
  scene.add(thermometerGroundReticle);

  thermometer3DGroup.visible = false;
  scene.add(thermometer3DGroup);
}

// ── v2.17.0 SPATULA & SOLID HANDLING ────────────────────────────────────
// Real lab workflow: choose a stock solid, set exact grams, Pick scoops
// it onto the spatula, Drop pours it into a vessel (or onto the balance
// pan). Weigh like a chemist: tare the balance with the empty vessel,
// add solid, read exact grams (and kg). Solid in liquid dissolves over
// lab time — stirring/shaking/heating faster, cold slower — up to the
// honest solubility limit; excess stays as a labelled solid pile.
// Undissolved solid can be scooped back out vessel-to-vessel.

function formatGrams(g) {
  const v = Math.max(0, Number(g) || 0);
  return v >= 1000 ? `${(v / 1000).toFixed(3)} kg` : `${v.toFixed(2)} g`;
}
function formatKg(g) {
  return `${((Number(g) || 0) / 1000).toFixed(4)} kg`;
}
function ensureSolidPiles(item) {
  if (!item) return {};
  if (!item.solidPiles) item.solidPiles = {};
  if (item.solidForms) delete item.solidForms; // v2.19.0 old-save sanitize
  for (const id of Object.keys(item.solidPiles)) {
    if (!SOLID_STOCK[id]) {
      const g = Math.max(0, Number(item.solidPiles[id]) || 0);
      delete item.solidPiles[id];
      const mapped = { iceblock: "ice", sugarcube: "sugar", sodium: "naoh" }[id];
      if (mapped && g > 0.005) item.solidPiles[mapped] = (item.solidPiles[mapped] || 0) + g;
    }
  }
  return item.solidPiles;
}
function solidPileTotalG(item) {
  if (!item?.solidPiles) return 0;
  let total = 0;
  for (const g of Object.values(item.solidPiles)) total += Math.max(0, Number(g) || 0);
  return total;
}
function dominantSolidId(item) {
  const piles = item?.solidPiles || {};
  let best = null;
  for (const [id, g] of Object.entries(piles)) {
    if (g > 0.001 && (!best || g > piles[best])) best = id;
  }
  return best;
}
function solidPileLabel(item) {
  const piles = item?.solidPiles || {};
  const parts = Object.entries(piles)
    .filter(([, g]) => g > 0.005)
    .sort((a, b) => b[1] - a[1])
    .map(([id, g]) => `${SOLID_STOCK[id]?.formula || id} ${formatGrams(g)}`);
  return parts.join(" + ");
}

// v2.19.0 — old-save sanitize: v2.18 saves may carry removed solids
// (iceblock / sugarcube / sodium), powder/block forms, or pan form.
// Map them to the nearest stock solid, drop unknown ids, never crash.
const LEGACY_SOLID_MAP = { iceblock: "ice", sugarcube: "sugar", sodium: "naoh" };
function sanitizePanSolid(scaleItem) {
  const pan = scaleItem?.scaleState?.panSolid;
  if (!pan) return null;
  if (pan.form) delete pan.form;
  if (!SOLID_STOCK[pan.solidId]) {
    const mapped = LEGACY_SOLID_MAP[pan.solidId];
    if (mapped && pan.grams > 0.005) pan.solidId = mapped;
    else { scaleItem.scaleState.panSolid = null; return null; }
  }
  return pan;
}

function setSpatulaDose(grams, announce = false) {
  const v = Math.max(0.1, Math.min(100, Number(grams) || 5));
  spatulaDoseG = Math.round(v * 100) / 100;
  syncSpatulaPanel();
  if (announce) {
    const solid = SOLID_STOCK[selectedSolidId];
    showToast(`Spatula dose ${formatGrams(spatulaDoseG)} (${formatKg(spatulaDoseG)}) of ${solid.formula} = ${(spatulaDoseG / solid.molarMassG).toFixed(4)} mol`);
  }
}

function syncSpatulaPanel() {
  const solid = SOLID_STOCK[selectedSolidId] || SOLID_STOCK.nacl;
  const doseText = formatGrams(spatulaDoseG);
  const badge = $("#spatula-dock-badge");
  if (badge) badge.textContent = `${doseText} Dose`;
  const doseVal = $("#spatula-dose-val");
  if (doseVal) doseVal.textContent = `${doseText} = ${formatKg(spatulaDoseG)} · ${(spatulaDoseG / solid.molarMassG).toFixed(4)} mol`;
  const slider = $("#spatula-dose-slider");
  if (slider && Number(slider.value) !== spatulaDoseG) slider.value = String(spatulaDoseG);
  const input = $("#spatula-dose-input");
  if (input && document.activeElement !== input) input.value = String(spatulaDoseG);
  const pickVal = $("#spatula-pick-val");
  if (pickVal) pickVal.textContent = doseText;
  const dropVal = $("#spatula-drop-val");
  if (dropVal) dropVal.textContent = doseText;
  const hint = $("#spatula-solid-hint");
  if (hint) hint.textContent = `${solid.label} ${solid.formula} · M = ${solid.molarMassG.toFixed(2)} g/mol · ${solid.note}`;
  const loaded = spatulaLoad.grams > 0.001 && spatulaLoad.solidId;
  const loadLine = $("#spatula-load-line");
  if (loadLine) {
    loadLine.classList.toggle("is-loaded", !!loaded);
    if (loaded) {
      const ls = SOLID_STOCK[spatulaLoad.solidId];
      loadLine.textContent = `On spatula: ${formatGrams(spatulaLoad.grams)} ${ls.formula} — now DROP (D) into a vessel or onto the balance pan.`;
    } else {
      loadLine.textContent = "Spatula empty — PICK (P) scoops from stock, or click a vessel / pan pile to pick from there.";
    }
  }
  // v2.19.0 — step guide: highlight the next step, dim the done one.
  const pickBtn = $("#spatula-pick-btn");
  const dropBtn = $("#spatula-drop-btn");
  if (pickBtn) pickBtn.classList.toggle("is-next-step", !loaded);
  if (dropBtn) dropBtn.classList.toggle("is-next-step", !!loaded);
  const stepPick = $("#spatula-step-pick");
  const stepDrop = $("#spatula-step-drop");
  if (stepPick) stepPick.classList.toggle("is-next-step", !loaded);
  if (stepDrop) stepDrop.classList.toggle("is-next-step", !!loaded);
  document.querySelectorAll(".solid-dose-pill").forEach(pill => {
    pill.classList.toggle("is-active", Number(pill.dataset.dose) === spatulaDoseG);
  });
  const primaryLabel = $("#primary-btn-label");
  if (primaryLabel && activeApparatusType === "spatula") {
    primaryLabel.textContent = isSpatulaToolActive ? "Spatula Active in Lab" : "Use Spatula Tool";
  }
}

function toggleSpatulaTool(forceState) {
  const previousActive = isSpatulaToolActive;
  isSpatulaToolActive = typeof forceState === "boolean" ? forceState : !isSpatulaToolActive;
  if (isSpatulaToolActive) {
    toolPlaced.spatula = true; savePlacedTools(); // v2.20.0
    if (isPlacementActive) togglePlacementMode(false);
    // One tool in hand (v2.14.6 pattern).
    if (isPipetteToolActive) togglePipetteTool(false);
    if (isGasSyringeToolActive) toggleGasSyringeTool(false);
    if (isThermometerToolActive) toggleThermometerTool(false);
    if (isPhMeterToolActive) togglePhMeterTool(false);
    if (isLitmusToolActive) toggleLitmusTool(false); // v2.21.2 was missing: litmus stole spatula P/D/right-click
    isSpatulaHeld = true; // card click re-holds, like every other tool
    if (!previousActive && !spatulaFirstUseToastShown) {
      spatulaFirstUseToastShown = true;
      showToast("Spatula: 1) choose solid 2) set grams 3) PICK (P) 4) DROP (D) · Click bench to place it — it stays there", 5200);
    }
  } else {
    // v2.20.0 — rest on bench where left, never despawn.
    restoreApparatusHighlightRing(spatulaTargetApparatus);
    spatulaTargetApparatus = null;
    parkToolResting("spatula");
  }
  syncOrbitInteractionLock();
  $("#scene")?.classList.toggle("is-spatula", isSpatulaToolActive);
  if (spatula3DGroup) spatula3DGroup.visible = toolPlaced.spatula; // v2.20.0
  syncSpatulaPanel();
  updateApparatusActionDock(activeApparatusType);
}

// Double-ended lab spatula (v2.19.1 rebuild) in the burner family.
// Built FLAT along local X (bowl at -X, blade at +X) at true lab scale:
// SCALE_FACTOR 0.012 u/mm, 250 mL beaker = 70 mm dia. Total ~160 mm,
// spoon bowl ~31x21 mm, slim grip. v2.19.0 bowl was 57 mm wide (shovel)
// and the blade box was rotated perpendicular to the shaft, so it read
// detached/floating in Abuzer's screenshot. Steel is dark brushed
// (0x7e8b99, stirrer-plate lesson) so it never reads white plastic.
function initSpatula3DModel() {
  if (spatula3DGroup || !scene) return;
  const graphite = new THREE.MeshStandardMaterial({ color: 0x232a34, roughness: 0.55, metalness: 0.35 });
  const steel = new THREE.MeshStandardMaterial({ color: 0x7e8b99, roughness: 0.38, metalness: 0.85 });
  const steelDark = new THREE.MeshStandardMaterial({ color: 0x5c6774, roughness: 0.45, metalness: 0.85 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xd8b978, roughness: 0.3, metalness: 0.95 });

  const group = new THREE.Group();
  group.name = "LabSpatula";
  const alongX = (mesh, x, y = 0.045) => { mesh.position.set(x, y, 0); mesh.rotation.z = Math.PI / 2; mesh.castShadow = true; group.add(mesh); return mesh; };

  // Spoon bowl at -X end: shallow oval dish.
  const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.16, 36, 20), steel);
  bowl.scale.set(1.15, 0.30, 0.80);
  bowl.position.set(-0.75, 0.045, 0);
  bowl.castShadow = true;
  group.add(bowl);
  const bowlInner = new THREE.Mesh(
    new THREE.CircleGeometry(0.145, 36),
    new THREE.MeshStandardMaterial({ color: 0x66727f, roughness: 0.42, metalness: 0.85, side: THREE.DoubleSide })
  );
  bowlInner.rotation.x = -Math.PI / 2;
  bowlInner.scale.set(1.15, 0.80, 1);
  bowlInner.position.set(-0.75, 0.082, 0);
  group.add(bowlInner);
  // Neck shaft bowl -> grip, one connected run along X.
  alongX(new THREE.Mesh(new THREE.CylinderGeometry(0.020, 0.026, 0.42, 16), steelDark), -0.40);
  alongX(new THREE.Mesh(new THREE.CylinderGeometry(0.040, 0.040, 0.07, 18), gold), -0.16);
  // Slim graphite grip in the middle.
  alongX(new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.050, 0.52, 20), graphite), 0.13);
  alongX(new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.06, 18), gold), 0.42);
  // Flat spatula blade at +X end, same axis, rounded tip.
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.018, 0.13), steel);
  blade.position.set(0.65, 0.045, 0);
  blade.castShadow = true;
  group.add(blade);
  const bladeTip = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.018, 24), steel);
  bladeTip.position.set(0.85, 0.045, 0);
  bladeTip.castShadow = true;
  group.add(bladeTip);
  // Grain mound on the bowl (cone + speckles, recoloured per solid).
  const grainMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.95, metalness: 0.0 });
  const grains = new THREE.Group();
  grains.name = "SpatulaGrains";
  grains.position.set(-0.75, 0.07, 0);
  const mound = new THREE.Mesh(new THREE.ConeGeometry(0.125, 0.11, 28), grainMat);
  mound.position.y = 0.05;
  mound.castShadow = true;
  grains.add(mound);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const speck = new THREE.Mesh(new THREE.SphereGeometry(0.016 + (i % 3) * 0.005, 10, 8), grainMat);
    speck.position.set(Math.cos(a) * 0.09, 0.025 + (i % 4) * 0.012, Math.sin(a) * 0.065);
    grains.add(speck);
  }
  grains.visible = false;
  group.add(grains);
  spatulaGrainMesh = grains;
  grains.userData.material = grainMat;
  // Ice cubes load visual, sized to the bowl.
  const iceGroup = new THREE.Group();
  iceGroup.name = "SpatulaIce";
  iceGroup.position.set(-0.75, 0.07, 0);
  const iceMat = new THREE.MeshPhysicalMaterial({ color: 0xbae6fd, roughness: 0.15, metalness: 0, transparent: true, opacity: 0.88 });
  [[-0.055, 0.05, 0.01, 0.4], [0.05, 0.055, -0.03, 1.1], [0.0, 0.12, 0.02, 0.8]].forEach(([x, y, z, r]) => {
    const cube = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, 0.09), iceMat);
    cube.position.set(x, y, z);
    cube.rotation.set(r, r * 1.7, r * 0.6);
    cube.castShadow = true;
    iceGroup.add(cube);
  });
  iceGroup.visible = false;
  group.add(iceGroup);
  spatulaIceGroup = iceGroup;
  // Selection ring: slim ellipse under the whole tool, bench-flat.
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.34, 0.38, 56),
    new THREE.MeshBasicMaterial({ color: 0xd8b978, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.scale.set(2.55, 1, 1);
  ring.position.y = -0.035;
  ring.visible = false;
  ring.userData.isHighlightRing = true;
  group.add(ring);

  group.position.copy(spatulaBenchPos);
  group.rotation.y = -0.5; // tidy bench angle; R rotates from here
  group.rotation.z = spatulaBenchRotZ;
  group.visible = false;
  group.traverse(child => { if (child.isMesh) child.frustumCulled = false; });
  scene.add(group);
  spatula3DGroup = group;
  updateSpatulaVisuals();
}

function updateSpatulaVisuals() {
  const loaded = spatulaLoad.grams > 0.001 && spatulaLoad.solidId;
  const solid = loaded ? SOLID_STOCK[spatulaLoad.solidId] : null;
  const scale = loaded ? Math.max(0.4, Math.min(1.5, Math.cbrt(spatulaLoad.grams / 5))) : 1; // v2.19.1 fits small bowl
  if (spatulaGrainMesh) {
    spatulaGrainMesh.visible = !!loaded && spatulaLoad.solidId !== "ice";
    if (solid && spatulaGrainMesh.userData.material) {
      spatulaGrainMesh.userData.material.color.setHex(solid.colorHex);
    }
    spatulaGrainMesh.scale.set(scale, scale, scale);
  }
  if (spatulaIceGroup) {
    spatulaIceGroup.visible = !!loaded && spatulaLoad.solidId === "ice";
    spatulaIceGroup.scale.set(scale, scale, scale);
  }
}

// Undissolved pile inside a vessel: flattened cone per solid at the
// bottom (ice cubes float at the surface, like real ice).
function syncSolidPileVisual(item) {
  if (!item?.group || !item.liquid) return;
  const piles = ensureSolidPiles(item);
  const entries = Object.entries(piles).filter(([, g]) => g > 0.005);
  const volKey = Math.round((item.liquid.volumeMl || 0) / 5);
  const sig = entries.map(([id, g]) => `${id}:${Math.round(g * 20)}`).join("|") + `@${volKey}`;
  if (sig === item._solidPileSig) return;
  item._solidPileSig = sig;
  let pileGroup = item.group.children.find(c => c.name === "SolidPileGroup");
  if (pileGroup) {
    item.group.remove(pileGroup);
    pileGroup.traverse(c => { c.geometry?.dispose?.(); c.material?.dispose?.(); });
  }
  if (!entries.length) return;
  pileGroup = new THREE.Group();
  pileGroup.name = "SolidPileGroup";
  const info = getLiquidSurfaceInfo(item);
  const bottomR = Math.max(0.06, info.surfaceR);
  entries.forEach(([id, grams], idx) => {
    const solid = SOLID_STOCK[id];
    if (!solid) return;
    if (id === "ice") {
      const iceMat = new THREE.MeshPhysicalMaterial({ color: 0xbae6fd, roughness: 0.15, transparent: true, opacity: 0.9 });
      const count = Math.max(1, Math.min(6, Math.round(grams / 8)));
      const floatY = (item.liquid.volumeMl > 0.005 ? info.surfaceY - 0.03 : info.bottomY + 0.09);
      for (let i = 0; i < count; i++) {
        const cube = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.16), iceMat);
        const a = (i / Math.max(1, count)) * Math.PI * 2 + idx;
        const rr = count === 1 ? 0 : bottomR * 0.42;
        cube.position.set(Math.cos(a) * rr, floatY, Math.sin(a) * rr);
        cube.rotation.set(0.4 + i * 0.3, i * 1.1, 0.2);
        cube.renderOrder = 2.65;
        pileGroup.add(cube);
      }
      return;
    }
    const radius = Math.min(bottomR * 0.82, 0.10 + 0.17 * Math.cbrt(grams / 5));
    const height = Math.max(0.03, radius * 0.55);
    const mat = new THREE.MeshStandardMaterial({ color: solid.colorHex, roughness: 0.95, metalness: 0.0 });
    const cone = new THREE.Mesh(new THREE.ConeGeometry(radius, height, 36), mat);
    const off = entries.length > 1 ? bottomR * 0.35 : 0;
    cone.position.set(Math.cos(idx * 2.4) * off, info.bottomY + height / 2 + 0.005, Math.sin(idx * 2.4) * off);
    cone.renderOrder = 2.65;
    pileGroup.add(cone);
    // Crystal speckles so the pile reads as grains, not plastic.
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + idx;
      const speck = new THREE.Mesh(new THREE.OctahedronGeometry(0.02 + (i % 3) * 0.008), mat);
      speck.position.set(cone.position.x + Math.cos(a) * radius * 0.62, info.bottomY + height * 0.45, cone.position.z + Math.sin(a) * radius * 0.62);
      speck.renderOrder = 2.66;
      pileGroup.add(speck);
    }
  });
  pileGroup.traverse(c => { if (c.isMesh) c.frustumCulled = false; });
  item.group.add(pileGroup);
}

// Solid pile sitting directly on the balance pan.
function syncPanSolidVisual(scaleItem) {
  if (!scaleItem?.group) return;
  const panSolid = scaleItem.scaleState?.panSolid;
  const sig = panSolid ? `${panSolid.solidId}:${Math.round(panSolid.grams * 20)}` : "";
  if (sig === scaleItem._panSolidSig) return;
  scaleItem._panSolidSig = sig;
  let pile = scaleItem.group.children.find(c => c.name === "PanSolidPile");
  if (pile) {
    scaleItem.group.remove(pile);
    pile.traverse(c => { c.geometry?.dispose?.(); c.material?.dispose?.(); });
  }
  if (!panSolid || panSolid.grams <= 0.005) return;
  const solid = SOLID_STOCK[panSolid.solidId];
  pile = new THREE.Group();
  pile.name = "PanSolidPile";
  const panY = scaleItem.scaleState?.panWorldY ?? 0.52;
  const panZ = scaleItem.scaleState?.panOffsetZ ?? -0.22;
  if (panSolid.solidId === "ice") {
    const iceMat = new THREE.MeshPhysicalMaterial({ color: 0xbae6fd, roughness: 0.15, transparent: true, opacity: 0.9 });
    const count = Math.max(1, Math.min(5, Math.round(panSolid.grams / 8)));
    for (let i = 0; i < count; i++) {
      const cube = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.16), iceMat);
      cube.position.set((i - (count - 1) / 2) * 0.17, panY + 0.10, panZ);
      cube.rotation.set(0.4, i * 1.1, 0.2);
      pile.add(cube);
    }
  } else {
    const radius = Math.min(0.42, 0.12 + 0.18 * Math.cbrt(panSolid.grams / 5));
    const height = Math.max(0.04, radius * 0.55);
    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(radius, height, 36),
      new THREE.MeshStandardMaterial({ color: solid?.colorHex ?? 0xf8fafc, roughness: 0.95 })
    );
    cone.position.set(0, panY + height / 2 + 0.02, panZ);
    pile.add(cone);
  }
  pile.traverse(c => { if (c.isMesh) c.frustumCulled = false; });
  scaleItem.group.add(pile);
}

// Falling grain stream when solid is poured (visual only — the grams
// move synchronously, exactly like the dropper droplet rule v2.14.9).
function spawnSolidStream(targetWorldPos, colorHex, grams) {
  if (!scene) return;
  const from = spatula3DGroup?.visible
    ? (spatulaGrainMesh ? spatulaGrainMesh.getWorldPosition(new THREE.Vector3()) : spatula3DGroup.position.clone()) // v2.19.1 pour from bowl
    : new THREE.Vector3(targetWorldPos.x, targetWorldPos.y + 0.8, targetWorldPos.z);
  const count = Math.max(10, Math.min(42, Math.round(grams * 4)));
  const geo = new THREE.SphereGeometry(0.022, 8, 6);
  const mat = new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.95 });
  for (let i = 0; i < count; i++) {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(
      from.x + (Math.random() - 0.5) * 0.16,
      from.y - Math.random() * 0.25,
      from.z + (Math.random() - 0.5) * 0.16
    );
    mesh.frustumCulled = false;
    scene.add(mesh);
    activeSolidStreams.push({
      mesh, geo, mat,
      targetY: targetWorldPos.y,
      targetX: targetWorldPos.x + (Math.random() - 0.5) * 0.14,
      targetZ: targetWorldPos.z + (Math.random() - 0.5) * 0.14,
      vy: 0, delay: i * 0.012, age: 0
    });
  }
}
function updateSolidStreams(dt) {
  for (let i = activeSolidStreams.length - 1; i >= 0; i--) {
    const p = activeSolidStreams[i];
    p.age += dt;
    if (p.age < p.delay) continue;
    p.vy += 9.8 * dt * 0.55; // gentle lab gravity, readable stream
    p.mesh.position.y -= p.vy * dt;
    p.mesh.position.x += (p.targetX - p.mesh.position.x) * Math.min(1, dt * 6);
    p.mesh.position.z += (p.targetZ - p.mesh.position.z) * Math.min(1, dt * 6);
    if (p.mesh.position.y <= p.targetY || p.age > 2.5) {
      scene?.remove(p.mesh);
      activeSolidStreams.splice(i, 1);
    }
  }
}

// v2.19.0 — clear hover label: loaded = "Drop here", empty + pile =
// "Pick from here", empty + no pile = pick from stock guidance.
let lastSpatulaHoverText = "";
function updateSpatulaHoverHint(targetItem) {
  const el = $("#spatula-hover-line");
  if (!el) return;
  let text = "";
  if (targetItem) {
    const name = targetItem.type === "scale" ? `balance pan ${targetItem.id}` : `${getApparatusDisplayName(targetItem)} (${targetItem.id})`;
    if (spatulaLoad.grams > 0.001) {
      text = `Drop here: ${name} — press D or right-click`;
    } else {
      const pileId = targetItem.type === "scale"
        ? (sanitizePanSolid(targetItem)?.grams > 0.005 ? targetItem.scaleState.panSolid.solidId : null)
        : dominantSolidId(targetItem);
      text = pileId
        ? `Pick from here: ${name} has ${SOLID_STOCK[pileId].formula} solid — click or press P`
        : `${name}: no solid pile here — PICK (P) scoops ${SOLID_STOCK[selectedSolidId].formula} from stock`;
    }
  }
  if (text !== lastSpatulaHoverText) { lastSpatulaHoverText = text; el.textContent = text; el.hidden = !text; }
}

function resolveSpatulaVesselTarget() {
  const vessels = getAllActiveApparatus().filter(it => !it.deleted && it.liquid);
  const hovered = spatulaTargetApparatus?.liquid && !spatulaTargetApparatus.deleted ? spatulaTargetApparatus : null;
  const selectedId = activeApparatusMap.get(selectedApparatusId)?.liquid ? selectedApparatusId : lastSelectedApparatusId;
  const selected = (selectedId && activeApparatusMap.get(selectedId)?.liquid) ? activeApparatusMap.get(selectedId) : null;
  // v2.23.0 — hover wins over selection: "Drop here: Beaker" must drop
  // in the beaker even if the balance was click-selected before.
  return { vessels, hovered, selected, target: hovered || selected || vessels[0] || null };
}

function loadSpatula(solidId, grams, sourceLabel) {
  const solid = SOLID_STOCK[solidId];
  if (!solid || grams <= 0.001) return false;
  if (spatulaLoad.grams > 0.001 && spatulaLoad.solidId !== solidId) {
    showToast(`Spatula already carries ${formatGrams(spatulaLoad.grams)} ${SOLID_STOCK[spatulaLoad.solidId].formula} — Drop it or Return it first (one solid at a time, like a real spatula)`, 4200);
    return false;
  }
  spatulaLoad.solidId = solidId;
  spatulaLoad.grams = Math.round((spatulaLoad.grams + grams) * 1000) / 1000;
  updateSpatulaVisuals();
  syncSpatulaPanel();
  showToast(`Picked ${formatGrams(grams)} ${solid.formula} ${sourceLabel} — on spatula ${formatGrams(spatulaLoad.grams)}. Now DROP (D) into a vessel or on the balance pan.`);
  playLabImpactSound("tool_metal");
  return true;
}

function scoopSolidFromVessel(item, solidIdWanted = null) {
  const piles = ensureSolidPiles(item);
  const solidId = (solidIdWanted && piles[solidIdWanted] > 0.005) ? solidIdWanted : dominantSolidId(item);
  if (!solidId) {
    showToast(`${getApparatusDisplayName(item)} (${item.id}) has no undissolved solid to scoop`);
    return false;
  }
  const grams = Math.min(spatulaDoseG, piles[solidId]);
  if (!loadSpatula(solidId, grams, `from ${getApparatusDisplayName(item)} (${item.id})`)) return false;
  piles[solidId] = Math.max(0, piles[solidId] - grams);
  if (piles[solidId] <= 0.005) delete piles[solidId];
  item._solidPileSig = null;
  syncSolidPileVisual(item);
  syncVesselThermalBadge(item, true);
  selectApparatus(item.id, { focus: false });
  updateUI();
  return true;
}

function scoopSolidFromPan(scaleItem) {
  const panSolid = sanitizePanSolid(scaleItem);
  if (!panSolid || panSolid.grams <= 0.005) return false;
  const grams = Math.min(spatulaDoseG, panSolid.grams);
  if (!loadSpatula(panSolid.solidId, grams, `from balance pan ${scaleItem.id}`)) return false;
  panSolid.grams = Math.max(0, panSolid.grams - grams);
  if (panSolid.grams <= 0.005) scaleItem.scaleState.panSolid = null;
  scaleItem._panSolidSig = null;
  syncPanSolidVisual(scaleItem);
  syncScale3DVisuals(scaleItem, true);
  updateUI();
  return true;
}

// P / Pick button: scoop from the selected vessel/pan pile when it holds
// the chosen solid, otherwise scoop exact grams from stock.
function executeSpatulaPick() {
  if (!isSpatulaToolActive) toggleSpatulaTool(true);
  // v2.23.0 — hovered pile wins ("Pick from here"), like Drop.
  const hoveredPick = spatulaTargetApparatus && !spatulaTargetApparatus.deleted ? spatulaTargetApparatus : null;
  if (hoveredPick?.type === "scale" && hoveredPick.scaleState?.panSolid?.grams > 0.005) {
    scoopSolidFromPan(hoveredPick); return;
  }
  if (hoveredPick?.liquid && dominantSolidId(hoveredPick)) {
    scoopSolidFromVessel(hoveredPick); return;
  }
  const selectedItem = activeApparatusMap.get(selectedApparatusId);
  if (selectedItem?.type === "scale" && selectedItem.scaleState?.panSolid?.solidId === selectedSolidId) {
    scoopSolidFromPan(selectedItem);
    return;
  }
  const { target } = resolveSpatulaVesselTarget();
  if (target && ensureSolidPiles(target)[selectedSolidId] > 0.005) {
    scoopSolidFromVessel(target, selectedSolidId);
    return;
  }
  loadSpatula(selectedSolidId, spatulaDoseG, "from stock");
}

function dropSolidIntoVessel(item) {
  if (!item?.liquid) {
    showToast("Drop solid into a beaker, flask or test tube — or onto the balance pan");
    return false;
  }
  if (spatulaLoad.grams <= 0.001 || !spatulaLoad.solidId) {
    showToast("Spatula is empty — Pick (P) scoops exact grams first");
    return false;
  }
  const solid = SOLID_STOCK[spatulaLoad.solidId];
  const grams = Math.min(spatulaDoseG, spatulaLoad.grams);
  const tempC = item.liquid.temperatureC ?? BURNER_THERMAL_MODEL.ambientC;
  if (tempC > 200) {
    showToast(`⚠ ${getApparatusDisplayName(item)} is ${Math.round(tempC)} °C — too hot to add solid safely. Cool it first.`, 4400);
    return false;
  }
  if (spatulaLoad.solidId === "ice" && tempC > 150) {
    showToast("⚠ Ice into a very hot vessel flashes to steam — cool it below 150 °C first.", 4400);
    return false;
  }
  const bulkMl = grams / 1.2;
  if ((item.liquid.volumeMl || 0) + bulkMl > item.capacityMl + 60) {
    showToast(`${getApparatusDisplayName(item)} (${item.id}) has no room for ${formatGrams(grams)} more solid`);
    return false;
  }
  const piles = ensureSolidPiles(item);
  piles[spatulaLoad.solidId] = (piles[spatulaLoad.solidId] || 0) + grams;
  spatulaLoad.grams = Math.max(0, spatulaLoad.grams - grams);
  if (spatulaLoad.grams <= 0.001) { spatulaLoad.grams = 0; spatulaLoad.solidId = null; }
  item._solidPileSig = null;
  item._satToastSolid = null;
  syncSolidPileVisual(item);
  syncVesselThermalBadge(item, true);
  const info = getLiquidSurfaceInfo(item);
  spawnSolidStream(
    new THREE.Vector3(item.position.x, getVesselBaseY(item) + Math.max(info.surfaceY, info.bottomY + 0.05), item.position.z),
    solid.colorHex, grams
  );
  updateSpatulaVisuals();
  syncSpatulaPanel();
  selectApparatus(item.id, { focus: false });
  updateUI();
  const frozen = isLiquidFrozen(item);
  const hasLiquid = (item.liquid.volumeMl || 0) > 0.005;
  showToast(frozen
    ? `Dropped ${formatGrams(grams)} ${solid.formula} onto frozen ${item.id} — it will dissolve only after melting`
    : hasLiquid
      ? `Dropped ${formatGrams(grams)} ${solid.formula} into ${getApparatusDisplayName(item)} (${item.id}) — dissolving. Stir, shake or heat to speed it.`
      : `Dropped ${formatGrams(grams)} ${solid.formula} into empty ${item.id} — add liquid with the dropper and it will dissolve`);
  playLabImpactSound("glass_metal");
  return true;
}

function dropSolidOnPan(scaleItem) {
  if (!scaleItem?.scaleState) return false;
  if (spatulaLoad.grams <= 0.001 || !spatulaLoad.solidId) {
    showToast("Spatula is empty — Pick (P) scoops exact grams first");
    return false;
  }
  const existing = sanitizePanSolid(scaleItem);
  if (existing && existing.solidId !== spatulaLoad.solidId && existing.grams > 0.005) {
    showToast(`Pan already holds ${formatGrams(existing.grams)} ${SOLID_STOCK[existing.solidId].formula} — scoop it back first`);
    return false;
  }
  const solid = SOLID_STOCK[spatulaLoad.solidId];
  const grams = Math.min(spatulaDoseG, spatulaLoad.grams);
  scaleItem.scaleState.panSolid = { solidId: spatulaLoad.solidId, grams: (existing?.grams || 0) + grams };
  spatulaLoad.grams = Math.max(0, spatulaLoad.grams - grams);
  if (spatulaLoad.grams <= 0.001) { spatulaLoad.grams = 0; spatulaLoad.solidId = null; }
  scaleItem._panSolidSig = null;
  syncPanSolidVisual(scaleItem);
  syncScale3DVisuals(scaleItem, true);
  const pan = getScalePanWorldXZ(scaleItem);
  spawnSolidStream(new THREE.Vector3(pan.x, (scaleItem.scaleState.panWorldY ?? 0.52) + 0.05, pan.z), solid.colorHex, grams);
  updateSpatulaVisuals();
  syncSpatulaPanel();
  selectApparatus(scaleItem.id, { focus: false });
  updateUI();
  const tel = getActiveScaleTelemetry(scaleItem).tel;
  showToast(`Dropped ${formatGrams(grams)} ${solid.formula} on balance pan ${scaleItem.id} — balance reads ${tel.netMassG.toFixed(2)} g net`);
  playLabImpactSound("metal_metal");
  return true;
}

// D / Drop button: selected balance pan wins, else selected/hovered vessel.
function executeSpatulaDrop() {
  if (!isSpatulaToolActive) toggleSpatulaTool(true);
  const selectedItem = activeApparatusMap.get(selectedApparatusId);
  const hovered = spatulaTargetApparatus && !spatulaTargetApparatus.deleted ? spatulaTargetApparatus : null;
  // v2.23.0 — HOVER wins (live bug: "Drop here: Beaker" sent solid to
  // the previously selected balance pan). No hover -> selection decides,
  // so panel DROP after selecting the balance still weighs on the pan.
  if (hovered?.type === "scale") { dropSolidOnPan(hovered); return; }
  if (hovered?.liquid) { dropSolidIntoVessel(hovered); return; }
  if (selectedItem?.type === "scale") { dropSolidOnPan(selectedItem); return; }
  const { target } = resolveSpatulaVesselTarget();
  if (!target) {
    showToast("Add a Beaker or Conical Flask first — or a balance to weigh the solid");
    return;
  }
  dropSolidIntoVessel(target);
}

function returnSpatulaSolid() {
  if (spatulaLoad.grams <= 0.001 || !spatulaLoad.solidId) {
    showToast("Spatula is already empty");
    return;
  }
  const solid = SOLID_STOCK[spatulaLoad.solidId];
  showToast(`Returned ${formatGrams(spatulaLoad.grams)} ${solid.formula} to stock — spatula empty`);
  spatulaLoad = { solidId: null, grams: 0 };
  updateSpatulaVisuals();
  syncSpatulaPanel();
}


// Dissolving + ice melting on lab time (simDt). Rates are honest
// school-lab approximations: faster with stirring/shaking/heat, slower
// cold, hard stop at solubility — excess remains as labelled solid.
let lastDissolvePanelSyncMs = 0;
function tickDissolving(simDt) {
  if (!(simDt > 0)) return;
  let anyChanged = false;
  for (const item of activeApparatusMap.values()) {
    if (!item || item.deleted || !item.liquid) continue;
    if (tickCrystallisation(item)) anyChanged = true; // v2.21.0 evaporation → crystals
    const piles = ensureSolidPiles(item);
    const entries = Object.entries(piles).filter(([, g]) => g > 0.001);
    if (!entries.length) continue;
    const liq = item.liquid;
    const frozen = isLiquidFrozen(item);
    const tempC = liq.temperatureC ?? BURNER_THERMAL_MODEL.ambientC;
    const tempFactor = Math.max(0.2, Math.min(3, 0.25 + Math.max(0, tempC) / 40));
    let stirFactor = 1;
    if (item.mountedOnStirrerId) {
      const stirrer = activeApparatusMap.get(item.mountedOnStirrerId);
      const rpm = stirrer?.stirrerState?.rpmCurrent ?? 0;
      if (rpm > 5 && !frozen) stirFactor = 1 + 3 * Math.min(1, rpm / STIRRER_RPM_MAX);
    }
    if (isShaking && shakeTargetId === item.id) stirFactor = Math.max(stirFactor, 2.5);
    if (item.isBoiling) stirFactor = Math.max(stirFactor, 2);
    let changed = false;
    let volumeChanged = false;
    for (const [solidId, pileG] of entries) {
      const solid = SOLID_STOCK[solidId];
      if (!solid) continue;
      if (solidId === "ice") {
        if (frozen) continue; // ice on ice: nothing melts until the vessel warms
        let dg = 0;
        if (liq.volumeMl > 0.005) {
          if (tempC <= 0.01) continue; // 0 °C equilibrium: ice + water coexist
          const rate = (0.05 + pileG * 0.06) * tempFactor * stirFactor;
          const energyLimitG = (liq.volumeMl * 4.18 * tempC) / 334; // latent heat 334 J/g
          dg = Math.min(pileG, rate * simDt, energyLimitG);
          if (dg <= 1e-6) continue;
          liq.temperatureC = Math.max(0, tempC - (dg * 334) / (liq.volumeMl * 4.18));
        } else {
          // Ice alone in a vessel melts slowly from room warmth.
          dg = Math.min(pileG, 0.03 * simDt * (tempC > 1 ? 1 : 0.25));
          if (dg <= 1e-6) continue;
          liq.temperatureC = 1.5; // meltwater is near 0 °C, not room temperature
        }
        piles[solidId] = Math.max(0, pileG - dg);
        liq.volumeMl = Math.min(item.capacityMl, liq.volumeMl + dg); // 1 g ice ≈ 1 mL water
        changed = true; volumeChanged = true;
        continue;
      }
      if (frozen || liq.volumeMl <= 0.005) continue; // needs liquid water to dissolve
      ensureLiquidChemistry(item);
      const dissolvedEquivG = (liq.chemComposition[solid.species] || 0) * solid.molarMassG;
      const headroomG = (solid.solubilityG100ml * liq.volumeMl) / 100 - dissolvedEquivG;
      if (headroomG <= 0.001) {
        if (item._satToastSolid !== solidId && pileG > 0.01) {
          item._satToastSolid = solidId;
          showToast(`Saturated: ${item.id} cannot dissolve more ${solid.formula} at this volume — ${formatGrams(pileG)} stays solid. Add water or heat to dissolve more.`, 5200);
        }
        continue;
      }
      const rate = (0.05 + pileG * 0.08) * solid.dissolveRate * tempFactor * stirFactor;
      const dg = Math.min(pileG, headroomG, rate * simDt);
      if (dg <= 1e-6) continue;
      piles[solidId] = Math.max(0, pileG - dg);
      const moles = dg / solid.molarMassG;
      liq.chemComposition[solid.species] = (liq.chemComposition[solid.species] || 0) + moles;
      if (solid.waterFraction) {
        // Water of crystallisation becomes part of the solution volume.
        liq.volumeMl = Math.min(item.capacityMl, liq.volumeMl + dg * solid.waterFraction);
        volumeChanged = true;
      }
      if (solidId === "naoh") {
        // Dissolving NaOH is strongly exothermic (ΔH ≈ −44.5 kJ/mol).
        const heatC = (moles * 44500) / (Math.max(10, liq.volumeMl) * 4.18);
        liq.temperatureC = Math.min(100, (liq.temperatureC ?? tempC) + heatC);
      }
      // Colour follows the dissolved solid, incrementally and honestly.
      const blend = Math.min(1, dg * 1.5);
      if (solidId === "cuso4") {
        const molarity = (liq.chemComposition.cuso4 || 0) / Math.max(0.001, liq.volumeMl / 1000);
        const target = new THREE.Color(0xdbeafe).lerp(new THREE.Color(CHEMICAL_BLUE), Math.min(1, 0.2 + (molarity / 0.1) * 0.8));
        liq.color.lerp(target, blend);
      } else if (solidId === "sugar" || solidId === "nacl") {
        liq.color.lerp(new THREE.Color(0xe8f4fc), blend * 0.25);
      } else if (solidId === "naoh") {
        liq.color.lerp(new THREE.Color(0xe0e7ff), blend * 0.25);
      }
      if (liq.material) liq.material.color.copy(liq.color);
      changed = true;
      if (piles[solidId] <= 0.005 && pileG > 0.01) {
        delete piles[solidId];
        showToast(`${solid.formula} fully dissolved in ${item.id} — solution is now ${chemCompositionLabel(totalLiquidComposition(item), liq.volumeMl)}`);
      }
    }
    if (piles.ice != null && piles.ice <= 0.005) delete piles.ice;
    if (!changed) continue;
    anyChanged = true;
    syncLiquidChemistry(item);
    item._solidPileSig = null;
    syncSolidPileVisual(item);
    syncVesselThermalBadge(item);
    if (volumeChanged && Math.abs(liq.volumeMl - (item._solidVolAtBuild ?? -999)) > 0.4) {
      item._solidVolAtBuild = liq.volumeMl;
      updateApparatusLiquid(item);
      item._solidPileSig = null;
      syncSolidPileVisual(item);
    }
  }
  if (anyChanged) {
    const nowMs = performance.now();
    if (nowMs - lastDissolvePanelSyncMs > 300) {
      lastDissolvePanelSyncMs = nowMs;
      updatePhHud();
      if (isSpatulaToolActive) syncSpatulaPanel();
    }
  }
}

// ── v2.21.0 LITMUS + SEPARATION (Abuzer: litmus paper add karo; liquid
// mein se solid nikalne ke lab auzar add karo) ─────────────────────────
// Litmus = indicator only (acid/base, honest range), pH meter = exact.
// Filtration separates UNDISSOLVED solid (residue on paper) from liquid
// (filtrate); dissolved solid passes through — that needs evaporation /
// crystallisation in the dish. Mass + volume conserved in both.
const LITMUS_COLORS = { red: 0xe2483d, blue: 0x3d6fe2 };

function initLitmus3DModel() {
  if (litmus3DGroup || !scene) return;
  const group = new THREE.Group();
  group.name = "LitmusPaper";
  const graphite = new THREE.MeshStandardMaterial({ color: 0x232a34, roughness: 0.55, metalness: 0.35 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xd8b978, roughness: 0.3, metalness: 0.95 });
  // Strip holder tray with red + blue strip stacks.
  const tray = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.05, 0.34), graphite);
  tray.position.y = 0.025; tray.castShadow = true; group.add(tray);
  const rim = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.02, 0.38), gold);
  rim.position.y = 0.008; group.add(rim);
  for (const [kind, x] of [["red", -0.16], ["blue", 0.16]]) {
    const stack = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.035, 0.28),
      new THREE.MeshStandardMaterial({ color: LITMUS_COLORS[kind], roughness: 0.9 }));
    stack.position.set(x, 0.07, 0); stack.castShadow = true; group.add(stack);
  }
  // Fresh strip standing in the holder, tip colour = chosen kind / result.
  litmusStripMesh = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.48, 0.012),
    new THREE.MeshStandardMaterial({ color: LITMUS_COLORS[litmusStripKind], roughness: 0.9 }));
  litmusStripMesh.position.set(0, 0.3, -0.1);
  litmusStripMesh.rotation.z = 0.1;
  litmusStripMesh.castShadow = true;
  group.add(litmusStripMesh);
  group.position.copy(litmusBenchPos);
  group.visible = toolPlaced.litmus;
  group.traverse(c => { if (c.isMesh) c.frustumCulled = false; });
  scene.add(group);
  litmus3DGroup = group;
}

function syncLitmusPanel() {
  const line = $("#litmus-result-line");
  if (line && isLitmusHeld) line.textContent = `Fresh ${litmusStripKind} strip haath mein hai — vessel par hover karo, click ya D = dip.`; // v2.21.3 no stale colour
  else if (line && litmusLastResult) line.textContent = litmusLastResult.text;
  $("#litmus-red-btn")?.classList.toggle("is-active", litmusStripKind === "red");
  $("#litmus-blue-btn")?.classList.toggle("is-active", litmusStripKind === "blue");
  $("#litmus-pick-btn")?.classList.toggle("is-next-step", !isLitmusHeld);
  $("#litmus-dip-btn")?.classList.toggle("is-next-step", isLitmusHeld);
  if (litmusStripMesh && !litmusLastResult) litmusStripMesh.material.color.setHex(LITMUS_COLORS[litmusStripKind]);
}

function updateLitmusHoverHint(target) {
  const line = $("#litmus-hover-line");
  if (!line) return;
  if (isLitmusHeld && target?.liquid) {
    line.hidden = false;
    line.textContent = target.liquid.volumeMl > 0.005
      ? `Dip here: ${getApparatusDisplayName(target)} (${target.id}) — click ya D dabao`
      : `${getApparatusDisplayName(target)} (${target.id}) khali hai — pehle liquid dalo`;
  } else if (isLitmusHeld) {
    line.hidden = false;
    line.textContent = `Fresh ${litmusStripKind} strip haath mein hai — vessel par le jao, click = dip, bench click = wahi rakho`;
  } else line.hidden = true;
}

// Strip leaves the tray and becomes a scene object while held / dipped /
// resting used; fresh unused strip returns to the tray holder pose.
function detachLitmusStrip() {
  if (!litmusStripMesh || !scene) return;
  if (litmusStripMesh.parent !== scene) scene.attach(litmusStripMesh);
  litmusStripMesh.visible = toolPlaced.litmus;
}
function returnLitmusStripToTray() {
  if (!litmusStripMesh || !litmus3DGroup) return;
  if (litmusStripMesh.parent !== litmus3DGroup) litmus3DGroup.attach(litmusStripMesh);
  litmusStripMesh.position.set(0, 0.3, -0.1);
  litmusStripMesh.rotation.set(0, 0, 0.1);
  litmusStripMesh.visible = toolPlaced.litmus;
}
function poseLitmusStripInVessel(target) {
  if (!target || target.deleted || !litmusStripMesh) return;
  detachLitmusStrip();
  const hW = (target.preset?.heightMm || 120) * SCALE_FACTOR;
  litmusStripMesh.position.set(target.position.x + 0.16, getVesselBaseY(target) + hW + 0.05, target.position.z);
  litmusStripMesh.rotation.set(0, 0, 0.28); // tip down into the liquid
  litmusStripMesh.visible = toolPlaced.litmus;
}
function poseLitmusStripOnBench(pos) {
  if (!litmusStripMesh || !pos) return;
  detachLitmusStrip();
  litmusStripMesh.position.set(pos.x, 0.03, pos.z);
  litmusStripMesh.rotation.set(-Math.PI / 2, 0, 0.4); // flat on bench, colour up
  litmusStripMesh.visible = toolPlaced.litmus;
}

function chooseLitmusStrip(kind) {
  litmusStripKind = kind === "red" ? "red" : "blue";
  if (isLitmusHeld) { // fresh strip in hand changes colour choice live
    litmusLastResult = null;
    if (litmusStripMesh) litmusStripMesh.material.color.setHex(LITMUS_COLORS[litmusStripKind]);
    // v2.21.3 — result line must follow the new colour too, else the stale
    // "Fresh red strip haath mein hai" stays under the blue hover message.
    const heldLine = $("#litmus-result-line");
    if (heldLine) heldLine.textContent = `Fresh ${litmusStripKind} strip haath mein hai — vessel par hover karo, click ya D = dip.`;
    updateLitmusHoverHint(litmusTargetApparatus);
  }
  const line = $("#litmus-result-line");
  if (line && !isLitmusHeld) line.textContent = `1 · ${litmusStripKind} strip choose ho gayi — ab 2 · PICK (P) dabao, phir vessel mein dip karo.`;
  syncLitmusPanel();
}

// PICK (v2.21.1): fresh strip in hand, follows pointer like spatula/dropper.
function pickLitmusStrip() {
  if (!isLitmusToolActive) { toggleLitmusTool(true); return true; } // toggle picks
  toolPlaced.litmus = true;
  litmusStripUsed = false;
  litmusDippedVesselId = null;
  litmusStripBenchPos = null;
  litmusLastResult = null;
  isLitmusHeld = true;
  detachLitmusStrip();
  if (litmusStripMesh) {
    litmusStripMesh.material.color.setHex(LITMUS_COLORS[litmusStripKind]);
    litmusStripMesh.rotation.set(0, 0, 0.18);
    litmusStripMesh.visible = true;
  }
  if (litmus3DGroup) litmus3DGroup.visible = true;
  const line = $("#litmus-result-line");
  if (line) line.textContent = `Fresh ${litmusStripKind} strip haath mein hai — vessel par hover karo, click ya D = dip.`;
  showToast(`Fresh ${litmusStripKind} litmus strip in hand — vessel click karo dip karne ke liye (D)`, 4200);
  playLabImpactSound("tool_metal");
  syncLitmusPanel(); updateLitmusHoverHint(null); syncOrbitInteractionLock(); savePlacedTools();
  return true;
}

function placeLitmusStripOnBench(hitPt) {
  isLitmusHeld = false;
  litmusTargetApparatus = null;
  litmusDippedVesselId = null;
  litmusStripBenchPos = new THREE.Vector3(hitPt.x, 0.03, hitPt.z);
  if (!litmusStripUsed) litmusStripUsed = true; // resting strip stays as-is until fresh PICK
  poseLitmusStripOnBench(litmusStripBenchPos);
  showToast("Litmus strip bench par rakh di — P se fresh strip lo, strip click = uthao");
  const restLine = $("#litmus-result-line"); // v2.21.2 clear stale "haath mein hai"
  if (restLine) restLine.textContent = "Strip bench par resting hai — P dabao ya strip click karo fresh strip uthane ke liye.";
  syncLitmusPanel(); updateLitmusHoverHint(null); syncOrbitInteractionLock(); savePlacedTools();
}

function toggleLitmusTool(forceState) {
  isLitmusToolActive = typeof forceState === "boolean" ? forceState : !isLitmusToolActive;
  if (isLitmusToolActive) {
    toolPlaced.litmus = true; savePlacedTools();
    if (isPlacementActive) togglePlacementMode(false);
    if (isPipetteToolActive) togglePipetteTool(false);
    if (isGasSyringeToolActive) toggleGasSyringeTool(false);
    if (isThermometerToolActive) toggleThermometerTool(false);
    if (isPhMeterToolActive) togglePhMeterTool(false);
    if (isSpatulaToolActive) toggleSpatulaTool(false);
    pickLitmusStrip(); // v2.21.1 card click = strip in hand (pick)
  } else {
    parkToolResting("litmus"); // stays on bench, never despawns (v2.20 rule)
    updateLitmusHoverHint(null);
  }
  $("#card-litmus")?.classList.toggle("is-active", isLitmusToolActive);
  if (litmus3DGroup) litmus3DGroup.visible = toolPlaced.litmus;
  syncLitmusPanel(); syncOrbitInteractionLock();
  updateApparatusActionDock(activeApparatusType);
}

// Dip the strip into a vessel (click / D / panel button all land here).
// Real litmus: blue→red in acid (pH < ~4.5), red→blue in base
// (pH > ~8.3), no clear change near neutral. Indicator, not exact pH.
function dipLitmusStrip(targetOverride = null) {
  if (!isLitmusToolActive) toggleLitmusTool(true);
  if (!isLitmusHeld && !targetOverride) pickLitmusStrip(); // button path: fresh strip first
  const selected = activeApparatusMap.get(selectedApparatusId);
  const target = targetOverride
    || (litmusTargetApparatus?.liquid ? litmusTargetApparatus : null)
    || (selected?.liquid && selected.liquid.volumeMl > 0.005 ? selected : null)
    || [...activeApparatusMap.values()].find(i => !i.deleted && i.liquid && i.liquid.volumeMl > 0.005);
  if (!target?.liquid) { showToast("Pehle kisi vessel mein liquid dalo, phir litmus dip karo"); return false; }
  if (target.liquid.volumeMl <= 0.005) { showToast(`${getApparatusDisplayName(target)} (${target.id}) khali hai — pehle liquid dalo, phir dip karo`); return false; }
  syncLiquidChemistry(target);
  const ph = target.liquid.pH;
  const before = litmusStripKind;
  let after = before, verdict;
  if (ph < 4.5) { after = "red"; verdict = "ACID hai"; }
  else if (ph > 8.3) { after = "blue"; verdict = "BASE hai"; }
  else verdict = "neutral ke qareeb hai — litmus par saaf change nahi";
  const changed = after !== before;
  isLitmusHeld = false;
  litmusTargetApparatus = null;
  litmusStripUsed = true;
  litmusDippedVesselId = target.id;
  litmusStripBenchPos = null;
  if (litmusStripMesh) litmusStripMesh.material.color.setHex(LITMUS_COLORS[after]);
  poseLitmusStripInVessel(target); // colour changes IN the vessel, strip rests there
  const range = ph < 4.5 ? "pH lagbhag 4.5 se kam" : (ph > 8.3 ? "pH lagbhag 8.3 se zyada" : "pH lagbhag 4.5–8.3 ke darmiyan");
  const text = changed
    ? `${before === "red" ? "Red" : "Blue"} strip → ${after === "red" ? "RED" : "BLUE"} ho gayi (${target.id}) — liquid ${verdict}, ${range}. Exact pH ke liye pH Meter use karo. P = fresh strip.`
    : `${before === "red" ? "Red" : "Blue"} strip ${before} hi rahi (${target.id}) — liquid ${verdict}, ${range}. Exact pH ke liye pH Meter use karo. P = fresh strip.`;
  litmusLastResult = { kind: before, before, after, changed, verdict, vesselId: target.id, ph, text };
  const line = $("#litmus-result-line");
  if (line) line.textContent = text;
  showToast(text, 5600);
  playLabImpactSound("glass_metal");
  syncLitmusPanel(); updateLitmusHoverHint(null); syncOrbitInteractionLock(); savePlacedTools();
  return true;
}

// ── Filtration ────────────────────────────────────────────────────────
// v2.22.0 — reliable funnel seating on EVERY vessel. Abuzer: "filter
// paper kisi bhi equipment mein set nahi ho raha". Diagnosis: card-drag
// onto a vessel was rejected as a collision, bench-drag collision kept
// the funnel beside vessels, and only the FILTER button teleported it
// over the receiver. Now: drag funnel (card or bench) onto any vessel
// mouth -> snaps seated (stem in mouth, cone scaled to mouth, stand
// hidden); drag away -> bench rest on its stand. Seated state persists.
const FUNNEL_SEAT_TYPES = ["beaker", "flask", "testtube", "roundflask", "dish"];
function isFunnelSeatVessel(item) {
  return !!item && !item.deleted && !!item.liquid && FUNNEL_SEAT_TYPES.includes(item.type);
}
function vesselMouthDiameterMm(vessel) {
  return vessel.preset.neckDiameterMm || vessel.preset.diameterMm;
}
function funnelSeatScale(vessel) {
  // Cone/stem sized to the mouth: narrow test-tube/flask necks get a
  // smaller funnel (stem still fits), wide beaker/dish mouths full size.
  return Math.max(0.52, Math.min(1.05, vesselMouthDiameterMm(vessel) / 68));
}
function vesselTopWorldY(vessel) {
  return getVesselBaseY(vessel) + vessel.preset.heightMm * SCALE_FACTOR;
}
function getFunnelSeatedOn(vesselId, exceptFunnelId = null) {
  for (const it of activeApparatusMap.values()) {
    if (!it.deleted && it.type === "funnel" && it.seatedOnVesselId === vesselId && it.id !== exceptFunnelId) return it;
  }
  return null;
}
function setFunnelStandVisible(funnel, visible) {
  funnel.group?.traverse(c => { if (c.userData.isFunnelStand) c.visible = visible; });
}
// Seat pose only (no toast/save): stem tip inside the mouth, cone above rim.
function applyFunnelSeatPose(funnel, vessel) {
  const s = funnelSeatScale(vessel);
  funnel.seatedOnVesselId = vessel.id;
  funnel.position.x = vessel.position.x;
  funnel.position.z = vessel.position.z;
  // Stem tip sits 0.12*s above group origin (v2.24 long stem); insert below rim.
  const insert = Math.min(0.3, vessel.preset.heightMm * SCALE_FACTOR * 0.32);
  funnel.baseY = vesselTopWorldY(vessel) - insert - 0.12 * s;
  funnel.group.scale.setScalar(s);
  funnel.group.position.set(funnel.position.x, funnel.baseY, funnel.position.z);
  setFunnelStandVisible(funnel, false);
}
function unseatFunnelToBench(funnel, x, z) {
  funnel.seatedOnVesselId = null;
  funnel.position.x = x; funnel.position.z = z;
  funnel.baseY = 0;
  funnel.group.scale.setScalar(1);
  funnel.group.position.set(x, 0, z);
  setFunnelStandVisible(funnel, true);
}
function seatFunnelOnVessel(funnel, vessel, { announce = true } = {}) {
  if (!funnel || !isFunnelSeatVessel(vessel)) return false;
  const occupant = getFunnelSeatedOn(vessel.id, funnel.id);
  if (occupant) {
    if (announce) showToast(`${vessel.id} par pehle se ${occupant.id} funnel set hai — pehle use hatao`, 4200);
    return false;
  }
  applyFunnelSeatPose(funnel, vessel);
  selectApparatus(funnel.id, { focus: false });
  syncFilterPanel(); saveBenchApparatus(); markShadowMapDirty();
  if (announce) {
    playLabImpactSound("glass_metal");
    showToast(`Filter funnel set on ${getApparatusDisplayName(vessel)} (${vessel.id}) — ab source vessel choose karke FILTER dabao`, 5200);
  }
  return true;
}
// Nearest seatable vessel to an XZ point (pointer aim or funnel centre).
// Generous radius = reliable for a beginner's drag, incl. narrow tubes.
function findFunnelSeatCandidate(x, z, exceptFunnelId = null) {
  let best = null, bestD = Infinity;
  for (const v of activeApparatusMap.values()) {
    if (!isFunnelSeatVessel(v)) continue;
    const d = Math.hypot(x - v.position.x, z - v.position.z);
    const reach = Math.max(v.radiusWorld + 0.34, 0.72);
    if (d <= reach && d < bestD) { best = v; bestD = d; }
  }
  if (!best) return null;
  return { vessel: best, occupiedBy: getFunnelSeatedOn(best.id, exceptFunnelId) };
}
// Pointer aim-assist: the bench-plane ray through a vessel's screen image
// lands BEHIND the vessel, so XZ distance alone misses the seat the user
// is visibly aiming at (probe v2.22.0 card-drag FAIL). Raycast first:
// pointer over the vessel visual (or its seated funnel) = that vessel.
function findFunnelSeatCandidateAtPointer(evt, exceptFunnelId = null) {
  // Nearest vessel MOUTH on screen wins (crowded bench: a dish behind a
  // flask must still be seatable by aiming at its visible mouth).
  if (camera && renderer) {
    const rect = renderer.domElement.getBoundingClientRect();
    let best = null, bestPx = 120;
    for (const v of activeApparatusMap.values()) {
      if (!isFunnelSeatVessel(v)) continue;
      const p = new THREE.Vector3(v.position.x, vesselTopWorldY(v), v.position.z).project(camera);
      if (p.z > 1) continue;
      const sx = rect.left + (p.x * 0.5 + 0.5) * rect.width;
      const sy = rect.top + (-p.y * 0.5 + 0.5) * rect.height;
      const d = Math.hypot(evt.clientX - sx, evt.clientY - sy);
      if (d < bestPx) { best = v; bestPx = d; }
    }
    if (best) return { vessel: best, occupiedBy: getFunnelSeatedOn(best.id, exceptFunnelId) };
  }
  // Scan ALL hits: the dragged funnel itself is under the pointer and
  // must not block the vessel behind it (round-flask drag FAIL).
  updateRaycasterFromPointer(evt);
  const groups = getAllActiveApparatus().filter(it => !it.deleted && it.group).map(it => it.group);
  const hits = raycaster.intersectObjects(groups, true);
  for (const hit of hits) {
    let curr = hit.object;
    while (curr && !curr.userData.beakerId) curr = curr.parent;
    const rec = curr?.userData.beakerId ? activeApparatusMap.get(curr.userData.beakerId) : null;
    if (!rec || rec.id === exceptFunnelId) continue;
    if (isFunnelSeatVessel(rec)) {
      return { vessel: rec, occupiedBy: getFunnelSeatedOn(rec.id, exceptFunnelId) };
    }
    if (rec.type === "funnel" && rec.seatedOnVesselId) {
      const vessel = activeApparatusMap.get(rec.seatedOnVesselId);
      if (isFunnelSeatVessel(vessel)) {
        return { vessel, occupiedBy: getFunnelSeatedOn(vessel.id, exceptFunnelId) };
      }
    }
  }
  const aimPt = raycastPlaneIntersection(evt, _benchPlane);
  return aimPt ? findFunnelSeatCandidate(aimPt.x, aimPt.z, exceptFunnelId) : null;
}
function updateFilterHoverLine(text) {
  const line = $("#filter-hover-line");
  if (!line) return;
  if (text) { line.textContent = text; line.hidden = false; }
  else line.hidden = true;
}
function getSeparationVessels() {
  return [...activeApparatusMap.values()].filter(i => !i.deleted && i.liquid);
}
function getSelectedFunnel() {
  const sel = activeApparatusMap.get(selectedApparatusId);
  if (sel?.type === "funnel") return sel;
  return [...activeApparatusMap.values()].find(i => !i.deleted && i.type === "funnel") || null;
}
function syncFilterPanel() {
  const srcSel = $("#filter-source-select"), recSel = $("#filter-receiver-select");
  if (!srcSel || !recSel) return;
  const vessels = getSeparationVessels();
  const keep = (sel, prefer) => {
    const cur = sel.value;
    sel.innerHTML = vessels.map(v => `<option value="${v.id}">${v.id} · ${getApparatusDisplayName(v)} · ${Math.round(v.liquid.volumeMl)} mL</option>`).join("");
    if (vessels.some(v => v.id === cur)) sel.value = cur;
    else if (prefer && vessels.some(v => v.id === prefer)) sel.value = prefer;
  };
  const withPile = vessels.find(v => solidPileTotalG(v) > 0.005);
  const funnel = getSelectedFunnel();
  const seatedVessel = funnel?.seatedOnVesselId ? activeApparatusMap.get(funnel.seatedOnVesselId) : null;
  keep(srcSel, withPile?.id || vessels.find(v => v.id !== seatedVessel?.id)?.id || vessels[0]?.id);
  keep(recSel, seatedVessel?.id || vessels.find(v => v.id !== srcSel.value && v.liquid.volumeMl <= 0.005)?.id || vessels.find(v => v.id !== srcSel.value)?.id);
  // v2.23.0 — do NOT force Into back to the seated vessel: that made the
  // dropdown refuse every other choice (live quirk). User's Into choice
  // stands; FILTER/Set moves the funnel there (see runFiltration).
  const seatLine = $("#filter-seat-line");
  if (seatLine) {
    seatLine.textContent = !funnel
      ? "1 · Filter Funnel card ko bench par drag karo, phir funnel ko kisi vessel (beaker / flask / test tube / round flask / dish) ke munh par drag karo — wahi set ho jayega."
      : seatedVessel
        ? `1 · Funnel set hai: ${getApparatusDisplayName(seatedVessel)} (${seatedVessel.id}) ke munh par. 2 · Source choose karo (panel ya source vessel click). 3 · FILTER dabao. Funnel hatana ho to use drag karke bench par rakho.`
        : `1 · ${funnel.id} bench par hai — use drag karke kisi vessel ke munh par rakho, ya neeche Into vessel choose karke "Set funnel" dabao.`;
  }
  const line = $("#filter-residue-line");
  if (line) {
    const residue = funnel ? solidPileTotalG(funnel) : 0;
    line.textContent = !funnel
      ? "Pehle Filter Funnel bench par add karo (card drag / double-click)."
      : residue > 0.005
        ? `Residue filter paper par: ${solidPileLabel(funnel)} — spatula se scoop karke tol sakte ho.`
        : "Filter paper khali hai — funnel vessel par set karo, source choose karke FILTER dabao.";
  }
}

// Filter source → receiver through the funnel. Liquid + dissolved
// solid (filtrate) moves; undissolved piles stay on the paper
// (residue). Volume and grams conserved exactly.
// Beginner button path: seat the funnel on the chosen Into vessel.
function seatFunnelOnSelectedReceiver() {
  const funnel = getSelectedFunnel();
  if (!funnel) { showToast("Pehle Filter Funnel bench par add karo (card drag karo)"); return false; }
  const receiver = activeApparatusMap.get($("#filter-receiver-select")?.value);
  if (!isFunnelSeatVessel(receiver)) { showToast("Into mein beaker / flask / test tube / round flask / dish choose karo"); return false; }
  return seatFunnelOnVessel(funnel, receiver);
}

function runFiltration() {
  const funnel = getSelectedFunnel();
  if (!funnel) { showToast("Pehle Filter Funnel bench par add karo"); return false; }
  const source = activeApparatusMap.get($("#filter-source-select")?.value);
  // Seated vessel IS the receiver (real setup); panel Into is the fallback
  // and seats the funnel there first instead of teleporting mid-filter.
  const seated = funnel.seatedOnVesselId ? activeApparatusMap.get(funnel.seatedOnVesselId) : null;
  // v2.23.0 — an explicit Into choice different from the seated vessel
  // wins: the funnel moves there first (dropdown must mean something).
  const chosen = activeApparatusMap.get($("#filter-receiver-select")?.value);
  const receiver = (isFunnelSeatVessel(chosen) && chosen.id !== source?.id) ? chosen
    : isFunnelSeatVessel(seated) ? seated : chosen;
  if (!source?.liquid || !receiver?.liquid) { showToast("Source aur receiver vessel choose karo"); return false; }
  if (source.id === receiver.id) { showToast("Source aur receiver alag vessel hone chahiye"); return false; }
  if (source.liquid.volumeMl <= 0.005 && solidPileTotalG(source) <= 0.005) {
    showToast(`${source.id} khali hai — filter karne ko kuch nahi`); return false;
  }
  if (isLiquidFrozen(source)) { showToast(`${source.id} frozen hai — pehle melt karo, phir filter karo`); return false; }
  const roomMl = receiver.capacityMl - receiver.liquid.volumeMl;
  if (source.liquid.volumeMl > roomMl + 0.01) {
    showToast(`${receiver.id} mein sirf ${Math.round(roomMl)} mL jagah hai, source mein ${Math.round(source.liquid.volumeMl)} mL hai — bara receiver lo`, 4800);
    return false;
  }
  if (filtrationAnim) { showToast("Filtration chal rahi hai — liquid paper se guzar raha hai, thora wait karo", 3600); return false; }
  // Funnel seats on the receiver mouth (real setup) and stays there.
  if (!seatFunnelOnVessel(funnel, receiver, { announce: false })) return false;
  // v2.23.0 — VISIBLE filtration (Abuzer: numbers exact thay lekin
  // screen par kuch nazar nahi aata tha). Liquid now drains over a few
  // seconds: stream + drips through the paper, source level falls,
  // receiver level rises, residue builds on the paper. Mass/volume
  // conserved at every instant; exact final state as before.
  ensureLiquidChemistry(source); ensureLiquidChemistry(receiver);
  const recvComp0 = totalLiquidComposition(receiver);
  if (receiver.liquid.layers) { receiver.liquid.layers = null; receiver.liquid.mixedness = 1; }
  receiver.liquid.chemComposition = recvComp0;
  const filtrateMl = source.liquid.volumeMl;
  if (filtrateMl > 0.005 && receiver.liquid.volumeMl <= 0.005) {
    receiver.liquid.color.copy(source.liquid.color);
    receiver.liquid.temperatureC = source.liquid.temperatureC;
  }
  filtrationAnim = {
    funnel, source, receiver,
    t: 0, dur: Math.max(3, Math.min(6, 2.5 + filtrateMl / 60)),
    filtrateMl,
    residueBefore: { ...ensureSolidPiles(source) },
    funnelPiles0: { ...ensureSolidPiles(funnel) },
    comp: totalLiquidComposition(source),
    recvComp0, recvVolBefore: receiver.liquid.volumeMl,
    streamGroup: buildFiltrationStream(source.liquid.color),
  };
  source.liquid.layers = null; source.liquid.mixedness = 1;
  selectApparatus(funnel.id, { focus: false });
  showToast(`Filtering ${source.id} → ${receiver.id}: liquid filter paper se guzar raha hai…`, 4200);
  playLabImpactSound("glass_metal");
  return true;
}

// v2.23.0 — filtration stream/drips visual (scene-level, follows funnel).
let filtrationAnim = null;
function buildFiltrationStream(color) {
  const g = new THREE.Group(); g.name = "FiltrationStream";
  const mat = new THREE.MeshPhysicalMaterial({ color: color.clone().lerp(new THREE.Color(0xe8f4fc), 0.35),
    roughness: 0.1, transparent: true, opacity: 0.8, depthWrite: false });
  const stream = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 1, 10, 1, true), mat);
  stream.name = "Stream"; stream.renderOrder = 4; g.add(stream);
  for (let i = 0; i < 7; i++) {
    const drip = new THREE.Mesh(new THREE.SphereGeometry(0.02, 10, 8), mat);
    drip.name = `Drip${i}`; drip.scale.y = 1.5; drip.renderOrder = 4; g.add(drip);
  }
  scene?.add(g);
  return g;
}
function tickFiltrationAnim(dt) {
  const a = filtrationAnim;
  if (!a) return;
  if (a.source.deleted || a.receiver.deleted || a.funnel.deleted) {
    a.streamGroup?.parent?.remove(a.streamGroup);
    filtrationAnim = null;
    return;
  }
  a.t += Math.max(0, dt);
  const p = Math.min(1, a.t / a.dur);
  const { source, receiver, funnel } = a;
  // Volumes + dissolved composition move proportionally (conserved).
  source.liquid.volumeMl = a.filtrateMl * (1 - p);
  source.liquid.chemComposition = addChemComposition(emptyChemComposition(), a.comp, 1 - p);
  receiver.liquid.volumeMl = a.recvVolBefore + a.filtrateMl * p;
  receiver.liquid.chemComposition = addChemComposition(a.recvComp0, a.comp, p);
  // Residue builds on paper as source pile drains away.
  const srcPiles = {}, funPiles = { ...a.funnelPiles0 };
  for (const [sid, g] of Object.entries(a.residueBefore)) {
    if (g <= 0.005) continue;
    if (g * (1 - p) > 0.005) srcPiles[sid] = g * (1 - p);
    funPiles[sid] = (funPiles[sid] || 0) + g * p;
  }
  source.solidPiles = srcPiles; funnel.solidPiles = funPiles;
  source._solidPileSig = null; funnel._residueSig = null;
  syncLiquidChemistry(source); syncLiquidChemistry(receiver);
  updateApparatusLiquid(source); updateApparatusLiquid(receiver);
  syncSolidPileVisual(source); syncFilterResidueVisual(funnel);
  setFilterPaperWet(funnel, 0.25 + 0.75 * p); // v2.24 paper wets as liquid passes
  // Stream: paper cone bottom -> receiver surface; drips fall stem->surface.
  const s = funnel.group.scale.x || 1;
  const x = funnel.position.x, z = funnel.position.z;
  const paperY = funnel.baseY + 0.88 * s; // v2.24 pleated paper bottom
  const tipY = funnel.baseY + 0.12 * s; // v2.24 long stem tip
  const info = getLiquidSurfaceInfo(receiver);
  const surfY = getVesselBaseY(receiver) + Math.max(info.surfaceY, info.bottomY + 0.02);
  const stream = a.streamGroup?.children.find(c => c.name === "Stream");
  if (stream) {
    const top = paperY, bot = Math.max(surfY, tipY - 0.02);
    stream.scale.y = Math.max(0.01, top - bot);
    stream.position.set(x, (top + bot) / 2, z);
    stream.visible = p < 0.985;
  }
  a.streamGroup?.children.forEach((c, i) => {
    if (!c.name.startsWith("Drip")) return;
    const phase = (a.t * 1.6 + i / 7) % 1;
    c.position.set(x, tipY - phase * Math.max(0.02, tipY - surfY), z);
    c.visible = p < 0.97 && tipY > surfY + 0.03;
  });
  if (p >= 1) finishFiltrationAnim();
}
function finishFiltrationAnim() {
  const a = filtrationAnim;
  if (!a) return;
  filtrationAnim = null;
  const { source, receiver, funnel } = a;
  // Exact final state (identical to pre-v2.23 instant transfer).
  source.liquid.volumeMl = 0;
  source.liquid.chemComposition = emptyChemComposition();
  receiver.liquid.volumeMl = a.recvVolBefore + a.filtrateMl;
  receiver.liquid.chemComposition = addChemComposition(a.recvComp0, a.comp);
  source.solidPiles = {};
  const funPiles = { ...a.funnelPiles0 };
  for (const [sid, g] of Object.entries(a.residueBefore)) {
    if (g > 0.005) funPiles[sid] = (funPiles[sid] || 0) + g;
  }
  funnel.solidPiles = funPiles;
  source._solidPileSig = null; funnel._residueSig = null;
  syncLiquidChemistry(source); syncLiquidChemistry(receiver);
  updateApparatusLiquid(source); updateApparatusLiquid(receiver);
  syncSolidPileVisual(source); syncFilterResidueVisual(funnel); setFilterPaperWet(funnel, 1);
  syncVesselThermalBadge(source, true); syncVesselThermalBadge(receiver, true);
  a.streamGroup?.parent?.remove(a.streamGroup);
  const residueG = Object.values(a.residueBefore).reduce((x, g) => x + g, 0);
  updateUI(); syncFilterPanel(); saveBenchApparatus();
  showToast(residueG > 0.005
    ? `Filtered: ${Math.round(a.filtrateMl)} mL filtrate ${receiver.id} mein, ${formatGrams(residueG)} residue filter paper par. Dissolved solid liquid ke saath gaya.`
    : `Filtered: ${Math.round(a.filtrateMl)} mL ${receiver.id} mein gaya, paper par kuch nahi ruka — solid dissolved tha, wo liquid ke saath guzar gaya.`, 6200);
}

// Scoop residue / crystals with the spatula at exact grams (dose auto-set).
function scoopSeparationSolid(item, label) {
  if (!item) { showToast(`Pehle ${label} bench par add karo`); return false; }
  const piles = ensureSolidPiles(item);
  const solidId = dominantSolidId(item);
  if (!solidId || piles[solidId] <= 0.005) { showToast(`${label} par koi solid nahi hai`); return false; }
  if (spatulaLoad.grams > 0.001 && spatulaLoad.solidId !== solidId) {
    showToast(`Spatula par pehle se ${formatGrams(spatulaLoad.grams)} hai — pehle Drop/Return karo`, 4200);
    return false;
  }
  const grams = Math.round(piles[solidId] * 1000) / 1000;
  setSpatulaDose(Math.min(100, Math.max(0.1, grams)), false);
  if (!loadSpatula(solidId, grams, `from ${label} (${item.id})`)) return false;
  piles[solidId] = Math.max(0, piles[solidId] - grams);
  if (piles[solidId] <= 0.005) delete piles[solidId];
  item._solidPileSig = null; item._residueSig = null;
  syncSolidPileVisual(item); syncFilterResidueVisual(item);
  if (item.type === "funnel") setFilterPaperWet(item, 0); // fresh dry paper after scoop
  if (!isSpatulaToolActive) toggleSpatulaTool(true);
  syncFilterPanel(); syncDishPanel(); saveBenchApparatus();
  return true;
}

// ── Evaporating dish / crystallisation ────────────────────────────────
function getSelectedDish() {
  const sel = activeApparatusMap.get(selectedApparatusId);
  if (sel?.type === "dish") return sel;
  return [...activeApparatusMap.values()].find(i => !i.deleted && i.type === "dish") || null;
}
function syncDishPanel() {
  const line = $("#dish-status-line");
  if (!line) return;
  const dish = getSelectedDish();
  if (!dish) { line.textContent = "Pehle Evaporating Dish bench par add karo (card double-click / drag)."; return; }
  const crystals = solidPileTotalG(dish);
  const vol = dish.liquid?.volumeMl ?? 0;
  line.textContent = crystals > 0.005
    ? `${dish.id}: crystals ${solidPileLabel(dish)} · liquid ${Math.round(vol)} mL bacha hai${vol > 0.5 ? " (mother liquor)" : " — dry hai, burner band karo"}. Spatula se scoop karke tol lo.`
    : vol > 0.005
      ? `${dish.id}: ${Math.round(vol)} mL solution hai — dish burner par rakho, halki aanch do, pani urega aur crystals banenge.`
      : `${dish.id} khali hai — dropper se solution dalo, dish burner par rakho, halki aanch do.`;
}

// Place the dish on a burner (beginner path; dragging also works).
function placeDishOnBurner() {
  const dish = getSelectedDish();
  if (!dish) { showToast("Pehle Evaporating Dish bench par add karo"); return false; }
  const burner = [...activeApparatusMap.values()].find(i => !i.deleted && i.type === "burner" && !getVesselMountedOnBurner(i.id));
  if (!burner) { showToast("Pehle Heating & Weighing se Burner add karo, phir dish us par rakho", 4600); return false; }
  dish.mountedOnBurnerId = burner.id;
  dish.mountedOnScaleId = dish.mountedOnStirrerId = dish.mountedOnFreezerId = null;
  dish.position.x = burner.position.x; dish.position.z = burner.position.z;
  dish.baseY = burner.burnerState?.crownWorldY ?? 1.48;
  dish.group.position.set(dish.position.x, dish.baseY, dish.position.z);
  selectApparatus(dish.id, { focus: false });
  updateUI(); syncDishPanel(); saveBenchApparatus();
  showToast(`Evaporating Dish ${dish.id} burner par hai — halki aanch do, pani urega, crystals banenge`);
  return true;
}

// Crystallisation: as water evaporates (boil-off), dissolved solid past
// its solubility limit comes out as crystals (solid pile). Exact moles
// move composition → pile, so grams are conserved. Runs inside
// tickDissolving's loop via this helper.
const SPECIES_TO_SOLID = { nacl: "nacl", cuso4: "cuso4", sugar: "sugar", naoh: "naoh" };
function tickCrystallisation(item) {
  const liq = item.liquid;
  if (!liq || isLiquidFrozen(item)) return false;
  ensureLiquidChemistry(item);
  let changed = false;
  for (const [species, solidId] of Object.entries(SPECIES_TO_SOLID)) {
    const solid = SOLID_STOCK[solidId];
    const dissolvedG = (liq.chemComposition[species] || 0) * solid.molarMassG;
    if (dissolvedG <= 0.005) continue;
    const canHoldG = (solid.solubilityG100ml * Math.max(0, liq.volumeMl)) / 100;
    const excessG = dissolvedG - canHoldG;
    if (excessG <= 0.005) continue;
    const moles = excessG / solid.molarMassG;
    liq.chemComposition[species] = Math.max(0, liq.chemComposition[species] - moles);
    const piles = ensureSolidPiles(item);
    piles[solidId] = (piles[solidId] || 0) + excessG;
    changed = true;
    if (!item._crystalToastShown) {
      item._crystalToastShown = true;
      showToast(`Crystals ban rahe hain ${item.id} mein — pani ur raha hai, ${solid.formula} solid ho raha hai. Poora dry hone se pehle burner band karna.`, 5600);
    }
  }
  if (changed) {
    syncLiquidChemistry(item);
    item._solidPileSig = null;
    syncSolidPileVisual(item);
    syncDishPanel();
  }
  // Overheat honesty: dry crystals on a hot dish can scorch/decompose.
  const pilesG = solidPileTotalG(item);
  if (item.type === "dish" && pilesG > 0.005 && liq.volumeMl <= 0.5 && (liq.temperatureC ?? 0) > 180 && !item._dishScorchWarned) {
    item._dishScorchWarned = true;
    showToast(`⚠ ${item.id} dry hai aur ${Math.round(liq.temperatureC)} °C garam — burner band karo, crystals scorch ho sakte hain!`, 5200);
  } else if ((liq.temperatureC ?? 0) < 120) {
    item._dishScorchWarned = false;
  }
  return changed;
}


function toggleThermometerTool(forceState) {
  const previousActive = isThermometerToolActive;
  isThermometerToolActive = typeof forceState === "boolean" ? forceState : !isThermometerToolActive;

  if (isThermometerToolActive) {
    toolPlaced.thermometer = true; savePlacedTools(); // v2.20.0
    if (isPlacementActive) togglePlacementMode(false);
    // v2.14.6 — one tool in hand: activating the thermometer parks the syringe.
    if (isGasSyringeToolActive) toggleGasSyringeTool(false);
    // v2.14.8 — symmetric one-tool-in-hand: activating the thermometer also
    // parks the dropper, or the dropper steals the scene click back.
    if (isPipetteToolActive) togglePipetteTool(false);
    if (isPhMeterToolActive) togglePhMeterTool(false);
    if (isSpatulaToolActive) toggleSpatulaTool(false); // v2.17.0
    if (isLitmusToolActive) toggleLitmusTool(false); // v2.21.0
    // v2.14.11 — a card click re-holds even a mounted tool (see dropper).
    isThermometerHeld = true;
    thermometerMountedContainerId = null;
    syncOrbitInteractionLock();
  } else {
    // v2.20.0 — park resting (bench or STILL DIPPED in vessel), never despawn.
    restoreApparatusHighlightRing(thermometerTargetApparatus);
    thermometerTargetApparatus = null;
    parkToolResting("thermometer");
    syncOrbitInteractionLock();
  }

  const card = $("#card-thermometer");
  const plusBtn = $("#plus-thermometer");
  const hud = $("#thermometer-hud");
  const sceneElem = $("#scene");

  card?.classList.toggle("is-active", isThermometerToolActive);
  plusBtn?.classList.toggle("is-active", isThermometerToolActive);
  plusBtn?.setAttribute("aria-pressed", String(isThermometerToolActive));

  sceneElem?.classList.toggle("is-thermometer", isThermometerToolActive);
  if (hud) {
    const isThermometerInUse = (isThermometerToolActive && isThermometerHeld) ||
      Boolean(thermometerMountedContainerId) || // v2.20.0 dipped stays + reads
      (activeDragSession && activeDragSession.toolType === "thermometer");
    hud.hidden = !isThermometerInUse;
  }

  if (thermometer3DGroup) {
    thermometer3DGroup.visible = toolPlaced.thermometer; // v2.20.0
  }

  if (thermometerGroundReticle) {
    thermometerGroundReticle.visible = isThermometerToolActive && isThermometerHeld;
    if (thermometer3DGroup) {
      thermometerGroundReticle.position.set(thermometer3DGroup.position.x, 0.006, thermometer3DGroup.position.z);
    }
  }

  const primaryLabel = $("#primary-btn-label");
  if (primaryLabel && activeApparatusType === "thermometer") {
    primaryLabel.textContent = isThermometerToolActive ? "Thermometer Active in Lab" : "Use Thermometer Tool";
  }

  const studioBtnLabel = $("#thermo-studio-btn-label");
  if (studioBtnLabel) {
    studioBtnLabel.textContent = isThermometerToolActive ? "Thermometer Active in Lab" : "Use Thermometer Tool";
  }

  updateThermometerVisuals();
  updateThermometerHud();
}


// ── v2.15 pH METER (thermometer twin) ────────────────────────────────────
function initPhMeter3DModel() {
  phMeter3DGroup = new THREE.Group();
  phMeter3DGroup.name = "LaboratoryPhMeter";
  phMeter3DGroup.userData.beakerId = "phmeter";

  // v2.15.5 palette: same lab family as burner/stirrer — graphite head,
  // brushed/satin steel, gold trim. No teal. Zone colour lives only on
  // the electrode bulb + screen digits (acid/base meaning).
  const tealBody = new THREE.MeshStandardMaterial({ color: 0x232a34, metalness: 0.42, roughness: 0.36 });
  const slate = new THREE.MeshStandardMaterial({ color: 0x5c6774, metalness: 0.82, roughness: 0.28 });
  const steel = new THREE.MeshStandardMaterial({ color: 0xc2ccd8, roughness: 0.22, metalness: 0.9 });
  const mintMat = new THREE.MeshStandardMaterial({ color: 0xc8a464, emissive: 0x8a6a2f, emissiveIntensity: 0.3, roughness: 0.24, metalness: 0.9 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xbfe3f2, roughness: 0.08, metalness: 0.02,
    transparent: true, opacity: 0.45
  });
  const sensorMat = new THREE.MeshPhysicalMaterial({
    color: 0x22c55e, roughness: 0.14, metalness: 0.05,
    transparent: true, opacity: 0.92, emissive: 0x14532d, emissiveIntensity: 0.4
  });

  // Electrode bulb (zone-coloured sensor tip) + glass membrane stem with
  // inner silver wire visible through the glass.
  phMeterSensorMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.03, 0.42, 32), sensorMat);
  phMeterSensorMesh.position.y = 0.24;
  phMeter3DGroup.add(phMeterSensorMesh);

  const tip = new THREE.Mesh(new THREE.SphereGeometry(0.056, 32, 20), sensorMat);
  tip.position.y = 0.045;
  tip.scale.y = 1.3;
  phMeter3DGroup.add(tip);

  const junction = new THREE.Mesh(new THREE.TorusGeometry(0.042, 0.011, 10, 32), mintMat);
  junction.rotation.x = Math.PI / 2;
  junction.position.y = 0.47;
  phMeter3DGroup.add(junction);

  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.92, 32), glassMat);
  stem.position.y = 0.86;
  phMeter3DGroup.add(stem);

  const innerWire = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.86, 12), steel);
  innerWire.position.y = 0.86;
  phMeter3DGroup.add(innerWire);

  // Printed label band around the stem.
  const labelCanvas = document.createElement("canvas");
  labelCanvas.width = 1024; // v2.15.6 HD (design 512x96 via transform)
  labelCanvas.height = 192;
  const lx = labelCanvas.getContext("2d");
  if (lx) {
    lx.setTransform(2, 0, 0, 2, 0, 0);
    lx.fillStyle = "#232a34";
    lx.fillRect(0, 0, 512, 96);
    lx.fillStyle = "#e8cf9a";
    lx.font = "bold 44px ui-sans-serif, system-ui, sans-serif";
    lx.textAlign = "center";
    lx.textBaseline = "middle";
    lx.fillText("pH ELECTRODE · 0–14", 256, 50);
    const labelTex = hdDisplayTexture(new THREE.CanvasTexture(labelCanvas));
    const label = new THREE.Mesh(
      new THREE.CylinderGeometry(0.054, 0.054, 0.16, 32, 1, true),
      new THREE.MeshStandardMaterial({ map: labelTex, roughness: 0.4, metalness: 0.1 })
    );
    label.position.y = 1.08;
    phMeter3DGroup.add(label);
  }

  // Grip rings above the label.
  for (let i = 0; i < 3; i++) {
    const grip = new THREE.Mesh(new THREE.TorusGeometry(0.056, 0.013, 10, 32), i === 1 ? mintMat : slate);
    grip.rotation.x = Math.PI / 2;
    grip.position.y = 1.22 + i * 0.055;
    phMeter3DGroup.add(grip);
  }

  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.078, 0.09, 32), steel);
  collar.position.y = 1.4;
  phMeter3DGroup.add(collar);

  // Head: chamfered graphite body + gold cap + steel screen bezel + live
  // canvas screen (exact pH digits drawn by updatePhHud, cached).
  const head = new THREE.Mesh(createChamferBoxGeometry(0.4, 0.54, 0.14, 0.03), tealBody);
  head.position.y = 1.7;
  head.castShadow = true;
  phMeter3DGroup.add(head);

  const cap = new THREE.Mesh(createChamferBoxGeometry(0.34, 0.07, 0.12, 0.02), mintMat);
  cap.position.y = 2.0;
  phMeter3DGroup.add(cap);

  const bezel = new THREE.Mesh(createChamferBoxGeometry(0.33, 0.26, 0.02, 0.01), slate);
  bezel.position.set(0, 1.8, 0.072);
  phMeter3DGroup.add(bezel);

  phScreenCanvas = document.createElement("canvas");
  phScreenCanvas.width = 1024; // v2.15.6 HD (was 256x176 — blurry on zoom)
  phScreenCanvas.height = 704;
  phScreenTexture = hdDisplayTexture(new THREE.CanvasTexture(phScreenCanvas));
  phScreenLastText = "";
  const screenMat = new THREE.MeshBasicMaterial({ map: phScreenTexture, toneMapped: false });
  phMeterScreenMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.206), screenMat);
  phMeterScreenMesh.position.set(0, 1.8, 0.092);
  phMeter3DGroup.add(phMeterScreenMesh);
  drawPhScreen(null, "#d8b978");

  const btnColors = [0xc8a464, 0xd8b978, 0x5c6774];
  for (let i = -1; i <= 1; i++) {
    const btn = new THREE.Mesh(
      new THREE.CylinderGeometry(0.034, 0.034, 0.02, 24),
      new THREE.MeshStandardMaterial({ color: btnColors[i + 1], roughness: 0.32, metalness: 0.25, emissive: btnColors[i + 1], emissiveIntensity: 0.18 })
    );
    btn.rotation.x = Math.PI / 2;
    btn.position.set(i * 0.11, 1.54, 0.076);
    phMeter3DGroup.add(btn);
  }

  const cableCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.17, 1.94, 0),
    new THREE.Vector3(0.36, 1.66, -0.05),
    new THREE.Vector3(0.32, 1.2, -0.08),
    new THREE.Vector3(0.09, 0.94, -0.03),
  ]);
  const cable = new THREE.Mesh(
    new THREE.TubeGeometry(cableCurve, 32, 0.018, 10, false),
    new THREE.MeshStandardMaterial({ color: 0x1b212a, roughness: 0.55, metalness: 0.2 })
  );
  phMeter3DGroup.add(cable);

  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.3, 0.012, 10, 64),
    new THREE.MeshBasicMaterial({ color: 0xc8a464, transparent: true, opacity: 0.9, depthWrite: false })
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.012;
  ring.visible = false;
  ring.userData.isHighlightRing = true;
  phMeter3DGroup.add(ring);

  phMeter3DGroup.traverse(child => { if (child.isMesh) child.frustumCulled = false; });
  phMeter3DGroup.scale.setScalar(0.82);
  phMeter3DGroup.position.copy(phMeterBenchPos);
  phMeter3DGroup.rotation.z = phMeterBenchRotZ;
  phMeter3DGroup.visible = false;
  scene.add(phMeter3DGroup);
}

// Live digits on the pH head screen (v2.15.1). Cached: redraws only when
// the displayed text/colour changes, so per-frame HUD sync stays cheap.
function drawPhScreen(ph, colorHex) {
  if (!phScreenCanvas || !phScreenTexture) return;
  const text = ph == null ? "--.-" : ph.toFixed(2);
  const key = `${text}|${colorHex}`;
  if (key === phScreenLastText) return;
  phScreenLastText = key;
  const x = phScreenCanvas.getContext("2d");
  if (!x) return;
  x.setTransform(4, 0, 0, 4, 0, 0); // v2.15.6 — design coords stay 256x176, canvas is 1024x704
  const grad = x.createLinearGradient(0, 0, 0, 176);
  grad.addColorStop(0, "#232a34");
  grad.addColorStop(1, "#141a21");
  x.fillStyle = grad;
  x.fillRect(0, 0, 256, 176);
  x.fillStyle = "#e8cf9a";
  x.font = "bold 26px ui-monospace, monospace";
  x.textAlign = "left";
  x.textBaseline = "middle";
  x.fillText("pH", 18, 30);
  x.fillStyle = colorHex;
  x.font = "900 84px ui-monospace, SFMono-Regular, Consolas, monospace";
  x.textAlign = "center";
  x.fillText(text, 128, 104);
  x.fillStyle = "rgba(194,204,216,0.9)";
  x.font = "bold 19px ui-monospace, monospace";
  x.fillText(ph == null ? "DIP PROBE" : "LIVE READING", 128, 156);
  phScreenTexture.needsUpdate = true;
}

function getPhProbeTarget() {
  const mounted = phMeterMountedContainerId ? activeApparatusMap.get(phMeterMountedContainerId) : null;
  if (mounted && !mounted.deleted) return mounted;
  if (phMeterTargetApparatus && !phMeterTargetApparatus.deleted) return phMeterTargetApparatus;
  return null;
}

// ── v2.15.5 — 118-element pH explorer ──────────────────────────────
// HONESTY RULE: pH exists only in water solution. A pure element, gas
// or solid has NO pH — its related aqueous substance does. Every card
// states its condition and is labelled Exact (strong acid/base at the
// stated concentration), Typical (normal school-lab value/range) or
// Not applicable (with the physical reason). No invented precision.
const PH_ELEMENTS = ("1 H Hydrogen|2 He Helium|3 Li Lithium|4 Be Beryllium|5 B Boron|6 C Carbon|7 N Nitrogen|8 O Oxygen|9 F Fluorine|10 Ne Neon|11 Na Sodium|12 Mg Magnesium|13 Al Aluminium|14 Si Silicon|15 P Phosphorus|16 S Sulfur|17 Cl Chlorine|18 Ar Argon|19 K Potassium|20 Ca Calcium|21 Sc Scandium|22 Ti Titanium|23 V Vanadium|24 Cr Chromium|25 Mn Manganese|26 Fe Iron|27 Co Cobalt|28 Ni Nickel|29 Cu Copper|30 Zn Zinc|31 Ga Gallium|32 Ge Germanium|33 As Arsenic|34 Se Selenium|35 Br Bromine|36 Kr Krypton|37 Rb Rubidium|38 Sr Strontium|39 Y Yttrium|40 Zr Zirconium|41 Nb Niobium|42 Mo Molybdenum|43 Tc Technetium|44 Ru Ruthenium|45 Rh Rhodium|46 Pd Palladium|47 Ag Silver|48 Cd Cadmium|49 In Indium|50 Sn Tin|51 Sb Antimony|52 Te Tellurium|53 I Iodine|54 Xe Xenon|55 Cs Caesium|56 Ba Barium|57 La Lanthanum|58 Ce Cerium|59 Pr Praseodymium|60 Nd Neodymium|61 Pm Promethium|62 Sm Samarium|63 Eu Europium|64 Gd Gadolinium|65 Tb Terbium|66 Dy Dysprosium|67 Ho Holmium|68 Er Erbium|69 Tm Thulium|70 Yb Ytterbium|71 Lu Lutetium|72 Hf Hafnium|73 Ta Tantalum|74 W Tungsten|75 Re Rhenium|76 Os Osmium|77 Ir Iridium|78 Pt Platinum|79 Au Gold|80 Hg Mercury|81 Tl Thallium|82 Pb Lead|83 Bi Bismuth|84 Po Polonium|85 At Astatine|86 Rn Radon|87 Fr Francium|88 Ra Radium|89 Ac Actinium|90 Th Thorium|91 Pa Protactinium|92 U Uranium|93 Np Neptunium|94 Pu Plutonium|95 Am Americium|96 Cm Curium|97 Bk Berkelium|98 Cf Californium|99 Es Einsteinium|100 Fm Fermium|101 Md Mendelevium|102 No Nobelium|103 Lr Lawrencium|104 Rf Rutherfordium|105 Db Dubnium|106 Sg Seaborgium|107 Bh Bohrium|108 Hs Hassium|109 Mt Meitnerium|110 Ds Darmstadtium|111 Rg Roentgenium|112 Cn Copernicium|113 Nh Nihonium|114 Fl Flerovium|115 Mc Moscovium|116 Lv Livermorium|117 Ts Tennessine|118 Og Oganesson")
  .split("|").map(row => { const [z, sym, ...name] = row.split(" "); return { z: Number(z), sym, name: name.join(" ") }; });

// Card: [state, substance, formula, condition, pH text, kind, why]
// kind: "exact" | "typical" | "na"
const PH_CURATED = {
  H: [["Gas", "Hydrogen gas", "H₂", "pure gas", "Not applicable", "na", "A gas alone has no pH. pH needs H⁺ ions in water."],
      ["Liquid", "Hydrochloric acid", "HCl", "0.1 M in water", "1.00", "exact", "Strong acid: every HCl gives one H⁺, so [H⁺] = 0.1 M."],
      ["Liquid", "Pure water", "H₂O", "pure, 25 °C", "7.00", "exact", "Equal H⁺ and OH⁻ — the neutral point."]],
  Li: [["Solid", "Lithium metal", "Li", "pure solid", "Not applicable", "na", "The metal has no pH. It reacts with water and makes a base."],
       ["Liquid", "Lithium hydroxide", "LiOH", "0.1 M in water", "13.00", "exact", "Strong base: [OH⁻] = 0.1 M, so pH = 14 − 1."]],
  Be: [["Solid", "Beryllium metal / oxide", "Be / BeO", "pure solid, insoluble", "Not applicable", "na", "It does not dissolve in water, so there is no solution pH."],
       ["Liquid", "Beryllium sulfate", "BeSO₄", "0.1 M in water", "~4–5", "typical", "Be²⁺ is small and pulls OH⁻ from water, leaving H⁺ — mildly acidic."]],
  B: [["Solid", "Boron", "B", "pure solid, insoluble", "Not applicable", "na", "Boron does not dissolve in water."],
      ["Liquid", "Boric acid", "H₃BO₃", "0.1 M in water", "~5.1", "typical", "A very weak acid — only a few molecules give H⁺."],
      ["Liquid", "Borax solution", "Na₂B₄O₇", "0.1 M in water", "~9.2", "typical", "Borate takes H⁺ from water, so the solution is alkaline. Used as a pH buffer."]],
  C: [["Solid", "Graphite / diamond", "C", "pure solid, insoluble", "Not applicable", "na", "Carbon does not dissolve in water, so no pH."],
      ["Gas", "Carbon dioxide in water", "CO₂", "gas dissolved, saturated", "~3.9", "typical", "CO₂ + water makes weak carbonic acid. This is why rain is slightly acidic."],
      ["Liquid", "Sodium carbonate", "Na₂CO₃", "0.1 M in water", "~11.6", "typical", "Carbonate takes H⁺ from water — a clear alkaline solution."],
      ["Liquid", "Ethanoic acid (vinegar acid)", "CH₃COOH", "0.1 M in water", "~2.9", "typical", "Weak acid: only about 1 in 75 molecules gives H⁺."]],
  N: [["Gas", "Nitrogen gas", "N₂", "pure gas", "Not applicable", "na", "N₂ does not react with water, so it cannot change pH."],
      ["Gas", "Ammonia in water", "NH₃", "0.1 M in water", "~11.1", "typical", "NH₃ takes H⁺ from water and leaves OH⁻ — alkaline."],
      ["Liquid", "Nitric acid", "HNO₃", "0.1 M in water", "1.00", "exact", "Strong acid: [H⁺] = 0.1 M."],
      ["Liquid", "Ammonium chloride", "NH₄Cl", "0.1 M in water", "~5.1", "typical", "NH₄⁺ gives a little H⁺ back — mildly acidic."]],
  O: [["Gas", "Oxygen gas", "O₂", "pure gas", "Not applicable", "na", "O₂ dissolves a little but does not make H⁺ or OH⁻."],
      ["Liquid", "Pure water", "H₂O", "pure, 25 °C", "7.00", "exact", "Water itself is the neutral reference: pH 7."],
      ["Liquid", "Hydrogen peroxide", "H₂O₂", "0.1 M in water", "~6.3", "typical", "A very weak acid, almost neutral."]],
  F: [["Gas", "Fluorine gas", "F₂", "pure gas", "Not applicable", "na", "The gas has no pH; it reacts violently with water."],
      ["Liquid", "Hydrofluoric acid", "HF", "0.1 M in water", "~2.1", "typical", "HF is a weak acid, unlike HCl — most molecules stay whole."],
      ["Liquid", "Sodium fluoride", "NaF", "0.1 M in water", "~8.1", "typical", "F⁻ takes a little H⁺ from water — mildly alkaline."]],
  Na: [["Solid", "Sodium metal", "Na", "pure solid", "Not applicable", "na", "The metal has no pH. With water it reacts fast and makes NaOH."],
       ["Liquid", "Sodium hydroxide", "NaOH", "0.1 M in water", "13.00", "exact", "Strong base: [OH⁻] = 0.1 M, so pH = 14 − 1."],
       ["Liquid", "Sodium chloride (table salt)", "NaCl", "0.1 M in water", "7.00", "exact", "Salt of a strong acid + strong base — neutral."]],
  Mg: [["Solid", "Magnesium metal", "Mg", "pure solid", "Not applicable", "na", "The metal has no pH; it reacts only slowly with cold water."],
       ["Liquid", "Magnesium hydroxide", "Mg(OH)₂", "saturated solution", "~10.5", "typical", "Only a little dissolves, but what dissolves is alkaline — milk of magnesia."],
       ["Liquid", "Magnesium sulfate (Epsom salt)", "MgSO₄", "0.1 M in water", "~6–7", "typical", "Mg²⁺ hydrolyses only very weakly — near neutral."]],
  Al: [["Solid", "Aluminium metal / oxide", "Al / Al₂O₃", "pure solid, insoluble", "Not applicable", "na", "The oxide layer protects it; it does not dissolve in plain water."],
       ["Liquid", "Aluminium chloride", "AlCl₃", "0.1 M in water", "~3.0", "typical", "Al³⁺ pulls OH⁻ from water strongly, leaving H⁺ — clearly acidic."]],
  Si: [["Solid", "Silicon / sand (silica)", "Si / SiO₂", "pure solid, insoluble", "Not applicable", "na", "Sand does not dissolve in water, so no pH."],
       ["Liquid", "Sodium silicate (water glass)", "Na₂SiO₃", "0.1 M in water", "~12", "typical", "Silicate takes H⁺ from water — strongly alkaline."]],
  P: [["Solid", "Phosphorus", "P₄", "pure solid", "Not applicable", "na", "The element has no pH; its oxide makes an acid with water."],
      ["Liquid", "Phosphoric acid", "H₃PO₄", "0.1 M in water", "~1.6", "typical", "First H⁺ comes off fairly easily, the next two much less."],
      ["Liquid", "Sodium phosphate", "Na₃PO₄", "0.1 M in water", "~12.3", "typical", "Phosphate takes H⁺ from water — strongly alkaline."]],
  S: [["Solid", "Sulfur", "S₈", "pure solid, insoluble", "Not applicable", "na", "Sulfur does not dissolve in water."],
      ["Gas", "Sulfur dioxide in water", "SO₂", "gas dissolved, saturated", "~1–2", "typical", "SO₂ + water makes sulfurous acid — acid rain chemistry."],
      ["Liquid", "Sulfuric acid", "H₂SO₄", "0.1 M in water", "~1.0", "typical", "First H⁺ is strong, second is partial — pH just under 1."],
      ["Gas", "Hydrogen sulfide in water", "H₂S", "gas dissolved, saturated", "~4.0", "typical", "A weak acid with the rotten-egg smell."]],
  Cl: [["Gas", "Chlorine gas", "Cl₂", "pure gas", "Not applicable", "na", "The gas has no pH; in water it forms acids."],
       ["Liquid", "Hydrochloric acid", "HCl", "0.1 M in water", "1.00", "exact", "Strong acid: [H⁺] = 0.1 M."],
       ["Liquid", "Sodium hypochlorite (bleach)", "NaOCl", "0.1 M in water", "~11", "typical", "OCl⁻ takes H⁺ from water — alkaline, like household bleach."]],
  K: [["Solid", "Potassium metal", "K", "pure solid", "Not applicable", "na", "The metal has no pH. With water it reacts violently and makes KOH."],
      ["Liquid", "Potassium hydroxide", "KOH", "0.1 M in water", "13.00", "exact", "Strong base: [OH⁻] = 0.1 M."],
      ["Liquid", "Potassium nitrate", "KNO₃", "0.1 M in water", "7.00", "exact", "Salt of strong acid + strong base — neutral."]],
  Ca: [["Solid", "Calcium metal", "Ca", "pure solid", "Not applicable", "na", "The metal has no pH; with water it makes Ca(OH)₂."],
       ["Liquid", "Calcium hydroxide (limewater)", "Ca(OH)₂", "saturated solution", "~12.4", "typical", "Only a little dissolves, but it is a strong base — limewater turns milky with CO₂."],
       ["Solid", "Calcium carbonate (chalk/limestone)", "CaCO₃", "solid in water", "Not applicable", "na", "Almost insoluble — the solid itself has no pH. It neutralises acids instead."]],
  Ti: [["Solid", "Titanium metal / oxide", "Ti / TiO₂", "pure solid, insoluble", "Not applicable", "na", "TiO₂ is the white pigment in paint — it does not dissolve."],
       ["Liquid", "Titanium(IV) chloride", "TiCl₄", "mixed with water", "~1–2", "typical", "It hydrolyses violently, releasing HCl — strongly acidic fumes."]],
  V: [["Solid", "Vanadium metal", "V", "pure solid, insoluble", "Not applicable", "na", "The metal does not dissolve in water."],
      ["Liquid", "Sodium vanadate", "Na₃VO₄", "0.1 M in water", "~12–13", "typical", "Vanadate takes H⁺ from water — strongly alkaline."]],
  Cr: [["Solid", "Chromium metal", "Cr", "pure solid, insoluble", "Not applicable", "na", "The shiny metal layer does not dissolve in water."],
       ["Liquid", "Potassium dichromate", "K₂Cr₂O₇", "0.1 M in water", "~3.5–4", "typical", "Orange dichromate solution is acidic."],
       ["Liquid", "Potassium chromate", "K₂CrO₄", "0.1 M in water", "~9–10", "typical", "Yellow chromate solution is alkaline — acid turns it orange."]],
  Mn: [["Solid", "Manganese metal", "Mn", "pure solid", "Not applicable", "na", "The metal has no pH."],
       ["Liquid", "Potassium permanganate", "KMnO₄", "0.1 M in water", "~7", "typical", "The purple solution is about neutral."],
       ["Liquid", "Manganese(II) sulfate", "MnSO₄", "0.1 M in water", "~5.5", "typical", "Mn²⁺ hydrolyses weakly — mildly acidic."]],
  Fe: [["Solid", "Iron metal", "Fe", "pure solid", "Not applicable", "na", "Iron has no pH. Rusting needs water + oxygen, not acid."],
       ["Liquid", "Iron(III) chloride", "FeCl₃", "0.1 M in water", "~1.6", "typical", "Fe³⁺ pulls OH⁻ from water very strongly — the yellow-brown solution is quite acidic."],
       ["Liquid", "Iron(II) sulfate", "FeSO₄", "0.1 M in water", "~4–5", "typical", "Fe²⁺ hydrolyses much less than Fe³⁺ — mildly acidic."]],
  Co: [["Solid", "Cobalt metal", "Co", "pure solid", "Not applicable", "na", "The metal does not dissolve in plain water."],
       ["Liquid", "Cobalt(II) chloride", "CoCl₂", "0.1 M in water", "~5–6", "typical", "Pink Co²⁺ solution, weakly hydrolysed — mildly acidic."]],
  Ni: [["Solid", "Nickel metal", "Ni", "pure solid", "Not applicable", "na", "Nickel resists water — that is why it coats coins and steel."],
       ["Liquid", "Nickel(II) sulfate", "NiSO₄", "0.1 M in water", "~5.5", "typical", "Green Ni²⁺ solution — mildly acidic."]],
  Cu: [["Solid", "Copper metal", "Cu", "pure solid", "Not applicable", "na", "Copper does not react with plain water."],
       ["Liquid", "Copper(II) sulfate", "CuSO₄", "0.1 M in water", "~4.2", "typical", "Blue Cu²⁺ hydrolyses — acidic. Same value as this lab's blue beaker."]],
  Zn: [["Solid", "Zinc metal", "Zn", "pure solid", "Not applicable", "na", "The metal has no pH; acids dissolve it and release H₂."],
       ["Liquid", "Zinc sulfate", "ZnSO₄", "0.1 M in water", "~5.0", "typical", "Zn²⁺ hydrolyses weakly — mildly acidic."]],
  As: [["Solid", "Arsenic", "As", "pure solid", "Not applicable", "na", "The element has no pH — and it is very poisonous."],
       ["Liquid", "Arsenic acid", "H₃AsO₄", "0.1 M in water", "~1.7", "typical", "Behaves like phosphoric acid — clearly acidic."]],
  Se: [["Solid", "Selenium", "Se", "pure solid, insoluble", "Not applicable", "na", "Selenium does not dissolve in water."],
       ["Liquid", "Selenous acid", "H₂SeO₃", "0.1 M in water", "~1.9", "typical", "A medium-weak acid, like its sulfur cousin."]],
  Br: [["Liquid", "Bromine", "Br₂", "pure liquid element", "Not applicable", "na", "Pure bromine is a liquid element — still no pH without water ions."],
       ["Liquid", "Hydrobromic acid", "HBr", "0.1 M in water", "1.00", "exact", "Strong acid, like HCl: [H⁺] = 0.1 M."]],
  Sr: [["Solid", "Strontium metal", "Sr", "pure solid", "Not applicable", "na", "The metal has no pH; with water it makes Sr(OH)₂."],
       ["Liquid", "Strontium hydroxide", "Sr(OH)₂", "saturated solution", "~12.7", "typical", "A strong base, but only a little dissolves."]],
  Ag: [["Solid", "Silver metal", "Ag", "pure solid", "Not applicable", "na", "Silver does not react with plain water."],
       ["Liquid", "Silver nitrate", "AgNO₃", "0.1 M in water", "~5.5", "typical", "Ag⁺ hydrolyses weakly — mildly acidic. Same as this lab's AgNO₃."]],
  Cd: [["Solid", "Cadmium metal", "Cd", "pure solid", "Not applicable", "na", "The metal has no pH — and it is poisonous."],
       ["Liquid", "Cadmium sulfate", "CdSO₄", "0.1 M in water", "~5–6", "typical", "Cd²⁺ hydrolyses weakly — mildly acidic."]],
  Sn: [["Solid", "Tin metal", "Sn", "pure solid", "Not applicable", "na", "Tin coats food cans because water does not attack it."],
       ["Liquid", "Tin(II) chloride", "SnCl₂", "0.1 M in water", "~2–3", "typical", "Sn²⁺ hydrolyses strongly — the solution is quite acidic and goes cloudy."]],
  Sb: [["Solid", "Antimony", "Sb", "pure solid", "Not applicable", "na", "The element has no pH."],
       ["Liquid", "Antimony(III) chloride", "SbCl₃", "mixed with water", "~1–2", "typical", "It hydrolyses hard, releasing HCl — strongly acidic."]],
  I: [["Solid", "Iodine", "I₂", "pure solid", "Not applicable", "na", "Iodine crystals barely dissolve in water."],
      ["Liquid", "Hydroiodic acid", "HI", "0.1 M in water", "1.00", "exact", "Strong acid, like HCl: [H⁺] = 0.1 M."]],
  Ba: [["Solid", "Barium metal", "Ba", "pure solid", "Not applicable", "na", "The metal has no pH; with water it makes Ba(OH)₂."],
       ["Liquid", "Barium hydroxide", "Ba(OH)₂", "0.1 M in water", "~13.3", "typical", "Two OH⁻ per formula unit: [OH⁻] = 0.2 M, so pH ≈ 13.3."],
       ["Solid", "Barium sulfate", "BaSO₄", "solid in water", "Not applicable", "na", "So insoluble it is safely swallowed for X-ray scans — no solution, no pH."]],
  Au: [["Solid", "Gold metal", "Au", "pure solid", "Not applicable", "na", "Gold is noble: water and single acids cannot dissolve it, so there is no gold solution pH in a school lab. Only aqua regia (HCl + HNO₃) attacks it."]],
  Hg: [["Liquid", "Mercury", "Hg", "pure liquid element", "Not applicable", "na", "Liquid metal, but no H⁺/OH⁻ — pH does not apply. Very poisonous."],
       ["Liquid", "Mercury(II) chloride", "HgCl₂", "0.1 M in water", "~3–4", "typical", "Hg²⁺ hydrolyses — acidic."]],
  Pb: [["Solid", "Lead metal", "Pb", "pure solid", "Not applicable", "na", "Lead has no pH — and it is poisonous."],
       ["Liquid", "Lead(II) nitrate", "Pb(NO₃)₂", "0.1 M in water", "~4.4", "typical", "Pb²⁺ hydrolyses — mildly acidic."]],
  Bi: [["Solid", "Bismuth metal", "Bi", "pure solid", "Not applicable", "na", "The metal has no pH."],
       ["Liquid", "Bismuth(III) nitrate", "Bi(NO₃)₃", "0.1 M in water", "~1–2", "typical", "Bi³⁺ hydrolyses very strongly — quite acidic, goes cloudy with water."]],
  U: [["Solid", "Uranium metal / oxide", "U / UO₂", "pure solid", "Not applicable", "na", "The solid has no pH. Uranium is radioactive — handle only in specialist labs."],
      ["Liquid", "Uranyl nitrate", "UO₂(NO₃)₂", "0.1 M in water", "~2–3", "typical", "UO₂²⁺ hydrolyses strongly — clearly acidic."]],
  Xe: [["Gas", "Xenon gas", "Xe", "pure gas", "Not applicable", "na", "A noble gas: it does not react with water. Its rare compounds (like XeO₃) are specialist chemistry, no school-lab pH."]],
};

const PH_GAS_Z = new Set([1, 2, 7, 8, 9, 10, 17, 18, 36, 54, 86, 118]);
const PH_LIQUID_Z = new Set([35, 80]);
function phElementState(z) {
  if (PH_GAS_Z.has(z)) return "Gas";
  if (PH_LIQUID_Z.has(z)) return "Liquid";
  return "Solid";
}
function phCategory(z) {
  if ([3, 11, 19, 37, 55, 87].includes(z)) return "alkali";
  if ([4, 12, 20, 38, 56, 88].includes(z)) return "alkaline";
  if ([9, 17, 35, 53, 85, 117].includes(z)) return "halogen";
  if ([2, 10, 18, 36, 54, 86, 118].includes(z)) return "noble";
  if ([8, 16, 34, 52, 84].includes(z)) return "chalcogen";
  if ([7, 15, 33, 51, 83, 115].includes(z)) return "pnictogen";
  if ([6, 14, 32, 50, 82, 114].includes(z)) return "carbon";
  if ([5, 13, 31, 49, 81, 113].includes(z)) return "boron";
  if (z >= 57 && z <= 71) return "lanthanide";
  if (z >= 89 && z <= 103) return "actinide";
  return "transition";
}

// Honest group-rule cards for elements without a curated entry.
function phGroupCards(el) {
  const { z, sym, name } = el;
  const state = phElementState(z);
  const cat = phCategory(z);
  const pure = [state, `${name} (${state.toLowerCase()} element)`, sym, "pure element",
    "Not applicable", "na",
    state === "Gas" ? "A pure gas has no pH — pH needs ions dissolved in water."
      : "The pure element has no pH — pH needs ions dissolved in water."];
  if (z >= 104) {
    return [[state, `${name} (synthetic element)`, sym, "made atom by atom in accelerators",
      "Not applicable", "na",
      "Only a few atoms have ever been made. No solution exists, so no pH can be measured — any number would be invented."]];
  }
  switch (cat) {
    case "alkali":
      return [pure,
        ["Liquid", `${name} hydroxide`, `${sym}OH`, "0.1 M in water",
          z === 87 ? "~13.0" : "13.00", z === 87 ? "typical" : "exact",
          z === 87 ? "Francium is highly radioactive and rare; by group behaviour its hydroxide is a strong base like NaOH."
                   : "Strong base like NaOH: [OH⁻] = 0.1 M, so pH = 14 − 1."]];
    case "alkaline":
      return [pure,
        ["Liquid", `${name} hydroxide`, `${sym}(OH)₂`, "saturated solution",
          z === 88 ? "~13" : "~12–13", "typical",
          "A strong base, but only a limited amount dissolves — the saturated solution is strongly alkaline."]];
    case "halogen":
      return [pure,
        ["Liquid", `Hydrogen ${name.toLowerCase().replace(/ine$/, "ide")}`, `H${sym}`, "0.1 M in water",
          z === 85 || z === 117 ? "~1.0" : "1.00", z === 85 || z === 117 ? "typical" : "exact",
          z === 85 || z === 117 ? "Astatine/tennessine are radioactive and rare; by group behaviour the hydrogen halide is a strong acid like HCl."
                               : "Strong acid like HCl: [H⁺] = 0.1 M."],
        ["Liquid", `Sodium ${name.toLowerCase().replace(/ine$/, "ide")}`, `Na${sym}`, "0.1 M in water",
          "7.00", "exact", "Salt of a strong acid + strong base — neutral."]];
    case "noble":
      return [[state, `${name} gas`, sym, "pure gas", "Not applicable", "na",
        "A noble gas: its outer shell is full, so it does not react with water and cannot make H⁺ or OH⁻. No pH."]];
    case "chalcogen":
      return [pure,
        ["Liquid", `${name} oxide in water`, `${sym}O₂`, "dissolved in water", "~2–4", "typical",
          "Non-metal oxides make acidic solutions with water (like SO₂ → sulfurous acid), weaker down the group."]];
    case "pnictogen":
      return [pure,
        ["Liquid", `${name} oxide in water`, `${sym}₂O₅`, "dissolved in water", "~2–4", "typical",
          "Non-metal oxides make acidic solutions with water (like P₄O₁₀ → phosphoric acid), weaker down the group."]];
    case "carbon":
      return [pure,
        ["Liquid", `${name} salt solution`, `${sym}²⁺ salt`, "0.1 M in water", "~3–5", "typical",
          "Heavy carbon-group metal ions hydrolyse in water, leaving H⁺ — acidic, more so for higher charges."]];
    case "boron":
      return [pure,
        ["Liquid", `${name} chloride`, `${sym}Cl₃`, "0.1 M in water", "~3–5", "typical",
          "Boron-group metal ions pull OH⁻ from water, leaving H⁺ — acidic solutions."]];
    case "lanthanide":
      return [pure,
        ["Liquid", `${name}(III) chloride`, `${sym}Cl₃`, "0.1 M in water", "~5–6", "typical",
          "Lanthanide ions hydrolyse only weakly — mildly acidic, all 15 behave alike. Their hydroxides are basic but insoluble."]];
    case "actinide":
      return [pure,
        ["Liquid", `${name} nitrate solution`, `${sym} salt`, "in water (specialist lab only)", "~2–4", "typical",
          "Actinides are radioactive. Their ions hydrolyse strongly, so solutions are acidic — no school-lab value exists."]];
    default: // transition metals
      if ([76, 77, 78].includes(z)) {
        return [[state, `${name} metal`, sym, "pure solid", "Not applicable", "na",
          "A noble metal: water and single acids do not dissolve it, so there is no common solution pH."]];
      }
      return [pure,
        ["Liquid", `${name} salt solution`, `${sym}²⁺/³⁺ salt`, "0.1 M in water", "~4–6", "typical",
          "Transition-metal ions hydrolyse in water, leaving H⁺ — mildly acidic. Higher charge (3+) means lower pH."]];
  }
}

function phExplorerCards(el) {
  return PH_CURATED[el.sym] || phGroupCards(el);
}

function phBadgeFor(phText, kind) {
  if (kind === "na") return { label: "NO pH", cls: "is-na" };
  const nums = (phText.match(/[\d.]+/g) || []).map(Number);
  const mid = nums.length ? nums.reduce((a, b) => a + b, 0) / nums.length : 7;
  if (mid < 6.5) return { label: "ACID", cls: "is-acid" };
  if (mid > 7.5) return { label: "BASE", cls: "is-base" };
  return { label: "NEUTRAL", cls: "is-neutral" };
}

let phExplorerZ = 11; // Sodium first: exact 13.00 + neutral salt, clear demo
function renderPhExplorer(z) {
  const el = PH_ELEMENTS.find(e => e.z === z) || PH_ELEMENTS[10];
  phExplorerZ = el.z;
  const result = $("#ph-explorer-result");
  if (!result) return;
  const select = $("#ph-explorer-select");
  if (select && select.value !== String(el.z)) select.value = String(el.z);
  const cards = phExplorerCards(el);
  const groups = ["Gas", "Solid", "Liquid"];
  let html = `<div class="ph-explorer-element"><span class="ph-explorer-sym">${el.sym}</span>` +
    `<span class="ph-explorer-name">${el.z} · ${el.name}</span>` +
    `<span class="ph-explorer-state">${phElementState(el.z)} at room temperature</span></div>`;
  for (const group of groups) {
    const inGroup = cards.filter(c => c[0] === group);
    if (!inGroup.length) continue;
    html += `<div class="ph-explorer-group">${group === "Liquid" ? "Liquid (in water)" : group}</div>`;
    for (const [state, substance, formula, condition, phText, kind, why] of inGroup) {
      const badge = phBadgeFor(phText, kind);
      const kindLabel = kind === "exact" ? "Exact" : kind === "typical" ? "Typical" : "Honest n/a";
      html += `<article class="ph-substance-card">` +
        `<div class="ph-substance-top"><strong>${substance}</strong><span class="ph-substance-formula">${formula}</span></div>` +
        `<div class="ph-substance-cond">${condition}</div>` +
        `<div class="ph-substance-row"><span class="ph-substance-ph ${badge.cls}">${kind === "na" ? phText : "pH " + phText}</span>` +
        `<span class="ph-badge ${badge.cls}">${badge.label}</span>` +
        `<span class="ph-kind">${kindLabel}</span></div>` +
        `<p class="ph-substance-why">${why}</p></article>`;
    }
  }
  result.innerHTML = html;
}

function initPhExplorer() {
  const select = $("#ph-explorer-select");
  const search = $("#ph-explorer-search");
  if (!select || select.dataset.built) return;
  select.dataset.built = "1";
  const buildOptions = (filter) => {
    const q = (filter || "").trim().toLowerCase();
    const matches = PH_ELEMENTS.filter(el =>
      !q || el.name.toLowerCase().includes(q) || el.sym.toLowerCase() === q || String(el.z) === q);
    select.innerHTML = matches.map(el =>
      `<option value="${el.z}">${el.z} · ${el.sym} — ${el.name}</option>`).join("");
    return matches;
  };
  buildOptions("");
  select.value = String(phExplorerZ);
  renderPhExplorer(phExplorerZ);
  select.addEventListener("change", () => renderPhExplorer(Number(select.value)));
  if (search) {
    search.addEventListener("input", () => {
      const matches = buildOptions(search.value);
      if (matches.length === 1) {
        select.value = String(matches[0].z);
        renderPhExplorer(matches[0].z);
      } else if (matches.length && matches.some(el => el.z === phExplorerZ)) {
        select.value = String(phExplorerZ);
      }
    });
  }
  // Probe hook for verification (read-only).
  window.__labPhExplorer = { count: PH_ELEMENTS.length, render: renderPhExplorer, cardsFor: (z) => phExplorerCards(PH_ELEMENTS.find(e => e.z === z)) };
  // v2.15.6 probe hook (read-only): live Y-rotation of every equipment/tool.
  // v2.15.9 — read-only thermal probe hook (temp agreement + shatter state).
  window.__labThermal = () => ({
    hudTempC: displayTempC,
    measuredTempC: currentMeasuredTempC,
    vessels: [...activeApparatusMap.values()].filter(i => !i.deleted).map(i => ({
      id: i.id, type: i.type, tempC: i.liquid?.temperatureC ?? i.gasState?.temperatureC ?? null,
      volumeMl: i.liquid?.volumeMl ?? null, shattered: !!i.shattered,
      badgeTempC: i.group?.userData?.thermalBadgeRefs?.lastDrawnTempC ?? null,
      mountedOnBurnerId: i.mountedOnBurnerId ?? null,
    })),
    recycled: [...recycledApparatusMap.values()].map(i => ({ id: i.id, reason: i.recycleReason ?? null })),
    toast: document.querySelector("#toast")?.textContent ?? "",
    probe: (() => { const r = resolveThermometerProbe(); return { kind: r.kind, id: r.item?.id ?? null, type: r.item?.type ?? null }; })(),
    zoneLabel: document.querySelector("#telemetry-gauge-zone-label")?.textContent ?? "",
  });
  // v2.16.0 probe hook (read-only): freezer + frozen state.
  window.__labFreezer = () => {
    const proj = (item) => {
      if (!item?.group || !camera || !renderer) return null;
      const v = item.group.position.clone(); v.y += 0.5; v.project(camera);
      const el = renderer.domElement; const rect = el.getBoundingClientRect();
      return { x: Math.round(rect.left + (v.x * 0.5 + 0.5) * el.clientWidth), y: Math.round(rect.top + (-v.y * 0.5 + 0.5) * el.clientHeight) };
    };
    return ({
    freezers: getActiveFreezers().map(fz => ({
      id: fz.id, on: fz.freezerState.on, setpointC: fz.freezerState.setpointC,
      actualC: fz.freezerState.actualC,
      setpointF: fz.freezerState.setpointC * 9 / 5 + 32,
      setpointK: fz.freezerState.setpointC + 273.15,
      vesselId: getVesselMountedOnFreezer(fz.id)?.id ?? null,
      screen: proj(fz),
      // v2.16.1 settings + perf evidence
      powerPct: fz.freezerState.powerPct, lidOpen: fz.freezerState.lidOpen,
      frostLevel: fz.freezerState.frostLevel, eco: fz.freezerState.eco,
      locked: fz.freezerState.locked, displaySample: fz.freezerState.displaySample,
      alarmEnabled: fz.freezerState.alarmEnabled, alarmC: fz.freezerState.alarmC,
      alarmArmed: fz.freezerState.alarmArmed, alarmActive: fz.freezerState.alarmActive,
      defrosting: simTimeSec < (fz.freezerState.defrostUntilSec || 0),
      dispRedraws: fz.group?.userData?.freezerRefs?.dispRedraws ?? null,
      lidAngle: fz.group?.userData?.freezerRefs?.lid?.rotation.x ?? null, // v2.16.2
    })),
    phProbeDamaged,
    equipmentLimits: EQUIPMENT_TEMP_LIMITS,
    vessels: [...activeApparatusMap.values()].filter(i => !i.deleted && i.liquid).map(i => ({
      id: i.id, type: i.type, tempC: i.liquid.temperatureC, volumeMl: i.liquid.volumeMl,
      frozenFraction: i.liquid.frozenFraction ?? 0,
      mountedOnFreezerId: i.mountedOnFreezerId ?? null,
      mountedOnBurnerId: i.mountedOnBurnerId ?? null,
      iceVisible: !!i.group?.children.find(c => c.name === "IceSurface")?.visible,
      screen: proj(i),
    })),
    toast: document.querySelector("#toast")?.textContent ?? "",
    });
  };
  window.__labRotations = () => ({
    selected: selectedApparatusId,
    apparatus: Object.fromEntries([...activeApparatusMap.entries()].map(([id, it]) => [id, it.group?.rotation.y ?? null])),
    phmeter: phMeter3DGroup?.rotation.y ?? null,
    dropper: pipette3DGroup?.rotation.y ?? null,
    thermometer: thermometer3DGroup?.rotation.y ?? null,
  });
  // v2.15.12 probe hook (read-only): graduation vs liquid-surface geometry.
  window.__labGraduation = () => {
    const proj = (v3) => {
      const v = v3.clone().project(camera);
      const el = renderer?.domElement;
      const w = el?.clientWidth || innerWidth, hgt = el?.clientHeight || innerHeight;
      const rect = el?.getBoundingClientRect();
      return { x: Math.round((rect?.left || 0) + (v.x * 0.5 + 0.5) * w), y: Math.round((rect?.top || 0) + (-v.y * 0.5 + 0.5) * hgt) };
    };
    return [...activeApparatusMap.values()].filter(i => !i.deleted && i.liquid).map(i => {
      const h = i.preset.heightMm * SCALE_FACTOR;
      const r = (i.preset.diameterMm / 2) * SCALE_FACTOR;
      i.group.updateWorldMatrix(true, true);
      const liq = i.group.children.find(c => c.name === "ApparatusLiquidGroup");
      let liqTopY = null, liqBotY = null;
      if (liq) {
        const box = new THREE.Box3().setFromObject(liq);
        const local = i.group.worldToLocal(box.max.clone());
        const localMin = i.group.worldToLocal(box.min.clone());
        liqTopY = local.y; liqBotY = localMin.y;
      }
      const strips = i.group.children.filter(c => c.isMesh && c.renderOrder === 5);
      let stripMinY = null, stripMaxY = null;
      if (strips.length) {
        strips[0].geometry.computeBoundingBox();
        stripMinY = strips[0].geometry.boundingBox.min.y;
        stripMaxY = strips[0].geometry.boundingBox.max.y;
      }
      const markY = (e) => stripMinY + (0.05 + 0.09 * e) * (stripMaxY - stripMinY);
      const gp = i.group.position;
      const toCam = Math.atan2(camera.position.x - gp.x, camera.position.z - gp.z);
      const surfC = liqTopY != null ? proj(new THREE.Vector3(gp.x, gp.y + liqTopY, gp.z)) : null;
      const surfFront = liqTopY != null ? proj(new THREE.Vector3(gp.x + Math.sin(toCam) * r * 0.94, gp.y + liqTopY, gp.z + Math.cos(toCam) * r * 0.94)) : null;
      const surfBack = liqTopY != null ? proj(new THREE.Vector3(gp.x - Math.sin(toCam) * r * 0.94, gp.y + liqTopY, gp.z - Math.cos(toCam) * r * 0.94)) : null;
      const marks = {};
      for (let e = 2; e <= 10; e += 2) {
        marks[(i.preset.capacityMl * e) / 10] = {
          worldY: +markY(e).toFixed(4),
          frontPx: proj(new THREE.Vector3(gp.x + Math.sin(toCam) * r, gp.y + markY(e), gp.z + Math.cos(toCam) * r)),
        };
      }
      const ringMesh = liq?.children.find(c => c.name === "LiquidMeniscusRing");
      let ring = null;
      if (ringMesh) {
        const wp = new THREE.Vector3(); ringMesh.getWorldPosition(wp);
        const rr = ringMesh.geometry.parameters.radius, tube = ringMesh.geometry.parameters.tube;
        ring = {
          worldY: +wp.y.toFixed(4), radius: +rr.toFixed(4), tube: +tube.toFixed(4),
          frontPx: proj(new THREE.Vector3(gp.x + Math.sin(toCam) * rr, wp.y, gp.z + Math.cos(toCam) * rr)),
          frontTopPx: proj(new THREE.Vector3(gp.x + Math.sin(toCam) * rr, wp.y + tube, gp.z + Math.cos(toCam) * rr)),
          frontBotPx: proj(new THREE.Vector3(gp.x + Math.sin(toCam) * rr, wp.y - tube, gp.z + Math.cos(toCam) * rr)),
        };
      }
      return {
        id: i.id, type: i.type, capacityMl: i.preset.capacityMl, volumeMl: i.liquid.volumeMl,
        h: +h.toFixed(4), r: +r.toFixed(4), groupY: gp.y, groupScale: i.group.scale.toArray(),
        liqTopY: liqTopY != null ? +liqTopY.toFixed(4) : null,
        liqBotY: liqBotY != null ? +liqBotY.toFixed(4) : null,
        liqTopFrac: liqTopY != null ? +(liqTopY / h).toFixed(4) : null,
        stripMinY, stripMaxY, surfC, surfFront, surfBack, marks, ring,
        camPos: camera.position.toArray().map(v => +v.toFixed(2)),
      };
    });
  };
}

// v2.15.5 — pH section inside the control display. Visible while the
// pH Meter is the selected type or the active tool; the live reading in
// the panel mirrors the HUD exactly (same strings), with a clear
// not-dipped state. Cached so per-frame HUD sync stays cheap.
let phPanelMirrorKey = "";
function syncPhPanelVisibility() {
  const section = $("#ph-panel-section");
  if (section) section.hidden = !(activeApparatusType === "phmeter" || isPhMeterToolActive);
}
function updatePhPanelMirror({ dipped, ph, zone, valueText, zoneText, targetText, liquidText, hplusText }) {
  syncPhPanelVisibility();
  const key = [dipped, valueText, zoneText, targetText, liquidText, hplusText].join("|");
  if (key === phPanelMirrorKey) return;
  phPanelMirrorKey = key;
  const stateEl = $("#ph-panel-state");
  if (stateEl) stateEl.textContent = dipped ? (ph == null ? "DIPPED · EMPTY" : "DIPPED · LIVE") : "NOT DIPPED";
  const valueEl = $("#ph-panel-value");
  if (valueEl) { valueEl.textContent = valueText; valueEl.style.color = zone.colorHex; }
  const zoneEl = $("#ph-panel-zone");
  if (zoneEl) { zoneEl.textContent = zoneText; zoneEl.style.color = zone.colorHex; }
  const targetEl = $("#ph-panel-target");
  if (targetEl) targetEl.textContent = targetText;
  const liquidEl = $("#ph-panel-liquid");
  if (liquidEl) liquidEl.textContent = liquidText;
  const hplusEl = $("#ph-panel-hplus");
  if (hplusEl) hplusEl.textContent = hplusText;
  const markerEl = $("#ph-panel-marker");
  if (markerEl) markerEl.style.left = `${ph == null ? 50 : (ph / 14) * 100}%`;
}

// ── v2.15.6 — Smart left display (Abuzer: detail of every element, bonds
// and compounds, not only pH). Curated accurate data for the lab liquids.
// Melt/boil points are for the pure substance unless labelled otherwise.
const COMPOUND_INFO = {
  water: { name: "Water", formula: "H₂O",
    elements: [["H", "Hydrogen", 2], ["O", "Oxygen", 1]],
    bond: "Polar covalent",
    why: "Oxygen pulls the shared electrons, so each molecule has a + side and a − side.",
    molarMass: "18.02 g/mol", state: "Liquid", melt: "0 °C", boil: "100 °C" },
  hcl: { name: "Hydrochloric acid", formula: "HCl",
    elements: [["H", "Hydrogen", 1], ["Cl", "Chlorine", 1]],
    bond: "Polar covalent → ions in water",
    why: "In water HCl splits into H⁺ and Cl⁻ — that is why it is a strong acid.",
    molarMass: "36.46 g/mol", state: "Gas dissolved in water", melt: "−114 °C (pure HCl)", boil: "−85 °C (pure HCl gas)" },
  naoh: { name: "Sodium hydroxide", formula: "NaOH",
    elements: [["Na", "Sodium", 1], ["O", "Oxygen", 1], ["H", "Hydrogen", 1]],
    bond: "Ionic",
    why: "Na⁺ and OH⁻ ions separate in water, giving OH⁻ — a strong base.",
    molarMass: "40.00 g/mol", state: "Solid, dissolved in water here", melt: "318 °C", boil: "1,388 °C" },
  agno3: { name: "Silver nitrate", formula: "AgNO₃",
    elements: [["Ag", "Silver", 1], ["N", "Nitrogen", 1], ["O", "Oxygen", 3]],
    bond: "Ionic",
    why: "Ag⁺ and NO₃⁻ ions; inside nitrate the N–O bonds are covalent.",
    molarMass: "169.87 g/mol", state: "Solid, dissolved in water here", melt: "212 °C", boil: "Decomposes ~440 °C — no true boiling" },
  nacl: { name: "Sodium chloride", formula: "NaCl",
    elements: [["Na", "Sodium", 1], ["Cl", "Chlorine", 1]],
    bond: "Ionic",
    why: "Na⁺ and Cl⁻ ions separate in water. Neither changes pH, so it stays neutral.",
    molarMass: "58.44 g/mol", state: "Solid, dissolved in water here", melt: "801 °C", boil: "1,465 °C" },
  sugar: { name: "Sugar (sucrose)", formula: "C₁₂H₂₂O₁₁",
    elements: [["C", "Carbon", 12], ["H", "Hydrogen", 22], ["O", "Oxygen", 11]],
    bond: "Covalent (molecular)",
    why: "Whole sugar molecules spread between water molecules — no ions, so pH stays neutral.",
    molarMass: "342.30 g/mol", state: "Solid, dissolved in water here", melt: "186 °C (decomposes)", boil: "No true boiling — caramelises first" },
  cuso4: { name: "Copper(II) sulfate", formula: "CuSO₄",
    elements: [["Cu", "Copper", 1], ["S", "Sulfur", 1], ["O", "Oxygen", 4]],
    bond: "Ionic",
    why: "Cu²⁺ and SO₄²⁻ ions; inside sulfate the S–O bonds are covalent. The blue colour is Cu²⁺ in water.",
    molarMass: "159.61 g/mol (anhydrous)", state: "Solid, dissolved in water here", melt: "Decomposes ~650 °C", boil: "No true boiling — decomposes first" },
};
let phSmartLastSig = "";
function renderPhSmartCard(target) {
  const card = $("#ph-smart-card");
  if (!card) return;
  if (!target?.liquid || target.liquid.volumeMl <= 0) {
    if (phSmartLastSig !== "empty") { phSmartLastSig = "empty"; card.hidden = true; card.innerHTML = ""; }
    return;
  }
  const comp = totalLiquidComposition(target);
  const present = CHEM_SPECIES.filter(key => comp[key] > 1e-12);
  const totalMoles = present.reduce((sum, key) => sum + comp[key], 0);
  const molarity = totalMoles / (target.liquid.volumeMl / 1000);
  const sig = present.map(key => `${key}:${totalMoles > 0 ? Math.round(comp[key] / totalMoles * 100) : 0}`).join("|")
    + `@${molarity.toFixed(4)}`;
  if (sig === phSmartLastSig) return; // HUD syncs per frame — rebuild only on change
  phSmartLastSig = sig;
  card.hidden = false;
  const elemChips = info => info.elements
    .map(([sym, name, count]) => `<span class="ph-elem-chip"><b>${sym}</b> ${name} ×${count}</span>`).join("");
  if (present.length === 0) {
    const info = COMPOUND_INFO.water;
    card.innerHTML = `
      <div class="ph-smart-title">SMART DETAIL · ${info.name} <span>${info.formula}</span></div>
      <div class="ph-elem-row">${elemChips(info)}</div>
      <div class="ph-smart-line"><b>Bond:</b> ${info.bond} — ${info.why}</div>
      <div class="ph-smart-grid">
        <span>Molar mass<b>${info.molarMass}</b></span>
        <span>State<b>${info.state}</b></span>
        <span>Melts<b>${info.melt}</b></span>
        <span>Boils<b>${info.boil}</b></span>
      </div>`;
    return;
  }
  if (present.length === 1) {
    const info = COMPOUND_INFO[present[0]];
    card.innerHTML = `
      <div class="ph-smart-title">SMART DETAIL · ${info.name} <span>${info.formula}</span></div>
      <div class="ph-elem-row">${elemChips(info)}</div>
      <div class="ph-smart-line"><b>Bond:</b> ${info.bond} — ${info.why}</div>
      <div class="ph-smart-grid">
        <span>Molar mass<b>${info.molarMass}</b></span>
        <span>State<b>${info.state}</b></span>
        <span>Melts<b>${info.melt}</b></span>
        <span>Boils<b>${info.boil}</b></span>
      </div>
      <div class="ph-smart-line">In water (solvent H₂O) · concentration <b>${molarity.toFixed(3)} mol/L</b></div>`;
    return;
  }
  // Mixture: every component with its share, elements present, bond kinds.
  const rows = present
    .sort((a, b) => comp[b] - comp[a])
    .map(key => {
      const info = COMPOUND_INFO[key];
      const pct = totalMoles > 0 ? Math.round(comp[key] / totalMoles * 100) : 0;
      return `<div class="ph-smart-line"><b>${info.formula}</b> ${info.name} — ${pct}% of solute · ${info.bond} bond · ${info.molarMass}</div>`;
    }).join("");
  const allElems = new Map();
  for (const key of present) for (const [sym, name, count] of COMPOUND_INFO[key].elements) {
    if (!allElems.has(sym)) allElems.set(sym, [sym, name, 0]);
    allElems.get(sym)[2] += count;
  }
  card.innerHTML = `
    <div class="ph-smart-title">SMART DETAIL · Mixture in water <span>${present.map(k => COMPOUND_INFO[k].formula).join(" + ")}</span></div>
    <div class="ph-elem-row">${[...allElems.values()].map(([sym, name]) => `<span class="ph-elem-chip"><b>${sym}</b> ${name}</span>`).join("")}</div>
    ${rows}
    <div class="ph-smart-line">Total solute concentration <b>${molarity.toFixed(3)} mol/L</b> · solvent H₂O boils at 100 °C</div>`;
}

// v2.23.0 — thermometer + pH displays side by side (Abuzer: dono ek
// jagah aati hain, dono istemal karna ho to kaise?). Thermometer keeps
// top-left; pH slides right of it when both visible, back when alone.
// Narrow screens stack pH below the thermometer instead of overlapping.
function layoutMeterHuds() {
  const th = $("#thermometer-hud"), ph = $("#ph-hud");
  if (!ph) return;
  const thVisible = th && !th.hidden;
  let left, top;
  if (thVisible && window.innerWidth > 760) {
    left = `${16 + th.offsetWidth + 10}px`; top = "52px";
  } else if (thVisible) {
    left = "12px"; top = `${52 + th.offsetHeight + 8}px`;
  } else { left = ""; top = ""; } // CSS single-display spot
  if (ph.style.left !== left) ph.style.left = left;
  if (ph.style.top !== top) ph.style.top = top;
}

function updatePhHud() {
  const hud = $("#ph-hud");
  if (!hud) return;
  // v2.15.8 (Abuzer): display must come AUTOMATICALLY every time the
  // meter is selected/picked up/used. Visible while dipped OR held in
  // hand (prompt state); hidden only when parked on bench, closed with
  // ✕/Escape, or another tool takes over.
  const dipped = Boolean(phMeterMountedContainerId); // v2.20.0 dipped probe stays + reads
  hud.hidden = !(dipped || (isPhMeterToolActive && isPhMeterHeld));
  if (!dipped) {
    renderPhSmartCard(null);
    drawPhScreen(null, "#d8b978");
    const stableEl = $("#ph-stable");
    stableEl?.classList.remove("is-on");
    const tempEl = $("#ph-temp-label");
    if (tempEl) tempEl.textContent = "--.- °C · ATC";
    const mvEl = $("#ph-mv-label");
    if (mvEl) mvEl.textContent = "--- mV";
    const valueEl0 = $("#ph-value-display");
    if (valueEl0) valueEl0.textContent = "--.-";
    const zoneEl0 = $("#ph-zone-label");
    if (zoneEl0) zoneEl0.textContent = "DIP PROBE IN LIQUID";
    const targetEl0 = $("#ph-target-label");
    if (targetEl0) targetEl0.textContent = "Click a vessel with liquid";
    const liquidEl0 = $("#ph-liquid-label");
    if (liquidEl0) liquidEl0.textContent = "Click a vessel with liquid to dip the probe";
    const hplusEl0 = $("#ph-hplus-label");
    if (hplusEl0) hplusEl0.textContent = "No liquid — no reading";
    const markerEl0 = $("#ph-scale-marker");
    if (markerEl0) markerEl0.style.left = "50%";
    updatePhPanelMirror({
      dipped: false, ph: null, zone: phZoneInfo(null),
      valueText: "--.-", zoneText: "DIP PROBE IN LIQUID",
      targetText: isPhMeterToolActive ? "Probe in hand — click a vessel" : "Select the pH Meter card to start",
      liquidText: "Click a vessel with liquid to dip the probe",
      hplusText: "No liquid — no reading",
    });
    layoutMeterHuds(); // v2.23.0
    return;
  }
  const target = getPhProbeTarget();
  const valueEl = $("#ph-value-display");
  const zoneEl = $("#ph-zone-label");
  const targetEl = $("#ph-target-label");
  const liquidEl = $("#ph-liquid-label");
  const markerEl = $("#ph-scale-marker");
  let ph = null;
  const targetFrozen = isLiquidFrozen(target);
  // v2.16.1 — real pH electrode limit: storage/use 0…50 °C, glass bulb
  // shatters when frozen (Signet manual: DO NOT FREEZE). Below 0 °C
  // dipped = warning; below −5 °C the bulb cracks and the probe is
  // damaged until replaced (deselect + reselect the pH Meter card).
  const targetTempC = target?.liquid ? (target.liquid.temperatureC ?? BURNER_THERMAL_MODEL.ambientC) : null;
  if (!phProbeDamaged && targetTempC != null && targetTempC < -5) {
    phProbeDamaged = true;
    showToast("💥 pH probe bulb CRACKED — a pH electrode must never freeze (limit 0 °C). Deselect and reselect the pH Meter to fit a new probe.", 5600);
  }
  const phProbeAtRisk = !phProbeDamaged && targetTempC != null && targetTempC < 0;
  if (target?.liquid && target.liquid.volumeMl > 0 && !targetFrozen && !phProbeDamaged) {
    syncLiquidChemistry(target);
    ph = target.liquid.pH;
  }
  currentMeasuredPh = ph;
  const zone = phZoneInfo(ph);
  if (valueEl) {
    valueEl.textContent = ph == null ? "--.-" : ph.toFixed(2);
    valueEl.style.color = zone.colorHex;
  }
  if (zoneEl) {
    zoneEl.textContent = phProbeDamaged ? "PROBE DAMAGED · REPLACE" : (targetFrozen ? "FROZEN · NO READING" : (ph == null ? "DIP PROBE IN LIQUID" : zone.label));
    zoneEl.style.color = zone.colorHex;
  }
  if (targetEl) {
    targetEl.textContent = target
      ? `${getApparatusDisplayName(target)} (${target.id})${phMeterMountedContainerId === target.id ? "" : " · click to dip"}`
      : "No vessel selected";
  }
  if (liquidEl) {
    if (target?.liquid && target.liquid.volumeMl > 0) {
      const comp = totalLiquidComposition(target);
      // v2.15.11 honesty: precipitation pairs and unmixed layers make the
      // whole-vessel pH approximate until the reaction step lands.
      const precip = (comp.cuso4 > 1e-9 && comp.naoh > 1e-9) || (comp.agno3 > 1e-9 && comp.nacl > 1e-9) || (comp.agno3 > 1e-9 && comp.naoh > 1e-9);
      const layered = !!target.liquid.layers && target.liquid.layers.volumeMl > 0.005;
      liquidEl.textContent = `${chemCompositionLabel(comp, target.liquid.volumeMl)} · ${formatVolume(target.liquid.volumeMl, false)}`
        + (precip ? " · precipitate reaction not modelled — pH approx" : layered ? " · unmixed layers — pH is whole-vessel average" : "")
        + (phProbeAtRisk ? " · ⚠ below 0 °C — pH bulb can crack, remove probe" : "");
    } else {
      liquidEl.textContent = "Click a vessel with liquid to dip the probe";
    }
  }
  if (markerEl) markerEl.style.left = `${ph == null ? 50 : (ph / 14) * 100}%`;
  const hplusEl = $("#ph-hplus-label");
  if (hplusEl) {
    // Exact derived point: [H+] = 10^-pH mol/L (honest, from the reading).
    if (ph == null) {
      hplusEl.textContent = phProbeDamaged ? "Bulb cracked below −5 °C — reselect pH Meter for a new probe" : (targetFrozen ? "Frozen solid — melt for a pH reading" : "No liquid — no reading");
    } else {
      const exp = Math.floor(-ph);
      const mantissa = Math.pow(10, -ph - exp);
      const supers = { "-": "⁻", "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴", "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹" };
      const expText = String(exp).split("").map(ch => supers[ch] || ch).join("");
      hplusEl.textContent = `[H⁺] = ${mantissa.toFixed(1)}×10${expText} M`;
    }
  }
  const color = new THREE.Color(zone.colorHex);
  // v2.15.8 real-meter points: ATC temperature (vessel liquid temp),
  // electrode mV from the Nernst relation at 25 °C, STABLE when settled.
  const tempEl = $("#ph-temp-label");
  if (tempEl) {
    const tempC = target?.liquid ? (target.liquid.temperatureC ?? BURNER_THERMAL_MODEL.ambientC) : null;
    tempEl.textContent = tempC == null ? "--.- °C · ATC" : `${tempC.toFixed(1)} °C · ATC`;
  }
  const mvEl = $("#ph-mv-label");
  if (mvEl) {
    // v2.15.11 — real ATC: Nernst slope 0.1984·T(K) mV/pH at the liquid
    // temperature (59.16 at 25 °C), 0 mV at pH 7.
    const tempK = ((target?.liquid?.temperatureC ?? 25) + 273.15);
    const slope = 0.1984 * tempK;
    mvEl.textContent = ph == null ? "--- mV" : `${((7 - ph) * slope) >= 0 ? "+" : ""}${Math.round((7 - ph) * slope)} mV`;
  }
  // v2.15.11 — STABLE only after the reading settles (~1.2 s unchanged),
  // like a real meter; it used to light instantly.
  const nowMsPh = performance.now();
  if (ph == null || phStableLastPh == null || Math.abs(ph - phStableLastPh) > 0.005) {
    phStableLastPh = ph; phStableSinceMs = nowMsPh;
  }
  $("#ph-stable")?.classList.toggle("is-on", ph != null && nowMsPh - phStableSinceMs > 1200);
  if (phMeterSensorMesh?.material) {
    phMeterSensorMesh.material.color.copy(color);
    phMeterSensorMesh.material.emissive?.copy(color).multiplyScalar(0.28);
  }
  drawPhScreen(ph, zone.colorHex);
  renderPhSmartCard(target); // v2.15.6 smart detail under the pH reading
  const card = $("#card-ph");
  card?.classList.toggle("is-active", isPhMeterToolActive);
  // Panel mirror reads back the exact HUD strings — one source of truth.
  updatePhPanelMirror({
    dipped: true, ph, zone,
    valueText: valueEl?.textContent || "--.-",
    zoneText: zoneEl?.textContent || zone.label,
    targetText: targetEl?.textContent || "",
    liquidText: liquidEl?.textContent || "",
    hplusText: hplusEl?.textContent || "",
  });
  layoutMeterHuds(); // v2.23.0 both displays readable together
}

function mountPhProbe(item, { announce = true } = {}) {
  if (!item?.liquid || item.deleted) {
    showToast("pH probe needs a liquid vessel — click a beaker or flask");
    return false;
  }
  ensureLiquidChemistry(item);
  isPhMeterHeld = false;
  phMeterMountedContainerId = item.id;
  phMeterTargetApparatus = item;
  if (phMeter3DGroup) {
    phMeter3DGroup.position.set(item.position.x, getMountedThermometerY(item), item.position.z);
    phMeter3DGroup.rotation.z = 0.12;
    phMeter3DGroup.visible = true;
  }
  selectApparatus(item.id, { focus: false });
  syncOrbitInteractionLock();
  updatePhHud();
  if (announce) {
    const reading = isLiquidFrozen(item) ? "FROZEN — no pH reading" : (item.liquid.volumeMl > 0 ? `pH ${item.liquid.pH.toFixed(2)}` : "no liquid yet");
    showToast(`pH probe dipped in ${getApparatusDisplayName(item)} (${item.id}) — ${reading}`);
  }
  return true;
}

function placePhProbeOnBench(point, { announce = true } = {}) {
  isPhMeterHeld = false;
  phMeterMountedContainerId = null;
  phMeterTargetApparatus = null;
  if (point) phMeterBenchPos.set(point.x, 0.08, point.z);
  if (phMeter3DGroup) {
    phMeter3DGroup.position.copy(phMeterBenchPos);
    phMeter3DGroup.rotation.z = phMeterBenchRotZ;
    phMeter3DGroup.visible = true;
  }
  syncOrbitInteractionLock();
  updatePhHud();
  if (announce) showToast("pH Meter placed on lab bench (Left-click it to pick up)");
}

// v2.15.8 — reliable auto-dip target. Bug was: only selected/last vessel
// counted, so after Escape (selection cleared), selecting an empty
// vessel, or picking the probe up, no dip happened and the display
// "sometimes came, sometimes not". Now: selected → last → ANY vessel
// with liquid → any vessel (empty shows the honest no-reading state).
function findAutoPhTarget() {
  const byId = id => (id ? activeApparatusMap.get(id) : null);
  const usable = it => it && !it.deleted && it.liquid;
  // v2.16.1 — never auto-dip a fresh probe into a sub−5 °C vessel: the
  // bulb would crack again instantly. Manual click-dip still can.
  const withLiquid = it => usable(it) && it.liquid.volumeMl > 0 && (it.liquid.temperatureC ?? 21.5) >= -5;
  const preferred = [byId(selectedApparatusId), byId(lastSelectedApparatusId)];
  const usableSafe = it => usable(it) && (it.liquid.temperatureC ?? 21.5) >= -5;
  return preferred.find(withLiquid)
    || getAllActiveApparatus().find(withLiquid)
    || preferred.find(usableSafe)
    || getAllActiveApparatus().find(usableSafe)
    || null;
}

function togglePhMeterTool(forceState) {
  const nextActive = typeof forceState === "boolean" ? forceState : !isPhMeterToolActive;
  if (nextActive && isPhMeterToolActive && phMeterMountedContainerId) {
    // Card click while already dipped: keep the reading, do not yank it out.
    if (phMeter3DGroup) phMeter3DGroup.visible = true;
    updatePhHud();
    return;
  }
  isPhMeterToolActive = nextActive;
  if (isPhMeterToolActive) {
    toolPlaced.phmeter = true; savePlacedTools(); // v2.20.0
    // v2.16.1 — reselecting after freeze damage fits a fresh probe.
    if (phProbeDamaged) {
      phProbeDamaged = false;
      showToast("New pH probe fitted — keep it above 0 °C, never let it freeze");
    }
    if (isPlacementActive) togglePlacementMode(false);
    if (isPipetteToolActive) togglePipetteTool(false);
    if (isGasSyringeToolActive) toggleGasSyringeTool(false);
    if (isThermometerToolActive) toggleThermometerTool(false);
    if (isSpatulaToolActive) toggleSpatulaTool(false); // v2.17.0
    if (isLitmusToolActive) toggleLitmusTool(false); // v2.21.0
    if (phMeter3DGroup) phMeter3DGroup.visible = true;
    // v2.20.0 — already dipped: stay dipped, reading continues.
    const autoTarget = phMeterMountedContainerId ? null : findAutoPhTarget();
    if (phMeterMountedContainerId) {
      isPhMeterHeld = false;
      phMeterTargetApparatus = activeApparatusMap.get(phMeterMountedContainerId) || null;
    } else isPhMeterHeld = true;
    if (autoTarget) {
      mountPhProbe(autoTarget, { announce: false });
    } else {
      phMeterTargetApparatus = null;
      if (phMeter3DGroup) {
        phMeter3DGroup.position.copy(phMeterBenchPos);
        phMeter3DGroup.rotation.z = 0.08;
      }
      showToast("pH Meter in hand — click a vessel with liquid to dip the probe", 3600);
    }
  } else {
    // v2.20.0 — park resting (bench or STILL DIPPED in vessel), never despawn.
    phMeterTargetApparatus = null;
    parkToolResting("phmeter");
  }
  $("#card-ph")?.classList.toggle("is-active", isPhMeterToolActive);
  $("#plus-phmeter")?.classList.toggle("is-active", isPhMeterToolActive);
  $("#plus-phmeter")?.setAttribute("aria-pressed", String(isPhMeterToolActive));
  $("#scene")?.classList.toggle("is-phmeter", isPhMeterToolActive);
  const primaryLabel = $("#primary-btn-label");
  if (primaryLabel && activeApparatusType === "phmeter") {
    primaryLabel.textContent = isPhMeterToolActive ? "pH Meter Active in Lab" : "Use pH Meter";
  }
  syncOrbitInteractionLock();
  updatePhHud();
}

function syncPhMeterPose() {
  if (!toolPlaced.phmeter || !phMeter3DGroup) return; // v2.20.0 dipped/resting follows vessel
  if (phMeterMountedContainerId) {
    const target = activeApparatusMap.get(phMeterMountedContainerId);
    if (target && !target.deleted) {
      phMeter3DGroup.position.set(target.position.x, getMountedThermometerY(target), target.position.z);
      phMeter3DGroup.rotation.z = 0.12;
      phMeter3DGroup.visible = true;
      updatePhHud();
      return;
    }
    phMeterMountedContainerId = null;
    phMeterTargetApparatus = null;
    isPhMeterHeld = true;
  }
  if (!isPhMeterHeld) {
    phMeter3DGroup.position.copy(phMeterBenchPos);
    phMeter3DGroup.rotation.z = phMeterBenchRotZ;
    phMeter3DGroup.visible = true;
  }
}

const _thermoGlowColor = new THREE.Color();

function updateThermometerVisuals() {
  if (!thermometerLiquidColumn) return;
  const spec = MODULE_SPECS[currentSensorModule] || MODULE_SPECS.mod_b;
  const minT = spec.range[0];
  const maxT = spec.range[1];
  const span = Math.max(1, maxT - minT);
  const ratio = Math.max(0.01, Math.min(1.0, (displayTempC - minT) / span));

  const fullColH = THERMO_COL_HEIGHT;
  const bulbHeight = THERMO_BULB_HEIGHT;
  const curH = Math.max(0.005, fullColH * ratio);

  thermometerLiquidColumn.scale.set(1, curH / fullColH, 1);
  thermometerLiquidColumn.position.y = 0.08 + bulbHeight + (curH / 2);

  const zone = getThermalZoneInfo(displayTempC, true);
  if (thermometerPointerCollar) {
    thermometerPointerCollar.position.y = 0.08 + bulbHeight + curH;
    thermometerPointerCollar.material?.color?.setHex(zone.glowHex);
  }
  if (thermometerLiquidColumn.material) {
    const colHex = displayTempC <= 0.05 ? 0x38bdf8 : (displayTempC >= 99.2 ? 0xf97316 : 0xef4444);
    thermometerLiquidColumn.material.color?.setHex(colHex);
  }

  // Blackbody thermal incandescence tip glow when heated >800°C (Planck thermal radiation)
  if (thermometerTipMesh && thermometerTipMesh.material) {
    if (displayTempC > 800) {
      const tNorm = Math.min(1.0, (displayTempC - 800) / 1800);
      if (displayTempC < 1200) {
        _thermoGlowColor.setRGB(1.0, 0.15 + tNorm * 0.3, 0.02);
      } else if (displayTempC < 1900) {
        _thermoGlowColor.setRGB(1.0, 0.65 + tNorm * 0.3, 0.15 + tNorm * 0.5);
      } else {
        _thermoGlowColor.setRGB(1.0, 0.98, 0.92);
      }
      thermometerTipMesh.material.emissive.copy(_thermoGlowColor);
      thermometerTipMesh.material.emissiveIntensity = 0.6 + tNorm * 2.2;
    } else {
      thermometerTipMesh.material.emissive.setRGB(0, 0, 0);
      thermometerTipMesh.material.emissiveIntensity = 0;
    }
  }
}

function setSensorModule(modId, autoCalibrate = true) {
  if (!MODULE_SPECS[modId]) return;
  currentSensorModule = modId;
  const spec = MODULE_SPECS[modId];

  // Update 3D probe materials (clean swap between opaque ceramic/alloy sheath & Fresnel borosilicate glass)
  if (thermometerStemMesh) {
    const solidMat = thermometerStemMesh.userData?.solidMat;
    const glassMatRef = thermometerStemMesh.userData?.glassMat;
    if (modId === "mod_c" && solidMat) {
      solidMat.color.setHex(0xf8fafc);
      solidMat.roughness = 0.55;
      solidMat.metalness = 0.05;
      thermometerStemMesh.material = solidMat;
    } else if (modId === "mod_d" && solidMat) {
      solidMat.color.setHex(0x475569);
      solidMat.roughness = 0.22;
      solidMat.metalness = 0.95;
      thermometerStemMesh.material = solidMat;
    } else if (modId === "mod_a" && solidMat) {
      solidMat.color.setHex(0xcbd5e1);
      solidMat.roughness = 0.28;
      solidMat.metalness = 0.88;
      thermometerStemMesh.material = solidMat;
    } else if (glassMatRef) {
      thermometerStemMesh.material = glassMatRef;
    }
  }

  if (thermometerTipMesh && thermometerTipMesh.material) {
    thermometerTipMesh.material.color.setHex(spec.colorHex);
    thermometerTipMesh.material.metalness = spec.metalness;
    thermometerTipMesh.material.roughness = spec.roughness;
  }

  // v2.15.11 — a probe swap must NEVER change the sample. The old
  // "auto-calibrate" wrote 0 / 1064.18 / 3422 °C into the targeted vessel,
  // freezing or shattering it. Now: manual choice locks (auto-switch will
  // not override it) and out-of-range only warns.
  if (autoCalibrate) {
    manualSensorModuleLock = true;
    if (currentMeasuredTempC < spec.range[0] || currentMeasuredTempC > spec.range[1]) {
      showToast(`⚠️ ${spec.name} is out of range for ${currentMeasuredTempC.toFixed(1)} °C — reading may be unreliable. The sample is unchanged.`, 4200);
    }
  }

  // Update HUD elements
  const pill = $("#thermometer-metallurgy-pill");
  if (pill) pill.textContent = spec.pill;
  const acc = $("#thermometer-accuracy-badge");
  if (acc) acc.textContent = spec.accuracy;

  document.querySelectorAll(".probe-card-btn, .module-tab-btn").forEach(btn => {
    btn.classList.toggle("is-active", btn.dataset.mod === modId || btn.id === `mod-tab-${modId.replace("mod_", "")}`);
  });

  const appCapSelect = $("#apparatus-capacity-select");
  if (appCapSelect && activeApparatusType === "thermometer") {
    appCapSelect.value = modId;
  }

  showToast(`Active Probe: ${spec.name}`);
  updateThermometerVisuals();
  updateThermometerHud();
}

function autoSwitchModuleForTemp(tempC) {
  if (manualSensorModuleLock) return; // v2.15.11 manual choice sticks
  let targetMod = currentSensorModule;
  if (tempC < 0) {
    targetMod = "mod_a";
  } else if (tempC <= 1000) {
    targetMod = "mod_b";
  } else if (tempC <= 1800) {
    targetMod = "mod_c";
  } else {
    targetMod = "mod_d";
  }
  if (targetMod !== currentSensorModule) {
    setSensorModule(targetMod, false);
  }
}

let lastThermoHudMs = 0;
let lastThermoHudTempC = NaN; // v2.15.10 — stale-hero guard
let lastThermoTickKey = "";
let lastThermoGlowClass = "";

// v2.14.3 — phase-select target label: the element-phase select heats the
// EXPLICIT manual target (the last vessel the user clicked in the scene),
// resolved by resolveTempTarget — the same resolution the set/adjust
// functions use, so the label always shows the vessel the select will
// actually heat.
function syncPhaseTargetLabel() {
  const el = $("#phase-target-label");
  if (!el) return;
  const t = resolveTempTarget(null);
  el.textContent = t && t.type !== "burner" ? `${getApparatusDisplayName(t)} (${t.id})` : "— (no vessel)";
}
// v2.15.10 — ONE probe resolution. A vessel always wins over a burner:
// if the probe is dipped in (or targeted at) a vessel, it reads that
// vessel's temperature — the same source as badge/panel. Flame proximity
// must never hijack the reading (live FAIL: HUD 4524 °C flame temp while
// the mounted empty beaker was 220 °C). Only a probe genuinely in open
// flame (mounted on a burner with NO vessel on it) reads flame temp,
// and the HUD labels that honestly as FLAME TEMP.
function vesselOnBurner(burnerId) {
  for (const it of activeApparatusMap.values()) {
    if (!it.deleted && it.type !== "burner" && it.mountedOnBurnerId === burnerId) return it;
  }
  return null;
}
function resolveThermometerProbe() {
  const mounted = thermometerMountedContainerId ? activeApparatusMap.get(thermometerMountedContainerId) : null;
  const target = thermometerTargetApparatus && !thermometerTargetApparatus.deleted ? thermometerTargetApparatus : null;
  if (mounted && !mounted.deleted && mounted.type !== "burner") return { item: mounted, kind: "vessel" };
  if (target && target.type !== "burner") return { item: target, kind: "vessel" };
  const burner = (mounted && mounted.type === "burner") ? mounted : (target && target.type === "burner" ? target : null);
  if (burner) {
    const vessel = vesselOnBurner(burner.id);
    if (vessel) return { item: vessel, kind: "vessel", viaBurner: burner };
    return { item: burner, kind: "flame" };
  }
  return { item: null, kind: "none" };
}
// Clicking/dropping the thermometer on a burner that carries a vessel
// means the vessel (the probe goes in the beaker, not in the flame).
function redirectThermometerHit(record) {
  if (record && record.type === "burner") return vesselOnBurner(record.id) || record;
  return record;
}
function updateThermometerHud(force = false) {
  layoutMeterHuds(); // v2.23.0 before throttle: visibility changes move pH
  syncPhaseTargetLabel(); // v2.13.1 — keep the phase-select target label current (before the throttle return below)
  const cVal = displayTempC;
  const fVal = (cVal * 9 / 5) + 32;
  const kVal = cVal + 273.15;

  const spec = MODULE_SPECS[currentSensorModule] || MODULE_SPECS.mod_b;
  const hudUnit = thermometerUnitMode === "F" || thermometerUnitMode === "K" ? thermometerUnitMode : getActiveLabTempUnit();
  const tickKey = `${spec.id}|${hudUnit}|${isThermometerToolActive}|${thermometerMountedContainerId || ""}`;
  const nowMs = performance.now();
  // v2.15.10 — never throttle away a changed value: at 50x the temp can
  // jump and settle inside one 85 ms window, leaving a stale hero number
  // (probe screenshot: hero 21.50 while the probe read 1950 °C flame).
  if (!force && tickKey === lastThermoTickKey && lastThermoHudMs > 0 && nowMs - lastThermoHudMs < 85
      && Math.abs(cVal - lastThermoHudTempC) <= 0.01) {
    return;
  }
  lastThermoHudMs = nowMs;
  lastThermoHudTempC = cVal;

  const minT = spec.range[0];
  const maxT = spec.range[1];
  const span = Math.max(1, maxT - minT);
  const ratio = Math.max(0.02, Math.min(1.0, (cVal - minT) / span));

  // 0. Update Unit Switcher Softkey Label dynamically (°C / °F / Kelvin)
  const sw1Btn = $("#telemetry-btn-sw1");
  if (sw1Btn) {
    if (thermometerUnitMode === "C") {
      sw1Btn.textContent = "°C";
      sw1Btn.title = "Current: Centigrade (°C) · Click for Fahrenheit (°F)";
      sw1Btn.classList.add("is-active");
    } else if (thermometerUnitMode === "F") {
      sw1Btn.textContent = "°F";
      sw1Btn.title = "Current: Fahrenheit (°F) · Click for Kelvin (K)";
      sw1Btn.classList.add("is-active");
    } else if (thermometerUnitMode === "K") {
      sw1Btn.textContent = "Kelvin";
      sw1Btn.title = "Current: Kelvin (K) · Click for Centigrade (°C)";
      sw1Btn.classList.add("is-active");
    } else {
      sw1Btn.textContent = "°C";
      sw1Btn.title = "Current: Centigrade (°C) · Click for Fahrenheit (°F)";
    }
  }

  // 1. Top Sweeping Angular Thermal Spectrum Gauge + Calibrated Ticks + Live Cursor
  const sweepingFill = $("#telemetry-sweeping-fill");
  const scaleCursor = $("#telemetry-scale-cursor");
  const scaleTicks = $("#telemetry-scale-ticks");
  const zoneLabel = $("#telemetry-gauge-zone-label");
  const pctStr = `${(ratio * 100).toFixed(1)}%`;
  if (sweepingFill) {
    sweepingFill.style.width = pctStr;
  }
  if (scaleCursor) {
    scaleCursor.style.left = pctStr;
  }
  if (scaleTicks && tickKey !== lastThermoTickKey) {
    const steps = 4;
    const htmlTicks = [];
    for (let i = 0; i <= steps; i++) {
      const tPt = minT + (span * i) / steps;
      htmlTicks.push(`<span>${formatBurnerTemp(tPt, hudUnit, 0, true)}</span>`);
    }
    scaleTicks.innerHTML = htmlTicks.join("");
  }
  lastThermoTickKey = tickKey;
  if (zoneLabel) {
    // v2.15.9 — empty vessel: the probe reads glass/air, not liquid.
    // Say so plainly instead of faking a liquid reading.
    const probe = resolveThermometerProbe();
    const probeVessel = probe.item;
    const noLiquid = probe.kind === "vessel" && probeVessel.type !== "gaschamber"
      && (probeVessel.liquid?.volumeMl ?? 0) <= 0.005;
    const zoneInfo = getThermalZoneInfo(cVal, !noLiquid);
    // v2.15.10 — empty vessel says NO LIQUID in EVERY state (room temp,
    // heating, extreme); open flame says FLAME TEMP, never a vessel zone.
    zoneLabel.textContent = probe.kind === "flame"
      ? `FLAME TEMP · OPEN FLAME`
      : noLiquid
        ? `NO LIQUID · GLASS/AIR TEMP`
        : `${zoneInfo.label} · ${Math.round(ratio * 100)}% SCALE`;
    // v2.23.0 — name the vessel this display reads, like the pH display,
    // so two displays side by side are never confused.
    const vesselLabel = $("#thermometer-vessel-label");
    if (vesselLabel) {
      const txt = probe.kind === "flame" ? "THERMOMETER · OPEN FLAME"
        : probeVessel ? `THERMOMETER · ${getApparatusDisplayName(probeVessel)} (${probeVessel.id})`
        : "THERMOMETER · PROBE IN HAND";
      if (vesselLabel.textContent !== txt) vesselLabel.textContent = txt;
    }
  }

  // 2. Hero Center Temperature Readout
  const tempDisplay = $("#thermometer-temp-display");
  const heroUnitTag = $("#telemetry-hero-unit-tag");
  const subKReadout = $("#telemetry-sub-k-readout");

  if (tempDisplay) {
    let heroNumStr = "";
    let heroTagStr = "";
    if (thermometerUnitMode === "C") {
      heroNumStr = `${cVal < 0 ? "-" : ""}${Math.abs(cVal).toFixed(2)}`;
      heroTagStr = "°C (Centigrade)";
      if (subKReadout) subKReadout.textContent = `${kVal.toFixed(1)} K`;
    } else if (thermometerUnitMode === "F") {
      heroNumStr = `${fVal.toFixed(2)}`;
      heroTagStr = "°F (Fahrenheit)";
      if (subKReadout) subKReadout.textContent = `${cVal.toFixed(1)} °C`;
    } else if (thermometerUnitMode === "K") {
      heroNumStr = `${kVal.toFixed(2)}`;
      heroTagStr = "K (Kelvin)";
      if (subKReadout) subKReadout.textContent = `${cVal.toFixed(1)} °C`;
    } else {
      heroNumStr = `${cVal < 0 ? "-" : ""}${Math.abs(cVal).toFixed(2)}`;
      heroTagStr = "°C (Centigrade)";
      if (subKReadout) subKReadout.textContent = `${fVal.toFixed(1)} °F`;
    }
    const cSpan = $("#temp-celsius");
    if (cSpan) cSpan.textContent = heroNumStr;
    else tempDisplay.innerHTML = `<span id="temp-celsius">${heroNumStr}</span>`;
    if (heroUnitTag) heroUnitTag.textContent = heroTagStr;
  }

  // 3. Four Telemetry Mini-Gauge Tiles (PROBE TEMP, PRESSURE, ROOM TEMP, LIQUID DIP %)
  // 1) Probe Temperature
  const cltValElem = $("#telemetry-val-clt");
  const cltBarElem = $("#telemetry-bar-clt");
  if (cltValElem) {
    if (thermometerUnitMode === "F") {
      cltValElem.textContent = `${fVal.toFixed(1)}°F`;
    } else if (thermometerUnitMode === "K") {
      cltValElem.textContent = `${kVal.toFixed(1)}K`;
    } else {
      cltValElem.textContent = `${cVal.toFixed(1)}°C`;
    }
  }
  if (cltBarElem) {
    cltBarElem.style.width = `${(ratio * 100).toFixed(0)}%`;
  }

  const target = resolveThermometerProbe().item; // v2.15.10 — vessel wins over burner
  const gasTelemetry = target?.type === "gaschamber" && target.gasState
    ? getGasMixtureTelemetry(target, cVal)
    : null;

  // 2) Pressure: Atmospheric / Vapor / Gas Chamber Pressure
  const boostValElem = $("#telemetry-val-boost");
  const boostBarElem = $("#telemetry-bar-boost");
  if (boostValElem) {
    let atmP = 1.0;
    if (gasTelemetry) {
      atmP = gasTelemetry.totalPressureAtm;
    }
    // v2.15.11 — an OPEN vessel is at 1.00 atm at any temperature
    // (the old tile invented up to 16 atm in an open beaker).
    boostValElem.textContent = atmP >= 100 ? `${atmP.toFixed(0)} atm` : `${atmP.toFixed(2)} atm`;
  }
  if (boostBarElem) {
    const boostRatio = gasTelemetry
      ? Math.min(1.0, Math.max(0.05, gasTelemetry.totalPressureAtm / 12))
      : Math.min(1.0, Math.max(0.1, (cVal + 50) / 250));
    boostBarElem.style.width = `${(boostRatio * 100).toFixed(0)}%`;
  }

  // 3) Room Temp: Ambient Lab Temperature SATP (21.5°C)
  const iatValElem = $("#telemetry-val-iat");
  const iatBarElem = $("#telemetry-bar-iat");
  if (iatValElem) {
    if (thermometerUnitMode === "F") iatValElem.textContent = "70.7°F";
    else if (thermometerUnitMode === "K") iatValElem.textContent = "294.6K";
    else iatValElem.textContent = "21.5°C";
  }
  if (iatBarElem) iatBarElem.style.width = "38%";

  // 4) Liquid Dip: Immersion Depth / Target Liquid Volume or Ionization %
  const oilpValElem = $("#telemetry-val-oilp");
  const oilpBarElem = $("#telemetry-bar-oilp");

  if (target) {
    if (gasTelemetry) {
      const ionPct = Math.min(100, Math.max(0, gasTelemetry.maxIonizationPct));
      if (oilpValElem) oilpValElem.textContent = ionPct > 0.05 ? `${ionPct.toFixed(1)}% e⁻` : `${gasTelemetry.phaseSummary}`;
      if (oilpBarElem) oilpBarElem.style.width = `${Math.max(8, Math.round(ionPct))}%`;
    } else {
      const vol = target.liquid?.volumeMl || 0;
      const maxVol = target.preset.capacityMl || 250;
      const immersionPct = Math.min(100, Math.round((vol / maxVol) * 100)); // v2.15.11 true fill %, no 10% floor
      if (oilpValElem) oilpValElem.textContent = `${immersionPct}%`;
      if (oilpBarElem) oilpBarElem.style.width = `${immersionPct}%`;
    }
  } else {
    if (oilpValElem) oilpValElem.textContent = "0%";
    if (oilpBarElem) oilpBarElem.style.width = "0%";
  }

  // 4. Status Ticker Line — v2.9: short forms only. The bezel's inner width
  // is ~330 px; the old strings needed ~475 px and clipped mid-word
  // ("MOD D: Ultra-High Refracto", "1200 W Burner (HEATING 1…").
  const tickerMetallurgy = $("#telemetry-ticker-metallurgy");
  if (tickerMetallurgy) {
    // "Module D: Ultra-High Refractory" → "MOD D · Ultra-High"
    const modParts = spec.name.replace("Module ", "MOD ").split(":");
    tickerMetallurgy.textContent = modParts.length > 1
      ? `${modParts[0]} · ${modParts[1].trim().split(" ")[0]}`
      : modParts[0];
  }

  const targetBadge = $("#thermometer-target-badge");
  if (targetBadge) {
    if (target) {
      if (target.type === "burner") {
        const w = Math.round(computeBurnerPowerW(target));
        const st = w > 0 ? `FLAME ${w} W` : "STANDBY";
        targetBadge.textContent = `Open Flame · ${st}`;
      } else {
        const vol = target.liquid?.volumeMl || 0;
        targetBadge.textContent = `${target.preset.label} · ${vol > 0 ? formatVolume(vol) : "Empty"}`;
      }
    } else {
      targetBadge.textContent = !isThermometerHeld ? "Bench · Ambient" : (isManualTempSet ? "Probe · 1 atm" : "Air · 1 atm");
    }
  }

  const accBadge = $("#thermometer-accuracy-badge");
  // The old .replace() was a no-op (actual text is "NIST Pyrometry Traceable
  // ±1.5 °C") so the full string wrapped to a second line. Just the ± value.
  if (accBadge) accBadge.textContent = spec.accuracy.match(/±\s*[\d.]+ ?°C/)?.[0] || spec.accuracy;

  // 5. Intelligent Display Visibility & Psychological Glow Classes
  const hud = $("#thermometer-hud");
  if (hud) {
    const isThermometerInUse = (isThermometerToolActive && isThermometerHeld) ||
      Boolean(thermometerMountedContainerId) || // v2.20.0 dipped stays + reads
      (activeDragSession && activeDragSession.toolType === "thermometer");
    hud.hidden = !isThermometerInUse;

    const nextGlowClass = cVal <= 0
      ? "glow-cryo"
      : (cVal <= 35 ? "glow-ambient" : (cVal <= 100 ? "glow-warm" : (cVal <= 1000 ? "glow-boiling" : (cVal <= 1800 ? "glow-incandescent" : "glow-refractory"))));
    if (nextGlowClass !== lastThermoGlowClass) {
      hud.classList.remove("glow-cryo", "glow-ambient", "glow-warm", "glow-boiling", "glow-incandescent", "glow-refractory");
      hud.classList.add(nextGlowClass);
      lastThermoGlowClass = nextGlowClass;
    }
  }

  // 6. Warning Light Indicator (Check sensor/limit warning)
  const warnIcon = $("#telemetry-icon-sensor");
  if (warnIcon) {
    const isExceed = (cVal < spec.range[0] || cVal > spec.range[1]);
    warnIcon.style.color = isExceed ? "#ef4444" : (cVal > 100 ? "#f97316" : "#eab308");
  }

  // 7. Update Studio Button Label if open in control room
  const studioBtnLabel = $("#thermo-studio-btn-label");
  if (studioBtnLabel) {
    studioBtnLabel.textContent = isThermometerToolActive ? "+ Thermometer Active in Lab" : "Use Thermometer Tool";
  }

  // Compatibility elements
  const pill = $("#thermometer-metallurgy-pill");
  if (pill) pill.textContent = spec.pill;
  const statePill = $("#thermometer-state-pill");
  if (statePill) statePill.textContent = `${cVal.toFixed(2)} °C`;
  const subReadout = $("#temp-sub-readout");
  if (subReadout) {
    subReadout.textContent = `${fVal.toFixed(2)} °F · ${kVal.toFixed(2)} K`;
  } else {
    const subTempDisplay = $("#thermometer-sub-temp-display");
    if (subTempDisplay) subTempDisplay.innerHTML = `<span id="temp-sub-readout">${fVal.toFixed(2)} °F · ${kVal.toFixed(2)} K</span>`;
  }
}

let isManualTempSet = false;

// v2.14.3 — explicit manual temperature target, resolved ONCE per call
// from stored state, never re-derived from volatile selection or pointer
// hover. The last vessel the user explicitly selected in the scene
// (lastSelectedApparatusId — written only by selectApparatus's vessel
// branch, i.e. scene clicks and add-to-bench selections, never by
// thermometer/dropper selection, hover, or studio navigation) wins over
// the probe vessel. A "thermometer"/"dropper" selection can therefore
// never silently fall through to B001 while a vessel was explicitly
// chosen. Used by setApparatusTemperature, adjustApparatusTemperature
// and syncPhaseTargetLabel — one resolution, one truth.
function resolveTempTarget(explicitItem) {
  // v2.15.11 — only liquid vessels and gas chambers can hold a temperature;
  // a selected stirrer/scale used to gain a phantom liquid object.
  const ok = (it) => it && !it.deleted && (it.liquid || (it.type === "gaschamber" && it.gasState));
  if (ok(explicitItem)) return explicitItem;
  const manual = lastSelectedApparatusId ? activeApparatusMap.get(lastSelectedApparatusId) : null;
  if (ok(manual)) return manual;
  if (ok(thermometerTargetApparatus)) return thermometerTargetApparatus;
  const mounted = thermometerMountedContainerId ? activeApparatusMap.get(thermometerMountedContainerId) : null;
  if (ok(mounted)) return mounted;
  return getAllActiveApparatus().find(ok) || null;
}

function adjustApparatusTemperature(item, deltaC) {
  // v2.14.3 — resolve once from the explicit manual target (see resolveTempTarget).
  const target = resolveTempTarget(item);
  if (target && target !== thermometerTargetApparatus) thermometerTargetApparatus = target;

  if (target) {
    const isGasTarget = target.type === "gaschamber" && target.gasState;
    if (!isGasTarget && !target.liquid) target.liquid = { volumeMl: 0, color: new THREE.Color(CHEMICAL_BLUE), temperatureC: 21.5 };
    const current = isGasTarget ? (target.gasState.temperatureC ?? 21.5) : (target.liquid.temperatureC ?? 21.5);
    const next = Math.max(-273.15, Math.min(3650, current + deltaC));
    if (isGasTarget) {
      target.gasState.temperatureC = next;
      syncGasChamberVisuals(target, performance.now() / 1000);
    } else {
      target.liquid.temperatureC = next;
    }
    currentMeasuredTempC = next;
    isManualTempSet = true;
    syncVesselThermalBadge(target, true);
    if (isGasTarget) syncGasChamberControlRoomUI(true);
    showToast(`${target.preset.label} (${target.id}) temperature: ${formatBurnerTemp(next, getActiveLabTempUnit(), 1)}`);
    // Thermal limit check on manual adjust
    const tLimAdj = GLASS_THERMAL_LIMITS[target.type];
    console.info(`[lab-adjust-temp] target=${target.id} (${target.type}) next=${next} burst=${tLimAdj?.burstC ?? "n/a"} outcome=${tLimAdj && next >= tLimAdj.burstC ? "shatter-overheat" : tLimAdj && next < tLimAdj.minC - 0.5 ? "shatter-cryo" : "ok"}`);
    if (tLimAdj) {
      if (next >= tLimAdj.burstC) shatterVessel(target, "overheat", next);
      else if (next < tLimAdj.minC - 0.5) shatterVessel(target, "cryo", next);
    }
  } else {
    const next = Math.max(-273.15, Math.min(3650, currentMeasuredTempC + deltaC));
    currentMeasuredTempC = next;
    isManualTempSet = true;
    showToast(`Probe temperature: ${formatBurnerTemp(next, getActiveLabTempUnit(), 1)}`);
    console.info(`[lab-adjust-temp] target=none next=${next} outcome=probe-only`);
  }

  autoSwitchModuleForTemp(currentMeasuredTempC);
  updateThermometerVisuals(true);
  updateThermometerHud();
}

function setApparatusTemperature(item, targetTempC) {
  // v2.14.3 — resolve once from the explicit manual target (see resolveTempTarget).
  const target = resolveTempTarget(item);
  if (target && target !== thermometerTargetApparatus) thermometerTargetApparatus = target;
  const next = Math.max(-273.15, Math.min(3650, targetTempC));

  if (target) {
    const isGasTarget = target.type === "gaschamber" && target.gasState;
    if (!isGasTarget && !target.liquid) target.liquid = { volumeMl: 0, color: new THREE.Color(CHEMICAL_BLUE), temperatureC: 21.5 };
    if (isGasTarget) {
      target.gasState.temperatureC = next;
      syncGasChamberVisuals(target, performance.now() / 1000);
    } else {
      target.liquid.temperatureC = next;
    }
    currentMeasuredTempC = next;
    isManualTempSet = true;
    syncVesselThermalBadge(target, true);
    if (isGasTarget) syncGasChamberControlRoomUI(true);
    // v2.13.1 — name the vessel id: the set-temp toast must say WHICH
    // vessel is being heated (the phase select heats the explicit manual
    // target — see resolveTempTarget).
    showToast(`${target.preset.label} (${target.id}) set to ${formatBurnerTemp(next, getActiveLabTempUnit(), 1)}`);
    // Thermal limit check on manual set
    const tLimSet = GLASS_THERMAL_LIMITS[target.type];
    console.info(`[lab-set-temp] target=${target.id} (${target.type}) next=${next} burst=${tLimSet?.burstC ?? "n/a"} outcome=${tLimSet && next >= tLimSet.burstC ? "shatter-overheat" : tLimSet && next < tLimSet.minC - 0.5 ? "shatter-cryo" : "ok"}`);
    if (tLimSet) {
      if (next >= tLimSet.burstC) shatterVessel(target, "overheat", next);
      else if (next < tLimSet.minC - 0.5) shatterVessel(target, "cryo", next);
    }
  } else {
    currentMeasuredTempC = next;
    isManualTempSet = true;
    showToast(`Probe set to: ${formatBurnerTemp(next, getActiveLabTempUnit(), 1)}`);
    console.info(`[lab-set-temp] target=none next=${next} outcome=probe-only`);
  }

  autoSwitchModuleForTemp(currentMeasuredTempC);
  updateThermometerVisuals(true);
  updateThermometerHud();
}

// Turntable In-Place Orientation Alignment (Faces graduations towards camera)
function faceApparatusToCamera(id) {
  const item = activeApparatusMap.get(id);
  if (!item || !item.group) return;
  const dx = camera.position.x - item.position.x;
  const dz = camera.position.z - item.position.z;
  item.group.rotation.y = Math.atan2(dx, dz);
}

// --- UI UPDATERS & INTERFACE SYNC ---
function updateDetailsCard(preset, show = true) {
  if (!preset) return;

  if (preset.type === "thermometer") {
    const spec = MODULE_SPECS[currentSensorModule] || MODULE_SPECS.mod_b;
    $("#details-title").textContent = `Smart Thermometer (${spec.tag})`;
    $("#details-capacity").textContent = `${spec.range[0]}°C to +${spec.range[1]}°C (${spec.name.split("(")[0].trim()})`;
    $("#details-diameter-label").textContent = "Probe Metallurgy";
    $("#details-diameter").textContent = spec.metallurgy;
    $("#details-height").textContent = `Sheath: ${spec.sheath}`;
    $("#details-graduation").textContent = `Calibration: ${spec.accuracy}`;
    $("#details-standard").textContent = `Conditioning: ${spec.conditioning}`;
    $("#details-tag").textContent = spec.tag;
    const neckWrap = $("#details-neck-wrap");
    if (neckWrap) neckWrap.hidden = true;
    const thermalWrapT = $("#details-thermal-wrap");
    if (thermalWrapT) thermalWrapT.hidden = true;
    const detailsCard = $("#capacity-details");
    if (detailsCard) detailsCard.hidden = !show;
    const infoBtn = $("#capacity-info");
    if (infoBtn) infoBtn.setAttribute("aria-expanded", String(show));
    return;
  }

  if (preset.type === "phmeter") {
    $("#details-title").textContent = "pH Meter";
    $("#details-capacity").textContent = "pH 0–14";
    $("#details-diameter-label").textContent = "Sensor";
    $("#details-diameter").textContent = "Glass electrode";
    $("#details-height").textContent = "Dip probe in liquid";
    $("#details-graduation").textContent = "0.01 pH display";
    $("#details-standard").textContent = preset.standard || "Glass electrode · pH 0–14";
    $("#details-tag").textContent = preset.tag || "pH";
    const neckWrap = $("#details-neck-wrap");
    if (neckWrap) neckWrap.hidden = true;
    const thermalWrapP = $("#details-thermal-wrap");
    if (thermalWrapP) thermalWrapP.hidden = true;
    const detailsCard = $("#capacity-details");
    if (detailsCard) detailsCard.hidden = !show;
    const infoBtn = $("#capacity-info");
    if (infoBtn) infoBtn.setAttribute("aria-expanded", String(show));
    return;
  }

  if (preset.type === "burner") {
    $("#details-title").textContent = `${preset.label} Electric Burner`;
    $("#details-capacity").textContent = `${preset.capacityMl} W Max Thermal Output`;
    $("#details-diameter-label").textContent = "Base Ø";
    $("#details-diameter").textContent = `≈ ${preset.diameterMm} mm`;
    $("#details-height").textContent = `≈ ${preset.heightMm} mm (w/ Tripod)`;
    $("#details-graduation").textContent = "Dual-Ring (20+10 Ports)";
    $("#details-standard").textContent = preset.standard || "DIN EN 61010";
    $("#details-tag").textContent = "THERMAL";
    const neckWrap = $("#details-neck-wrap");
    if (neckWrap) neckWrap.hidden = true;
    const thermalWrapB = $("#details-thermal-wrap");
    if (thermalWrapB) thermalWrapB.hidden = true;
    const detailsCard = $("#capacity-details");
    if (detailsCard) detailsCard.hidden = !show;
    const infoBtn = $("#capacity-info");
    if (infoBtn) infoBtn.setAttribute("aria-expanded", String(show));
    return;
  }

  if (preset.type === "freezer") {
    $("#details-title").textContent = `${preset.label} Lab Freezer`;
    $("#details-capacity").textContent = "+10 to −273.15 °C · °C/°F/K";
    $("#details-diameter-label").textContent = "Chamber Ø";
    $("#details-diameter").textContent = `≈ ${preset.diameterMm} mm`;
    $("#details-height").textContent = `≈ ${preset.heightMm} mm (open chest)`;
    $("#details-graduation").textContent = "Freezer −20 · Ultra-low −80 · LN₂ −196 · He −269";
    $("#details-standard").textContent = preset.standard || "Lab Freezer";
    $("#details-tag").textContent = "CRYO";
    const neckWrap = $("#details-neck-wrap");
    if (neckWrap) neckWrap.hidden = true;
    const thermalWrapF = $("#details-thermal-wrap");
    if (thermalWrapF) thermalWrapF.hidden = true;
    const detailsCard = $("#capacity-details");
    if (detailsCard) detailsCard.hidden = !show;
    const infoBtn = $("#capacity-info");
    if (infoBtn) infoBtn.setAttribute("aria-expanded", String(show));
    return;
  }

  if (preset.type === "stirrer") {
    $("#details-title").textContent = `${preset.label} Magnetic Stirrer`;
    $("#details-capacity").textContent = "200–1200 RPM · Not a heater";
    $("#details-diameter-label").textContent = "Plate Ø";
    $("#details-diameter").textContent = `≈ ${preset.diameterMm} mm`;
    $("#details-height").textContent = `≈ ${preset.heightMm} mm (flat plate)`;
    $("#details-graduation").textContent = "White stir bar spins inside vessel";
    $("#details-standard").textContent = preset.standard || "DIN 12880";
    $("#details-tag").textContent = "STIR";
    const neckWrap = $("#details-neck-wrap");
    if (neckWrap) neckWrap.hidden = true;
    const thermalWrapS = $("#details-thermal-wrap");
    if (thermalWrapS) thermalWrapS.hidden = true;
    const detailsCard = $("#capacity-details");
    if (detailsCard) detailsCard.hidden = !show;
    const infoBtn = $("#capacity-info");
    if (infoBtn) infoBtn.setAttribute("aria-expanded", String(show));
    return;
  }

  if (preset.type === "dropper") {
    const doseStr = selectedTransferDoseMl === "all" ? "All" : formatVolume(selectedTransferDoseMl);
    $("#details-title").textContent = "Calibrated Volumetric Dropper";
    $("#details-capacity").textContent = `${formatVolume(pipetteMaxCapacityMl, false)} Max Barrel`;
    $("#details-diameter-label").textContent = "Transfer Dose";
    $("#details-diameter").textContent = doseStr;
    $("#details-height").textContent = "Borosilicate 3.3 Capillary";
    $("#details-graduation").textContent = "±0.01 mL (Micro ±0.005 mL)";
    $("#details-standard").textContent = "DIN ISO 7712 / Ex 20°C";
    $("#details-tag").textContent = "ISO 7712";
    const neckWrap = $("#details-neck-wrap");
    if (neckWrap) neckWrap.hidden = true;
    const thermalWrapD = $("#details-thermal-wrap");
    if (thermalWrapD) thermalWrapD.hidden = true;
    const detailsCard = $("#capacity-details");
    if (detailsCard) detailsCard.hidden = !show;
    const infoBtn = $("#capacity-info");
    if (infoBtn) infoBtn.setAttribute("aria-expanded", String(show));
    return;
  }

  if (preset.type === "gassyringe") {
    const doseStr = selectedSyringeDoseMol === "all" ? "All" : formatMoles(selectedSyringeDoseMol);
    $("#details-title").textContent = "250 mL Gas Syringe";
    $("#details-capacity").textContent = `${formatMoles(GAS_SYRINGE_MAX_MOL)} Max Barrel`;
    $("#details-diameter-label").textContent = "Draw / Inject Dose";
    $("#details-diameter").textContent = doseStr;
    $("#details-height").textContent = "Gas-tight sealed barrel";
    $("#details-graduation").textContent = "±0.0001 mol";
    $("#details-standard").textContent = "Hamilton-style · Luer tip";
    $("#details-tag").textContent = "GAS";
    const neckWrap = $("#details-neck-wrap");
    if (neckWrap) neckWrap.hidden = true;
    const thermalWrapG = $("#details-thermal-wrap");
    if (thermalWrapG) thermalWrapG.hidden = true;
    const detailsCard = $("#capacity-details");
    if (detailsCard) detailsCard.hidden = !show;
    const infoBtn = $("#capacity-info");
    if (infoBtn) infoBtn.setAttribute("aria-expanded", String(show));
    return;
  }


  if (preset.type === "labspec") {
    $("#details-title").textContent = preset.label || "Lab Standards Reference";
    $("#details-capacity").textContent = "0.5 mL – 15 L Apparatus";
    $("#details-diameter-label").textContent = "Glass Type";
    $("#details-diameter").textContent = "Borosilicate 3.3 (Type I)";
    $("#details-height").textContent = "CTE 3.3×10⁻⁶ / K · 121°C";
    $("#details-graduation").textContent = "DIN / ISO Calibrated";
    $("#details-standard").textContent = preset.standard || "DIN 12331 / ISO 1773 / ISO 3819";
    $("#details-tag").textContent = preset.tag || "ISO REF";
    const neckWrap = $("#details-neck-wrap");
    if (neckWrap) neckWrap.hidden = true;
    const thermalWrapL = $("#details-thermal-wrap");
    if (thermalWrapL) thermalWrapL.hidden = true;
    const detailsCard = $("#capacity-details");
    if (detailsCard) detailsCard.hidden = !show;
    const infoBtn = $("#capacity-info");
    if (infoBtn) infoBtn.setAttribute("aria-expanded", String(show));
    return;
  }

  const isFlask = preset.type === "flask";
  const isRoundFlask = preset.type === "roundflask";
  const isTestTube = preset.type === "testtube";
  const isGasChamber = preset.type === "gaschamber";
  const titleKind = isFlask
    ? "Flask"
    : (isRoundFlask
      ? "Round Flask"
      : (isTestTube ? "Test Tube" : (isGasChamber ? "Gas Chamber" : "Beaker")));

  $("#details-title").textContent = `${preset.label} ${titleKind}`;
  $("#details-capacity").textContent = formatVolume(preset.capacityMl);
  $("#details-diameter-label").textContent = isFlask ? "Base Ø" : "Outer Ø";
  $("#details-diameter").textContent = `≈ ${preset.diameterMm} mm`;
  $("#details-height").textContent = `≈ ${preset.heightMm} mm`;
  $("#details-graduation").textContent = isGasChamber ? "Sealed HV Quartz + e⁻ Probe" : `≈ ${formatVolume(preset.graduationMl)}`;
  $("#details-standard").textContent = preset.standard || "DIN/ISO";
  $("#details-tag").textContent = isFlask
    ? "ISO 1773"
    : (isRoundFlask
      ? "DIN 12347"
      : (isTestTube ? "ISO 4142" : (isGasChamber ? "DIN 12463" : "ISO 3819")));

  const neckWrap = $("#details-neck-wrap");
  if (neckWrap) {
    if ((isFlask || isRoundFlask) && preset.neckDiameterMm) {
      neckWrap.hidden = false;
      $("#details-neck").textContent = `≈ ${preset.neckDiameterMm} mm`;
    } else {
      neckWrap.hidden = true;
    }
  }

  // ── Thermal Limit row for glassware ──
  const thermalWrap = $("#details-thermal-wrap");
  const thermalEl   = $("#details-thermal-limit");
  if (thermalWrap && thermalEl) {
    const tLimDC = GLASS_THERMAL_LIMITS[preset.type];
    if (tLimDC) {
      thermalEl.textContent = `Breaks below ${tLimDC.minC} °C · Warn ${tLimDC.warnC} °C · Breaks above ${tLimDC.burstC} °C (${EQUIPMENT_TEMP_LIMITS[preset.type]?.material || "glass"} — cool/heat slowly, steps under 100 °C)`;
      thermalWrap.hidden = false;
    } else {
      thermalWrap.hidden = true;
    }
  }

  const detailsCard = $("#capacity-details");
  if (detailsCard) detailsCard.hidden = !show;
  const infoBtn = $("#capacity-info");
  if (infoBtn) infoBtn.setAttribute("aria-expanded", String(show));
}

function inspectApparatusDetails(id) {
  const item = activeApparatusMap.get(id);
  if (!item) return;

  setApparatusType(item.type, false);
  const capSelect = $("#capacity-select");
  if (capSelect) capSelect.value = String(item.capacityMl);
  updateDetailsCard(item.preset, true);
  const infoBtn = $("#capacity-info");
  if (infoBtn) infoBtn.focus({ preventScroll: true });
}

// Multi-Page Control Room Navigation
function navigateToDockPage(page) {
  const catPage = $("#dock-page-categories");
  const measPage = $("#dock-page-measuring");
  const thermPage = $("#dock-page-thermometer");
  const heatingPage = $("#dock-page-heating");
  const title = $("#panel-main-title");

  [catPage, measPage, thermPage, heatingPage].forEach(p => {
    p?.classList.remove("is-active");
    if (p) p.hidden = true;
  });
  // v2.15.11 — Standards details card belongs to Measuring; it used to
  // float above Heating/Categories after navigating away.
  if (page !== "measuring") { const dc = $("#capacity-details"); if (dc) dc.hidden = true; }

  if (page === "thermometer") {
    thermPage?.classList.add("is-active");
    if (thermPage) thermPage.hidden = false;
    if (title) title.textContent = "Thermometer";
  } else if (page === "measuring") {
    measPage?.classList.add("is-active");
    if (measPage) measPage.hidden = false;
    if (title) title.textContent = "Equipment";
    if (activeApparatusType === "burner") {
      setApparatusType("beaker", false);
    }
  } else if (page === "heating") {
    heatingPage?.classList.add("is-active");
    if (heatingPage) heatingPage.hidden = false;
    if (title) title.textContent = "Heating & Weighing";
    syncBurnerControlRoomUI();
    syncScaleControlRoomUI(true);
  } else {
    catPage?.classList.add("is-active");
    if (catPage) catPage.hidden = false;
    if (title) title.textContent = "Tools & Bench";
  }
}

// v2.19.1 — card drag/dblclick capacity MUST come from the per-type
// select, never the shared dock select: while Spatula/Dropper is active
// that select holds a dose (5 g / 1 mL), so dragging a Beaker card made
// a dollhouse 5 mL beaker (Abuzer screenshot tiny vessel).
function getCardCapacity(type) {
  const perType = { beaker: "#beaker-capacity-select", flask: "#flask-capacity-select",
    testtube: "#testtube-capacity-select", roundflask: "#roundflask-capacity-select",
    gaschamber: "#gaschamber-capacity-select" }[type];
  const fallback = type === "testtube" ? 25 : 250;
  return $(perType)?.value || fallback;
}

function updateApparatusActionDock(type) {
  const dock = $("#apparatus-action-dock");
  if (!dock) return;

  const thermoSettingsBtn = $("#thermo-settings-launch-btn");
  if (thermoSettingsBtn) {
    thermoSettingsBtn.hidden = (type !== "thermometer");
  }


  const dropperExactDock = $("#dropper-exact-dock");
  if (dropperExactDock) {
    // v2.14.9 — keep Pick/Drop visible while the dropper holds liquid,
    // even when the user has selected the destination vessel instead.
    // v2.14.11 — and while the dropper tool is active at all: with an
    // empty parked dropper and a vessel selected, the bypass buttons were
    // hidden in exactly the state where the scene clicks cannot pick.
    dropperExactDock.hidden = (type !== "dropper" && pipetteVolumeMl <= 0 && (!isPipetteToolActive || type === "funnel" || type === "dish" || type === "litmus"));
  }

  const spatulaExactDock = $("#spatula-exact-dock"); // v2.17.0
  if (spatulaExactDock) {
    spatulaExactDock.hidden = (type !== "spatula" && spatulaLoad.grams <= 0 && (!isSpatulaToolActive || type === "funnel" || type === "dish" || type === "litmus"));
  }

  const litmusDock = $("#litmus-dock"); // v2.21.0
  if (litmusDock) litmusDock.hidden = !(type === "litmus" || isLitmusToolActive);
  const funnelDock = $("#funnel-dock");
  if (funnelDock) { funnelDock.hidden = (type !== "funnel"); if (type === "funnel") syncFilterPanel(); }
  const dishDock = $("#dish-dock");
  if (dishDock) { dishDock.hidden = (type !== "dish"); if (type === "dish") syncDishPanel(); }
  const gasSyringeExactDock = $("#gassyringe-exact-dock");
  if (gasSyringeExactDock) {
    gasSyringeExactDock.hidden = (type !== "gassyringe");
  }

  const gasChamberDock = $("#gaschamber-control-dock");
  if (gasChamberDock) {
    gasChamberDock.hidden = (type !== "gaschamber");
  }

  // v2.15.5 — pH control-display section follows the selected type.
  const phPanelSection = $("#ph-panel-section");
  if (phPanelSection) {
    phPanelSection.hidden = !(type === "phmeter" || isPhMeterToolActive);
  }

  const tagElem = $("#action-dock-tag");
  const subElem = $("#action-dock-sub");
  const labelElem = $("#action-field-label");
  const selectElem = $("#apparatus-capacity-select");
  const primaryLabel = $("#primary-btn-label");
  // v2.19.1 — spatula steps already carry the dose; the shared select
  // above them was a duplicate that pushed PICK/DROP below the fold.
  const capField = selectElem?.closest(".action-dock-field");
  if (capField) capField.hidden = (type === "spatula" || type === "litmus" || type === "funnel");
  if ((type === "spatula" || type === "litmus") && updateApparatusActionDock._lastType !== type) { // v2.21.1 steps visible
    requestAnimationFrame(() => dock.scrollIntoView({ block: "start", behavior: "smooth" }));
  }
  updateApparatusActionDock._lastType = type;

  if (type === "beaker") {
    if (tagElem) tagElem.textContent = "GRIFFIN BEAKER SELECTED";
    if (subElem) subElem.textContent = "DIN 12331 / ISO 3819 Low Form";
    if (labelElem) labelElem.textContent = "Capacity (Volume):";
    if (primaryLabel) primaryLabel.textContent = "Add Beaker to Bench";
    if (selectElem) {
      selectElem.innerHTML = `
        <option value="0.5">0.5 mL (Micro Scale)</option>
        <option value="1">1 mL (Micro Scale)</option>
        <option value="2">2 mL (Micro Scale)</option>
        <option value="5">5 mL (Micro Scale)</option>
        <option value="10">10 mL</option>
        <option value="25">25 mL</option>
        <option value="50">50 mL</option>
        <option value="100">100 mL</option>
        <option value="250" selected>250 mL (Standard Lab Ref)</option>
        <option value="500">500 mL</option>
        <option value="1000">1000 mL (1 L)</option>
        <option value="2000">2000 mL (2 L)</option>
        <option value="5000">5000 mL (5 L)</option>
        <option value="10000">10000 mL (10 L)</option>
        <option value="15000">15000 mL (15 L)</option>
      `;
      const currentVal = $("#beaker-capacity-select")?.value || "250";
      selectElem.value = currentVal;
    }
  } else if (type === "flask") {
    if (tagElem) tagElem.textContent = "CONICAL FLASK SELECTED";
    if (subElem) subElem.textContent = "ISO 1773 Erlenmeyer Narrow Neck";
    if (labelElem) labelElem.textContent = "Capacity (Volume):";
    if (primaryLabel) primaryLabel.textContent = "Add Flask to Bench";
    if (selectElem) {
      selectElem.innerHTML = `
        <option value="0.5">0.5 mL (Micro Scale)</option>
        <option value="1">1 mL (Micro Scale)</option>
        <option value="2">2 mL (Micro Scale)</option>
        <option value="5">5 mL (Micro Scale)</option>
        <option value="10">10 mL</option>
        <option value="25">25 mL</option>
        <option value="50">50 mL</option>
        <option value="100">100 mL</option>
        <option value="250" selected>250 mL (Standard Lab Ref)</option>
        <option value="500">500 mL</option>
        <option value="1000">1000 mL (1 L)</option>
        <option value="2000">2000 mL (2 L)</option>
        <option value="5000">5000 mL (5 L)</option>
        <option value="10000">10000 mL (10 L)</option>
        <option value="15000">15000 mL (15 L)</option>
      `;
      const currentVal = $("#flask-capacity-select")?.value || "250";
      selectElem.value = currentVal;
    }
  } else if (type === "roundflask") {
    if (tagElem) tagElem.textContent = "ROUND-BOTTOM FLASK SELECTED";
    if (subElem) subElem.textContent = "DIN 12347 / ISO 1773 Spherical Boiling";
    if (labelElem) labelElem.textContent = "Capacity (Volume):";
    if (primaryLabel) primaryLabel.textContent = "Add Round Flask to Bench";
    if (selectElem) {
      selectElem.innerHTML = `
        <option value="0.5">0.5 mL (Micro Scale)</option>
        <option value="1">1 mL (Micro Scale)</option>
        <option value="2">2 mL (Micro Scale)</option>
        <option value="5">5 mL (Micro Scale)</option>
        <option value="10">10 mL</option>
        <option value="25">25 mL</option>
        <option value="50">50 mL</option>
        <option value="100">100 mL</option>
        <option value="250" selected>250 mL (Standard Lab Ref)</option>
        <option value="500">500 mL</option>
        <option value="1000">1000 mL (1 L)</option>
        <option value="2000">2000 mL (2 L)</option>
        <option value="5000">5000 mL (5 L)</option>
        <option value="10000">10000 mL (10 L)</option>
        <option value="15000">15000 mL (15 L)</option>
      `;
      const currentVal = $("#roundflask-capacity-select")?.value || "250";
      selectElem.value = currentVal;
    }
  } else if (type === "gaschamber") {
    if (tagElem) tagElem.textContent = "GAS CHAMBER SELECTED";
    if (subElem) subElem.textContent = "DIN 12463 · Phase, B.P./M.P. & e⁻ Ionizer";
    if (labelElem) labelElem.textContent = "Chamber Volume:";
    if (primaryLabel) primaryLabel.textContent = "Add Gas Chamber to Bench";
    if (selectElem) {
      selectElem.innerHTML = `
        <option value="50">50 mL (Micro Quartz Cell)</option>
        <option value="100">100 mL (Analytical Cell)</option>
        <option value="250" selected>250 mL (Quartz Ref Cell)</option>
        <option value="500">500 mL (Plasma Chamber)</option>
        <option value="1000">1000 mL (1 L High-Pressure)</option>
        <option value="2000">2000 mL (2 L Spectroscopy)</option>
        <option value="5000">5000 mL (5 L Reactor Cell)</option>
      `;
      const currentVal = $("#gaschamber-capacity-select")?.value || "250";
      selectElem.value = currentVal;
    }
    syncGasChamberControlRoomUI(true);
  } else if (type === "testtube") {
    if (tagElem) tagElem.textContent = "TEST TUBE SELECTED";
    if (subElem) subElem.textContent = "ISO 4142 Borosilicate Round-Bottom";
    if (labelElem) labelElem.textContent = "Tube Volume:";
    if (primaryLabel) primaryLabel.textContent = "Add Test Tube to Bench";
    if (selectElem) {
      selectElem.innerHTML = `
        <option value="5">5 mL (20×85 mm Micro)</option>
        <option value="10">10 mL (24×108 mm Culture)</option>
        <option value="15">15 mL (27×125 mm Assay)</option>
        <option value="20">20 mL (30×142 mm Standard)</option>
        <option value="25" selected>25 mL (34×158 mm Lab Ref)</option>
        <option value="50">50 mL (42×190 mm Macro)</option>
        <option value="100">100 mL (52×225 mm Boiling)</option>
        <option value="150">150 mL (58×250 mm Heavy)</option>
        <option value="250">250 mL (66×285 mm Giant)</option>
      `;
      const currentVal = $("#testtube-capacity-select")?.value || "25";
      selectElem.value = currentVal;
    }
  } else if (type === "dropper") {
    if (tagElem) tagElem.textContent = "CALIBRATED DROPPER PIPETTE";
    if (subElem) subElem.textContent = "DIN ISO 7712 Exact Volumetric Transfer";
    if (labelElem) labelElem.textContent = "Exact Pick / Drop Dose:";
    if (primaryLabel) primaryLabel.textContent = isPipetteToolActive ? "Dropper Active in Lab" : "Use Dropper Tool";
    if (selectElem) {
      selectElem.innerHTML = `
        <option value="0.05">0.05 mL (1 Drop)</option>
        <option value="0.1">0.1 mL (2 Drops)</option>
        <option value="0.25">0.25 mL (5 Drops)</option>
        <option value="0.5">0.5 mL (10 Drops)</option>
        <option value="1" selected>1 mL (Exact · Standard)</option>
        <option value="2">2 mL</option>
        <option value="5">5 mL</option>
        <option value="10">10 mL</option>
        <option value="25">25 mL</option>
        <option value="50">50 mL</option>
        <option value="100">100 mL</option>
        <option value="150">150 mL</option>
        <option value="200">200 mL</option>
        <option value="250">250 mL</option>
        <option value="300">300 mL</option>
        <option value="400">400 mL</option>
        <option value="500">500 mL</option>
        <option value="600">600 mL</option>
        <option value="750">750 mL</option>
        <option value="1000">1000 mL (1 L)</option>
        <option value="2000">2000 mL (2 L)</option>
        <option value="5000">5000 mL (5 L)</option>
        <option value="10000">10000 mL (10 L)</option>
        <option value="15000">15000 mL (15 L)</option>
        <option value="all">All Solution (Up to 15 L)</option>
      `;
      const curStr = String(selectedTransferDoseMl);
      if (![...selectElem.options].some(o => o.value === curStr) && selectedTransferDoseMl !== "all") {
        const opt = document.createElement("option");
        opt.value = curStr;
        opt.textContent = `${formatVolume(selectedTransferDoseMl, false)} (Exact)`;
        selectElem.insertBefore(opt, selectElem.querySelector('option[value="all"]'));
      }
      selectElem.value = curStr;
    }
  } else if (type === "spatula") { // v2.17.0
    if (tagElem) tagElem.textContent = "LAB SPATULA · SOLID";
    if (subElem) subElem.textContent = "Scoop exact grams · weigh on the balance (g / kg)";
    if (labelElem) labelElem.textContent = "Exact Scoop / Drop Dose:";
    if (primaryLabel) primaryLabel.textContent = isSpatulaToolActive ? "Spatula Active in Lab" : "Use Spatula Tool";
    if (selectElem) {
      selectElem.innerHTML = `
        <option value="0.1">0.10 g (Pinch)</option>
        <option value="0.5">0.50 g</option>
        <option value="1">1.00 g</option>
        <option value="2">2.00 g</option>
        <option value="5" selected>5.00 g (Standard scoop)</option>
        <option value="10">10.00 g</option>
        <option value="25">25.00 g</option>
        <option value="50">50.00 g</option>
        <option value="100">100.00 g (0.1000 kg)</option>
      `;
      const curStr = String(spatulaDoseG);
      if (![...selectElem.options].some(o => o.value === curStr)) {
        const opt = document.createElement("option");
        opt.value = curStr;
        opt.textContent = `${formatGrams(spatulaDoseG)} (Exact)`;
        selectElem.appendChild(opt);
      }
      selectElem.value = curStr;
    }
    syncSpatulaPanel();
  } else if (type === "gassyringe") {
    if (tagElem) tagElem.textContent = "GAS SYRINGE";
    if (subElem) subElem.textContent = "250 mL Gas Sampling Syringe · Exact mol";
    if (labelElem) labelElem.textContent = "Exact Draw / Inject Dose:";
    if (primaryLabel) primaryLabel.textContent = isGasSyringeToolActive ? "Gas Syringe Active in Lab" : "Use Gas Syringe Tool";
    if (selectElem) {
      selectElem.innerHTML = `
        <option value="0.001">0.001 mol (Fine)</option>
        <option value="0.002">0.002 mol</option>
        <option value="0.005" selected>0.005 mol (Standard)</option>
        <option value="0.01">0.010 mol (Full)</option>
        <option value="all">All Gas</option>
      `;
      selectElem.value = String(selectedSyringeDoseMol);
    }
  } else if (type === "thermometer") {
    if (tagElem) tagElem.textContent = "SMART MODULAR THERMOMETER HUB";
    if (subElem) subElem.textContent = "ITS-90 Traceable · 118 Elements Multi-Range";
    if (labelElem) labelElem.textContent = "Interchangeable Sensor Module:";
    if (primaryLabel) primaryLabel.textContent = isThermometerToolActive ? "Thermometer Active in Lab" : "Use Thermometer Tool";
    if (selectElem) {
      selectElem.innerHTML = `
        <option value="mod_a">Mod A: Cryo (-273°C to 0°C) · SS 316L</option>
        <option value="mod_b" selected>Mod B: Standard (0°C to 1000°C) · Inconel</option>
        <option value="mod_c">Mod C: High-Temp (1000°C to 1800°C) · Noble</option>
        <option value="mod_d">Mod D: Refractory (1800°C to 3500°C+) · W-Re</option>
      `;
      selectElem.value = currentSensorModule;
    }
  } else if (type === "phmeter") {
    if (tagElem) tagElem.textContent = "PH METER SELECTED";
    if (subElem) subElem.textContent = "Glass electrode · pH 0–14 · click a vessel to dip";
    if (labelElem) labelElem.textContent = "Probe Range:";
    if (primaryLabel) primaryLabel.textContent = isPhMeterToolActive ? "pH Meter Active in Lab" : "Use pH Meter";
    if (selectElem) {
      selectElem.innerHTML = `
        <option value="full" selected>pH 0–14 (Full Range)</option>
        <option value="acid">Acid focus (pH 0–7)</option>
        <option value="base">Base focus (pH 7–14)</option>
      `;
      selectElem.value = "full";
    }
  } else if (type === "burner") {
    if (tagElem) tagElem.textContent = "HYBRID LAB BURNER SELECTED";
    if (subElem) subElem.textContent = "DIN EN 61010 · Dual-Ring Flame Stage";
    if (labelElem) labelElem.textContent = "Burner Wattage:";
    if (primaryLabel) primaryLabel.textContent = "Add Burner to Bench";
    if (selectElem) {
      selectElem.innerHTML = `
        <option value="800">800 W (155×136 mm Compact)</option>
        <option value="1200" selected>1200 W (180×152 mm Hybrid Ref)</option>
        <option value="1800">1800 W (210×170 mm High-Output)</option>
        <option value="2500">2500 W (245×190 mm 10L–15L Reactor)</option>
      `;
    }
  } else if (type === "stirrer") {
    if (tagElem) tagElem.textContent = "MAGNETIC STIRRER SELECTED";
    if (subElem) subElem.textContent = "DIN 12880 · Stir plate — NOT a heater";
    if (labelElem) labelElem.textContent = "Stir Plate Size:";
    if (primaryLabel) primaryLabel.textContent = "Add Stirrer to Bench";
    if (selectElem) {
      selectElem.innerHTML = `
        <option value="180">180 mm Plate (Compact)</option>
        <option value="220" selected>220 mm Plate (Standard Lab Ref)</option>
        <option value="260">260 mm Plate (Large)</option>
      `;
    }
  } else if (type === "freezer") {
    if (tagElem) tagElem.textContent = "LAB FREEZER SELECTED";
    if (subElem) subElem.textContent = "Cryogenic cold plate · +10 to −273.15 °C";
    if (labelElem) labelElem.textContent = "Freezer Size:";
    if (primaryLabel) primaryLabel.textContent = "Add Freezer to Bench";
    if (selectElem) {
      selectElem.innerHTML = `
        <option value="200" selected>20 L Lab Freezer (Cryo Cold Plate)</option>
      `;
    }
  } else if (type === "litmus") { // v2.21.0
    if (tagElem) tagElem.textContent = "LITMUS PAPER";
    if (subElem) subElem.textContent = "Red / blue indicator strips · acid ya base";
    if (primaryLabel) primaryLabel.textContent = isLitmusToolActive ? "Litmus Active in Lab" : "Use Litmus Paper";
    syncLitmusPanel();
  } else if (type === "funnel") { // v2.21.0
    if (tagElem) tagElem.textContent = "FILTER FUNNEL + PAPER";
    if (subElem) subElem.textContent = "Undissolved solid paper par, liquid neeche";
    if (primaryLabel) primaryLabel.textContent = "Add Filter Funnel to Bench";
    syncFilterPanel();
  } else if (type === "dish") { // v2.21.0
    if (tagElem) tagElem.textContent = "EVAPORATING DISH";
    if (subElem) subElem.textContent = "Porcelain dish · evaporation / crystallisation";
    if (labelElem) labelElem.textContent = "Dish Size:";
    if (primaryLabel) primaryLabel.textContent = "Add Evaporating Dish to Bench";
    if (selectElem) {
      selectElem.innerHTML = `
        <option value="100" selected>100 mL Dish (90 mm)</option>
        <option value="250">250 mL Dish (120 mm)</option>
      `;
      selectElem.value = "100";
    }
    syncDishPanel();
  } else if (type === "labspec") {
    if (tagElem) tagElem.textContent = "ISO & DIN CHEMICAL LAB STANDARDS";
    if (subElem) subElem.textContent = "Borosilicate 3.3 · DIN 12331 · ISO 1773";
    if (labelElem) labelElem.textContent = "Technical Standard Reference:";
    if (primaryLabel) primaryLabel.textContent = "View Detailed Specifications";
    if (selectElem) {
      selectElem.innerHTML = `
        <option value="boro33" selected>Borosilicate 3.3: Glass CTE 3.3×10⁻⁶/K · Autoclave 121°C</option>
        <option value="iso1773">ISO 1773: Narrow-Neck Erlenmeyer Conical Flasks</option>
        <option value="din12331">DIN 12331 / ISO 3819: Griffin Low-Form Beakers</option>
        <option value="iso7712">DIN ISO 7712: Calibrated Pasteur Volumetric Pipettes</option>
        <option value="astm1c">ASTM 1C / ISO 1770: Precision Laboratory Immersion Thermometers</option>
      `;
    }
  }
}

function setApparatusType(type, resetCapacity = true) {
  activeApparatusType = type;
  const isDropper = type === "dropper";
  const isThermometer = type === "thermometer";
  const isPhMeter = type === "phmeter";
  const isGasSyringe = type === "gassyringe";
  const isSpatula = type === "spatula"; // v2.17.0
  const isLabSpec = type === "labspec";
  const isBurner = type === "burner";

  // Active state on measuring equipment cards
  $("#card-beaker")?.classList.toggle("is-active", type === "beaker");
  $("#card-flask")?.classList.toggle("is-active", type === "flask");
  $("#card-roundflask")?.classList.toggle("is-active", type === "roundflask");
  $("#card-gaschamber")?.classList.toggle("is-active", type === "gaschamber");
  $("#card-testtube")?.classList.toggle("is-active", type === "testtube");
  $("#card-dropper")?.classList.toggle("is-active", type === "dropper");
  $("#card-spatula")?.classList.toggle("is-active", type === "spatula"); // v2.17.0
  $("#card-thermometer")?.classList.toggle("is-active", type === "thermometer");
  $("#card-ph")?.classList.toggle("is-active", type === "phmeter");
  $("#card-gassyringe")?.classList.toggle("is-active", type === "gassyringe");
  $("#card-labspec")?.classList.toggle("is-active", type === "labspec");
  $("#card-stirrer")?.classList.toggle("is-active", type === "stirrer");
  $("#card-freezer")?.classList.toggle("is-active", type === "freezer");
  $("#card-litmus")?.classList.toggle("is-active", type === "litmus"); // v2.21.0
  $("#card-funnel")?.classList.toggle("is-active", type === "funnel");
  $("#card-dish")?.classList.toggle("is-active", type === "dish");

  updateApparatusActionDock(type);

  if (isPhMeter) {
    togglePhMeterTool(true);
    selectApparatus("phmeter", { focus: false, render: false });
  } else if (isThermometer) {
    // v2.14.8 — always re-hold: the card click is the recovery path after a
    // put-down (toggle re-holds an already-active, unmounted tool).
    toggleThermometerTool(true);
    selectApparatus("thermometer", { focus: false, render: false });
  } else if (isDropper) {
    togglePipetteTool(true);
    selectApparatus("dropper", { focus: false, render: false });
  } else if (isSpatula) { // v2.17.0
    toggleSpatulaTool(true);
    selectApparatus("spatula", { focus: false, render: false });
  } else if (type === "litmus") { // v2.21.0
    toggleLitmusTool(true);
    selectApparatus("litmus", { focus: false, render: false });
  } else if (isGasSyringe) {
    toggleGasSyringeTool(true);
    selectApparatus("gassyringe", { focus: false, render: false });
    updateDetailsCard({ type: "gassyringe" }, !$("#capacity-details")?.hidden);
  } else if (isLabSpec) {
    // lab spec standard card
  } else {
    // v2.22.0 — opening the funnel panel parks held tools (resting, not
    // removed): a still-held spatula/litmus/dropper stole the source
    // vessel drag/click, so source-drag filtration never started.
    if (type === "funnel") {
      if (isSpatulaToolActive) toggleSpatulaTool(false);
      if (isLitmusToolActive) toggleLitmusTool(false);
      if (isPipetteToolActive) togglePipetteTool(false);
    }
    if (selectedApparatusId === "dropper" || selectedApparatusId === "thermometer" || selectedApparatusId === "gassyringe" || selectedApparatusId === "phmeter" || selectedApparatusId === "spatula" || selectedApparatusId === "litmus") selectApparatus(null);

    // v2.14.18 — make the dock-card selection real: a card click selects
    // the clicked type's vessel. If the current selection is not already
    // a live vessel of the clicked type, re-select the first live vessel
    // of that type. Direct assignment — selectApparatus() would recurse
    // (selectApparatus -> setApparatusType). The type-match condition is
    // what makes this safe: a scene-selected B002 survives a beaker-card
    // click, and a scene selection is only replaced when the user
    // explicitly clicks a card of a different type. No vessel of the
    // type -> both ids null, so Delete can never bin a wrong-type vessel.
    // Subsumes the v2.14.12 lastSelected-only refresh, which Pick/Drop/
    // Delete never consult while selectedApparatusId is a live vessel.
    const currentSelected = selectedApparatusId ? activeApparatusMap.get(selectedApparatusId) : null;
    const currentIsClickedType = !!(currentSelected && !currentSelected.deleted && currentSelected.type === type);
    if (!currentIsClickedType) {
      const firstOfType = getAllActiveApparatus().find(it => !it.deleted && it.type === type);
      selectedApparatusId = firstOfType ? firstOfType.id : null;
      lastSelectedApparatusId = selectedApparatusId;
      refreshSelectionRings();
    }

    // v2.14.7 — flat if/else (the old nested ternary hid a paren-count trap).
    let activeCap;
    if (type === "flask") activeCap = ($("#flask-capacity-select")?.value || 250);
    else if (type === "roundflask") activeCap = ($("#roundflask-capacity-select")?.value || 250);
    else if (type === "gaschamber") activeCap = ($("#gaschamber-capacity-select")?.value || 250);
    else if (type === "testtube") activeCap = ($("#testtube-capacity-select")?.value || 25);
    else if (isBurner) activeCap = 1200;
    else if (type === "stirrer") activeCap = 220;
    else if (type === "freezer") activeCap = 200;
    else if (type === "funnel") activeCap = 100; // v2.21.0
    else if (type === "dish") activeCap = 100;
    else activeCap = ($("#beaker-capacity-select")?.value || 250);

    const capSelect = $("#capacity-select");
    if (capSelect) capSelect.value = String(activeCap);

    const currentPreset = getPreset(activeApparatusType, activeCap);
    updateDetailsCard(currentPreset, !$("#capacity-details")?.hidden);

    if (isPlacementActive && placementReticle) {
      const rEff = getApparatusWorldRadius(currentPreset);
      placementReticle.scale.set(rEff, 1, rEff);
    }
  }
}

function getApparatusSVGIcon(type) {
  if (type === "freezer") {
    return `<svg viewBox="0 0 24 28" aria-hidden="true">
      <path d="M12 3v16M5 7l14 8M19 7L5 15" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>
      <rect x="5" y="20" width="14" height="5" rx="1.2" stroke="currentColor" stroke-width="1.6"/>
    </svg>`;
  }
  if (type === "burner") {
    return `<svg viewBox="0 0 24 28" aria-hidden="true">
      <path d="M12 2.5c2.2 3.1 4.2 5.3 4.2 8.4a4.2 4.2 0 1 1-8.4 0c0-1.9.9-3.7 2.2-5.2.2 1.3 1 2.2 2 2.5 0-2.1.4-3.9 0-5.7Z" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>
      <rect x="6" y="17.5" width="12" height="6" rx="1.4" stroke="currentColor" stroke-width="1.6"/>
      <circle cx="9.2" cy="20.5" r="0.9" fill="currentColor"/>
      <circle cx="14.8" cy="20.5" r="1" stroke="currentColor" stroke-width="1.3"/>
    </svg>`;
  }
  if (type === "phmeter") {
    return `<svg viewBox="0 0 24 28" aria-hidden="true">
      <path d="M9 3h6M10 3v7l-4.5 8.2A2.4 2.4 0 0 0 7.6 22h8.8a2.4 2.4 0 0 0 2.1-3.8L14 10V3" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>
      <path d="M7.5 15h9" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>
    </svg>`;
  }
  if (type === "thermometer") {
    return `<svg viewBox="0 0 24 28" aria-hidden="true">
      <path d="M14 14.76V5a2 2 0 1 0-4 0v9.76a4 4 0 1 0 4 0Z" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>
      <path d="M12 9v6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
      <circle cx="12" cy="17" r="1.6" fill="currentColor"/>
    </svg>`;
  }
  if (type === "dropper") {
    return `<svg viewBox="0 0 24 28" aria-hidden="true">
      <path d="M14 4l6 6M17 7l-9 9-4 1 1-4 9-9" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M4 20l-1 1" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
    </svg>`;
  }
  if (type === "gassyringe") {
    // v2.14.6 — sealed barrel + plunger + Luer tip (no bulb: gas-tight).
    return `<svg viewBox="0 0 24 28" aria-hidden="true">
      <path d="M12 2.5v3M10 5.5h4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>
      <rect x="9" y="5.5" width="6" height="13" rx="2" stroke="currentColor" stroke-width="1.6"/>
      <path d="M9 9.5h6M9 13h6M9 16.5h6" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/>
      <path d="M12 18.5v4.5M10.5 23h3" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>
    </svg>`;
  }
  if (type === "flask") {
    return `<svg viewBox="0 0 24 28" aria-hidden="true">
      <path d="M9 3h6M10 3v6l-5.5 12c-.7 1.6.4 3.5 2.2 3.5h12.6c1.8 0 2.9-1.9 2.2-3.5L14 9V3"/>
      <path d="M8 16h8M7 20h10"/>
    </svg>`;
  }
  if (type === "roundflask") {
    return `<svg viewBox="0 0 24 28" aria-hidden="true">
      <path d="M9 3h6M10 3v6.2a6.6 6.6 0 1 0 4 0V3"/>
      <path d="M8.2 17h7.6M9.2 20h5.6"/>
    </svg>`;
  }
  if (type === "gaschamber") {
    return `<svg viewBox="0 0 24 28" aria-hidden="true">
      <rect x="6.5" y="7" width="11" height="16" rx="2.5" stroke="currentColor" stroke-width="1.6"/>
      <path d="M9 4h6M12 4v3M7 13h10M7 18h10" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
      <circle cx="10.2" cy="10.5" r="0.9" fill="currentColor"/>
      <circle cx="13.8" cy="15.5" r="0.9" fill="currentColor"/>
      <circle cx="11.5" cy="20.2" r="0.9" fill="currentColor"/>
    </svg>`;
  }
  if (type === "testtube") {
    return `<svg viewBox="0 0 24 28" aria-hidden="true">
      <path d="M8.5 3h7M9.5 3v16a2.5 2.5 0 0 0 5 0V3"/>
      <path d="M9.5 10h3M9.5 14h2.5"/>
    </svg>`;
  }
  if (type === "scale") {
    return `<svg viewBox="0 0 24 28" aria-hidden="true">
      <path d="M5 9h14M7 9v2h10V9" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M4 13.5l1.5-2.5h13l1.5 2.5v5a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 18.5v-5Z" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>
      <rect x="7.5" y="14.2" width="9" height="3.2" rx="0.8" stroke="currentColor" stroke-width="1.3"/>
    </svg>`;
  }
  return `<svg viewBox="0 0 24 28" aria-hidden="true">
    <path d="M6 3h12l-1.2 22H7.2L6 3Z"/>
    <path d="M7 7h10M8.5 11h7M9 16h6"/>
  </svg>`;
}

// v2.9 — the Stage Inventory list was removed from the dock (it ate ~340 px
// and hid the lab). This keeps its only at-a-glance value: a one-line bench
// status in the panel header ("9 on bench · 1 on burner · 1 on balance").
// All 5 remaining call sites (reactions, recycle, gas/burner changes) now
// just refresh that line. Rotation still works via the R key (10728+).
function renderInventoryList() {
  const items = getAllActiveApparatus();
  const el = $("#bench-status");
  if (!el) return;
  const onBurner = items.filter(it => it.mountedOnBurnerId).length;
  const onScale = items.filter(it => it.mountedOnScaleId).length;
  el.textContent = items.length
    ? `${items.length} on bench${onBurner ? ` · ${onBurner} on burner` : ""}${onScale ? ` · ${onScale} on balance` : ""}`
    : "Bench is empty";
}

function renderRecycleList() {
  const items = [...recycledApparatusMap.values()];
  const countBadge = $("#recycle-count");
  if (countBadge) countBadge.textContent = String(items.length);

  const emptyBtn = $("#empty-bin");
  if (emptyBtn) emptyBtn.disabled = items.length === 0;

  const container = $("#recycle-list");
  if (!container) return;

  if (!items.length) {
    container.innerHTML = `<div class="empty-inventory">
      ${getApparatusSVGIcon("beaker")}
      <strong>Recycle Bin is empty</strong>
      <span>Deleted glassware will appear here.</span>
    </div>`;
    return;
  }

  container.innerHTML = items.map(it => `
    <article class="recycle-item" data-id="${it.id}">
      <div class="recycle-item-top">
        <strong>${getApparatusDisplayName(it)} · ${it.id}</strong>
      </div>
      <small>${it.recycleReason === "shattered" ? "Shattered — glass broken" : "Deleted from 3D bench"}</small>
      <div class="recycle-item-actions">
        <button class="restore-button" data-action="restore" type="button">Restore</button>
        <button class="delete-forever-button" data-action="delete" type="button">Delete</button>
      </div>
    </article>
  `).join("");
}

function updateUI() {
  syncPipetteCardStatus(); // v2.14.11 — card pill follows HELD vs PARKED, not only ACTIVE
  renderInventoryList();
  renderRecycleList();
  syncBurnerControlRoomUI();
  syncGasChamberControlRoomUI();
  syncScaleControlRoomUI();
  syncStirrerControlRoomUI();
  syncFreezerControlRoomUI();
  syncShakeDockUI();
  updateApparatusActionDock(activeApparatusType); // v2.14.9 — dock follows held dropper volume, not only type changes
  for (const it of activeApparatusMap.values()) {
    if (it.type === "scale" && !it.deleted) syncScale3DVisuals(it);
  }
}

function togglePlacementMode(forceState) {
  isPlacementActive = typeof forceState === "boolean" ? forceState : !isPlacementActive;

  if (isPlacementActive && isPipetteToolActive) {
    togglePipetteTool(false);
  }
  if (isPlacementActive && isGasSyringeToolActive) {
    toggleGasSyringeTool(false);
  }
  if (isPlacementActive && isThermometerHeld) {
    toggleThermometerTool(false);
  }
  if (isPlacementActive && isPhMeterToolActive) {
    togglePhMeterTool(false);
  }
  if (isPlacementActive && isSpatulaToolActive) {
    toggleSpatulaTool(false); // v2.20.0 parks resting, stays visible
  }

  const btn = $("#add-beaker");
  const sceneElem = $("#scene");
  const ghost = $("#drag-ghost");

  btn?.classList.toggle("is-placing", isPlacementActive);
  btn?.setAttribute("aria-pressed", String(isPlacementActive));

  sceneElem?.classList.toggle("is-placing", isPlacementActive);

  const title = $("#place-beaker-title");
  const state = $("#place-beaker-state");

  if (title) title.textContent = isPlacementActive ? "Click Bench to Drop" : "Drop on Bench";
  if (state) state.textContent = isPlacementActive ? "ACTIVE" : "READY";

  if (placementReticle) {
    placementReticle.visible = isPlacementActive;
    if (isPlacementActive) {
      const curPreset = getPreset(activeApparatusType, getActiveCapacityForType(activeApparatusType));
      const rEff = getApparatusWorldRadius(curPreset);
      placementReticle.scale.set(rEff, 1, rEff);
      updateReticleVisuals(true);
    } else {
      updateReticleVisuals(true, null);
    }
  }

  if (!isPlacementActive) {
    ghost?.classList.remove("is-visible");
    sceneElem?.classList.remove("is-hovered");
  }
}

function getActiveCapacityForType(type) {
  if (type === "burner") return 1200;
  if (type === "flask") return Number($("#flask-capacity-select")?.value || $("#capacity-select")?.value || 250);
  if (type === "roundflask") return Number($("#roundflask-capacity-select")?.value || $("#capacity-select")?.value || 250);
  if (type === "gaschamber") return Number($("#gaschamber-capacity-select")?.value || $("#capacity-select")?.value || 250);
  if (type === "testtube") return Number($("#testtube-capacity-select")?.value || $("#capacity-select")?.value || 25);
  return Number($("#beaker-capacity-select")?.value || $("#capacity-select")?.value || 250);
}

function handleBenchDrop(evt) {
  if (!isCurrentDropValid) {
    if (placementReticle) {
      const origScale = placementReticle.scale.x;
      placementReticle.scale.set(origScale * 1.14, 1, origScale * 1.14);
      setTimeout(() => {
        if (placementReticle) placementReticle.scale.set(origScale, 1, origScale);
      }, 140);
    }
    return false;
  }

  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const intersectPt = raycastPlaneIntersection(evt, plane);
  if (!intersectPt) return false;

  const candidatePos = { x: intersectPt.x, z: intersectPt.z };
  const cap = getActiveCapacityForType(activeApparatusType);
  addApparatus(activeApparatusType, cap, { position: candidatePos, frame: false });
  togglePlacementMode(false);
  return true;
}

// --- RAYCASTING & POINTER INTERACTIONS ---
let cachedCanvasRect = null;
let cachedCanvasRectAtMs = 0;

function updateRaycasterFromPointer(evt) {
  const now = performance.now();
  if (!cachedCanvasRect || now - cachedCanvasRectAtMs > 200) {
    cachedCanvasRect = renderer.domElement.getBoundingClientRect();
    cachedCanvasRectAtMs = now;
  }
  const rect = cachedCanvasRect;
  mouseCoords.x = ((evt.clientX - rect.left) / rect.width) * 2 - 1;
  mouseCoords.y = -((evt.clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(mouseCoords, camera);
}

function findApparatusUnderPointer(evt) {
  // v2.23.0 — funnel grab assist: with the funnel panel open, a click
  // within 75 px of a funnel cone on screen grabs that funnel (seated
  // on a narrow tube it was missed repeatedly, live + probe). Screen
  // distance is what the beginner aims with; raycast alone was too thin.
  if (activeApparatusType === "funnel" && camera && renderer) {
    const rect = renderer.domElement.getBoundingClientRect();
    let best = null, bestPx = 75;
    for (const it of getAllActiveApparatus()) {
      if (it.deleted || it.type !== "funnel" || !it.group) continue;
      const v = it.group.position.clone();
      v.y += 1.05 * (it.group.scale.x || 1);
      v.project(camera);
      if (v.z > 1) continue;
      const sx = rect.left + (v.x * 0.5 + 0.5) * rect.width;
      const sy = rect.top + (-v.y * 0.5 + 0.5) * rect.height;
      const d = Math.hypot(evt.clientX - sx, evt.clientY - sy);
      if (d < bestPx) { best = it; bestPx = d; }
    }
    if (best) return { record: best, point: best.group.position.clone(), hitObject: best.group };
  }
  updateRaycasterFromPointer(evt);
  const items = getAllActiveApparatus();
  // v2.23.0 — grab sleeve only raycasts while the funnel panel is open;
  // otherwise it steals receiver drags (carry/delete must hit the vessel).
  for (const it of items) {
    if (it.type !== "funnel" || !it.group) continue;
    const grab = it.group.children.find(c => c.name === "FunnelGrab");
    if (grab) grab.layers.set(activeApparatusType === "funnel" ? 0 : 1);
  }
  if (!items.length) return null;

  const groups = items.filter(it => !it.deleted && it.group).map(it => it.group);
  const hits = raycaster.intersectObjects(groups, true);

  // v2.23.0 — funnel panel open = user is working the funnel: a funnel
  // hit near the front wins over vessels/probes crowding in front of it
  // (grabbing a seated funnel missed twice live + probe). Other times
  // nearest hit wins as before, so vessel-carry drags are untouched.
  if (activeApparatusType === "funnel" && hits.length) {
    for (const hit of hits) {
      if (hit.distance > hits[0].distance + 0.9) break;
      let curr = hit.object;
      while (curr && !curr.userData.beakerId) curr = curr.parent;
      const rec = curr?.userData.beakerId ? activeApparatusMap.get(curr.userData.beakerId) : null;
      if (rec?.type === "funnel") return { record: rec, point: hit.point.clone(), hitObject: hit.object };
    }
  }

  for (const hit of hits) {
    let curr = hit.object;
    while (curr && !curr.userData.beakerId) curr = curr.parent;
    if (curr?.userData.beakerId) {
      const rec = activeApparatusMap.get(curr.userData.beakerId);
      if (rec) return { record: rec, point: hit.point.clone(), hitObject: hit.object };
    }
  }
  return null;
}

function raycastPlaneIntersection(evt, plane) {
  updateRaycasterFromPointer(evt);
  const target = new THREE.Vector3();
  return raycaster.ray.intersectPlane(plane, target) ? target : null;
}

let lastHoverRaycastMs = 0;

function getCameraXZBasis() {
  camera.updateMatrixWorld();
  const rightVec = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
  const camDir = new THREE.Vector3();
  camera.getWorldDirection(camDir);

  let rx = rightVec.x;
  let rz = rightVec.z;
  const rLen = Math.hypot(rx, rz);
  if (rLen > 1e-4) {
    rx /= rLen;
    rz /= rLen;
  } else {
    rx = 1;
    rz = 0;
  }

  // Forward on XZ is strictly perpendicular to screen-right (immune to top-down gimbal flip)
  let fx = rz;
  let fz = -rx;
  const fHorizLen = Math.hypot(camDir.x, camDir.z);
  if (fHorizLen > 1e-3) {
    // Ensure forwardXZ aligns with horizontal camera look direction
    if (fx * camDir.x + fz * camDir.z < 0) {
      fx = -fx;
      fz = -fz;
    }
  }

  return {
    rightXZ: { x: rx, z: rz },
    forwardXZ: { x: fx, z: fz },
    camDir
  };
}

function clampSafeDragPlaneY(rawY, fallbackY = 0) {
  const base = Number.isFinite(fallbackY) ? Math.max(0, fallbackY) : 0;
  const candidate = Number.isFinite(rawY) ? Math.max(0, rawY) : base;
  if (!camera) return candidate;
  const maxBelowEye = Math.max(0, camera.position.y - 0.45);
  return Math.min(candidate, maxBelowEye);
}

function createDragPlaneCapture(evt, planeY, itemX, itemZ, baseY = 0) {
  cachedCanvasRect = null;
  cachedCanvasRectAtMs = 0;

  const safeY = clampSafeDragPlaneY(planeY, baseY);
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -safeY);
  const hitPt = raycastPlaneIntersection(evt, plane);
  const rayDown = -raycaster.ray.direction.y;
  const hitDist = hitPt ? Math.hypot(hitPt.x - itemX, hitPt.z - itemZ) : Infinity;
  const camDist = camera
    ? Math.max(0.25, Math.hypot(camera.position.x - itemX, camera.position.y - safeY, camera.position.z - itemZ))
    : 8;
  const validInitialHit = Boolean(hitPt && rayDown >= 0.30 && hitDist <= Math.max(12, camDist * 2.5));

  return {
    dragPlaneY: safeY,
    prevClientX: evt.clientX,
    prevClientY: evt.clientY,
    accumX: itemX,
    accumZ: itemZ,
    hasPrevHit: validInitialHit,
    prevHitX: validInitialHit ? hitPt.x : itemX,
    prevHitZ: validInitialHit ? hitPt.z : itemZ
  };
}

function resolveDragTargetXZ(evt, session, fallbackX, fallbackZ) {
  if (!session) {
    return { x: fallbackX, z: fallbackZ };
  }

  const curX = Number.isFinite(session.accumX) ? session.accumX : fallbackX;
  const curZ = Number.isFinite(session.accumZ) ? session.accumZ : fallbackZ;
  const prevCX = Number.isFinite(session.prevClientX) ? session.prevClientX : evt.clientX;
  const prevCY = Number.isFinite(session.prevClientY) ? session.prevClientY : evt.clientY;
  const dPxX = evt.clientX - prevCX;
  const dPxY = evt.clientY - prevCY;
  session.prevClientX = evt.clientX;
  session.prevClientY = evt.clientY;

  if (dPxX === 0 && dPxY === 0) {
    return { x: curX, z: curZ };
  }

  const rect = renderer.domElement.getBoundingClientRect();
  const { rightXZ, forwardXZ, camDir } = getCameraXZBasis();
  const dragY = Number.isFinite(session.dragPlaneY) ? session.dragPlaneY : 0;

  // True 1:1 perspective world-units-per-pixel at the object's current zoom distance
  const camDist = Math.max(
    0.25,
    Math.hypot(camera.position.x - curX, camera.position.y - dragY, camera.position.z - curZ)
  );
  const fovRad = THREE.MathUtils.degToRad(camera.fov || 38);
  const worldPerPx = (2 * camDist * Math.tan(fovRad * 0.5)) / Math.max(1, rect.height);

  // Calibrated screen-space step (clamps grazing depth gain to <= 1.82x so shallow angles never explode)
  const downSlope = Math.max(0.55, -camDir.y);
  const fbDx = (dPxX * worldPerPx * rightXZ.x) - ((dPxY * worldPerPx / downSlope) * forwardXZ.x);
  const fbDz = (dPxX * worldPerPx * rightXZ.z) - ((dPxY * worldPerPx / downSlope) * forwardXZ.z);

  let stepDx = fbDx;
  let stepDz = fbDz;

  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -dragY);
  const hitPt = raycastPlaneIntersection(evt, plane);
  const rayDown = -raycaster.ray.direction.y;

  if (hitPt && rayDown >= 0.30 && Math.abs(hitPt.x) < 120 && Math.abs(hitPt.z) < 120) {
    if (session.hasPrevHit) {
      const rayDx = hitPt.x - session.prevHitX;
      const rayDz = hitPt.z - session.prevHitZ;
      const rayStep = Math.hypot(rayDx, rayDz);
      const maxReasonableStep = Math.max(0.75, camDist * 0.55, Math.hypot(fbDx, fbDz) * 3.5);
      if (Number.isFinite(rayStep) && rayStep <= maxReasonableStep) {
        // Smoothstep blend: 100% exact ray-plane for steep angles (>= 31°), smooth transition to zoom-calibrated screen drag for shallow/grazing angles
        const t = Math.max(0, Math.min(1, (rayDown - 0.30) / (0.52 - 0.30)));
        const exactWeight = t * t * (3 - 2 * t);
        stepDx = fbDx + (rayDx - fbDx) * exactWeight;
        stepDz = fbDz + (rayDz - fbDz) * exactWeight;
      }
    }
    session.prevHitX = hitPt.x;
    session.prevHitZ = hitPt.z;
    session.hasPrevHit = true;
  } else {
    session.hasPrevHit = false;
  }

  const nextX = Math.max(-45, Math.min(45, curX + stepDx));
  const nextZ = Math.max(-45, Math.min(45, curZ + stepDz));
  session.accumX = nextX;
  session.accumZ = nextZ;

  return { x: nextX, z: nextZ };
}

function onPointerDown(evt) {
  if (!renderer) return;

  // Ignore 3D clicks if pointer is over any UI controls / dock / HUD
  if (evt.target?.closest && evt.target.closest("#control-panel, .floating-hud, .pipette-floating-hud, .thermometer-floating-hud, .ph-floating-hud, #recycle-drawer, .lab-recycle-hub, .lab-recycle-drawer, .apparatus-action-dock, #top-bar")) {
    return;
  }

  // v2.14.11 — release keyboard focus from any dock input/select: without
  // this, Delete/Backspace/Space die in the keydown handler's isInputActive
  // guard forever after typing a dose, because a scene click never moves
  // focus off the input (the canvas has no tabindex, and nothing blurs it).
  if (document.activeElement && document.activeElement !== document.body) {
    document.activeElement.blur();
  }

  // --- A. RIGHT-CLICK ACTIONS (evt.button === 2) ---
  if (evt.button === 2) {
    evt.preventDefault();
    evt.stopImmediatePropagation();

    // 0a-litmus. Litmus Right-Click (v2.21.1): vessel = dip, bench = rest strip.
    if (isLitmusToolActive && isLitmusHeld && !isSpatulaHeld) { // v2.21.2 held spatula owns right-click
      const hit = findApparatusUnderPointer(evt);
      if (hit?.record?.liquid) dipLitmusStrip(hit.record);
      else if (hit) showToast("Litmus strip liquid vessel mein dip karo — beaker ya flask click karo");
      else {
        const hitPt = raycastPlaneIntersection(evt, new THREE.Plane(new THREE.Vector3(0, 1, 0), 0));
        if (hitPt) placeLitmusStripOnBench(hitPt);
      }
      return;
    }
    if (isLitmusToolActive && !isLitmusHeld && !isSpatulaHeld) { // v2.21.2
      const hit = findApparatusUnderPointer(evt);
      if (hit) showToast("Litmus strip parked hai — P dabao ya strip click karo fresh strip uthane ke liye");
      return;
    }

    // 0a. Spatula Right-Click (v2.17.0): Drop solid into vessel / on pan, bench = place.
    if (isSpatulaToolActive && isSpatulaHeld) {
      const hit = findApparatusUnderPointer(evt);
      if (hit?.record?.type === "scale") {
        dropSolidOnPan(hit.record);
      } else if (hit?.record?.liquid) {
        dropSolidIntoVessel(hit.record);
      } else if (hit) {
        showToast("Drop solid into a vessel or onto the balance pan");
      } else {
        const hitPt = raycastPlaneIntersection(evt, new THREE.Plane(new THREE.Vector3(0, 1, 0), 0));
        if (hitPt) {
          isSpatulaHeld = false;
          spatulaTargetApparatus = null;
          if (spatula3DGroup) {
            spatula3DGroup.position.set(hitPt.x, 0.06, hitPt.z);
            spatula3DGroup.rotation.z = spatulaBenchRotZ;
            spatulaBenchPos.copy(spatula3DGroup.position);
            spatula3DGroup.visible = true;
          }
          showToast("Spatula placed on lab bench (Left-click to pick up)");
          syncOrbitInteractionLock();
        }
      }
      return;
    }
    if (isSpatulaToolActive && !isSpatulaHeld) {
      const hit = findApparatusUnderPointer(evt);
      if (hit) showToast("Spatula is parked — left-click it to pick it up first");
      return;
    }

    // 0. pH Meter Right-Click: dip in vessel or place on bench
    if (isPhMeterToolActive && isPhMeterHeld) {
      const hit = findApparatusUnderPointer(evt);
      if (hit?.record?.liquid) {
        mountPhProbe(hit.record);
      } else if (hit) {
        showToast("pH probe needs a liquid vessel — click a beaker or flask");
      } else {
        const hitPt = raycastPlaneIntersection(evt, new THREE.Plane(new THREE.Vector3(0, 1, 0), 0));
        if (hitPt) placePhProbeOnBench(hitPt);
      }
      return;
    }

    // 1. Thermometer Right-Click: Drop/Place on Bench or Mount inside Container
    if (isThermometerToolActive && isThermometerHeld) {
      const hit = findApparatusUnderPointer(evt);
      if (hit) {
        // Mount inside container (v2.15.10: burner carrying a vessel → vessel)
        const target = redirectThermometerHit(hit.record);
        isThermometerHeld = false;
        thermometerMountedContainerId = target.id;
        thermometerTargetApparatus = target;

        const dipY = getMountedThermometerY(target);

        if (thermometer3DGroup) {
          thermometer3DGroup.position.set(target.position.x, dipY, target.position.z);
          thermometer3DGroup.rotation.z = 0.12;
          thermometer3DGroup.visible = true;
        }

        if (target.type === "burner" && target.burnerState) {
          isManualTempSet = false;
        } else if (target.liquid && target.liquid.volumeMl > 0) {
          isManualTempSet = false;
          currentMeasuredTempC = target.liquid.temperatureC ?? BURNER_THERMAL_MODEL.ambientC;
        }
        if (thermometerGroundReticle) thermometerGroundReticle.visible = false;
        playLabImpactSound("tool_metal");
        showToast(`Thermometer immersed in ${getApparatusDisplayName(target)} (Left-click to pick up)`);
        updateThermometerHud();
        syncOrbitInteractionLock();
      } else {
        // Place on ground bench plane (y = 0)
        const floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
        const hitPt = raycastPlaneIntersection(evt, floorPlane);
        if (hitPt) {
          isThermometerHeld = false;
          thermometerMountedContainerId = null;
          thermometerTargetApparatus = null;

          if (thermometer3DGroup) {
            thermometer3DGroup.position.set(hitPt.x, 0.15, hitPt.z);
            thermometer3DGroup.rotation.z = 0.22;
            thermometerBenchPos.copy(thermometer3DGroup.position);
            thermometerBenchRotZ = 0.22;
            thermometer3DGroup.visible = true;
          }

          if (thermometerGroundReticle) thermometerGroundReticle.visible = false;
          showToast("Thermometer placed on lab bench (Left-click to pick up)");
          updateThermometerHud();
          syncOrbitInteractionLock();
        }
      }
      return;
    }

    // 2. Pipette / Dropper Right-Click:
    if (isPipetteToolActive && isPipetteHeld) {
      const hit = findApparatusUnderPointer(evt);
      if (hit) {
        const targetItem = hit.record;
        if (evt.shiftKey) {
          // Mount inside container on Shift + Right-Click
          isPipetteHeld = false;
          pipetteMountedContainerId = targetItem.id;
          pipetteTargetApparatus = targetItem;

          if (pipette3DGroup) {
            pipette3DGroup.position.set(targetItem.position.x, getMountedPipetteY(targetItem), targetItem.position.z);
            pipette3DGroup.rotation.z = 0.08;
            pipette3DGroup.visible = true;
          }

          showToast(`Dropper placed in ${getApparatusDisplayName(targetItem)} (Left-click to pick up)`);
          syncPipetteCardStatus(); // v2.14.11 — pill flips to PARKED at the moment it parks
          syncOrbitInteractionLock();
        } else {
          // v2.12 — Standard Right-click = Dispense liquid (swapped: Left = Pick, Right = Drop)
          dispenseLiquidIntoContainer(targetItem);
          if (pipetteVolumeMl === 0) lastAspiratedFromId = null;
        }
        return;
      } else {
        // Drop on bench ground plane
        const floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
        const hitPt = raycastPlaneIntersection(evt, floorPlane);
        if (hitPt) {
          const curScale = pipette3DGroup ? (pipette3DGroup.scale.y || 0.6) : 0.6;
          const tipLength = 0.38 * curScale;

          isPipetteHeld = false;
          pipetteMountedContainerId = null;
          pipetteTargetApparatus = null;

          if (pipette3DGroup) {
            pipette3DGroup.position.set(hitPt.x, 0.04 + tipLength * 0.5, hitPt.z);
            pipette3DGroup.rotation.z = 0.25;
            pipetteBenchPos.copy(pipette3DGroup.position);
            pipetteBenchRotZ = 0.25;
            pipette3DGroup.visible = true;
          }

          showToast("Dropper placed on lab bench (Left-click to pick up)");
          syncPipetteCardStatus(); // v2.14.11 — pill flips to ON BENCH at the moment it parks
          syncOrbitInteractionLock();
        }
        return;
      }
    }

    // v2.14.11 — active but parked: a right-click must not die silently.
    // (No auto-pick-up-then-dispense — the toast names the one step that
    // fixes it.)
    if (isPipetteToolActive && !isPipetteHeld) {
      const hit = findApparatusUnderPointer(evt);
      if (hit) {
        showToast("Dropper is parked — left-click it to pick it up first");
      }
      return;
    }

    // 3. Gas Syringe Right-Click: Shift = park in chamber, else Inject / place on bench
    if (isGasSyringeToolActive && isGasSyringeHeld) {
      const hit = findApparatusUnderPointer(evt);
      if (hit) {
        const targetItem = hit.record;
        if (evt.shiftKey) {
          // Park inside the chamber on Shift + Right-Click
          isGasSyringeHeld = false;
          gasSyringeMountedContainerId = targetItem.id;
          gasSyringeTargetApparatus = targetItem;
          if (gasSyringe3DGroup) {
            gasSyringe3DGroup.position.set(targetItem.position.x, getMountedSyringeY(targetItem), targetItem.position.z);
            gasSyringe3DGroup.rotation.z = 0.08;
            gasSyringe3DGroup.visible = true;
          }
          showToast(`Gas Syringe placed in ${getApparatusDisplayName(targetItem)} (Left-click to pick up)`);
          syncOrbitInteractionLock();
        } else {
          // Standard Right-click = Inject exact moles (v2.12 dropper mapping)
          injectGasIntoChamber(targetItem);
        }
        return;
      } else {
        // Place on bench ground plane
        const floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
        const hitPt = raycastPlaneIntersection(evt, floorPlane);
        if (hitPt) {
          isGasSyringeHeld = false;
          gasSyringeMountedContainerId = null;
          gasSyringeTargetApparatus = null;
          if (gasSyringe3DGroup) {
            gasSyringe3DGroup.position.set(hitPt.x, 0.06, hitPt.z);
            gasSyringe3DGroup.rotation.z = 0.25;
            gasSyringeBenchPos.copy(gasSyringe3DGroup.position);
            gasSyringeBenchRotZ = 0.25;
            gasSyringe3DGroup.visible = true;
          }
          showToast("Gas Syringe placed on lab bench (Left-click to pick up)");
          syncOrbitInteractionLock();
        }
        return;
      }
    }

    return;
  }

  // --- B. LEFT-CLICK ACTIONS (evt.button === 0) ---
  if (evt.button !== 0) return;

  // v2.20.0 — a tool already IN HAND owns the click: resting tools (e.g. a
  // pH probe dipped in the beaker you click) must not steal it and park
  // the held tool. Resting pickup only when hand is empty. Hit area is the
  // tool bounding box padded — thin stems/flat spatula are hard to click.
  const anyToolHeld = isSpatulaHeld || isPhMeterHeld || isThermometerHeld || isPipetteHeld || isGasSyringeHeld || isLitmusHeld; // v2.21.1
  const toolHit = (group) => {
    if (!group?.visible) return false;
    const hits = raycaster.intersectObject(group, true);
    let toolDist = hits.length ? hits[0].distance : Infinity;
    if (!hits.length) {
      const box = new THREE.Box3().setFromObject(group).expandByScalar(0.14);
      const pt = raycaster.ray.intersectBox(box, new THREE.Vector3());
      if (!pt) return false;
      toolDist = raycaster.ray.origin.distanceTo(pt);
    }
    // Apparatus in FRONT of the tool wins the click (e.g. beaker glass in
    // front of a dipped probe) — resting tools never block vessel drags.
    const appGroups = getAllActiveApparatus().filter(it => !it.deleted && it.group).map(it => it.group);
    const appHits = raycaster.intersectObjects(appGroups, true);
    if (appHits.length && appHits[0].distance < toolDist - 0.02) return false;
    return true;
  };

  // 0a-litmus. RESTING litmus tray/strip click = pick fresh strip (v2.21.1)
  updateRaycasterFromPointer(evt);
  if (!anyToolHeld && toolPlaced.litmus && !isLitmusHeld && litmus3DGroup && litmus3DGroup.visible
      && (toolHit(litmus3DGroup) || (litmusStripMesh?.visible && toolHit(litmusStripMesh)))) {
    evt.preventDefault(); evt.stopImmediatePropagation();
    if (!isLitmusToolActive) toggleLitmusTool(true); else pickLitmusStrip();
    selectApparatus("litmus", { focus: false });
    return;
  }
  // Litmus in hand: click vessel = DIP, click bench = rest strip there.
  if (isLitmusToolActive && isLitmusHeld && !isSpatulaHeld && !activeDragSession) { // v2.21.2
    const hit = findApparatusUnderPointer(evt);
    evt.preventDefault(); evt.stopImmediatePropagation();
    if (hit?.record?.liquid) { selectApparatus(hit.record.id, { focus: false }); dipLitmusStrip(hit.record); }
    else if (hit) showToast("Litmus strip liquid vessel mein dip karo — beaker ya flask click karo");
    else {
      const hitPt = raycastPlaneIntersection(evt, new THREE.Plane(new THREE.Vector3(0, 1, 0), 0));
      if (hitPt) placeLitmusStripOnBench(hitPt);
    }
    return;
  }

  // 0a. Direct 3D Click & Drag on RESTING Spatula (v2.17.0)
  updateRaycasterFromPointer(evt);
  if (!anyToolHeld && toolPlaced.spatula && !isSpatulaHeld && spatula3DGroup && spatula3DGroup.visible) {
    const spatHits = toolHit(spatula3DGroup);
    if (spatHits) {
      if (!isSpatulaToolActive) toggleSpatulaTool(true); // v2.20.0 click resting tool = pick it up (others rest)
      evt.preventDefault();
      evt.stopImmediatePropagation();
      isSpatulaHeld = true;
      showToast("Spatula in hand — P scoops solid, left-click a vessel scoops its pile, right-click drops");
      syncOrbitInteractionLock();
      selectApparatus("spatula", { focus: false });
      const dragCap = createDragPlaneCapture(evt, spatula3DGroup.position.y, spatula3DGroup.position.x, spatula3DGroup.position.z);
      activeDragSession = {
        toolType: "spatula",
        pointerId: evt.pointerId,
        startX: evt.clientX,
        startY: evt.clientY,
        startItemX: spatula3DGroup.position.x,
        startItemZ: spatula3DGroup.position.z,
        ...dragCap,
        moved: false
      };
      try { renderer.domElement.setPointerCapture(evt.pointerId); } catch {}
      $("#scene")?.classList.add("is-dragging");
      return;
    }
  }

  // 0. Direct 3D Click & Drag on RESTING pH Meter
  updateRaycasterFromPointer(evt);
  if (!anyToolHeld && toolPlaced.phmeter && !isPhMeterHeld && phMeter3DGroup && phMeter3DGroup.visible) {
    const phHits = toolHit(phMeter3DGroup);
    if (phHits) {
      if (!isPhMeterToolActive) togglePhMeterTool(true); // v2.20.0
      evt.preventDefault();
      evt.stopImmediatePropagation();
      isPhMeterHeld = true;
      phMeterMountedContainerId = null;
      updatePhHud(); // v2.15.1 — picked up = not dipped = display closes
      showToast("pH Meter in hand — click a vessel with liquid to dip the probe");
      syncOrbitInteractionLock();
      selectApparatus("phmeter", { focus: false });
      const dragCap = createDragPlaneCapture(evt, phMeter3DGroup.position.y, phMeter3DGroup.position.x, phMeter3DGroup.position.z);
      activeDragSession = {
        toolType: "phmeter",
        pointerId: evt.pointerId,
        startX: evt.clientX,
        startY: evt.clientY,
        startItemX: phMeter3DGroup.position.x,
        startItemZ: phMeter3DGroup.position.z,
        ...dragCap,
        moved: false
      };
      try { renderer.domElement.setPointerCapture(evt.pointerId); } catch {}
      $("#scene")?.classList.add("is-dragging");
      updatePhHud();
      return;
    }
  }

  // 1. Direct 3D Click & Drag on RESTING Thermometer (whether on bench or in beaker)
  if (!anyToolHeld && toolPlaced.thermometer && !isThermometerHeld && thermometer3DGroup && thermometer3DGroup.visible) {
    const thermHits = toolHit(thermometer3DGroup);
    if (thermHits) {
      if (!isThermometerToolActive) toggleThermometerTool(true); // v2.20.0
      evt.preventDefault();
      evt.stopImmediatePropagation();
      isThermometerHeld = true;
      thermometerMountedContainerId = null;
      syncOrbitInteractionLock();
      if (thermometerGroundReticle) {
        thermometerGroundReticle.visible = true;
        thermometerGroundReticle.position.set(thermometer3DGroup.position.x, 0.006, thermometer3DGroup.position.z);
      }
      selectApparatus("thermometer", { focus: false });
      const dragCap = createDragPlaneCapture(
        evt,
        thermometer3DGroup.position.y,
        thermometer3DGroup.position.x,
        thermometer3DGroup.position.z
      );
      activeDragSession = {
        toolType: "thermometer",
        pointerId: evt.pointerId,
        startX: evt.clientX,
        startY: evt.clientY,
        startItemX: thermometer3DGroup.position.x,
        startItemZ: thermometer3DGroup.position.z,
        ...dragCap,
        moved: false
      };
      try {
        renderer.domElement.setPointerCapture(evt.pointerId);
      } catch {}
      $("#scene")?.classList.add("is-dragging");
      updateThermometerHud();
      return;
    }
  }

  // 2. Direct 3D Click & Drag on RESTING Dropper (whether on bench or in beaker)
  if (!anyToolHeld && toolPlaced.dropper && !isPipetteHeld && pipette3DGroup && pipette3DGroup.visible) {
    const dropHits = toolHit(pipette3DGroup);
    if (dropHits) {
      if (!isPipetteToolActive) togglePipetteTool(true); // v2.20.0
      evt.preventDefault();
      evt.stopImmediatePropagation();
      isPipetteHeld = true;
      pipetteMountedContainerId = null;
      // v2.14.11 — a silent pickup reads as "I clicked and nothing
      // happened": say the tool is in hand and what to do next.
      showToast("Dropper in hand — left-click a vessel to Pick, right-click to Drop");
      syncOrbitInteractionLock();
      selectApparatus("dropper", { focus: false });
      const dragCap = createDragPlaneCapture(
        evt,
        pipette3DGroup.position.y,
        pipette3DGroup.position.x,
        pipette3DGroup.position.z
      );
      activeDragSession = {
        toolType: "dropper",
        pointerId: evt.pointerId,
        startX: evt.clientX,
        startY: evt.clientY,
        startItemX: pipette3DGroup.position.x,
        startItemZ: pipette3DGroup.position.z,
        ...dragCap,
        moved: false
      };
      try {
        renderer.domElement.setPointerCapture(evt.pointerId);
      } catch {}
      $("#scene")?.classList.add("is-dragging");
      return;
    }
  }

  // 2b. Direct 3D Click & Drag on RESTING Gas Syringe (whether on bench or in a chamber)
  if (!anyToolHeld && toolPlaced.gassyringe && !isGasSyringeHeld && gasSyringe3DGroup && gasSyringe3DGroup.visible) {
    const syrHits = toolHit(gasSyringe3DGroup);
    if (syrHits) {
      if (!isGasSyringeToolActive) toggleGasSyringeTool(true); // v2.20.0
      evt.preventDefault();
      evt.stopImmediatePropagation();
      isGasSyringeHeld = true;
      gasSyringeMountedContainerId = null;
      syncOrbitInteractionLock();
      selectApparatus("gassyringe", { focus: false });
      const dragCap = createDragPlaneCapture(
        evt,
        gasSyringe3DGroup.position.y,
        gasSyringe3DGroup.position.x,
        gasSyringe3DGroup.position.z
      );
      activeDragSession = {
        toolType: "gassyringe",
        pointerId: evt.pointerId,
        startX: evt.clientX,
        startY: evt.clientY,
        startItemX: gasSyringe3DGroup.position.x,
        startItemZ: gasSyringe3DGroup.position.z,
        ...dragCap,
        moved: false
      };
      try {
        renderer.domElement.setPointerCapture(evt.pointerId);
      } catch {}
      $("#scene")?.classList.add("is-dragging");
      return;
    }
  }

  // 3a. Spatula in hand (v2.17.0): left-click vessel/pan scoops its solid
  // pile; bench click places the spatula. Stock scoop stays on P / Pick.
  if (isSpatulaToolActive && isSpatulaHeld && !activeDragSession) {
    const hit = findApparatusUnderPointer(evt);
    if (hit?.record?.type === "scale") {
      evt.preventDefault();
      evt.stopImmediatePropagation();
      if (hit.record.scaleState?.panSolid?.grams > 0.005) scoopSolidFromPan(hit.record);
      else { selectApparatus(hit.record.id, { focus: false }); showToast(`Balance ${hit.record.id} selected — tare, then D drops solid on the pan`); }
      return;
    }
    if (hit?.record?.liquid) {
      evt.preventDefault();
      evt.stopImmediatePropagation();
      if (solidPileTotalG(hit.record) > 0.005) scoopSolidFromVessel(hit.record);
      else { selectApparatus(hit.record.id, { focus: false }); showToast(`${getApparatusDisplayName(hit.record)} (${hit.record.id}) selected — P scoops from stock, D drops solid in`); }
      return;
    }
    if (hit) {
      evt.preventDefault();
      evt.stopImmediatePropagation();
      showToast("Spatula works with vessels and the balance pan");
      return;
    }
    const hitPt = raycastPlaneIntersection(evt, new THREE.Plane(new THREE.Vector3(0, 1, 0), 0));
    if (hitPt) {
      evt.preventDefault();
      evt.stopImmediatePropagation();
      isSpatulaHeld = false;
      spatulaTargetApparatus = null;
      if (spatula3DGroup) {
        spatula3DGroup.position.set(hitPt.x, 0.06, hitPt.z);
        spatula3DGroup.rotation.z = spatulaBenchRotZ;
        spatulaBenchPos.copy(spatula3DGroup.position);
      }
      showToast("Spatula placed on lab bench (Left-click to pick up)");
      syncOrbitInteractionLock();
    }
    return;
  }

  // 3. pH Meter in hand: click vessel to dip, bench to place.
  if (isPhMeterToolActive && isPhMeterHeld && !activeDragSession) {
    const hit = findApparatusUnderPointer(evt);
    if (hit?.record?.liquid) {
      evt.preventDefault();
      evt.stopImmediatePropagation();
      mountPhProbe(hit.record);
      return;
    }
    if (hit) {
      evt.preventDefault();
      evt.stopImmediatePropagation();
      showToast("pH probe needs a liquid vessel — click a beaker or flask");
      return;
    }
    const hitPt = raycastPlaneIntersection(evt, new THREE.Plane(new THREE.Vector3(0, 1, 0), 0));
    if (hitPt) {
      evt.preventDefault();
      evt.stopImmediatePropagation();
      placePhProbeOnBench(hitPt);
    }
    return;
  }

  // 3b. If a tool was actively in-hand without dragging (e.g. toggled from dock button)
  if (isThermometerToolActive && isThermometerHeld && !activeDragSession) {
    const hit = findApparatusUnderPointer(evt);
    if (hit) {
      evt.preventDefault();
      evt.stopImmediatePropagation();
      const target = redirectThermometerHit(hit.record); // v2.15.10
      isThermometerHeld = false;
      thermometerMountedContainerId = target.id;
      thermometerTargetApparatus = target;

      const dipY = getMountedThermometerY(target);

      if (thermometer3DGroup) {
        thermometer3DGroup.position.set(target.position.x, dipY, target.position.z);
        thermometer3DGroup.rotation.z = 0.12;
      }
      if (thermometerGroundReticle) thermometerGroundReticle.visible = false;
      selectApparatus(target.id, { focus: false });
      showToast(`Thermometer mounted in ${getApparatusDisplayName(target)}`);
      updateThermometerHud();
      syncOrbitInteractionLock();
      return;
    }

    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const hitPt = raycastPlaneIntersection(evt, plane);
    if (hitPt) {
      evt.preventDefault();
      evt.stopImmediatePropagation();
      isThermometerHeld = false;
      thermometerMountedContainerId = null;
      thermometerTargetApparatus = null;
      if (thermometer3DGroup) {
        thermometer3DGroup.position.set(hitPt.x, 0.15, hitPt.z);
        thermometer3DGroup.rotation.z = 0.22;
        thermometerBenchPos.copy(thermometer3DGroup.position);
        thermometerBenchRotZ = 0.22;
      }
      if (thermometerGroundReticle) thermometerGroundReticle.visible = false;
      showToast("Thermometer placed on lab bench");
      updateThermometerHud();
      syncOrbitInteractionLock();
      return;
    }
    return;
  }

  // v2.14.13 — active but parked: a LEFT-click on a vessel must not die
  // silently in branch 5 either. Same toast as the parked right-click;
  // no auto-pick-up (v2.14.11 precedent).
  if (isPipetteToolActive && !isPipetteHeld) {
    const parkedHit = findApparatusUnderPointer(evt);
    if (parkedHit) {
      showToast("Dropper is parked — left-click it to pick it up first");
      return;
    }
    // No hit: fall through to branch 5 / deselect — clicking empty bench
    // while parked is just a deselect, no toast.
  }

  if (isPipetteToolActive && isPipetteHeld && !activeDragSession) {
    const hit = findApparatusUnderPointer(evt);
    if (hit) {
      evt.preventDefault();
      evt.stopImmediatePropagation();
      // v2.12 — Standard Left-click = Aspirate liquid (swapped: Left = Pick, Right = Drop)
      if (aspirateLiquidFromContainer(hit.record)) {
        lastAspiratedFromId = hit.record.id;
        // v2.14.15 — a pick IS a selection of the source vessel (same as
        // executeDirectPick above): re-aim so the next dock Drop / Delete /
        // shake target reads the vessel just picked from.
        selectApparatus(hit.record.id, { focus: false });
      }
      return;
    }

    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const hitPt = raycastPlaneIntersection(evt, plane);
    if (hitPt) {
      evt.preventDefault();
      evt.stopImmediatePropagation();
      isPipetteHeld = false;
      pipetteMountedContainerId = null;
      pipetteTargetApparatus = null;
      const curScale = pipette3DGroup ? (pipette3DGroup.scale.y || 0.6) : 0.6;
      const tipLength = 0.38 * curScale;
      if (pipette3DGroup) {
        pipette3DGroup.position.set(hitPt.x, 0.04 + tipLength * 0.5, hitPt.z);
        pipette3DGroup.rotation.z = 0.25;
        pipetteBenchPos.copy(pipette3DGroup.position);
        pipetteBenchRotZ = 0.25;
      }
      showToast("Dropper placed on lab bench");
      syncOrbitInteractionLock();
      return;
    }
    return;
  }

  // 3b. Gas Syringe in hand: Left-click = Draw exact moles from a chamber.
  if (isGasSyringeToolActive && isGasSyringeHeld && !activeDragSession) {
    const hit = findApparatusUnderPointer(evt);
    if (hit) {
      evt.preventDefault();
      evt.stopImmediatePropagation();
      if (hit.record.type !== "gaschamber" || !hit.record.gasState) {
        showToast("Gas Syringe works with Gas Chambers only.");
        return;
      }
      if (aspirateGasFromChamber(hit.record)) {
        lastSyringeDrawFromId = hit.record.id;
      }
      return;
    }

    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const hitPt = raycastPlaneIntersection(evt, plane);
    if (hitPt) {
      evt.preventDefault();
      evt.stopImmediatePropagation();
      isGasSyringeHeld = false;
      gasSyringeMountedContainerId = null;
      gasSyringeTargetApparatus = null;
      if (gasSyringe3DGroup) {
        gasSyringe3DGroup.position.set(hitPt.x, 0.06, hitPt.z);
        gasSyringe3DGroup.rotation.z = 0.25;
        gasSyringeBenchPos.copy(gasSyringe3DGroup.position);
        gasSyringeBenchRotZ = 0.25;
      }
      showToast("Gas Syringe placed on lab bench");
      syncOrbitInteractionLock();
      return;
    }
    return;
  }

  // 4. PLACEMENT MODE
  if (isPlacementActive) {
    evt.preventDefault();
    evt.stopImmediatePropagation();
    handleBenchDrop(evt);
    return;
  }

  // 5. REGULAR APPARATUS SELECTION & DRAG (Beaker, Conical Flask, Electric Burner)
  const hit = findApparatusUnderPointer(evt);
  if (!hit) {
    selectApparatus(null);
    return;
  }

  const { record, point, hitObject } = hit;
  evt.preventDefault();
  evt.stopImmediatePropagation();
  selectApparatus(record.id, { focus: false });

  // Interactive 3D Front Touchscreen & Physical Controls on Smart Burner
  if (record.type === "burner" && hitObject?.userData?.burnerControl) {
    const ctrl = hitObject.userData.burnerControl;
    if (ctrl === "power" && record.burnerState) {
      const spec = getBurnerFlameSpecById(record.burnerState.fuelSpecId);
      if (spec.isCombustible === false) {
        record.burnerState.lit = false;
        defaultBurnerSettings.lit = false;
        syncBurner3DVisuals(record, simTimeSec);
        syncBurnerControlRoomUI();
        showToast(`${spec.name} is Non-Flammable Inert — cannot ignite`);
        return;
      }
      const nextLit = !record.burnerState.lit;
      record.burnerState.lit = nextLit;
      defaultBurnerSettings.lit = nextLit;
      syncBurner3DVisuals(record, simTimeSec);
      syncBurnerControlRoomUI();
      showToast(`Burner ${record.id}: ${nextLit ? "POWER ON" : "POWER OFF"}`);
      return;
    }
    if ((ctrl === "preset_low" || ctrl === "preset_med" || ctrl === "preset_max") && record.burnerState) {
      const spec = getBurnerFlameSpecById(record.burnerState.fuelSpecId);
      if (spec.isCombustible === false) {
        showToast(`${spec.name} is Non-Flammable Inert — switch to a fuel gas to ignite`);
        return;
      }
      const val = ctrl === "preset_low" ? 25 : (ctrl === "preset_med" ? 65 : 100);
      const flow = ctrl === "preset_low" ? 50 : (ctrl === "preset_med" ? 75 : 100);
      const air = ctrl === "preset_low" ? 65 : (ctrl === "preset_med" ? 75 : 92);
      record.burnerState.lit = true;
      record.burnerState.intensity = val;
      record.burnerState.fuelValve = flow;
      record.burnerState.airValve = air;
      defaultBurnerSettings.lit = true;
      defaultBurnerSettings.intensity = val;
      defaultBurnerSettings.fuelValve = flow;
      defaultBurnerSettings.airValve = air;
      syncBurner3DVisuals(record, simTimeSec);
      syncBurnerControlRoomUI();
      showToast(`Burner ${record.id}: HEAT ${val}%`);
      return;
    }
    if (ctrl === "dimmer" && record.burnerState) {
      activeDragSession = {
        toolType: "burner_dimmer",
        id: record.id,
        pointerId: evt.pointerId,
        startX: evt.clientX,
        startIntensity: record.burnerState.intensity,
        moved: false
      };
      syncOrbitInteractionLock();
      try {
        renderer.domElement.setPointerCapture(evt.pointerId);
      } catch {}
      return;
    }
  }

  // Interactive 3D buttons on the Digital Balance (TARE | UNIT | HOLD)
  if (record.type === "scale" && hitObject?.userData?.scaleControl) {
    const ctrl = hitObject.userData.scaleControl;
    pressScale3DButton(record, ctrl);
    if (ctrl === "tare") {
      const before = getActiveScaleTelemetry(record).tel;
      applyScaleTare();
      const after = getActiveScaleTelemetry(record).tel;
      showToast(before.grossMassG > 0.005
        ? `Balance ${record.id}: TARE — ${before.grossMassG.toFixed(2)} g zeroed · net 0.000 ${after.unit.symbol}`
        : `Balance ${record.id}: TARE — pan already zero (0.000 g)`);
    } else if (ctrl === "unit") {
      const next = cycleScaleUnit();
      showToast(`Balance ${record.id}: unit ${getBalanceUnitDef(next).symbol}`);
    } else if (ctrl === "hold") {
      const next = !((record.scaleState || defaultScaleSettings).hold);
      updateActiveScaleSettings({ hold: next });
      showToast(`Balance ${record.id}: ${next ? "HOLD on — reading frozen" : "HOLD off — live reading"}`);
    }
    return;
  }

  // Interactive 3D controls on the Magnetic Stirrer (v2.14.22): power
  // button + speed knob on the front console, mirroring the burner
  // pattern. Selection already happened above, so the dock primary is
  // this stirrer and dock + object stay in agreement. Return before any
  // drag session so a control grab never drags the stirrer/vessel.
  if (record.type === "stirrer" && hitObject?.userData?.stirrerControl && record.stirrerState) {
    const ctrl = hitObject.userData.stirrerControl;
    if (ctrl === "power") {
      pressStirrerPowerButton(record);
      record.stirrerState.on = !record.stirrerState.on;
      if (record.stirrerState.on) startStirrerHum(record);
      syncStirrer3DVisuals(record);
      syncStirrerControlRoomUI();
      showToast(record.stirrerState.on
        ? `Magnetic Stirrer ${record.id} stirring at ${record.stirrerState.rpm} RPM`
        : `Magnetic Stirrer ${record.id} stopped`);
      return;
    }
    if (ctrl === "dimmer") {
      activeDragSession = {
        toolType: "stirrer_dimmer",
        id: record.id,
        pointerId: evt.pointerId,
        startY: evt.clientY,
        startRpm: record.stirrerState.rpm,
        moved: false
      };
      syncOrbitInteractionLock();
      try {
        renderer.domElement.setPointerCapture(evt.pointerId);
      } catch {}
      return;
    }
  }

  // v2.16.0 — freezer on-object power button.
  if (record.type === "freezer" && hitObject?.userData?.freezerControl === "power" && record.freezerState) {
    if (record.freezerState.locked) { showToast("🔒 Freezer controls are locked — tap Lock in the panel to unlock"); return; }
    record.freezerState.on = !record.freezerState.on;
    if (record.freezerState.on) startFreezerHum(record); else stopFreezerHum(record);
    syncFreezer3DVisuals(record);
    syncFreezerControlRoomUI();
    showToast(record.freezerState.on
      ? `Lab Freezer ${record.id} cooling to ${formatBurnerTemp(record.freezerState.setpointC, burnerTempUnit, 1)}`
      : `Lab Freezer ${record.id} off`);
    return;
  }

  const baseY = getVesselBaseY(record);
  const rawHitY = Number.isFinite(point?.y) ? Math.min(point.y, baseY + 0.35) : baseY;
  const dragCap = createDragPlaneCapture(evt, rawHitY, record.position.x, record.position.z, baseY);
  // v2.22.0 — funnel panel open + click a vessel = that vessel is the
  // filter source (beginner path; drag onto funnel filters directly).
  const funnelCtx = activeApparatusType === "funnel" ? getSelectedFunnel() : null;

  activeDragSession = {
    id: record.id,
    pointerId: evt.pointerId,
    startX: evt.clientX,
    startY: evt.clientY,
    startItemX: record.position.x,
    startItemZ: record.position.z,
    startBaseY: record.baseY || 0,
    startMounts: {
      burner: record.mountedOnBurnerId ?? null, scale: record.mountedOnScaleId ?? null,
      stirrer: record.mountedOnStirrerId ?? null, freezer: record.mountedOnFreezerId ?? null,
    },
    filterSourceFunnelId: (funnelCtx?.seatedOnVesselId && record.liquid && record.id !== funnelCtx.seatedOnVesselId)
      ? funnelCtx.id : null,
    ...dragCap,
    moved: false,
    collidingWithId: null
  };

  syncOrbitInteractionLock();
  $("#scene")?.classList.add("is-dragging");

  try {
    renderer.domElement.setPointerCapture(evt.pointerId);
  } catch {}
}

function onPointerMove(evt) {
  if (!renderer) return;
  updatePointerInteractions(evt);
}

const _dragObstacles = [];

function updatePointerInteractions(evt) {
  // If pointer is interacting with UI panels/HUD, do not alter 3D tool tracking
  if (evt?.target?.closest && evt.target.closest("#control-panel, .floating-hud, #recycle-drawer, .apparatus-action-dock, #top-bar")) {
    return;
  }

  // 0. ROTARY DIMMER DIAL DRAG ON ELECTRIC BURNER
  if (activeDragSession && activeDragSession.toolType === "burner_dimmer") {
    const burner = activeApparatusMap.get(activeDragSession.id);
    if (burner?.burnerState) {
      const dx = evt.clientX - activeDragSession.startX;
      const nextIntensity = Math.max(0, Math.min(100, Math.round(activeDragSession.startIntensity + dx * 0.55)));
      burner.burnerState.intensity = nextIntensity;
      defaultBurnerSettings.intensity = nextIntensity;
      syncBurner3DVisuals(burner, simTimeSec);
      syncBurnerControlRoomUI();
      activeDragSession.moved = true;
    }
    return;
  }

  // 0b. SPEED KNOB DRAG ON MAGNETIC STIRRER (v2.14.22): vertical drag,
  // up = faster. 1000 RPM range over ~250 px, snapped to 10 RPM; knob
  // pointer, dock slider/badge/readout all follow the hand live.
  if (activeDragSession && activeDragSession.toolType === "stirrer_dimmer") {
    const stirrer = activeApparatusMap.get(activeDragSession.id);
    if (stirrer?.stirrerState) {
      const dy = evt.clientY - activeDragSession.startY;
      const nextRpm = Math.min(STIRRER_RPM_MAX, Math.max(STIRRER_RPM_MIN,
        Math.round((activeDragSession.startRpm - dy * 4) / 10) * 10));
      if (nextRpm !== stirrer.stirrerState.rpm) {
        stirrer.stirrerState.rpm = nextRpm;
        syncStirrer3DVisuals(stirrer);
        syncStirrerControlRoomUI();
      }
      activeDragSession.moved = true;
    }
    return;
  }

  // 1. APPARATUS (BEAKER / CONICAL FLASK / BURNER) 3D DRAGGING - HIGHEST PRIORITY!
  if (activeDragSession && !activeDragSession.toolType) {
    const item = activeApparatusMap.get(activeDragSession.id);

    if (item && activeDragSession.startX !== undefined) {
      const targetPos = resolveDragTargetXZ(
        evt,
        activeDragSession,
        activeDragSession.startItemX,
        activeDragSession.startItemZ
      );
      const isVessel = isBurnerMountableType(item.type);

      // Free Electric Burners do not block glassware horizontally so vessels can slide smoothly up onto a burner grate
      const obstacles = _dragObstacles;
      obstacles.length = 0;
      for (const it of activeApparatusMap.values()) {
        if (it.deleted || it.id === item.id) continue;
        if (isVessel && it.type === "burner") {
          const occupant = getVesselMountedOnBurner(it.id);
          if (!occupant || occupant.id === item.id) continue;
        }
        // v2.7 — same for a free Digital Balance: a vessel must be able to
        // slide up onto the pan instead of being pushed around the body.
        // (The aim-assist + the drop-time footprint snap below do the seating;
        // this only removes the invisible wall.)
        if (isVessel && it.type === "scale") {
          const occupant = getVesselMountedOnScale(it.id);
          if (!occupant || occupant.id === item.id) continue;
        }
        if (isVessel && it.type === "stirrer") {
          const occupant = getVesselMountedOnStirrer(it.id);
          if (!occupant || occupant.id === item.id) continue;
        }
        if (item.type === "stirrer" && it.mountedOnStirrerId === item.id) {
          continue; // Vessel riding on this stirrer moves with it
        }
        if (item.type === "burner" && it.mountedOnBurnerId === item.id) {
          continue; // Vessel riding on this burner moves with it
        }
        if (isVessel && it.type === "freezer") {
          const occupant = getVesselMountedOnFreezer(it.id);
          if (!occupant || occupant.id === item.id) continue;
        }
        if (item.type === "freezer" && it.mountedOnFreezerId === item.id) {
          continue; // Vessel riding in this freezer moves with it
        }
        // v2.22.0 — funnel seating: vessels are seat targets, not walls.
        if (item.type === "funnel" && isFunnelSeatVessel(it)) continue;
        // A vessel carries its seated funnel; a source vessel may be
        // dragged onto a seated funnel+receiver to filter into it.
        if (it.type === "funnel" && it.seatedOnVesselId === item.id) continue;
        if (item.liquid && it.type === "funnel" && it.seatedOnVesselId) continue;
        if (item.liquid && getFunnelSeatedOn(it.id)) continue;
        obstacles.push(it);
      }

      const carriedOnBurner = item.type === "burner" ? getVesselMountedOnBurner(item.id) : null;
      const carriedOnStirrer = item.type === "stirrer" ? getVesselMountedOnStirrer(item.id) : null;
      const carriedOnFreezer = item.type === "freezer" ? getVesselMountedOnFreezer(item.id) : null;
      const carriedAny = carriedOnBurner || carriedOnStirrer || carriedOnFreezer;
      const dragRadius = carriedAny
        ? Math.max(item.radiusWorld, carriedAny.radiusWorld)
        : item.radiusWorld;
      const collisionResult = solveSlidingCollision(item.position, targetPos, dragRadius, obstacles);

      // Keep virtual drag cursor leashed near the actual apparatus so obstacle collisions never wind up lag
      const leashDx = activeDragSession.accumX - collisionResult.x;
      const leashDz = activeDragSession.accumZ - collisionResult.z;
      const leashDist = Math.hypot(leashDx, leashDz);
      const maxLeash = Math.max(0.45, dragRadius * 1.25);
      if (leashDist > maxLeash) {
        activeDragSession.accumX = collisionResult.x + (leashDx / leashDist) * maxLeash;
        activeDragSession.accumZ = collisionResult.z + (leashDz / leashDist) * maxLeash;
      }

      if (Math.hypot(collisionResult.x - item.position.x, collisionResult.z - item.position.z) > 0.0002) {
        item.position.x = collisionResult.x;
        item.position.z = collisionResult.z;
        markShadowMapDirty();

        // Check whether a dragged Beaker/Flask enters or leaves a free Electric Burner grate
        // or a free Digital Balance pan. Dragging follows pointer deltas, so the vessel centre
        // keeps the grab offset and can land just off the station even when the pointer is
        // right on it. Aim assist: if the pointer itself is over a free station (and the
        // vessel is close by), snap to that station — drop-end centres the vessel on it,
        // so the user gets the seat they aimed at. A vessel mounts on ONE station at a time.
        if (isVessel) {
          let hoveredBurner = findAvailableBurnerAt(item.position.x, item.position.z, item.id, item.radiusWorld);
          let hoveredScale = findAvailableScaleAt(item.position.x, item.position.z, item.id, item.radiusWorld);
          let hoveredStirrer = findAvailableStirrerAt(item.position.x, item.position.z, item.id, item.radiusWorld);
          let hoveredFreezer = findAvailableFreezerAt(item.position.x, item.position.z, item.id, item.radiusWorld);
          if (!hoveredBurner || !hoveredScale || !hoveredStirrer || !hoveredFreezer) {
            const aimPt = raycastPlaneIntersection(evt, _benchPlane);
            if (aimPt) {
              if (!hoveredBurner) {
                const aimBurner = findAvailableBurnerAt(aimPt.x, aimPt.z, item.id, item.radiusWorld);
                if (aimBurner) {
                  const centreDist = Math.hypot(item.position.x - aimBurner.position.x, item.position.z - aimBurner.position.z);
                  if (centreDist <= aimBurner.radiusWorld + item.radiusWorld) hoveredBurner = aimBurner;
                }
              }
              if (!hoveredScale) {
                const aimScale = findAvailableScaleAt(aimPt.x, aimPt.z, item.id, item.radiusWorld);
                if (aimScale) {
                  const pan = getScalePanWorldXZ(aimScale);
                  const centreDist = Math.hypot(item.position.x - pan.x, item.position.z - pan.z);
                  if (centreDist <= aimScale.radiusWorld + item.radiusWorld) hoveredScale = aimScale;
                }
              }
              if (!hoveredStirrer) {
                const aimStirrer = findAvailableStirrerAt(aimPt.x, aimPt.z, item.id, item.radiusWorld);
                if (aimStirrer) {
                  const centreDist = Math.hypot(item.position.x - aimStirrer.position.x, item.position.z - aimStirrer.position.z);
                  if (centreDist <= aimStirrer.radiusWorld + item.radiusWorld) hoveredStirrer = aimStirrer;
                }
              }
              if (!hoveredFreezer) {
                const aimFreezer = findAvailableFreezerAt(aimPt.x, aimPt.z, item.id, item.radiusWorld);
                if (aimFreezer) {
                  const centreDist = Math.hypot(item.position.x - aimFreezer.position.x, item.position.z - aimFreezer.position.z);
                  if (centreDist <= aimFreezer.radiusWorld + item.radiusWorld) hoveredFreezer = aimFreezer;
                }
              }
            }
          }
          if (hoveredBurner && hoveredBurner.burnerState) {
            item.mountedOnBurnerId = hoveredBurner.id;
            item.mountedOnScaleId = null;
            item.mountedOnStirrerId = null;
            item.mountedOnFreezerId = null;
            item.baseY = hoveredBurner.burnerState.crownWorldY;
          } else if (hoveredFreezer && hoveredFreezer.freezerState) {
            item.mountedOnFreezerId = hoveredFreezer.id;
            item.mountedOnBurnerId = null;
            item.mountedOnScaleId = null;
            item.mountedOnStirrerId = null;
            item.baseY = hoveredFreezer.freezerState.plateTopY;
          } else if (hoveredStirrer && hoveredStirrer.stirrerState) {
            item.mountedOnStirrerId = hoveredStirrer.id;
            item.mountedOnBurnerId = null;
            item.mountedOnScaleId = null;
            item.mountedOnFreezerId = null;
            item.baseY = hoveredStirrer.stirrerState.plateTopY;
          } else if (hoveredScale) {
            item.mountedOnScaleId = hoveredScale.id;
            item.mountedOnBurnerId = null;
            item.mountedOnStirrerId = null;
            item.mountedOnFreezerId = null;
            item.baseY = hoveredScale.scaleState?.panWorldY ?? 0;
          } else {
            item.mountedOnBurnerId = null;
            item.mountedOnScaleId = null;
            item.mountedOnStirrerId = null;
            item.mountedOnFreezerId = null;
            item.baseY = 0;
          }
          syncStirBarForVessel(item);
        }

        const curBaseY = getVesselBaseY(item);
        item.group.position.set(collisionResult.x, curBaseY, collisionResult.z);
        activeDragSession.moved = true;

        // v2.22.0 — funnel drag: live seat preview on vessel mouths.
        if (item.type === "funnel") {
          const cand = findFunnelSeatCandidateAtPointer(evt, item.id)
            || findFunnelSeatCandidate(targetPos.x, targetPos.z, item.id)
            || findFunnelSeatCandidate(collisionResult.x, collisionResult.z, item.id);
          activeDragSession.funnelSeatVesselId = cand && !cand.occupiedBy ? cand.vessel.id : null;
          activeDragSession.funnelSeatOccupiedId = cand?.occupiedBy ? cand.vessel.id : null;
          if (cand && !cand.occupiedBy) {
            applyFunnelSeatPose(item, cand.vessel);
            updateFilterHoverLine(`Set funnel here: ${getApparatusDisplayName(cand.vessel)} (${cand.vessel.id}) — chhoro, funnel munh par set ho jayega`);
          } else {
            unseatFunnelToBench(item, collisionResult.x, collisionResult.z);
            updateFilterHoverLine(cand?.occupiedBy
              ? `${cand.vessel.id} par pehle se funnel set hai — doosra vessel choose karo`
              : "Funnel ko beaker / flask / test tube / round flask / dish ke munh par le jao — ya bench par chhoro, stand par rest karega");
          }
        }
        // v2.22.0 — vessel carries its seated funnel; source vessel
        // dragged over a seated funnel will filter on drop.
        const seatedFunnel = getFunnelSeatedOn(item.id);
        if (seatedFunnel) applyFunnelSeatPose(seatedFunnel, item);
        if (item.liquid && item.type !== "funnel") {
          let filterFunnel = null;
          // Pointer-mouth proximity first: collision stops the source
          // vessel before its centre reaches the receiver (probe FAIL).
          const seatCand = findFunnelSeatCandidateAtPointer(evt);
          if (seatCand?.occupiedBy && seatCand.vessel.id !== item.id) filterFunnel = seatCand.occupiedBy;
          if (!filterFunnel) for (const f of activeApparatusMap.values()) {
            if (f.deleted || f.type !== "funnel" || !f.seatedOnVesselId || f.seatedOnVesselId === item.id) continue;
            const recv = activeApparatusMap.get(f.seatedOnVesselId);
            if (!recv) continue;
            if (Math.hypot(item.position.x - recv.position.x, item.position.z - recv.position.z) <= Math.max(recv.radiusWorld + 0.4, 0.85)) {
              filterFunnel = f; break;
            }
          }
          activeDragSession.filterFunnelId = filterFunnel?.id ?? null;
          if (filterFunnel) {
            updateFilterHoverLine(`Chhoro — ${item.id} ka liquid filter hokar ${filterFunnel.seatedOnVesselId} mein jayega, solid paper par rukega`);
          }
        }

        // If dragging an Electric Burner / Magnetic Stirrer, carry any vessel resting on top of it (and its tools)
        const carriedVessel = item.type === "burner"
          ? getVesselMountedOnBurner(item.id)
          : (item.type === "stirrer" ? getVesselMountedOnStirrer(item.id)
            : (item.type === "freezer" ? getVesselMountedOnFreezer(item.id) : null));
        if (carriedVessel) {
          carriedVessel.position.x = collisionResult.x;
          carriedVessel.position.z = collisionResult.z;
          const vBaseY = getVesselBaseY(carriedVessel);
          carriedVessel.group.position.set(collisionResult.x, vBaseY, collisionResult.z);

          if (thermometerMountedContainerId === carriedVessel.id && thermometer3DGroup) {
            const dipY = getMountedThermometerY(carriedVessel);
            thermometer3DGroup.position.set(carriedVessel.position.x, dipY, carriedVessel.position.z);
          }
          if (pipetteMountedContainerId === carriedVessel.id && pipette3DGroup) {
            const hW = carriedVessel.preset.heightMm * SCALE_FACTOR;
            const curScale = pipette3DGroup.scale.y || 0.6;
            const tipLength = 0.38 * curScale;
            pipette3DGroup.position.set(carriedVessel.position.x, vBaseY + hW * 0.72 + tipLength, carriedVessel.position.z);
          }
        }

        // If dragging a Digital Balance, carry any vessel resting on its pan
        if (item.type === "scale") {
          syncScaleMountedVesselPose(item);
        }

        // Sync mounted thermometer smoothly with dragged container
        if (thermometerMountedContainerId === item.id && thermometer3DGroup) {
          const hW = item.preset.heightMm * SCALE_FACTOR;
          const fillRatio = Math.max(0, Math.min(1.0, (item.liquid?.volumeMl || 0) / item.preset.capacityMl));
          const dipY = curBaseY + Math.max(hW * 0.30, hW * (fillRatio * 0.45 + 0.24)); // v2.15.9 — bulb clear of base
          thermometer3DGroup.position.set(item.position.x, dipY, item.position.z);
        }
        // Sync mounted dropper smoothly with dragged container
        if (pipetteMountedContainerId === item.id && pipette3DGroup) {
          const hW = item.preset.heightMm * SCALE_FACTOR;
          const curScale = pipette3DGroup.scale.y || 0.6;
          const tipLength = 0.38 * curScale;
          pipette3DGroup.position.set(item.position.x, curBaseY + hW * 0.72 + tipLength, item.position.z);
        }
      }

      const myRing = item.group.children.find(c => c.userData.isHighlightRing);
      if (collisionResult.collidingObstacle) {
        const obs = collisionResult.collidingObstacle;
        if (activeDragSession.collidingWithId !== obs.id) {
          playLabImpactSound("collide_clink");
        }
        if (myRing) myRing.material.color.setHex(COLOR_RED);

        const obsRing = obs.group.children.find(c => c.userData.isHighlightRing);
        if (obsRing) {
          obsRing.visible = true;
          obsRing.material.color.setHex(COLOR_RED);
        }
        activeDragSession.collidingWithId = obs.id;
      } else {
        if (myRing) myRing.material.color.setHex(COLOR_MINT);
        if (activeDragSession.collidingWithId) {
          const prevObs = activeApparatusMap.get(activeDragSession.collidingWithId);
          if (prevObs) {
            const obsRing = prevObs.group.children.find(c => c.userData.isHighlightRing);
            if (obsRing) {
              obsRing.visible = prevObs.id === selectedApparatusId;
              obsRing.material.color.setHex(COLOR_MINT);
            }
          }
          activeDragSession.collidingWithId = null;
        }
      }
    }
    return;
  }

  // 2. PASSIVE UPDATE FOR RESTING TOOLS (When tool is sitting on bench or mounted in container - NO RETURN!)
  if (toolPlaced.dropper && pipette3DGroup && !isPipetteHeld) { // v2.20.0
    if (pipetteMountedContainerId) {
      const targetItem = activeApparatusMap.get(pipetteMountedContainerId);
      if (targetItem && !targetItem.deleted) {
        pipette3DGroup.position.set(targetItem.position.x, getMountedPipetteY(targetItem), targetItem.position.z);
        pipette3DGroup.rotation.z = 0;
        pipette3DGroup.visible = true;
      } else {
        pipetteMountedContainerId = null;
      }
    } else {
      pipette3DGroup.position.copy(pipetteBenchPos);
      pipette3DGroup.rotation.z = pipetteBenchRotZ;
      pipette3DGroup.visible = true;
    }
  }

  if (toolPlaced.thermometer && thermometer3DGroup && !isThermometerHeld) { // v2.20.0
    if (thermometerGroundReticle) thermometerGroundReticle.visible = false;
    if (thermometerMountedContainerId) {
      const targetItem = activeApparatusMap.get(thermometerMountedContainerId);
      if (targetItem && !targetItem.deleted) {
        const dipY = getMountedThermometerY(targetItem);
        thermometer3DGroup.position.set(targetItem.position.x, dipY, targetItem.position.z);
        thermometer3DGroup.rotation.z = 0.12;
        thermometer3DGroup.visible = true;
        if (targetItem.liquid && targetItem.liquid.volumeMl > 0) {
          currentMeasuredTempC = targetItem.liquid.temperatureC ?? 21.5;
        }
      } else {
        thermometerMountedContainerId = null;
      }
    } else {
      thermometer3DGroup.position.copy(thermometerBenchPos);
      thermometer3DGroup.rotation.z = thermometerBenchRotZ;
      thermometer3DGroup.visible = true;
    }
  }

  // v2.14.6 — passive update for the resting gas syringe.
  if (toolPlaced.gassyringe && gasSyringe3DGroup && !isGasSyringeHeld) { // v2.20.0
    if (gasSyringeMountedContainerId) {
      const targetItem = activeApparatusMap.get(gasSyringeMountedContainerId);
      if (targetItem && !targetItem.deleted) {
        gasSyringe3DGroup.position.set(targetItem.position.x, getMountedSyringeY(targetItem), targetItem.position.z);
        gasSyringe3DGroup.rotation.z = 0;
        gasSyringe3DGroup.visible = true;
      } else {
        gasSyringeMountedContainerId = null;
      }
    } else {
      gasSyringe3DGroup.position.copy(gasSyringeBenchPos);
      gasSyringe3DGroup.rotation.z = gasSyringeBenchRotZ;
      gasSyringe3DGroup.visible = true;
    }
  }

  // 2b-litmus. Used strip rests in vessel (follows it) / bench; held strip
  // follows pointer, vessel hover = "Dip here" (v2.21.1).
  if (toolPlaced.litmus && litmusStripMesh && !isLitmusHeld) {
    if (litmusDippedVesselId) {
      const v = activeApparatusMap.get(litmusDippedVesselId);
      if (v && !v.deleted) poseLitmusStripInVessel(v); else litmusDippedVesselId = null;
    } else if (litmusStripUsed && litmusStripBenchPos) poseLitmusStripOnBench(litmusStripBenchPos);
    if (litmus3DGroup) { litmus3DGroup.position.copy(litmusBenchPos); litmus3DGroup.visible = true; }
  }
  if (isLitmusToolActive && litmusStripMesh && isLitmusHeld) {
    const hit = findApparatusUnderPointer(evt);
    if (hit?.record?.liquid) {
      const targetItem = hit.record;
      litmusTargetApparatus = targetItem;
      const hW = targetItem.preset.heightMm * SCALE_FACTOR;
      detachLitmusStrip();
      litmusStripMesh.position.set(targetItem.position.x + 0.16, getVesselBaseY(targetItem) + hW + 0.18, targetItem.position.z);
      litmusStripMesh.rotation.set(0, 0, 0.28);
      litmusStripMesh.visible = true;
      const ring = targetItem.group.children.find(c => c.userData.isHighlightRing);
      if (ring) { ring.visible = true; ring.material.color.setHex(COLOR_MINT); }
      updateLitmusHoverHint(targetItem);
    } else {
      if (litmusTargetApparatus) {
        const ring = litmusTargetApparatus.group.children.find(c => c.userData.isHighlightRing);
        if (ring) { ring.visible = litmusTargetApparatus.id === selectedApparatusId; ring.material.color.setHex(COLOR_MINT); }
        litmusTargetApparatus = null;
      }
      updateLitmusHoverHint(null);
      const hitPt = raycastPlaneIntersection(evt, new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.55));
      if (hitPt) {
        detachLitmusStrip();
        litmusStripMesh.position.set(Math.max(-45, Math.min(45, hitPt.x)), 0.62, Math.max(-45, Math.min(45, hitPt.z)));
        litmusStripMesh.rotation.set(0, 0, 0.18);
        litmusStripMesh.visible = true;
      }
    }
    return;
  }

  // 2c. Spatula passive resting pose + active follow (v2.17.0)
  if (toolPlaced.spatula && spatula3DGroup && !isSpatulaHeld) { // v2.20.0
    spatula3DGroup.position.copy(spatulaBenchPos);
    spatula3DGroup.rotation.z = spatulaBenchRotZ;
    spatula3DGroup.visible = true;
  }
  if (isSpatulaToolActive && spatula3DGroup && isSpatulaHeld) {
    const hit = findApparatusUnderPointer(evt);
    if (hit && (hit.record.liquid || hit.record.type === "scale")) {
      const targetItem = hit.record;
      spatulaTargetApparatus = targetItem;
      const hW = targetItem.preset.heightMm * SCALE_FACTOR;
      spatula3DGroup.position.set(
        targetItem.position.x + 0.72, // v2.19.1 bowl end over vessel
        getVesselBaseY(targetItem) + hW + 0.22,
        targetItem.position.z
      );
      spatula3DGroup.rotation.z = 0.12;
      spatula3DGroup.rotation.y = 0; // v2.19.1 bowl exactly over vessel mouth
      spatula3DGroup.visible = true;
      const ring = targetItem.group.children.find(c => c.userData.isHighlightRing);
      if (ring) {
        ring.visible = true;
        ring.material.color.setHex(spatulaLoad.grams > 0 ? COLOR_MINT : COLOR_HOVER);
      }
      updateSpatulaHoverHint(targetItem); // v2.19.0 Pick-from / Drop-here label
    } else {
      if (spatulaTargetApparatus) {
        const ring = spatulaTargetApparatus.group.children.find(c => c.userData.isHighlightRing);
        if (ring) {
          ring.visible = spatulaTargetApparatus.id === selectedApparatusId;
          ring.material.color.setHex(COLOR_MINT);
        }
        spatulaTargetApparatus = null;
      }
      updateSpatulaHoverHint(null);
      if (activeDragSession && activeDragSession.toolType === "spatula" && activeDragSession.startX !== undefined) {
        const posXZ = resolveDragTargetXZ(evt, activeDragSession, activeDragSession.startItemX, activeDragSession.startItemZ);
        spatula3DGroup.position.set(posXZ.x, 0.55, posXZ.z);
      } else {
        const hitPt = raycastPlaneIntersection(evt, new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.55));
        if (hitPt) {
          spatula3DGroup.position.set(Math.max(-45, Math.min(45, hitPt.x)), 0.55, Math.max(-45, Math.min(45, hitPt.z)));
        }
      }
      spatula3DGroup.rotation.z = 0.12;
      spatula3DGroup.visible = true;
    }
    if (activeDragSession && activeDragSession.toolType === "spatula" && activeDragSession.startX !== undefined) {
      if (Math.hypot(evt.clientX - activeDragSession.startX, evt.clientY - activeDragSession.startY) > 5) {
        activeDragSession.moved = true;
      }
    }
    return;
  }

  // 3. ACTIVE PIPETTE FOLLOW & HOVER DIP (When isPipetteHeld)
  if (isPipetteToolActive && pipette3DGroup && isPipetteHeld) {
    const hit = findApparatusUnderPointer(evt);
    const curScale = pipette3DGroup.scale.y || 0.6;
    const tipLength = 0.38 * curScale;

    if (hit && hit.record.type !== "burner") {
      const targetItem = hit.record;
      pipetteTargetApparatus = targetItem;
      pipette3DGroup.position.set(targetItem.position.x, getMountedPipetteY(targetItem), targetItem.position.z);
      pipette3DGroup.rotation.z = 0;
      pipette3DGroup.visible = true;
      const ring = targetItem.group.children.find(c => c.userData.isHighlightRing);
      if (ring) {
        ring.visible = true;
        ring.material.color.setHex(pipetteVolumeMl > 0 ? COLOR_MINT : COLOR_HOVER);
      }
    } else {
      if (pipetteTargetApparatus) {
        const ring = pipetteTargetApparatus.group.children.find(c => c.userData.isHighlightRing);
        if (ring) {
          ring.visible = pipetteTargetApparatus.id === selectedApparatusId;
          ring.material.color.setHex(COLOR_MINT);
        }
        pipetteTargetApparatus = null;
      }
      const hoverY = 0.04;
      if (activeDragSession && activeDragSession.toolType === "dropper" && activeDragSession.startX !== undefined) {
        const posXZ = resolveDragTargetXZ(
          evt,
          activeDragSession,
          activeDragSession.startItemX,
          activeDragSession.startItemZ
        );
        pipette3DGroup.position.set(posXZ.x, hoverY + tipLength, posXZ.z);
        pipette3DGroup.rotation.z = 0.05;
        pipette3DGroup.visible = true;
      } else {
        const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -hoverY);
        const hitPt = raycastPlaneIntersection(evt, plane);
        if (hitPt) {
          const targetX = Math.max(-45, Math.min(45, hitPt.x));
          const targetZ = Math.max(-45, Math.min(45, hitPt.z));
          pipette3DGroup.position.set(targetX, hoverY + tipLength, targetZ);
          pipette3DGroup.rotation.z = 0.05;
          pipette3DGroup.visible = true;
        }
      }
    }
    // v2.14.8 — a click is a pickup, not a drag: only mark the session moved
    // once the pointer really travels (mirror the dock drag's 5 px rule).
    if (activeDragSession && activeDragSession.toolType === "dropper" && activeDragSession.startX !== undefined) {
      if (Math.hypot(evt.clientX - activeDragSession.startX, evt.clientY - activeDragSession.startY) > 5) {
        activeDragSession.moved = true;
      }
    }
    return;
  }

  // 3b. ACTIVE GAS SYRINGE FOLLOW & HOVER DIP (When isGasSyringeHeld)
  if (isGasSyringeToolActive && gasSyringe3DGroup && isGasSyringeHeld) {
    const hit = findApparatusUnderPointer(evt);
    if (hit && hit.record.type === "gaschamber") {
      const targetItem = hit.record;
      gasSyringeTargetApparatus = targetItem;
      gasSyringe3DGroup.position.set(targetItem.position.x, getMountedSyringeY(targetItem), targetItem.position.z);
      gasSyringe3DGroup.rotation.z = 0;
      gasSyringe3DGroup.visible = true;
      const ring = targetItem.group.children.find(c => c.userData.isHighlightRing);
      if (ring) {
        ring.visible = true;
        ring.material.color.setHex(syringeGas.moles > 0 ? COLOR_MINT : COLOR_HOVER);
      }
    } else {
      if (gasSyringeTargetApparatus) {
        const ring = gasSyringeTargetApparatus.group.children.find(c => c.userData.isHighlightRing);
        if (ring) {
          ring.visible = gasSyringeTargetApparatus.id === selectedApparatusId;
          ring.material.color.setHex(COLOR_MINT);
        }
        gasSyringeTargetApparatus = null;
      }
      const hoverY = 0.06;
      if (activeDragSession && activeDragSession.toolType === "gassyringe" && activeDragSession.startX !== undefined) {
        const posXZ = resolveDragTargetXZ(
          evt,
          activeDragSession,
          activeDragSession.startItemX,
          activeDragSession.startItemZ
        );
        gasSyringe3DGroup.position.set(posXZ.x, hoverY, posXZ.z);
        gasSyringe3DGroup.rotation.z = 0.05;
        gasSyringe3DGroup.visible = true;
      } else {
        const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -hoverY);
        const hitPt = raycastPlaneIntersection(evt, plane);
        if (hitPt) {
          const targetX = Math.max(-45, Math.min(45, hitPt.x));
          const targetZ = Math.max(-45, Math.min(45, hitPt.z));
          gasSyringe3DGroup.position.set(targetX, hoverY, targetZ);
          gasSyringe3DGroup.rotation.z = 0.05;
          gasSyringe3DGroup.visible = true;
        }
      }
    }
    // v2.14.8 — a click is a pickup, not a drag (see §3, 5 px rule).
    if (activeDragSession && activeDragSession.toolType === "gassyringe" && activeDragSession.startX !== undefined) {
      if (Math.hypot(evt.clientX - activeDragSession.startX, evt.clientY - activeDragSession.startY) > 5) {
        activeDragSession.moved = true;
      }
    }
    return;
  }

  // 3c. ACTIVE pH METER FOLLOW & HOVER PREVIEW
  if (isPhMeterToolActive && phMeter3DGroup && isPhMeterHeld) {
    const hit = findApparatusUnderPointer(evt);
    if (hit?.record?.liquid) {
      phMeterTargetApparatus = hit.record;
      phMeter3DGroup.position.set(hit.record.position.x, getMountedThermometerY(hit.record), hit.record.position.z);
      phMeter3DGroup.rotation.z = 0.12;
    } else {
      phMeterTargetApparatus = null;
      const hitPt = raycastPlaneIntersection(evt, _benchPlane);
      if (hitPt) {
        phMeter3DGroup.position.set(hitPt.x, 0.55, hitPt.z);
        phMeter3DGroup.rotation.z = 0.08;
      }
    }
    if (activeDragSession?.toolType === "phmeter") activeDragSession.moved = true;
    updatePhHud();
    return;
  }

  // 4. ACTIVE THERMOMETER FOLLOW & HOVER DIPPING (When isThermometerHeld)
  if (isThermometerToolActive && thermometer3DGroup && isThermometerHeld) {
    const hit = findApparatusUnderPointer(evt);
    if (hit) {
      const targetItem = redirectThermometerHit(hit.record); // v2.15.10
      // v2.14.3 — hover must NOT re-point the temperature target: the
      // probe vessel follows the pointer no more. The dip below is visual
      // + measurement only (currentMeasuredTempC); the heated vessel is
      // the explicit manual target (see resolveTempTarget).
      const dipY = getMountedThermometerY(targetItem);

      thermometer3DGroup.position.set(targetItem.position.x, dipY, targetItem.position.z);
      thermometer3DGroup.rotation.z = 0.12;
      thermometer3DGroup.visible = true;

      if (thermometerGroundReticle) {
        thermometerGroundReticle.visible = true;
        thermometerGroundReticle.position.set(targetItem.position.x, 0.006, targetItem.position.z);
      }

      if (targetItem.type === "gaschamber" && targetItem.gasState) {
        currentMeasuredTempC = targetItem.gasState.temperatureC ?? BURNER_THERMAL_MODEL.ambientC;
      } else if (targetItem.type !== "burner") {
        // v2.15.10 — empty vessel: glass/air temp is the vessel's own
        // temperature (same source as badge/panel), not ambient.
        currentMeasuredTempC = targetItem.liquid?.temperatureC ?? BURNER_THERMAL_MODEL.ambientC;
      }

      const ring = targetItem.group.children.find(c => c.userData.isHighlightRing);
      if (ring) {
        ring.visible = true;
        ring.material.color.setHex(0xf43f5e);
      }
    } else {
      if (thermometerTargetApparatus) {
        const ring = thermometerTargetApparatus.group.children.find(c => c.userData.isHighlightRing);
        if (ring) {
          ring.visible = thermometerTargetApparatus.id === selectedApparatusId;
          ring.material.color.setHex(COLOR_MINT);
        }
        // v2.14.3 — do NOT clear the probe vessel on hover-off: the
        // thermal loop's probeTarget follows thermometerTargetApparatus,
        // and clearing it here would drop the display back to a cold
        // mounted vessel after every manual set.
      }

      // Smooth cool-down toward ambient environment handled continuously in renderLoop

      if (activeDragSession && activeDragSession.toolType === "thermometer" && activeDragSession.startX !== undefined) {
        const posXZ = resolveDragTargetXZ(
          evt,
          activeDragSession,
          activeDragSession.startItemX,
          activeDragSession.startItemZ
        );
        thermometer3DGroup.position.set(posXZ.x, 0.22, posXZ.z);
        thermometer3DGroup.rotation.z = 0.08;
        thermometer3DGroup.visible = true;

        if (thermometerGroundReticle) {
          thermometerGroundReticle.visible = true;
          thermometerGroundReticle.position.set(posXZ.x, 0.006, posXZ.z);
        }
      } else {
        const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
        const hitPt = raycastPlaneIntersection(evt, plane);
        if (hitPt) {
          const targetX = Math.max(-45, Math.min(45, hitPt.x));
          const targetZ = Math.max(-45, Math.min(45, hitPt.z));
          thermometer3DGroup.position.set(targetX, 0.22, targetZ);
          thermometer3DGroup.rotation.z = 0.08;
          thermometer3DGroup.visible = true;

          if (thermometerGroundReticle) {
            thermometerGroundReticle.visible = true;
            thermometerGroundReticle.position.set(targetX, 0.006, targetZ);
          }
        }
      }
    }
    // v2.14.8 — a click is a pickup, not a drag (see §3, 5 px rule).
    if (activeDragSession && activeDragSession.toolType === "thermometer" && activeDragSession.startX !== undefined) {
      if (Math.hypot(evt.clientX - activeDragSession.startX, evt.clientY - activeDragSession.startY) > 5) {
        activeDragSession.moved = true;
      }
    }
    return;
  }

  // 5. PLACEMENT RETICLE
  if (isPlacementActive) {
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const hitPt = raycastPlaneIntersection(evt, plane);

    if (hitPt && placementReticle) {
      placementReticle.position.set(hitPt.x, 0.005, hitPt.z);
      placementReticle.visible = true;

      const curPreset = getPreset(activeApparatusType, getActiveCapacityForType(activeApparatusType));
      const rEff = getApparatusWorldRadius(curPreset);
      placementReticle.scale.set(rEff, 1, rEff);

      const canMountOnBurner = isBurnerMountableType(activeApparatusType);
      const snapBurner = canMountOnBurner ? findAvailableBurnerAt(hitPt.x, hitPt.z, null, rEff) : null;

      if (snapBurner && snapBurner.burnerState) {
        placementReticle.position.set(
          snapBurner.position.x,
          snapBurner.burnerState.crownWorldY + 0.006,
          snapBurner.position.z
        );
        updateReticleVisuals(true, null);
      } else {
        let hasCollision = false;
        let hitObsId = null;

        for (const item of getAllActiveApparatus()) {
          if (item.deleted || !item.position) continue;
          const dist = Math.hypot(hitPt.x - item.position.x, hitPt.z - item.position.z);
          const minDist = rEff + item.radiusWorld + CLEARANCE_PAD;

          if (dist < minDist) {
            hasCollision = true;
            hitObsId = item.id;
            break;
          }
        }

        updateReticleVisuals(!hasCollision, hitObsId);
      }
    }
    return;
  }

  // 6. BENCH HOVER FOR APPARATUS SELECTION (Skip while orbiting/panning & throttle for smooth 60fps 15L motion!)
  if (evt.buttons && evt.buttons !== 0) return;
  const nowMs = performance.now();
  if (nowMs - lastHoverRaycastMs < 48) return;
  lastHoverRaycastMs = nowMs;
  const hovered = findApparatusUnderPointer(evt);
  $("#scene")?.classList.toggle("is-hovered", !!hovered);
  if (!updateStirrerControlHover(hovered, evt)) updateScaleButtonHover(hovered, evt);
}

function onPointerUp(evt) {
  if (!activeDragSession || (evt?.pointerId != null && evt.pointerId !== activeDragSession.pointerId)) return;

  try {
    renderer.domElement.releasePointerCapture(activeDragSession.pointerId);
  } catch {}

  $("#scene")?.classList.remove("is-dragging", "is-hovered");

  // 0b. Stirrer Speed Knob Drag Finished (v2.14.22)
  if (activeDragSession.toolType === "stirrer_dimmer") {
    activeDragSession = null;
    syncOrbitInteractionLock();
    return;
  }

  // 0. Burner Rotary Dimmer Dial Drag Finished
  if (activeDragSession.toolType === "burner_dimmer") {
    activeDragSession = null;
    syncOrbitInteractionLock();
    return;
  }

  const isCancelOrBlur = !evt || evt.type === "pointercancel" || typeof evt.clientX !== "number";

  // A0a. Spatula Drag Session Finished (v2.17.0)
  if (activeDragSession.toolType === "spatula") {
    if (activeDragSession.moved) {
      const hit = isCancelOrBlur ? null : findApparatusUnderPointer(evt);
      if (hit?.record?.liquid && solidPileTotalG(hit.record) > 0.005) {
        scoopSolidFromVessel(hit.record);
      } else if (hit?.record?.type === "scale" && hit.record.scaleState?.panSolid?.grams > 0.005) {
        scoopSolidFromPan(hit.record);
      } else if (!hit && spatula3DGroup) {
        isSpatulaHeld = false;
        spatulaTargetApparatus = null;
        spatula3DGroup.position.y = 0.06;
        spatula3DGroup.rotation.z = spatulaBenchRotZ;
        spatulaBenchPos.copy(spatula3DGroup.position);
        if (!isCancelOrBlur) showToast("Spatula placed on lab bench (Left-click to pick up)");
      }
    }
    activeDragSession = null;
    syncOrbitInteractionLock();
    return;
  }

  // A0. pH Meter Drag Session Finished
  if (activeDragSession.toolType === "phmeter") {
    if (activeDragSession.moved) {
      const hit = isCancelOrBlur ? null : findApparatusUnderPointer(evt);
      if (hit?.record?.liquid) {
        mountPhProbe(hit.record);
      } else {
        placePhProbeOnBench(phMeter3DGroup?.position, { announce: !isCancelOrBlur });
      }
    } else if (!isCancelOrBlur) {
      // v2.15.8 — plain click pickup: display must come automatically.
      // Dip into the best vessel right away (dragging still parks/mounts
      // by drop point above).
      const autoTarget = findAutoPhTarget();
      if (autoTarget) mountPhProbe(autoTarget, { announce: false });
      else updatePhHud();
    }
    activeDragSession = null;
    syncOrbitInteractionLock();
    return;
  }

  // A. Thermometer Drag Session Finished
  if (activeDragSession.toolType === "thermometer") {
    if (activeDragSession.moved) {
      const hit = isCancelOrBlur ? null : findApparatusUnderPointer(evt);
      if (hit) {
        const target = redirectThermometerHit(hit.record); // v2.15.10
        isThermometerHeld = false;
        thermometerMountedContainerId = target.id;
        thermometerTargetApparatus = target;
        const dipY = getMountedThermometerY(target);
        if (thermometer3DGroup) {
          thermometer3DGroup.position.set(target.position.x, dipY, target.position.z);
          thermometer3DGroup.rotation.z = 0.12;
        }
        if (thermometerGroundReticle) thermometerGroundReticle.visible = false;
        isManualTempSet = false;
        selectApparatus(target.id, { focus: false });
        playLabImpactSound("tool_metal");
        showToast(`Thermometer mounted in ${getApparatusDisplayName(target)}`);
      } else {
        isThermometerHeld = false;
        thermometerMountedContainerId = null;
        thermometerTargetApparatus = null;
        isManualTempSet = false;
        if (thermometer3DGroup) {
          thermometer3DGroup.position.y = 0.15;
          thermometer3DGroup.rotation.z = 0.22;
          thermometerBenchPos.copy(thermometer3DGroup.position);
          thermometerBenchRotZ = 0.22;
        }
        if (thermometerGroundReticle) thermometerGroundReticle.visible = false;
        if (!isCancelOrBlur) {
          playLabImpactSound("tool_metal");
          showToast("Thermometer placed on lab bench");
        }
      }
      updateThermometerHud();
    }
    activeDragSession = null;
    syncOrbitInteractionLock();
    return;
  }

  // B. Dropper Drag Session Finished
  if (activeDragSession.toolType === "dropper") {
    if (activeDragSession.moved) {
      const hit = isCancelOrBlur ? null : findApparatusUnderPointer(evt);
      if (hit && hit.record.type !== "burner") {
        const target = hit.record;
        isPipetteHeld = false;
        pipetteMountedContainerId = target.id;
        pipetteTargetApparatus = target;
        if (pipette3DGroup) {
          pipette3DGroup.position.set(target.position.x, getMountedPipetteY(target), target.position.z);
          pipette3DGroup.rotation.z = 0.08;
        }
        selectApparatus(target.id, { focus: false });
        playLabImpactSound("tool_metal");
        showToast(`Dropper placed in ${getApparatusDisplayName(target)}`);
      } else {
        isPipetteHeld = false;
        pipetteMountedContainerId = null;
        pipetteTargetApparatus = null;
        const curScale = pipette3DGroup ? (pipette3DGroup.scale.y || 0.6) : 0.6;
        const tipLength = 0.38 * curScale;
        if (pipette3DGroup) {
          pipette3DGroup.position.y = 0.04 + tipLength * 0.5;
          pipette3DGroup.rotation.z = 0.25;
          pipetteBenchPos.copy(pipette3DGroup.position);
          pipetteBenchRotZ = 0.25;
        }
        if (!isCancelOrBlur) {
          playLabImpactSound("tool_metal");
          showToast("Dropper placed on lab bench");
        }
      }
    }
    activeDragSession = null;
    syncPipetteCardStatus(); // v2.14.11 — pill follows the new parked state after a drag put-down
    syncOrbitInteractionLock();
    return;
  }

  // C. Gas Syringe Drag Session Finished
  if (activeDragSession.toolType === "gassyringe") {
    if (activeDragSession.moved) {
      const hit = isCancelOrBlur ? null : findApparatusUnderPointer(evt);
      if (hit && hit.record.type === "gaschamber") {
        const target = hit.record;
        isGasSyringeHeld = false;
        gasSyringeMountedContainerId = target.id;
        gasSyringeTargetApparatus = target;
        if (gasSyringe3DGroup) {
          gasSyringe3DGroup.position.set(target.position.x, getMountedSyringeY(target), target.position.z);
          gasSyringe3DGroup.rotation.z = 0.08;
        }
        selectApparatus(target.id, { focus: false });
        playLabImpactSound("tool_metal");
        showToast(`Gas Syringe placed in ${getApparatusDisplayName(target)}`);
      } else {
        isGasSyringeHeld = false;
        gasSyringeMountedContainerId = null;
        gasSyringeTargetApparatus = null;
        if (gasSyringe3DGroup) {
          gasSyringe3DGroup.position.y = 0.06;
          gasSyringe3DGroup.rotation.z = 0.25;
          gasSyringeBenchPos.copy(gasSyringe3DGroup.position);
          gasSyringeBenchRotZ = 0.25;
        }
        if (!isCancelOrBlur) {
          playLabImpactSound("tool_metal");
          showToast("Gas Syringe placed on lab bench");
        }
      }
    }
    activeDragSession = null;
    syncOrbitInteractionLock();
    return;
  }

  // C. Glassware / Burner Drag Session Finished (Beaker, Conical Flask, or Electric Burner)
  const id = activeDragSession.id;
  const collidingId = activeDragSession.collidingWithId;

  const draggedItem = activeApparatusMap.get(id);
  if (draggedItem) {
    // v2.22.0 — funnel drop: seat on the previewed vessel, else bench rest.
    if (draggedItem.type === "funnel" && activeDragSession.moved) {
      const seatVessel = activeDragSession.funnelSeatVesselId
        ? activeApparatusMap.get(activeDragSession.funnelSeatVesselId) : null;
      if (seatVessel && seatFunnelOnVessel(draggedItem, seatVessel)) {
        // seated + toast inside
      } else {
        let { x, z } = draggedItem.position;
        if (!checkClearance({ x, z }, draggedItem.radiusWorld,
          getAllActiveApparatus().filter(i => i.id !== draggedItem.id))) {
          const spot = findOpenSpot(getAllActiveApparatus().filter(i => i.id !== draggedItem.id), draggedItem.radiusWorld);
          x = spot.x; z = spot.z;
        }
        unseatFunnelToBench(draggedItem, x, z);
        selectApparatus(draggedItem.id, { focus: false });
        syncFilterPanel(); saveBenchApparatus();
        showToast(activeDragSession.funnelSeatOccupiedId
          ? `${activeDragSession.funnelSeatOccupiedId} par pehle se funnel set hai — ye funnel bench par rest karega`
          : "Filter Funnel bench par hai — use drag karke kisi vessel ke munh par rakho, wahi set ho jayega", 5200);
      }
      updateFilterHoverLine(null);
    }
    // v2.22.0 — source vessel dragged onto seated funnel = filter, then
    // the source goes back to where it was picked from (real pour).
    if (activeDragSession.moved && activeDragSession.filterFunnelId && draggedItem.liquid) {
      const funnel = activeApparatusMap.get(activeDragSession.filterFunnelId);
      draggedItem.position.x = activeDragSession.startItemX;
      draggedItem.position.z = activeDragSession.startItemZ;
      draggedItem.baseY = activeDragSession.startBaseY || 0;
      draggedItem.mountedOnBurnerId = activeDragSession.startMounts?.burner ?? null;
      draggedItem.mountedOnScaleId = activeDragSession.startMounts?.scale ?? null;
      draggedItem.mountedOnStirrerId = activeDragSession.startMounts?.stirrer ?? null;
      draggedItem.mountedOnFreezerId = activeDragSession.startMounts?.freezer ?? null;
      draggedItem.group.position.set(draggedItem.position.x, getVesselBaseY(draggedItem), draggedItem.position.z);
      const ownFunnel = getFunnelSeatedOn(draggedItem.id);
      if (ownFunnel) applyFunnelSeatPose(ownFunnel, draggedItem);
      updateFilterHoverLine(null);
      if (funnel?.seatedOnVesselId) {
        selectApparatus(funnel.id, { focus: false });
        const srcSel = $("#filter-source-select"), recSel = $("#filter-receiver-select");
        if (srcSel) srcSel.value = draggedItem.id;
        if (recSel) recSel.value = funnel.seatedOnVesselId;
        runFiltration();
      }
    }
    // v2.22.0 — click (no drag) a vessel while funnel panel open = source.
    if (!activeDragSession.moved && activeDragSession.filterSourceFunnelId && draggedItem.liquid) {
      const funnel = activeApparatusMap.get(activeDragSession.filterSourceFunnelId);
      if (funnel) {
        selectApparatus(funnel.id, { focus: false });
        const srcSel = $("#filter-source-select");
        if (srcSel) srcSel.value = draggedItem.id;
        syncFilterPanel();
        if (srcSel) srcSel.value = draggedItem.id;
        showToast(`Filter source: ${getApparatusDisplayName(draggedItem)} (${draggedItem.id}) — ab FILTER dabao`, 4600);
      }
    }
    // Drop-time mount snap (v2.5): the live aim-assist judges by the POINTER,
    // so a vessel can LOOK centred on the grate while its centre is just
    // outside the snap radius — it then only warms by proximity (cap ~339 °C)
    // and the user can never tell why it stops there (live-tested: H₂+O₂
    // chamber stuck at 338.7 °C, reaction unreachable). At drop time, judge
    // by the vessel's own footprint: centre within grate radius + half its
    // own radius means it is seated — mount it and let the existing toast
    // ("X set on Electric Burner E001") confirm it below.
    if (activeDragSession.moved && isBurnerMountableType(draggedItem.type) && !draggedItem.mountedOnBurnerId && !draggedItem.mountedOnScaleId && !draggedItem.mountedOnStirrerId && !draggedItem.mountedOnFreezerId) {
      let seatBurner = findAvailableBurnerAt(draggedItem.position.x, draggedItem.position.z, draggedItem.id, draggedItem.radiusWorld);
      if (!seatBurner) {
        for (const b of getActiveBurners()) {
          if (getVesselMountedOnBurner(b.id)) continue;
          const d = Math.hypot(draggedItem.position.x - b.position.x, draggedItem.position.z - b.position.z);
          if (d <= b.radiusWorld + draggedItem.radiusWorld * 0.55) { seatBurner = b; break; }
        }
      }
      if (seatBurner && seatBurner.burnerState) {
        draggedItem.mountedOnBurnerId = seatBurner.id;
        draggedItem.mountedOnScaleId = null;
        draggedItem.mountedOnStirrerId = null;
        draggedItem.mountedOnFreezerId = null;
        draggedItem.baseY = seatBurner.burnerState.crownWorldY;
      } else {
        // Near a lit burner but not on it: say so now, or the user watches the
        // temperature climb by proximity and cannot understand the ~339 °C cap.
        for (const b of getActiveBurners()) {
          if (!b.burnerState?.lit) continue;
          const surfaceGap = Math.max(0, Math.hypot(draggedItem.position.x - b.position.x, draggedItem.position.z - b.position.z) - (b.radiusWorld + draggedItem.radiusWorld));
          if (surfaceGap <= 1.65) {
            showToast(`⚠️ ${getApparatusDisplayName(draggedItem)} is NEXT TO the burner, not ON it — drag it onto the grate centre to mount it.`);
            break;
          }
        }
      }
    }
    // v2.7 — same drop-time footprint snap for the Digital Balance pan. The
    // burner got one in v2.5; the scale never did, so a vessel dropped centred
    // over the pan stayed on the bench with no explanation — the user could
    // never put a beaker INTO the Tarazo. Judge by the vessel's own footprint:
    // centre within pan radius + half its own radius means it is seated.
    if (activeDragSession.moved && isBurnerMountableType(draggedItem.type) && !draggedItem.mountedOnBurnerId && !draggedItem.mountedOnScaleId && !draggedItem.mountedOnStirrerId && !draggedItem.mountedOnFreezerId) {
      let seatScale = findAvailableScaleAt(draggedItem.position.x, draggedItem.position.z, draggedItem.id, draggedItem.radiusWorld);
      if (!seatScale) {
        for (const sc of getActiveScales()) {
          if (getVesselMountedOnScale(sc.id)) continue;
          const pan = getScalePanWorldXZ(sc);
          const d = Math.hypot(draggedItem.position.x - pan.x, draggedItem.position.z - pan.z);
          if (d <= sc.radiusWorld + draggedItem.radiusWorld * 0.55) { seatScale = sc; break; }
        }
      }
      if (seatScale) {
        draggedItem.mountedOnScaleId = seatScale.id;
        draggedItem.mountedOnBurnerId = null;
        draggedItem.mountedOnStirrerId = null;
        draggedItem.mountedOnFreezerId = null;
        draggedItem.baseY = seatScale.scaleState?.panWorldY ?? 0;
      } else {
        // Near the pan but not on it: say so now, or the user cannot tell why
        // the vessel did not weigh.
        for (const sc of getActiveScales()) {
          const pan = getScalePanWorldXZ(sc);
          const surfaceGap = Math.max(0, Math.hypot(draggedItem.position.x - pan.x, draggedItem.position.z - pan.z) - (sc.radiusWorld + draggedItem.radiusWorld));
          if (surfaceGap <= 1.65) {
            showToast(`⚠️ ${getApparatusDisplayName(draggedItem)} is NEXT TO the balance, not ON it — drag it onto the pan centre to weigh it.`);
            break;
          }
        }
      }
    }
    // v2.14.7 — same drop-time footprint snap for the Magnetic Stirrer plate.
    if (activeDragSession.moved && isBurnerMountableType(draggedItem.type) && !draggedItem.mountedOnBurnerId && !draggedItem.mountedOnScaleId && !draggedItem.mountedOnStirrerId && !draggedItem.mountedOnFreezerId) {
      let seatStirrer = findAvailableStirrerAt(draggedItem.position.x, draggedItem.position.z, draggedItem.id, draggedItem.radiusWorld);
      if (!seatStirrer) {
        for (const st of getActiveStirrers()) {
          if (getVesselMountedOnStirrer(st.id)) continue;
          const d = Math.hypot(draggedItem.position.x - st.position.x, draggedItem.position.z - st.position.z);
          if (d <= st.radiusWorld + draggedItem.radiusWorld * 0.55) { seatStirrer = st; break; }
        }
      }
      if (seatStirrer) {
        draggedItem.mountedOnStirrerId = seatStirrer.id;
        draggedItem.mountedOnBurnerId = null;
        draggedItem.mountedOnScaleId = null;
        draggedItem.mountedOnFreezerId = null;
        draggedItem.baseY = seatStirrer.stirrerState?.plateTopY ?? 0;
        syncStirBarForVessel(draggedItem);
      } else {
        for (const st of getActiveStirrers()) {
          const surfaceGap = Math.max(0, Math.hypot(draggedItem.position.x - st.position.x, draggedItem.position.z - st.position.z) - (st.radiusWorld + draggedItem.radiusWorld));
          if (surfaceGap <= 1.65) {
            showToast(`⚠️ ${getApparatusDisplayName(draggedItem)} is NEXT TO the stirrer, not ON it — drag it onto the plate centre to stir it.`);
            break;
          }
        }
      }
    }
    if (activeDragSession.moved) {
      playLabImpactSound(
        (draggedItem.type === "burner" || draggedItem.mountedOnBurnerId) ? "metal_metal" : "glass_metal"
      );
    }
    if (draggedItem.mountedOnBurnerId) {
      const targetBurner = activeApparatusMap.get(draggedItem.mountedOnBurnerId);
      if (targetBurner && !targetBurner.deleted) {
        draggedItem.position.x = targetBurner.position.x;
        draggedItem.position.z = targetBurner.position.z;
        const baseY = getVesselBaseY(draggedItem);
        draggedItem.group.position.set(targetBurner.position.x, baseY, targetBurner.position.z);
        if (thermometerMountedContainerId === draggedItem.id && thermometer3DGroup) {
          const hW = draggedItem.preset.heightMm * SCALE_FACTOR;
          const fillRatio = Math.max(0, Math.min(1.0, (draggedItem.liquid?.volumeMl || 0) / draggedItem.preset.capacityMl));
          thermometer3DGroup.position.set(draggedItem.position.x, baseY + Math.max(hW * 0.14, hW * (fillRatio * 0.45 + 0.16)), draggedItem.position.z);
        }
        if (pipetteMountedContainerId === draggedItem.id && pipette3DGroup) {
          const hW = draggedItem.preset.heightMm * SCALE_FACTOR;
          const tipLength = 0.38 * (pipette3DGroup.scale.y || 0.6);
          pipette3DGroup.position.set(draggedItem.position.x, baseY + hW * 0.72 + tipLength, draggedItem.position.z);
        }
        if (activeDragSession.moved) {
          showToast(`${getApparatusDisplayName(draggedItem)} set on Electric Burner ${targetBurner.id}`);
        }
      }
    }
    if (draggedItem.mountedOnScaleId) {
      const targetScale = activeApparatusMap.get(draggedItem.mountedOnScaleId);
      if (targetScale && !targetScale.deleted) {
        syncScaleMountedVesselPose(targetScale);
        syncScaleControlRoomUI(true);
        if (activeDragSession.moved) {
          showToast(`${getApparatusDisplayName(draggedItem)} set on Digital Balance ${targetScale.id}`);
        }
      }
    }
    if (draggedItem.mountedOnStirrerId) {
      const targetStirrer = activeApparatusMap.get(draggedItem.mountedOnStirrerId);
      if (targetStirrer && !targetStirrer.deleted) {
        draggedItem.position.x = targetStirrer.position.x;
        draggedItem.position.z = targetStirrer.position.z;
        const baseY = getVesselBaseY(draggedItem);
        draggedItem.group.position.set(targetStirrer.position.x, baseY, targetStirrer.position.z);
        syncStirBarForVessel(draggedItem);
        syncStirrerControlRoomUI();
        if (activeDragSession.moved) {
          showToast(`${getApparatusDisplayName(draggedItem)} set on Magnetic Stirrer ${targetStirrer.id}`);
        }
      }
    }
    // v2.16.0 — same drop-time footprint snap for the Lab Freezer.
    if (activeDragSession.moved && isBurnerMountableType(draggedItem.type) && !draggedItem.mountedOnBurnerId && !draggedItem.mountedOnScaleId && !draggedItem.mountedOnStirrerId && !draggedItem.mountedOnFreezerId) {
      let seatFreezer = findAvailableFreezerAt(draggedItem.position.x, draggedItem.position.z, draggedItem.id, draggedItem.radiusWorld);
      if (!seatFreezer) {
        for (const fz of getActiveFreezers()) {
          if (getVesselMountedOnFreezer(fz.id)) continue;
          const d = Math.hypot(draggedItem.position.x - fz.position.x, draggedItem.position.z - fz.position.z);
          if (d <= fz.radiusWorld + draggedItem.radiusWorld * 0.55) { seatFreezer = fz; break; }
        }
      }
      if (seatFreezer) {
        draggedItem.mountedOnFreezerId = seatFreezer.id;
        draggedItem.mountedOnBurnerId = null;
        draggedItem.mountedOnScaleId = null;
        draggedItem.mountedOnStirrerId = null;
        draggedItem.baseY = seatFreezer.freezerState?.plateTopY ?? 0;
      }
    }
    if (draggedItem.mountedOnFreezerId) {
      const targetFreezer = activeApparatusMap.get(draggedItem.mountedOnFreezerId);
      if (targetFreezer && !targetFreezer.deleted) {
        draggedItem.position.x = targetFreezer.position.x;
        draggedItem.position.z = targetFreezer.position.z;
        const baseY = getVesselBaseY(draggedItem);
        draggedItem.group.position.set(targetFreezer.position.x, baseY, targetFreezer.position.z);
        syncFreezerControlRoomUI();
        if (activeDragSession.moved) {
          showToast(`${getApparatusDisplayName(draggedItem)} set in Lab Freezer ${targetFreezer.id}`);
        }
      }
    }
    // v2.22.0 — seated funnel follows its vessel's final drop position.
    const finalSeatedFunnel = getFunnelSeatedOn(draggedItem.id);
    if (finalSeatedFunnel) applyFunnelSeatPose(finalSeatedFunnel, draggedItem);
    const ring = draggedItem.group.children.find(c => c.userData.isHighlightRing);
    if (ring) ring.material.color.setHex(COLOR_MINT);
  }

  if (collidingId) {
    const collidingItem = activeApparatusMap.get(collidingId);
    if (collidingItem) {
      const ring = collidingItem.group.children.find(c => c.userData.isHighlightRing);
      if (ring) {
        ring.visible = collidingItem.id === selectedApparatusId;
        ring.material.color.setHex(COLOR_MINT);
      }
    }
  }

  activeDragSession = null;
  markShadowMapDirty();
  syncOrbitInteractionLock();

  if (id) {
    updateUI();
  }
}

// --- CONTROL ROOM DRAGGABLE EDGE RESIZER (VS CODE / FIGMA / BLENDER STYLE) ---
function initControlPanelResizer() {
  const panel = $("#control-panel");
  const handle = $("#panel-resize-handle");
  if (!panel || !handle) return;

  // Restore saved width from localStorage if valid
  try {
    const savedWidth = localStorage.getItem("lab_control_panel_width");
    if (savedWidth) {
      const w = parseInt(savedWidth, 10);
      if (!isNaN(w) && w >= 264 && w <= 480) { // v2.15.11 one clamp, matches CSS
        panel.style.setProperty("--panel-width", `${w}px`);
      }
    }
  } catch {}

  let isDragging = false;
  let startX = 0;
  let startWidth = 0;

  const onPointerDown = (evt) => {
    if (evt.button !== 0) return;
    isDragging = true;
    startX = evt.clientX;
    startWidth = panel.getBoundingClientRect().width;
    try {
      handle.setPointerCapture(evt.pointerId);
    } catch {}
    handle.classList.add("is-resizing");
    document.body.classList.add("is-resizing-panel");
    evt.preventDefault();
    evt.stopPropagation();
  };

  const onPointerMove = (evt) => {
    if (!isDragging) return;
    // Right-docked panel expands leftward as cursor moves left from inner edge handle
    const deltaX = startX - evt.clientX;
    const maxAllowedWidth = Math.min(window.innerWidth - 40, 480); // v2.15.11 matches CSS cap
    const newWidth = Math.max(260, Math.min(maxAllowedWidth, Math.round(startWidth + deltaX)));
    panel.style.setProperty("--panel-width", `${newWidth}px`);
    if (typeof handleResize === "function") {
      handleResize();
    }
    evt.preventDefault();
  };

  const onPointerUp = (evt) => {
    if (!isDragging) return;
    isDragging = false;
    handle.classList.remove("is-resizing");
    document.body.classList.remove("is-resizing-panel");
    try {
      handle.releasePointerCapture(evt.pointerId);
    } catch {}

    const curWidth = Math.round(panel.getBoundingClientRect().width);
    try {
      localStorage.setItem("lab_control_panel_width", String(curWidth));
    } catch {}
    if (typeof handleResize === "function") {
      handleResize();
    }
  };

  const onDblClick = (evt) => {
    evt.preventDefault();
    panel.style.setProperty("--panel-width", "296px");
    try {
      localStorage.removeItem("lab_control_panel_width");
    } catch {}
    if (typeof handleResize === "function") {
      handleResize();
    }
    showToast("Control Room width reset to default (296px)");
  };

  const signal = labAbortController?.signal;

  // v2.11 — keyboard support: Left/Right arrows adjust the dock width
  // ±16 px (Left widens — the right-docked panel extends leftward). The
  // handle is focusable (tabindex set here, next to the drag listeners).
  handle.setAttribute("tabindex", "0");
  handle.setAttribute("aria-label", "Resize control panel width — Left and Right arrow keys adjust, double-click resets");
  const onKeyDown = (evt) => {
    if (evt.key !== "ArrowLeft" && evt.key !== "ArrowRight") return;
    evt.preventDefault();
    const cur = Math.round(panel.getBoundingClientRect().width);
    const maxAllowedWidth = Math.min(window.innerWidth - 40, 480); // v2.15.11 matches CSS cap
    const next = Math.max(260, Math.min(maxAllowedWidth, cur + (evt.key === "ArrowLeft" ? 16 : -16)));
    panel.style.setProperty("--panel-width", `${next}px`);
    try { localStorage.setItem("lab_control_panel_width", String(next)); } catch {}
    if (typeof handleResize === "function") handleResize();
  };
  handle.addEventListener("keydown", onKeyDown, { signal });

  handle.addEventListener("pointerdown", onPointerDown, { signal });
  handle.addEventListener("pointermove", onPointerMove, { signal });
  handle.addEventListener("pointerup", onPointerUp, { signal });
  handle.addEventListener("pointercancel", onPointerUp, { signal });
  handle.addEventListener("dblclick", onDblClick, { signal });
}

// --- SETUP EVENT LISTENERS ---
function bindEventListeners() {
  lastBurnerCtrlSig = "";
  lastBurnerReadoutHtml = "";
  lastLiveTexUploadMs = 0;
  lastThermoHudMs = 0;
  lastThermoTickKey = "";
  lastThermoGlowClass = "";
  labAbortController?.abort();
  labAbortController = new AbortController();
  const signal = labAbortController.signal;
  const on = (target, type, handler, options) => {
    if (!target) return;
    const opts = typeof options === "boolean"
      ? { capture: options, signal }
      : { ...(options || {}), signal };
    target.addEventListener(type, handler, opts);
  };

  initControlPanelResizer();

  // 1. Control Room Multi-Page Navigation (Categories <-> Measurement Equipment / Heating & Weighing)
  on($("#cat-card-measuring"), "click", () => {
    navigateToDockPage("measuring");
  });
  on($("#cat-card-heating"), "click", () => {
    navigateToDockPage("heating");
  });
  on($("#measuring-back-btn"), "click", () => {
    navigateToDockPage("categories");
  });
  on($("#heating-back-btn"), "click", () => {
    navigateToDockPage("categories");
  });

  // v2.14 — Heating & Weighing cards: click a card to open its details below
  // the grid; the other panel closes; clicking the open card again closes it.
  const toggleHeatingDetails = (which) => {
    const burnerDetails = $("#burner-details");
    const balanceDetails = $("#balance-details");
    const stirrerDetails = $("#stirrer-details");
    const freezerDetails = $("#freezer-details");
    const burnerCard = $("#card-burner");
    const balanceCard = $("#card-balance");
    const stirrerCard = $("#card-stirrer");
    const freezerCard = $("#card-freezer");
    const showBurner = which === "burner" && !!burnerDetails?.hidden;
    const showBalance = which === "balance" && !!balanceDetails?.hidden;
    const showStirrer = which === "stirrer" && !!stirrerDetails?.hidden;
    const showFreezer = which === "freezer" && !!freezerDetails?.hidden;
    if (burnerDetails) burnerDetails.hidden = !showBurner;
    if (balanceDetails) balanceDetails.hidden = !showBalance;
    if (stirrerDetails) stirrerDetails.hidden = !showStirrer;
    if (freezerDetails) freezerDetails.hidden = !showFreezer;
    burnerCard?.classList.toggle("is-active", showBurner);
    balanceCard?.classList.toggle("is-active", showBalance);
    stirrerCard?.classList.toggle("is-active", showStirrer);
    freezerCard?.classList.toggle("is-active", showFreezer);
    if (showFreezer) syncFreezerControlRoomUI();
  };
  on($("#card-burner"), "click", () => toggleHeatingDetails("burner"));
  on($("#card-balance"), "click", () => toggleHeatingDetails("balance"));
  on($("#card-stirrer"), "click", () => toggleHeatingDetails("stirrer"));
  on($("#card-freezer"), "click", () => toggleHeatingDetails("freezer"));

  // v2.14.2 — Heating & Weighing cards work like the measuring cards:
  // double-click adds to the bench (or focuses it if already there),
  // pointer-down starts the standard dock drag. Single click still
  // toggles the details (drag only activates after > 5 px movement).
  on($("#card-burner"), "dblclick", () => {
    setApparatusType("burner");
    const existing = getPrimaryBurner();
    const burner = existing || addApparatus("burner", 1200);
    if (burner) {
      selectApparatus(burner.id, { focus: true });
      showToast(existing ? `Focused Burner ${burner.id} on bench` : `1200 W Electric Burner (${burner.id}) added to bench`);
    }
  });
  on($("#card-balance"), "dblclick", () => {
    setApparatusType("scale");
    const existing = getPrimaryScale();
    const scale = existing || addApparatus("scale", 2200);
    if (scale) {
      selectApparatus(scale.id, { focus: true });
      showToast(existing ? `Focused Digital Balance ${scale.id} on bench` : `Digital Balance (${scale.id}) added to bench`);
    }
  });
  on($("#card-stirrer"), "dblclick", () => {
    setApparatusType("stirrer");
    const existing = getPrimaryStirrer();
    const stirrer = existing || addApparatus("stirrer", 220);
    if (stirrer) {
      selectApparatus(stirrer.id, { focus: true });
      showToast(existing ? `Focused Magnetic Stirrer ${stirrer.id} on bench` : `Magnetic Stirrer (${stirrer.id}) added to bench`);
    }
  });
  on($("#card-burner"), "pointerdown", evt => {
    if (evt.target.tagName === "SELECT" || evt.target.tagName === "BUTTON") return;
    startDockDrag(evt, "burner", 1200);
  });
  on($("#card-balance"), "pointerdown", evt => {
    if (evt.target.tagName === "SELECT" || evt.target.tagName === "BUTTON") return;
    startDockDrag(evt, "scale", 2200);
  });
  on($("#card-stirrer"), "pointerdown", evt => {
    if (evt.target.tagName === "SELECT" || evt.target.tagName === "BUTTON") return;
    startDockDrag(evt, "stirrer", 220);
  });
  on($("#card-freezer"), "dblclick", () => {
    setApparatusType("freezer");
    const existing = getPrimaryFreezer();
    const freezer = existing || addApparatus("freezer", 200);
    if (freezer) {
      selectApparatus(freezer.id, { focus: true });
      showToast(existing ? `Focused Lab Freezer ${freezer.id} on bench` : `Lab Freezer (${freezer.id}) added to bench — drag a vessel into it`);
    }
  });
  on($("#card-freezer"), "pointerdown", evt => {
    if (evt.target.tagName === "SELECT" || evt.target.tagName === "BUTTON") return;
    startDockDrag(evt, "freezer", 200);
  });
  on($("#measuring-dropdown-toggle"), "click", () => {
    const grid = $(".measuring-grid");
    const dock = $("#apparatus-action-dock");
    if (grid) {
      const nextHidden = !grid.hidden;
      grid.hidden = nextHidden;
      if (dock) dock.hidden = nextHidden;
      $("#measuring-dropdown-toggle")?.setAttribute("aria-expanded", String(!nextHidden));
    }
  });

  // Keyboard activation for accessible role="button" equipment cards
  document.querySelectorAll(".measuring-card[role='button']").forEach(card => {
    on(card, "keydown", evt => {
      if (evt.key === "Enter" || evt.key === " ") {
        evt.preventDefault();
        card.click();
      }
    });
  });

  // 2. Measuring Equipment Cards: Beaker (Click, DblClick, Drag, and Specs)
  on($("#card-beaker"), "click", () => {
    setApparatusType("beaker");
  });
  on($("#card-beaker"), "dblclick", () => {
    setApparatusType("beaker");
    const cap = getCardCapacity("beaker");
    addApparatus("beaker", cap);
  });
  on($("#card-beaker"), "pointerdown", evt => {
    if (evt.target.tagName === "SELECT" || evt.target.tagName === "BUTTON") return;
    const cap = getCardCapacity("beaker");
    startDockDrag(evt, "beaker", cap);
  });

  // 3. Measuring Equipment Cards: Conical Flask (Click, DblClick, Drag, and Specs)
  on($("#card-flask"), "click", () => {
    setApparatusType("flask");
  });
  on($("#card-flask"), "dblclick", () => {
    setApparatusType("flask");
    const cap = getCardCapacity("flask");
    addApparatus("flask", cap);
  });
  on($("#card-flask"), "pointerdown", evt => {
    if (evt.target.tagName === "SELECT" || evt.target.tagName === "BUTTON") return;
    const cap = getCardCapacity("flask");
    startDockDrag(evt, "flask", cap);
  });

  // 3b. Measuring Equipment Card: Test Tube (Click, DblClick, Drag)
  on($("#card-testtube"), "click", () => {
    setApparatusType("testtube");
  });
  on($("#card-testtube"), "dblclick", () => {
    setApparatusType("testtube");
    const cap = getCardCapacity("testtube");
    addApparatus("testtube", cap);
  });
  on($("#card-testtube"), "pointerdown", evt => {
    if (evt.target.tagName === "SELECT" || evt.target.tagName === "BUTTON") return;
    const cap = getCardCapacity("testtube");
    startDockDrag(evt, "testtube", cap);
  });

  // 3c. Measuring Equipment Card: Round-Bottom Flask (Click, DblClick, Drag)
  on($("#card-roundflask"), "click", () => {
    setApparatusType("roundflask");
  });
  on($("#card-roundflask"), "dblclick", () => {
    setApparatusType("roundflask");
    const cap = getCardCapacity("roundflask");
    addApparatus("roundflask", cap);
  });
  on($("#card-roundflask"), "pointerdown", evt => {
    if (evt.target.tagName === "SELECT" || evt.target.tagName === "BUTTON") return;
    const cap = getCardCapacity("roundflask");
    startDockDrag(evt, "roundflask", cap);
  });

  // 3d. Measuring Equipment Card: Gas Containment & Ionization Chamber
  on($("#card-gaschamber"), "click", () => {
    setApparatusType("gaschamber");
  });
  on($("#card-gaschamber"), "dblclick", () => {
    setApparatusType("gaschamber");
    const cap = getCardCapacity("gaschamber");
    addApparatus("gaschamber", cap);
  });
  on($("#card-gaschamber"), "pointerdown", evt => {
    if (evt.target.tagName === "SELECT" || evt.target.tagName === "BUTTON") return;
    const cap = getCardCapacity("gaschamber");
    startDockDrag(evt, "gaschamber", cap);
  });

  // v2.21.0 — Litmus / Filter Funnel / Evaporating Dish cards
  on($("#card-litmus"), "click", () => setApparatusType("litmus"));
  on($("#card-funnel"), "click", () => setApparatusType("funnel"));
  on($("#card-funnel"), "dblclick", () => { setApparatusType("funnel"); addApparatus("funnel", 100); syncFilterPanel(); });
  on($("#card-funnel"), "pointerdown", evt => {
    if (evt.target.tagName === "SELECT" || evt.target.tagName === "BUTTON") return;
    startDockDrag(evt, "funnel", 100);
  });
  on($("#card-dish"), "click", () => setApparatusType("dish"));
  on($("#card-dish"), "dblclick", () => { setApparatusType("dish"); addApparatus("dish", 100); syncDishPanel(); });
  on($("#card-dish"), "pointerdown", evt => {
    if (evt.target.tagName === "SELECT" || evt.target.tagName === "BUTTON") return;
    startDockDrag(evt, "dish", 100);
  });
  on($("#litmus-red-btn"), "click", () => chooseLitmusStrip("red"));
  on($("#litmus-blue-btn"), "click", () => chooseLitmusStrip("blue"));
  on($("#litmus-pick-btn"), "click", () => pickLitmusStrip()); // v2.21.1
  on($("#litmus-dip-btn"), "click", () => dipLitmusStrip());
  on($("#filter-run-btn"), "click", () => runFiltration());
  on($("#filter-seat-btn"), "click", () => seatFunnelOnSelectedReceiver()); // v2.22.0
  on($("#filter-receiver-select"), "change", () => syncFilterPanel());
  on($("#filter-scoop-btn"), "click", () => scoopSeparationSolid(getSelectedFunnel(), "Filter Funnel"));
  on($("#dish-scoop-btn"), "click", () => scoopSeparationSolid(getSelectedDish(), "Evaporating Dish"));
  on($("#dish-on-burner-btn"), "click", () => placeDishOnBurner());
  on($("#filter-source-select"), "change", () => syncFilterPanel());

  // Gas slots 0–3 (v2.3): each slot has its own species + amount. Changing a slot
  // to a gas that is already in another slot merges into that slot instead of
  // duplicating it. Slot 0 stays the default for new chambers.
  function refreshGasChamberAfterChange(target) {
    if (target && target.gasState) {
      syncGasComponentAliases(target.gasState);
      syncGasChamberVisuals(target, performance.now() / 1000);
      syncVesselThermalBadge(target, true);
      renderInventoryList();
    }
    syncGasChamberControlRoomUI(true);
  }

  // v2.14.5 — gas-selection bindings removed with the Gas field: no species /
  // fill selects, no per-gas remove buttons, no Add gas button. The chamber
  // starts empty; gas will arrive by transfer (coming).


  // Freeze (v2.3): gradual cooling to a cold target — ice 0 °C, dry ice −78 °C,
  // liquid nitrogen −196 °C. The thermal loop cools toward the target; "Off"
  // releases it and the chamber warms back to room temperature.
  document.querySelectorAll(".gaschamber-freeze-btn").forEach((btn) => {
    on(btn, "click", () => {
      const target = getSelectedOrPrimaryGasChamber();
      const raw = btn.getAttribute("data-freeze-target");
      const label = raw === "off" ? null : (raw === "0" ? "Ice 0 °C" : (raw === "-78" ? "Dry ice −78 °C" : "Liquid N₂ −196 °C"));
      if (target?.gasState) {
        target.gasState.coldTargetC = raw === "off" ? null : Number(raw);
        target.wasBurnerHeated = raw === "off"; // v2.15.11 freeze-off must warm back to ambient
        refreshGasChamberAfterChange(target);
      }
      showToast(raw === "off" ? "Cooling off — warming to room temp." : `❄ Freezing to ${label}`);
    });
  });

  on($("#gaschamber-ionizer-btn"), "click", () => {
    const target = getSelectedOrPrimaryGasChamber();
    // v2.14.5 — the Ionizer needs gas: an empty chamber (or no chamber) has
    // nothing to ionize, so refuse with a toast instead of glowing grey.
    if (!target?.gasState) {
      showToast("Add the Gas Chamber to the bench first — then use the Ionizer.");
      return;
    }
    if ((target.gasState.components?.length ?? 0) === 0) {
      showToast("Chamber is empty — no gas to ionize.");
      return;
    }
    const cur = target?.gasState ? !!target.gasState.hvIonizerOn : !!defaultGasChamberSettings.hvIonizerOn;
    const next = !cur;
    defaultGasChamberSettings.hvIonizerOn = next;
    // Toast FIRST: the reaction check below toasts the equation, and toasts
    // replace each other — the reaction toast must be the last one shown, or
    // the user only ever sees "Ionizer ON" (live-tested).
    showToast(`Ionizer ${next ? "ON" : "OFF"}`);
    if (target && target.gasState) {
      target.gasState.hvIonizerOn = next;
      refreshGasChamberAfterChange(target);
      // The ionizer spark can trigger H₂ + Cl₂ → 2HCl.
      checkGasMixtureReactions(target);
    } else {
      syncGasChamberControlRoomUI(true);
    }
  });

  on($("#gaschamber-stp-btn"), "click", () => {
    defaultGasChamberSettings.fillMult = 1.0;
    const target = getSelectedOrPrimaryGasChamber();
    if (target && target.gasState) {
      // v2.14.5 — vent-only: STP resets temperature/cooling but NEVER refills
      // gas. The chamber stays empty; the "Vent" wording now matches the action.
      target.gasState.coldTargetC = null;
      target.gasState.temperatureC = BURNER_THERMAL_MODEL.ambientC;
      target.wasBurnerHeated = false;
      target.thermalStressWarned = false;
      target.ventWarned = false;
      refreshGasChamberAfterChange(target);
    }
    syncGasChamberControlRoomUI(true);
    showToast("Reset to STP");
  });

  // 4. Measuring Equipment Cards: Pipette Dropper (Click, DblClick, Drag, and Dose)
  on($("#card-dropper"), "click", () => {
    setApparatusType("dropper");
  });
  on($("#card-dropper"), "dblclick", () => {
    setApparatusType("dropper");
    togglePipetteTool(true);
  });
  on($("#card-dropper"), "pointerdown", evt => {
    if (evt.target.tagName === "SELECT" || evt.target.tagName === "BUTTON") return;
    startDockDrag(evt, "dropper", 5);
  });

  // 4a. Spatula card (v2.17.0 — solid handling, after Dropper)
  on($("#card-spatula"), "click", () => {
    setApparatusType("spatula");
  });
  on($("#card-spatula"), "dblclick", () => {
    setApparatusType("spatula");
    toggleSpatulaTool(true);
  });
  on($("#card-spatula"), "pointerdown", evt => {
    if (evt.target.tagName === "SELECT" || evt.target.tagName === "BUTTON") return;
    startDockDrag(evt, "spatula", 5);
  });

  // 4b. Measuring Equipment Cards: Gas Syringe (Click, DblClick, Drag, Dose)
  on($("#card-gassyringe"), "click", () => {
    setApparatusType("gassyringe");
  });
  on($("#card-gassyringe"), "dblclick", () => {
    setApparatusType("gassyringe");
    toggleGasSyringeTool(true);
  });
  on($("#card-gassyringe"), "pointerdown", evt => {
    if (evt.target.tagName === "SELECT" || evt.target.tagName === "BUTTON") return;
    startDockDrag(evt, "gassyringe", 0.01);
  });

  // 5. Measuring Equipment Cards: Smart Modular Thermometer Hub
  on($("#card-thermometer"), "click", () => {
    setApparatusType("thermometer");
  });
  on($("#card-thermometer"), "dblclick", () => {
    setApparatusType("thermometer");
    navigateToDockPage("thermometer");
  });
  on($("#card-thermometer"), "pointerdown", evt => {
    if (evt.target.tagName === "SELECT" || evt.target.tagName === "BUTTON") return;
    startDockDrag(evt, "thermometer", 100);
  });

  // 5b. pH Meter Card (v2.15 thermometer twin, after Thermometer)
  on($("#card-ph"), "click", () => setApparatusType("phmeter"));
  on($("#card-ph"), "keydown", evt => {
    if (evt.key === "Enter" || evt.key === " ") { evt.preventDefault(); setApparatusType("phmeter"); }
  });
  on($("#card-ph"), "pointerdown", evt => {
    if (evt.target.tagName === "SELECT" || evt.target.tagName === "BUTTON") return;
    startDockDrag(evt, "phmeter", 100);
  });

  // 6b. Lab Burner Page Controls (Bench Trigger, Ignition, Scale, Dimmer, Fuel, Gas Presets)
  on($("#burner-power-toggle"), "click", () => {
    const hadBurner = !!getPrimaryBurner();
    const burner = ensureBurnerOnBench();
    if (!burner) return;
    const spec = getBurnerFlameSpecById(burner.burnerState.fuelSpecId);
    if (spec.isCombustible === false) {
      updateActiveBurnerSettings({ lit: false });
      showToast(`${spec.name} is Non-Flammable (Inert) — switch to CH₄, H₂, C₃H₈, etc. to ignite`);
      return;
    }
    // v2.15.11 — if lit-but-zero-power, power click ignites at a sane level
    const zeroPower = burner.burnerState.lit && (burner.burnerState.intensity <= 0 || burner.burnerState.fuelValve <= 0);
    const nextLit = zeroPower ? true : (hadBurner ? !burner.burnerState.lit : true);
    updateActiveBurnerSettings(zeroPower
      ? { lit: true, intensity: Math.max(25, burner.burnerState.intensity || 0), fuelValve: Math.max(50, burner.burnerState.fuelValve || 0) }
      : { lit: nextLit });
    showToast(`Burner ${burner.id}: ${nextLit ? "IGNITION ON" : "OFF"}`);
  });

  document.querySelectorAll("[data-burner-unit]").forEach(btn => {
    on(btn, "click", () => {
      const unit = btn.dataset.burnerUnit;
      if (unit) {
        setBurnerTempUnit(unit);
        const searchQ = $("#burner-element-search")?.value || "";
        populateBurnerSpectraSelect(searchQ);
      }
    });
  });

  on($("#burner-intensity-slider"), "input", evt => {
    updateActiveBurnerSettings({ intensity: Number(evt.target.value) });
  });
  on($("#burner-fuel-slider"), "input", evt => {
    const flow = Number(evt.target.value);
    updateActiveBurnerSettings({ fuelValve: flow, airValve: Math.round(50 + flow * 0.42) });
  });

  // v2.11 — one-click "Place on burner": mirrors the v2.7 pan button, but
  // reuses the EXISTING drop-time burner mount snap to choose the seat —
  // findAvailableBurnerAt + the footprint fallback from the drop handler
  // (:9702), then the same field assignments a drop makes (mountedOnBurnerId
  // + baseY = crownWorldY + centre on the grate). No new mount path.
  on($("#burner-place-on-burner-btn"), "click", () => {
    const targetId = selectedApparatusId || lastSelectedApparatusId;
    const vessel = targetId ? activeApparatusMap.get(targetId) : null;
    if (!vessel || vessel.deleted || !isBurnerMountableType(vessel.type)) {
      showToast("Select a vessel first — click a beaker, flask or gas chamber, then place it on the burner.");
      return;
    }
    if (vessel.mountedOnBurnerId) {
      showToast(`${getApparatusDisplayName(vessel)} is already on Electric Burner ${vessel.mountedOnBurnerId}.`);
      return;
    }
    let seatBurner = findAvailableBurnerAt(vessel.position.x, vessel.position.z, vessel.id, vessel.radiusWorld);
    if (!seatBurner) {
      for (const b of getActiveBurners()) {
        if (getVesselMountedOnBurner(b.id)) continue;
        const d = Math.hypot(vessel.position.x - b.position.x, vessel.position.z - b.position.z);
        if (d <= b.radiusWorld + vessel.radiusWorld * 0.55) { seatBurner = b; break; }
      }
    }
    if (!seatBurner) {
      seatBurner = getActiveBurners().find(b => !getVesselMountedOnBurner(b.id));
    }
    if (!seatBurner) {
      showToast(getActiveBurners().length
        ? "The burner already has a vessel on it — remove it first."
        : "Add an Electric Burner to the bench first.");
      return;
    }
    vessel.mountedOnScaleId = null;
    vessel.mountedOnStirrerId = null; // v2.15.11 never mounted on two stations
    syncStirBarForVessel(vessel);
    vessel.mountedOnBurnerId = seatBurner.id;
    vessel.baseY = seatBurner.burnerState?.crownWorldY ?? 0;
    vessel.position.x = seatBurner.position.x;
    vessel.position.z = seatBurner.position.z;
    const baseY = getVesselBaseY(vessel);
    vessel.group?.position.set(seatBurner.position.x, baseY, seatBurner.position.z);
    syncBurnerControlRoomUI();
    selectApparatus(vessel.id, { focus: true });
    showToast(`${getApparatusDisplayName(vessel)} set on Electric Burner ${seatBurner.id}`);
  });
  on($("#balance-tare-btn"), "click", () => {
    const before = getActiveScaleTelemetry(getPrimaryScale()).tel;
    applyScaleTare();
    const after = getActiveScaleTelemetry(getPrimaryScale()).tel;
    showToast(before.grossMassG > 0.005
      ? `TARE — ${before.grossMassG.toFixed(2)} g zeroed · net 0.000 ${after.unit.symbol}`
      : "TARE — pan already zero (0.000 g)");
  });
  on($("#balance-clear-tare-btn"), "click", () => {
    updateActiveScaleSettings({ tareOffsetG: 0 });
    showToast("GROSS weight restored");
  });
  on($("#balance-unit-cycle-btn"), "click", () => {
    const next = cycleScaleUnit();
    showToast(`Balance unit: ${getBalanceUnitDef(next).symbol}`);
  });
  on($("#balance-hold-btn"), "click", () => {
    const scale = getPrimaryScale();
    const next = !((scale?.scaleState || defaultScaleSettings).hold);
    updateActiveScaleSettings({ hold: next });
    showToast(`Balance ${next ? "HOLD on — reading frozen" : "HOLD off — live reading"}`);
  });
  document.querySelectorAll("[data-bal-unit]").forEach(btn => {
    on(btn, "click", () => {
      updateActiveScaleSettings({ unitId: btn.dataset.balUnit });
    });
  });
  on($("#balance-unit-select"), "change", evt => {
    updateActiveScaleSettings({ unitId: evt.target.value });
  });
  on($("#balance-substance-select"), "change", evt => {
    const sub = getBalanceSubstanceById(evt.target.value);
    if (sub) {
      updateActiveScaleSettings({ substanceId: sub.id, formula: sub.formula, substanceName: sub.name, molarMassG: sub.molarMassG, densityGml: sub.densityGml });
    }
  });
  on($("#balance-formula-apply-btn"), "click", () => {
    const raw = $("#balance-formula-input")?.value || "";
    const parsed = parseChemicalFormula(raw);
    if (!parsed.valid) {
      showToast(`Formula not understood: ${parsed.error || raw}`);
      return;
    }
    updateActiveScaleSettings({ formula: parsed.formula, molarMassG: parsed.molarMassG, substanceId: "", substanceName: parsed.formula });
    showToast(`Formula ${parsed.formula} applied — M = ${parsed.molarMassG.toFixed(3)} g/mol`);
  });
  document.querySelectorAll("[data-bal-delta]").forEach(btn => {
    on(btn, "click", () => {
      const d = Number(btn.dataset.balDelta || 0);
      const st = getPrimaryScale()?.scaleState || defaultScaleSettings;
      updateActiveScaleSettings({ addedMassG: Math.max(0, (st.addedMassG || 0) + d) });
    });
  });
  on($("#balance-zero-sample-btn"), "click", () => {
    updateActiveScaleSettings({ addedMassG: 0 });
  });
  on($("#balance-sample-set-btn"), "click", () => {
    const v = Number($("#balance-sample-mass-input")?.value);
    if (!Number.isFinite(v) || v < 0) {
      showToast("Enter a mass in grams (0 or more)");
      return;
    }
    updateActiveScaleSettings({ addedMassG: v });
  });

  // Gas & All 118 Chemical Elements Flame Emission Selectors
  const applyFlameFeedSelection = specId => {
    const spec = getBurnerFlameSpecById(specId);
    ensureBurnerOnBench();
    if (spec.isCombustible === false) {
      updateActiveBurnerSettings({ fuelSpecId: spec.id, lit: false });
      renderInventoryList();
      showToast(`${spec.name}: Non-Flammable Inert Gas (Does Not Burn)`);
      return;
    }
    updateActiveBurnerSettings({ fuelSpecId: spec.id });
    renderInventoryList();
    showToast(`Gas: ${spec.name} · Max ${formatBurnerTemp(spec.flameTempC, burnerTempUnit, 0)}`);
  };

  document.querySelectorAll("[data-flame-id]").forEach(chip => {
    on(chip, "click", () => {
      const id = chip.dataset.flameId;
      if (!id) return;
      const searchInput = $("#burner-element-search");
      if (searchInput && searchInput.value) {
        searchInput.value = "";
        populateBurnerSpectraSelect("", id);
      }
      applyFlameFeedSelection(id);
    });
  });

  on($("#burner-element-select"), "change", evt => {
    applyFlameFeedSelection(evt.target.value);
  });

  on($("#burner-element-search"), "input", evt => {
    // v2.15.11 — searching only filters; fuel changes on explicit select.
    // (Typing down to one inert match used to switch fuel and kill a lit burner.)
    populateBurnerSpectraSelect(evt.target.value);
  });

  document.querySelectorAll("[data-intensity-preset]").forEach(btn => {
    on(btn, "click", () => {
      const pct = Number(btn.dataset.intensityPreset);
      if (!Number.isFinite(pct)) return;
      const burner = ensureBurnerOnBench();
      const spec = getBurnerFlameSpecById(burner?.burnerState?.fuelSpecId);
      if (pct > 0 && spec.isCombustible === false) {
        updateActiveBurnerSettings({ lit: false, intensity: pct });
        showToast(`${spec.name} is Non-Flammable Inert — switch to CH₄, H₂, etc. to burn`);
        return;
      }
      updateActiveBurnerSettings({ lit: pct > 0, intensity: pct });
    });
  });

  document.querySelectorAll("[data-burner-preset]").forEach(btn => {
    on(btn, "click", () => {
      const mode = btn.dataset.burnerPreset;
      if (mode === "off") {
        updateActiveBurnerSettings({ lit: false });
      } else {
        const burner = ensureBurnerOnBench();
        const spec = getBurnerFlameSpecById(burner?.burnerState?.fuelSpecId);
        if (spec.isCombustible === false) {
          showToast(`${spec.name} is Non-Flammable Inert — switch to CH₄, H₂, etc. to burn`);
          return;
        }
        if (mode === "low") {
          updateActiveBurnerSettings({ lit: true, intensity: 25, fuelValve: 50, airValve: 65 });
        } else if (mode === "med") {
          updateActiveBurnerSettings({ lit: true, intensity: 65, fuelValve: 75, airValve: 75 });
        } else if (mode === "max") {
          updateActiveBurnerSettings({ lit: true, intensity: 100, fuelValve: 100, airValve: 92 });
        }
      }
    });
  });

  // 7. Interactive Action Dock below the 2x2 Grid
  const showActiveApparatusSpecs = forceShow => {
    const details = $("#capacity-details");
    const nextShow = typeof forceShow === "boolean" ? forceShow : (details ? details.hidden : true);
    if (activeApparatusType === "thermometer") {
      const spec = MODULE_SPECS[currentSensorModule] || MODULE_SPECS.mod_b;
      updateDetailsCard({
        type: "thermometer",
        label: spec.name,
        standard: `${spec.sheath} · ${spec.conditioning}`,
        tag: spec.tag
      }, nextShow);
    } else if (activeApparatusType === "phmeter") {
      updateDetailsCard({ type: "phmeter", label: "pH Meter", standard: "Glass electrode · pH 0–14", tag: "pH" }, nextShow);
    } else if (activeApparatusType === "dropper") {
      updateDetailsCard({ type: "dropper" }, nextShow);
    } else if (activeApparatusType === "labspec") {
      updateDetailsCard({
        type: "labspec",
        label: "Borosilicate 3.3 Glassware Standards",
        standard: "DIN 12331 / ISO 1773 / ISO 3819 / ASTM 1C",
        tag: "ISO REF"
      }, nextShow);
    } else if (activeApparatusType === "burner") {
      const preset = getPreset("burner", getActiveCapacityForType("burner"));
      updateDetailsCard(preset, nextShow);
    } else {
      const cap = $("#apparatus-capacity-select")?.value || getActiveCapacityForType(activeApparatusType);
      const vesselType = activeApparatusType === "flask" || activeApparatusType === "roundflask" || activeApparatusType === "testtube" || activeApparatusType === "gaschamber"
        ? activeApparatusType
        : "beaker";
      const preset = getPreset(vesselType, cap);
      updateDetailsCard(preset, nextShow);
    }
  };

  on($("#apparatus-primary-action-btn"), "click", () => {
    if (activeApparatusType === "beaker") {
      const cap = $("#apparatus-capacity-select")?.value || 250;
      addApparatus("beaker", cap);
    } else if (activeApparatusType === "flask") {
      const cap = $("#apparatus-capacity-select")?.value || 250;
      addApparatus("flask", cap);
    } else if (activeApparatusType === "roundflask") {
      const cap = $("#apparatus-capacity-select")?.value || 250;
      addApparatus("roundflask", cap);
    } else if (activeApparatusType === "gaschamber") {
      const cap = $("#apparatus-capacity-select")?.value || 250;
      addApparatus("gaschamber", cap);
    } else if (activeApparatusType === "testtube") {
      const cap = $("#apparatus-capacity-select")?.value || 25;
      addApparatus("testtube", cap);
    } else if (activeApparatusType === "litmus") { // v2.21.0
      toggleLitmusTool(!isLitmusToolActive);
    } else if (activeApparatusType === "funnel") {
      addApparatus("funnel", 100); syncFilterPanel();
    } else if (activeApparatusType === "dish") {
      addApparatus("dish", $("#apparatus-capacity-select")?.value || 100); syncDishPanel();
    } else if (activeApparatusType === "spatula") { // v2.17.0
      toggleSpatulaTool(!isSpatulaToolActive);
    } else if (activeApparatusType === "dropper") {
      togglePipetteTool(!isPipetteToolActive);
    } else if (activeApparatusType === "gassyringe") {
      toggleGasSyringeTool(!isGasSyringeToolActive);
    } else if (activeApparatusType === "thermometer") {
      toggleThermometerTool(!isThermometerToolActive);
    } else if (activeApparatusType === "phmeter") {
      // v2.15.8 — active but not dipped: button dips (display comes),
      // it does not switch the meter off under the user's hand.
      togglePhMeterTool(!(isPhMeterToolActive && phMeterMountedContainerId));
    } else if (activeApparatusType === "labspec") {
      showActiveApparatusSpecs();
    }
  });

  on($("#apparatus-specs-toggle-btn"), "click", () => {
    showActiveApparatusSpecs();
  });


  on($("#apparatus-capacity-select"), "change", evt => {
    const val = evt.target.value;
    if (activeApparatusType === "beaker") {
      const bSel = $("#beaker-capacity-select");
      if (bSel) bSel.value = val;
      const capSelect = $("#capacity-select");
      if (capSelect) capSelect.value = val;
      const preset = getPreset("beaker", val);
      updateDetailsCard(preset, !$("#capacity-details")?.hidden);
    } else if (activeApparatusType === "flask") {
      const fSel = $("#flask-capacity-select");
      if (fSel) fSel.value = val;
      const capSelect = $("#capacity-select");
      if (capSelect) capSelect.value = val;
      const preset = getPreset("flask", val);
      updateDetailsCard(preset, !$("#capacity-details")?.hidden);
    } else if (activeApparatusType === "roundflask") {
      const rfSel = $("#roundflask-capacity-select");
      if (rfSel) rfSel.value = val;
      const capSelect = $("#capacity-select");
      if (capSelect) capSelect.value = val;
      const preset = getPreset("roundflask", val);
      updateDetailsCard(preset, !$("#capacity-details")?.hidden);
    } else if (activeApparatusType === "gaschamber") {
      const gcSel = $("#gaschamber-capacity-select");
      if (gcSel) gcSel.value = val;
      const capSelect = $("#capacity-select");
      if (capSelect) capSelect.value = val;
      const preset = getPreset("gaschamber", val);
      updateDetailsCard(preset, !$("#capacity-details")?.hidden);
      syncGasChamberControlRoomUI(true);
    } else if (activeApparatusType === "testtube") {
      const tSel = $("#testtube-capacity-select");
      if (tSel) tSel.value = val;
      const capSelect = $("#capacity-select");
      if (capSelect) capSelect.value = val;
      const preset = getPreset("testtube", val);
      updateDetailsCard(preset, !$("#capacity-details")?.hidden);
    } else if (activeApparatusType === "spatula") { // v2.17.0
      setSpatulaDose(Number(val), true);
    } else if (activeApparatusType === "dropper") {
      setTransferDose(val, true);
    } else if (activeApparatusType === "gassyringe") {
      setSyringeDose(val, true);
    } else if (activeApparatusType === "thermometer") {
      setSensorModule(val);
    } else if (activeApparatusType === "phmeter") {
      showToast("pH Meter range is fixed at pH 0–14");
      evt.target.value = "full";
    }
  });

  // 8. 118 Elements Phase Transition Quick Presets in Floating HUD
  on($("#element-phase-select"), "change", evt => {
    const val = evt.target.value;
    if (val === "custom") return;
    const targetTemp = parseFloat(val);
    if (isNaN(targetTemp)) return;

    let targetMod = "mod_b";
    if (targetTemp < 0) targetMod = "mod_a";
    else if (targetTemp <= 1000) targetMod = "mod_b";
    else if (targetTemp <= 1800) targetMod = "mod_c";
    else targetMod = "mod_d";

    setSensorModule(targetMod, false);
    setApparatusTemperature(null, targetTemp);
    // v2.14.3 — reset to "custom" so re-selecting the same element fires
    // change again: a <select> that silently does nothing on re-select
    // is a trap when the same temperature is legitimately set twice.
    evt.target.value = "custom";
  });

  // Modular Probe Switcher Tab Buttons in Floating HUD
  on($("#mod-tab-a"), "click", () => setSensorModule("mod_a"));
  on($("#mod-tab-b"), "click", () => setSensorModule("mod_b"));
  on($("#mod-tab-c"), "click", () => setSensorModule("mod_c"));
  on($("#mod-tab-d"), "click", () => setSensorModule("mod_d"));

  // Thermometer HUD Thermal Action Buttons
  on($("#thermal-cool-large-btn"), "click", () => adjustApparatusTemperature(null, -50));
  on($("#thermal-cool-btn"), "click", () => adjustApparatusTemperature(null, -5));
  on($("#thermal-heat-btn"), "click", () => adjustApparatusTemperature(null, 5));
  on($("#thermal-heat-large-btn"), "click", () => adjustApparatusTemperature(null, 50));
  on($("#thermal-reset-btn"), "click", () => {
    isManualTempSet = false;
    setSensorModule("mod_b", false);
    setApparatusTemperature(null, 21.5);
    const phaseSelect = $("#element-phase-select");
    if (phaseSelect) phaseSelect.value = "21.5";
    showToast("Reset to Standard Laboratory Ambient (21.5 °C / 70.7 °F SATP)");
  });
  on($("#thermal-boil-btn"), "click", () => setApparatusTemperature(null, 100));
  on($("#thermal-ice-btn"), "click", () => setApparatusTemperature(null, 0));
  on($("#thermometer-exit-btn"), "click", () => toggleThermometerTool(false));

  // Thermometer Studio & Navigation Handlers
  on($("#thermometer-back-btn"), "click", () => {
    navigateToDockPage("measuring");
  });
  on($("#thermo-settings-launch-btn"), "click", () => {
    navigateToDockPage("thermometer");
  });
  on($("#thermo-open-control-room-btn"), "click", () => {
    const panel = $("#control-panel");
    const reopenBtn = $("#panel-reopen");
    if (panel?.classList.contains("is-hidden")) {
      panel.classList.remove("is-hidden");
      if (reopenBtn) reopenBtn.hidden = true;
    }
    navigateToDockPage("thermometer");
  });
  on($("#thermo-studio-toggle-tool-btn"), "click", () => {
    toggleThermometerTool();
  });
  on($("#thermo-studio-dock-btn"), "click", () => {
    toggleThermometerTool(false);
    isThermometerHeld = false;
    thermometerMountedContainerId = null;
    selectApparatus(null);
    showToast("Thermometer returned to dock storage");
  });

  // Unit Toggle Buttons (°C, °F, K, All) synchronized across Thermometer, Burner & All Vessels
  on($("#unit-btn-c"), "click", () => setBurnerTempUnit("C", { syncThermometer: true, announce: false }));
  on($("#unit-btn-f"), "click", () => setBurnerTempUnit("F", { syncThermometer: true, announce: false }));
  on($("#unit-btn-k"), "click", () => setBurnerTempUnit("K", { syncThermometer: true, announce: false }));
  on($("#unit-btn-all"), "click", () => {
    thermometerUnitMode = "all";
    updateThermometerVisuals(true);
    updateThermometerHud();
  });

  // Cyber-Lab Telemetry Instrument Softkeys (Sw1 cycles global °C / °F / K across Thermometer, Burner & Vessels)
  on($("#telemetry-btn-sw1"), "click", () => {
    const nextUnit = thermometerUnitMode === "C" ? "F" : (thermometerUnitMode === "F" ? "K" : "C");
    setBurnerTempUnit(nextUnit, { syncThermometer: true, announce: true });
  });

  on($("#telemetry-btn-sw2"), "click", () => {
    isManualTempSet = false;
    setSensorModule("mod_b", false);
    setApparatusTemperature(null, 21.5);
    const phaseSelect = $("#element-phase-select");
    if (phaseSelect) phaseSelect.value = "21.5";
    showToast("Reset to Standard Ambient SATP (21.5 °C)");
  });

  on($("#telemetry-btn-sw3"), "click", () => {
    const sequence = ["mod_a", "mod_b", "mod_c", "mod_d"];
    const nextIdx = (sequence.indexOf(currentSensorModule) + 1) % sequence.length;
    setSensorModule(sequence[nextIdx], true);
  });

  on($("#telemetry-btn-sw4"), "click", () => {
    const targetTemp = Math.abs(displayTempC - 100) < 5 ? 0 : 100;
    setApparatusTemperature(null, targetTemp);
  });

  // Legacy tab compatibility triggers
  on($("#tab-beaker"), "click", () => setApparatusType("beaker"));
  on($("#tab-flask"), "click", () => setApparatusType("flask"));
  on($("#tab-dropper"), "click", () => setApparatusType("dropper"));

  on($("#add-beaker"), "pointerdown", evt => {
    startDockDrag(evt, activeApparatusType, getActiveCapacityForType(activeApparatusType));
  });
  on($("#add-beaker"), "click", () => {
    if (dockDragSession?.hasMoved) return;
    if (activeApparatusType === "spatula") { // v2.17.0
      toggleSpatulaTool();
    } else if (activeApparatusType === "dropper") {
      togglePipetteTool();
    } else if (activeApparatusType === "thermometer") {
      toggleThermometerTool();
    } else if (activeApparatusType === "phmeter") {
      togglePhMeterTool();
    } else if (activeApparatusType === "labspec") {
      showActiveApparatusSpecs();
    } else {
      togglePlacementMode();
    }
  });

  on($("#add-dropper"), "pointerdown", evt => {
    startDockDrag(evt, "dropper", 5);
  });
  on($("#add-dropper"), "click", () => {
    if (!dockDragSession?.hasMoved) togglePipetteTool(true);
  });

  // Pipette Launcher & Dock Flush (v2.12 — floating bar removed; Flush lives in the dock)
  on($("#pipette-tool-toggle"), "click", () => togglePipetteTool());
  on($("#dock-flush-btn"), "click", () => flushPipette());

  // Direct Pick & Drop Action Buttons in Dock
  // v2.14.14 — log the click itself: separates "listener never fired" from "handler exited"
  on($("#dock-pick-btn"), "click", () => { console.info("[lab-pick-btn] clicked"); executeDirectPick(); });
  on($("#dock-drop-btn"), "click", () => { console.info("[lab-drop-btn] clicked"); executeDirectDrop(); });
  // v2.14.7 — Hand Shake: hold the button (or hold S) to shake the selected vessel.
  // v2.14.10 — pointer capture on the Shake button: a small drift off the
  // small button must not kill the hold via pointerleave.
  on($("#shake-btn"), "pointerdown", evt => {
    evt.preventDefault();
    try { $("#shake-btn")?.setPointerCapture(evt.pointerId); } catch {}
    startShaking();
  });
  on($("#shake-btn"), "pointerup", () => stopShaking());
  on($("#shake-btn"), "pointerleave", () => stopShaking());
  on($("#shake-btn"), "pointercancel", () => stopShaking());
  // v2.14.7 — Magnetic Stirrer controls (Heating & Weighing page).
  on($("#stirrer-power-toggle"), "click", () => {
    const stirrer = getPrimaryStirrer();
    if (!stirrer) { showToast("Add a Magnetic Stirrer to the bench first"); return; }
    stirrer.stirrerState.on = !stirrer.stirrerState.on;
    if (stirrer.stirrerState.on) startStirrerHum(stirrer);
    syncStirrerControlRoomUI();
    showToast(stirrer.stirrerState.on
      ? `Magnetic Stirrer ${stirrer.id} stirring at ${stirrer.stirrerState.rpm} RPM`
      : `Magnetic Stirrer ${stirrer.id} stopped`);
  });
  on($("#stirrer-rpm-slider"), "input", evt => {
    const stirrer = getPrimaryStirrer();
    const rpm = Math.min(STIRRER_RPM_MAX, Math.max(STIRRER_RPM_MIN, Number(evt.target.value) || STIRRER_RPM_DEFAULT));
    if (stirrer) stirrer.stirrerState.rpm = rpm;
    const valEl = $("#stirrer-rpm-val");
    if (valEl) valEl.textContent = `${rpm} RPM`;
    syncStirrerControlRoomUI();
  });
  document.querySelectorAll("[data-stirrer-rpm]").forEach(btn => {
    on(btn, "click", () => {
      const stirrer = getPrimaryStirrer();
      const rpm = Math.min(STIRRER_RPM_MAX, Math.max(STIRRER_RPM_MIN, Number(btn.dataset.stirrerRpm) || STIRRER_RPM_DEFAULT));
      if (stirrer) stirrer.stirrerState.rpm = rpm;
      syncStirrerControlRoomUI();
    });
  });

  // v2.16.0 — Lab Freezer controls (Heating & Weighing page).
  const ensureFreezer = () => {
    let fz = getPrimaryFreezer();
    if (!fz) fz = addApparatus("freezer", 200);
    return fz;
  };
  on($("#freezer-power-toggle"), "click", () => {
    const fz = ensureFreezer();
    if (!fz) return;
    if (fz.freezerState.locked) { showToast("🔒 Freezer controls are locked — tap Lock to unlock"); return; }
    fz.freezerState.on = !fz.freezerState.on;
    if (fz.freezerState.on) startFreezerHum(fz); else stopFreezerHum(fz);
    syncFreezer3DVisuals(fz);
    syncFreezerControlRoomUI();
    showToast(fz.freezerState.on
      ? `Lab Freezer ${fz.id} cooling to ${formatBurnerTemp(fz.freezerState.setpointC, burnerTempUnit, 1)} (${freezerZoneLabel(fz.freezerState.setpointC)})`
      : `Lab Freezer ${fz.id} off — warming back to room temperature`);
  });
  on($("#freezer-temp-slider"), "input", evt => {
    const fz = ensureFreezer();
    if (fz) setFreezerSetpoint(fz, Number(evt.target.value));
  });
  document.querySelectorAll("[data-freezer-preset]").forEach(btn => {
    on(btn, "click", () => {
      const fz = ensureFreezer();
      if (fz) setFreezerSetpoint(fz, Number(btn.dataset.freezerPreset), { announce: true });
    });
  });
  on($("#freezer-temp-set-btn"), "click", () => {
    const fz = ensureFreezer();
    const v = Number($("#freezer-temp-input")?.value);
    if (fz && Number.isFinite(v)) setFreezerSetpoint(fz, v, { announce: true });
  });
  on($("#freezer-sound-chip"), "click", toggleLabSound);
  // v2.16.1 — dimmer + real lab-freezer settings.
  const freezerLockedToast = () => showToast("🔒 Freezer controls are locked — tap Lock to unlock");
  on($("#freezer-power-slider"), "input", evt => {
    const fz = ensureFreezer();
    if (!fz) return;
    if (fz.freezerState.locked) { freezerLockedToast(); syncFreezerControlRoomUI(); return; }
    fz.freezerState.powerPct = Math.max(10, Math.min(100, Number(evt.target.value) || 100));
    syncFreezer3DVisuals(fz);
    syncFreezerControlRoomUI();
  });
  on($("#freezer-lid-btn"), "click", () => {
    const fz = ensureFreezer(); if (!fz) return;
    fz.freezerState.lidOpen = !fz.freezerState.lidOpen;
    syncFreezer3DVisuals(fz); syncFreezerControlRoomUI();
    showToast(fz.freezerState.lidOpen
      ? "Freezer lid OPEN — cold escapes, cooling slows and frost builds"
      : "Freezer lid CLOSED — fastest cooling, like a real lab freezer");
  });
  on($("#freezer-defrost-btn"), "click", () => {
    const fz = ensureFreezer(); if (!fz) return;
    if (fz.freezerState.locked) { freezerLockedToast(); return; }
    fz.freezerState.defrostUntilSec = simTimeSec + 20;
    syncFreezer3DVisuals(fz); syncFreezerControlRoomUI();
    showToast("❄→💧 Defrost cycle — cooling pauses, frost melts, chamber warms a little");
  });
  on($("#freezer-eco-btn"), "click", () => {
    const fz = ensureFreezer(); if (!fz) return;
    if (fz.freezerState.locked) { freezerLockedToast(); return; }
    fz.freezerState.eco = !fz.freezerState.eco;
    syncFreezer3DVisuals(fz); syncFreezerControlRoomUI();
    showToast(fz.freezerState.eco ? "Eco ON — compressor capped at 50% power (saves energy, cools slower)" : "Eco OFF — full compressor power");
  });
  on($("#freezer-lock-btn"), "click", () => {
    const fz = ensureFreezer(); if (!fz) return;
    fz.freezerState.locked = !fz.freezerState.locked;
    syncFreezer3DVisuals(fz); syncFreezerControlRoomUI();
    showToast(fz.freezerState.locked ? "🔒 Freezer controls locked" : "🔓 Freezer controls unlocked");
  });
  on($("#freezer-display-btn"), "click", () => {
    const fz = ensureFreezer(); if (!fz) return;
    fz.freezerState.displaySample = !fz.freezerState.displaySample;
    syncFreezer3DVisuals(fz); syncFreezerControlRoomUI();
    showToast(fz.freezerState.displaySample
      ? "Display shows SAMPLE temperature (the vessel inside)"
      : "Display shows chamber AIR temperature");
  });
  on($("#freezer-alarm-btn"), "click", () => {
    const fz = ensureFreezer(); if (!fz) return;
    if (fz.freezerState.locked) { freezerLockedToast(); return; }
    fz.freezerState.alarmEnabled = !fz.freezerState.alarmEnabled;
    if (!fz.freezerState.alarmEnabled) { fz.freezerState.alarmActive = false; fz.freezerState.alarmArmed = false; }
    syncFreezer3DVisuals(fz); syncFreezerControlRoomUI();
    showToast(fz.freezerState.alarmEnabled
      ? `High-temp alarm ON — warns if chamber warms above ${formatBurnerTemp(fz.freezerState.alarmC, burnerTempUnit, 1)}`
      : "High-temp alarm OFF");
  });
  on($("#freezer-alarm-input"), "change", evt => {
    const fz = ensureFreezer(); if (!fz) return;
    const v = Number(evt.target.value);
    if (Number.isFinite(v)) {
      fz.freezerState.alarmC = Math.max(FREEZER_MIN_C, Math.min(30, v));
      fz.freezerState.alarmArmed = fz.freezerState.actualC <= fz.freezerState.alarmC;
      fz.freezerState.alarmActive = false;
    }
    syncFreezerControlRoomUI();
  });

  // v2.15 Liquid select: choosing stock loads the dropper; Pick stays vessel-based.
  const liquidSelect = $("#dropper-liquid-select");
  if (liquidSelect) {
    liquidSelect.value = selectedReagentChemId;
    on(liquidSelect, "change", () => loadDropperFromStock(liquidSelect.value));
  }
  syncPipetteChemistry();
  // v2.17.0 Spatula dock: Solid select + gram dose + Pick/Drop/Return.
  const solidSelect = $("#spatula-solid-select");
  if (solidSelect) {
    solidSelect.value = selectedSolidId;
    on(solidSelect, "change", () => {
      selectedSolidId = SOLID_STOCK[solidSelect.value] ? solidSelect.value : "nacl";
      syncSpatulaPanel();
      const solid = SOLID_STOCK[selectedSolidId];
      showToast(`Solid: ${solid.label} ${solid.formula} — dose ${formatGrams(spatulaDoseG)} = ${(spatulaDoseG / solid.molarMassG).toFixed(4)} mol. Press P to scoop.`);
    });
  }
  on($("#spatula-dose-slider"), "input", evt => setSpatulaDose(Number(evt.target.value)));
  const applySpatulaDoseInput = () => {
    const inputEl = $("#spatula-dose-input");
    const num = parseFloat((inputEl?.value ?? "").trim());
    if (!Number.isFinite(num) || num <= 0) {
      showToast("Enter exact grams between 0.1 and 100 (e.g. 0.5, 5, 25)");
      inputEl?.focus();
      return;
    }
    setSpatulaDose(num, true);
    inputEl?.blur();
  };
  on($("#spatula-dose-apply"), "click", applySpatulaDoseInput);
  on($("#spatula-dose-input"), "keydown", evt => {
    if (evt.key === "Enter") { evt.preventDefault(); applySpatulaDoseInput(); }
  });
  document.querySelectorAll(".solid-dose-pill").forEach(pill => {
    on(pill, "click", () => setSpatulaDose(Number(pill.dataset.dose), true));
  });
  on($("#spatula-pick-btn"), "click", () => executeSpatulaPick());
  on($("#spatula-drop-btn"), "click", () => executeSpatulaDrop());
  on($("#spatula-return-btn"), "click", () => returnSpatulaSolid());
  syncSpatulaPanel();
  // v2.20.0 probe hook (read-only): every tool placed/active/held/mounted/visible + apparatus census.
  window.__labTools = () => {
    const scr = (g, dy = 0.3) => {
      if (!g || !camera || !renderer) return null;
      const v = g.position.clone(); v.y += dy; v.project(camera);
      const el = renderer.domElement; const rect = el.getBoundingClientRect();
      return { x: Math.round(rect.left + (v.x * 0.5 + 0.5) * el.clientWidth), y: Math.round(rect.top + (-v.y * 0.5 + 0.5) * el.clientHeight) };
    };
    const tool = (name, group, active, held, mounted) => ({
      placed: toolPlaced[name], active, held, mountedId: mounted ?? null,
      visible: !!group?.visible,
      pos: group ? group.position.toArray().map(v => +v.toFixed(3)) : null,
      screen: scr(group),
    });
    return {
      tools: {
        dropper: tool("dropper", pipette3DGroup, isPipetteToolActive, isPipetteHeld, pipetteMountedContainerId),
        spatula: tool("spatula", spatula3DGroup, isSpatulaToolActive, isSpatulaHeld, null),
        thermometer: tool("thermometer", thermometer3DGroup, isThermometerToolActive, isThermometerHeld, thermometerMountedContainerId),
        phmeter: tool("phmeter", phMeter3DGroup, isPhMeterToolActive, isPhMeterHeld, phMeterMountedContainerId),
        gassyringe: tool("gassyringe", gasSyringe3DGroup, isGasSyringeToolActive, isGasSyringeHeld, gasSyringeMountedContainerId),
        litmus: tool("litmus", litmus3DGroup, isLitmusToolActive, isLitmusHeld, litmusDippedVesselId), // v2.21.1
      },
      apparatus: [...activeApparatusMap.values()].filter(i => !i.deleted).map(i => ({
        id: i.id, type: i.type, visible: !!i.group?.visible,
        pos: i.group ? i.group.position.toArray().map(v => +v.toFixed(3)) : null,
        screen: scr(i.group, 0.5),
        volumeMl: i.liquid?.volumeMl ?? null, pH: i.liquid?.pH ?? null, tempC: i.liquid?.temperatureC ?? null,
      })),
      selected: selectedApparatusId,
      phHudHidden: document.querySelector("#ph-hud")?.hidden ?? null,
      phValue: document.querySelector("#ph-value-display")?.textContent ?? null,
      thermoHudHidden: document.querySelector("#thermometer-hud")?.hidden ?? null,
      toast: document.querySelector("#toast")?.textContent ?? "",
      savedTools: (() => { try { return JSON.parse(localStorage.getItem("lab_tools_placed_v1") || "null"); } catch { return null; } })(),
    };
  };
  // v2.21.3 probe hook (read-only): exact camera state vs boot.
  window.__labCamera = () => ({
    pos: camera ? camera.position.toArray().map(v => +v.toFixed(4)) : null,
    target: controls ? controls.target.toArray().map(v => +v.toFixed(4)) : null,
    fov: camera ? +camera.fov.toFixed(3) : null,
    boot: bootCameraState
      ? { pos: bootCameraState.pos.toArray().map(v => +v.toFixed(4)), target: bootCameraState.target.toArray().map(v => +v.toFixed(4)), fov: BOOT_CAMERA_FOV }
      : { pos: [BOOT_CAMERA_POS.x, BOOT_CAMERA_POS.y, BOOT_CAMERA_POS.z], target: [BOOT_CAMERA_TARGET.x, BOOT_CAMERA_TARGET.y, BOOT_CAMERA_TARGET.z], fov: BOOT_CAMERA_FOV },
  });
  // v2.17.0 probe hook (read-only): spatula + solid piles + balance mass.
  window.__labSolid = () => ({
    timeScale, docHidden: document.hidden,
    spatulaActive: isSpatulaToolActive, spatulaHeld: isSpatulaHeld,
    selectedSolidId, doseG: spatulaDoseG,
    load: { ...spatulaLoad },
    spatulaVisible: !!spatula3DGroup?.visible,
    spatulaSize: (() => { if (!spatula3DGroup) return null; const b = new THREE.Box3().setFromObject(spatula3DGroup); const v = b.getSize(new THREE.Vector3()); return { x: +v.x.toFixed(3), y: +v.y.toFixed(3), z: +v.z.toFixed(3) }; })(), // v2.19.1 proportion probe
    grainsVisible: !!spatulaGrainMesh?.visible,
    iceVisible: !!spatulaIceGroup?.visible,
    spatulaScreen: (() => {
      if (!spatula3DGroup || !camera || !renderer) return null;
      const v = spatula3DGroup.position.clone(); v.y += 0.3; v.project(camera);
      const el = renderer.domElement; const rect = el.getBoundingClientRect();
      return { x: Math.round(rect.left + (v.x * 0.5 + 0.5) * el.clientWidth), y: Math.round(rect.top + (-v.y * 0.5 + 0.5) * el.clientHeight) };
    })(),
    vessels: [...activeApparatusMap.values()].filter(i => !i.deleted && i.liquid).map(i => ({
      id: i.id, type: i.type, capacityMl: i.preset?.capacityMl ?? null, volumeMl: i.liquid.volumeMl, tempC: i.liquid.temperatureC, frozenFraction: i.liquid.frozenFraction ?? 0,
      pH: i.liquid.pH, chemId: i.liquid.chemId,
      composition: { ...totalLiquidComposition(i) },
      solidPiles: { ...ensureSolidPiles(i) },
      pileVisible: !!i.group?.children.find(c => c.name === "SolidPileGroup"),
      mountedOnScaleId: i.mountedOnScaleId ?? null,
      mouthScreen: (() => {
        if (!i.group || !camera || !renderer) return null;
        const v = i.group.position.clone(); v.y = vesselTopWorldY(i); v.project(camera);
        const el = renderer.domElement; const rect = el.getBoundingClientRect();
        return { x: Math.round(rect.left + (v.x * 0.5 + 0.5) * el.clientWidth), y: Math.round(rect.top + (-v.y * 0.5 + 0.5) * el.clientHeight) };
      })(),
      screen: (() => {
        if (!i.group || !camera || !renderer) return null;
        const v = i.group.position.clone(); v.y += 0.5; v.project(camera);
        const el = renderer.domElement; const rect = el.getBoundingClientRect();
        return { x: Math.round(rect.left + (v.x * 0.5 + 0.5) * el.clientWidth), y: Math.round(rect.top + (-v.y * 0.5 + 0.5) * el.clientHeight) };
      })(),
    })),
    scales: getActiveScales().map(sc => {
      const { tel, mounted } = getActiveScaleTelemetry(sc);
      return { id: sc.id, mountedId: mounted?.id ?? null, panSolid: sc.scaleState?.panSolid ?? null,
        screen: (() => { if (!sc.group || !camera || !renderer) return null; const v = sc.group.position.clone(); v.y += 0.5; v.project(camera); const el = renderer.domElement; const rect = el.getBoundingClientRect(); return { x: Math.round(rect.left + (v.x * 0.5 + 0.5) * el.clientWidth), y: Math.round(rect.top + (-v.y * 0.5 + 0.5) * el.clientHeight) }; })(),
        grossMassG: tel.grossMassG, netMassG: tel.netMassG, tareOffsetG: tel.tareOffsetG };
    }),
    toast: document.querySelector("#toast")?.textContent ?? "",
  });
  // v2.21.0 probe hook (read-only): litmus + funnel residue + dish crystals.
  window.__labSeparation = () => ({
    litmus: { active: isLitmusToolActive, placed: toolPlaced.litmus, visible: !!litmus3DGroup?.visible,
      held: isLitmusHeld, used: litmusStripUsed, dippedId: litmusDippedVesselId,
      hoverId: litmusTargetApparatus?.id ?? null,
      hoverText: document.querySelector("#litmus-hover-line")?.textContent ?? null,
      stripVisible: !!litmusStripMesh?.visible,
      stripColor: litmusStripMesh ? litmusStripMesh.material.color.getHex() : null,
      stripScreen: (() => { if (!litmusStripMesh || !camera || !renderer) return null; const v = new THREE.Vector3(); litmusStripMesh.getWorldPosition(v); v.project(camera); const el = renderer.domElement; const r = el.getBoundingClientRect(); return { x: Math.round(r.left + (v.x*0.5+0.5)*el.clientWidth), y: Math.round(r.top + (-v.y*0.5+0.5)*el.clientHeight) }; })(),
      trayScreen: (() => { if (!litmus3DGroup || !camera || !renderer) return null; const v = litmus3DGroup.position.clone(); v.y += 0.2; v.project(camera); const el = renderer.domElement; const r = el.getBoundingClientRect(); return { x: Math.round(r.left + (v.x*0.5+0.5)*el.clientWidth), y: Math.round(r.top + (-v.y*0.5+0.5)*el.clientHeight) }; })(),
      stripKind: litmusStripKind, result: litmusLastResult,
      resultText: document.querySelector("#litmus-result-line")?.textContent ?? null },
    funnels: [...activeApparatusMap.values()].filter(i => !i.deleted && i.type === "funnel").map(i => ({
      id: i.id, residue: { ...ensureSolidPiles(i) }, residueG: solidPileTotalG(i),
      residueVisible: !!i.group?.children.find(c => c.name === "FilterResidueGroup"),
      seatedOnVesselId: i.seatedOnVesselId ?? null, // v2.22.0
      scale: +(i.group.scale.x || 1).toFixed(3),
      paperWet: (() => { const pp = i.group?.children.find(c => c.name === "FilterPaper"); return pp ? +pp.material.color.r.toFixed(3) : null; })(),
      standVisible: !!i.group?.children.find(c => c.userData.isFunnelStand)?.visible,
      screen: (() => { if (!i.group || !camera || !renderer) return null; const v = i.group.position.clone(); v.y += 1.25 * (i.group.scale.x || 1); v.project(camera); const el = renderer.domElement; const r = el.getBoundingClientRect(); return { x: Math.round(r.left + (v.x*0.5+0.5)*el.clientWidth), y: Math.round(r.top + (-v.y*0.5+0.5)*el.clientHeight) }; })(),
      pos: i.group.position.toArray().map(v => +v.toFixed(3)) })),
    filterSeatText: document.querySelector("#filter-seat-line")?.textContent ?? null,
    filterHoverText: document.querySelector("#filter-hover-line")?.textContent ?? null,
    dragFilterFunnelId: activeDragSession?.filterFunnelId ?? null,
    dragItemId: activeDragSession?.itemId ?? activeDragSession?.id ?? null,
    dishes: [...activeApparatusMap.values()].filter(i => !i.deleted && i.type === "dish").map(i => ({
      id: i.id, volumeMl: i.liquid?.volumeMl ?? null, tempC: i.liquid?.temperatureC ?? null,
      pH: i.liquid?.pH ?? null, composition: { ...totalLiquidComposition(i) },
      crystals: { ...ensureSolidPiles(i) }, crystalsG: solidPileTotalG(i),
      mountedOnBurnerId: i.mountedOnBurnerId ?? null })),
    filtration: filtrationAnim ? { active: true, progress: +(filtrationAnim.t / filtrationAnim.dur).toFixed(3), sourceId: filtrationAnim.source.id, receiverId: filtrationAnim.receiver.id, streamVisible: !!filtrationAnim.streamGroup?.parent } : { active: false },
    filterSource: document.querySelector("#filter-source-select")?.value ?? null,
    filterReceiver: document.querySelector("#filter-receiver-select")?.value ?? null,
    residueText: document.querySelector("#filter-residue-line")?.textContent ?? null,
    dishText: document.querySelector("#dish-status-line")?.textContent ?? null,
    toast: document.querySelector("#toast")?.textContent ?? "",
  });
  on($("#ph-exit-btn"), "click", () => togglePhMeterTool(false));
  initPhExplorer(); // v2.15.5 — 118-element pH explorer (control display)

  // Dose Presets Pills (1 mL .. 1000 mL, 5 L, All)
  document.querySelectorAll(".dose-pill").forEach(pill => {
    on(pill, "click", () => {
      setTransferDose(pill.dataset.dose, true);
    });
  });

  // Gas Syringe Dose Pills (0.001 .. 0.010 mol, All) + Dock Draw / Inject / Vent
  document.querySelectorAll(".syringe-dose-pill").forEach(pill => {
    on(pill, "click", () => {
      setSyringeDose(pill.dataset.dose, true);
    });
  });
  on($("#dock-draw-btn"), "click", executeDirectDraw);
  on($("#dock-inject-btn"), "click", executeDirectInject);
  on($("#dock-vent-btn"), "click", () => ventGasSyringe());

  // Exact mL input applier for the Dock (#custom-dose-input)
  const applyExactDoseFromInput = inputEl => {
    if (!inputEl) return;
    const raw = (inputEl.value ?? "").trim();
    const num = parseFloat(raw);
    if (!Number.isFinite(num) || num <= 0) {
      showToast("Enter an exact positive volume in mL (e.g. 1, 250, 400, 600, 1000)");
      inputEl.focus();
      return;
    }
    setTransferDose(num, true);
    // v2.14.11 — release focus so the Enter path does not trap Delete/
    // Backspace/Space in the keydown handler's isInputActive guard.
    inputEl.blur();
  };

  on($("#custom-dose-apply"), "click", () => applyExactDoseFromInput($("#custom-dose-input")));
  on($("#custom-dose-input"), "keydown", evt => {
    if (evt.key === "Enter") {
      evt.preventDefault();
      applyExactDoseFromInput($("#custom-dose-input"));
    }
  });

  // Direct Spatial Keyboard Controls:
  // - [R] key: Smooth in-place turntable rotation of selected apparatus (Shift+R for reverse)
  // - [Space] / [P]: Quick Pick liquid from target/selected container
  // - [Shift+Space] / [D]: Quick Drop liquid into target/selected container
  // - [Delete] / [Backspace]: Kick selected apparatus to Recycle Bin
  on(window, "keydown", evt => {
    const activeEl = document.activeElement;
    const isInputActive = ["INPUT", "SELECT", "TEXTAREA"].includes(activeEl?.tagName);

    // 'R' / 'r' hotkey: Rotate selected apparatus in-place.
    // Handled before the input-focus guard so R still works right after using a
    // dock select (capacity / gas species). Text fields keep typing R normally.
    if (evt.key === "r" || evt.key === "R" || evt.code === "KeyR") {
      if (activeEl && (activeEl.tagName === "INPUT" || activeEl.tagName === "TEXTAREA")) return;
      evt.preventDefault();
      if (!isRKeyDown && !selectedApparatusId && !isPipetteToolActive && !isThermometerToolActive && !isPhMeterToolActive && !isSpatulaToolActive) {
        // Re-select the vessel you last touched (v2.6.2): clicking empty bench
        // space deselects, so plain R taps used to do nothing but toast.
        const reselectId = (lastRotatedTargetId && activeApparatusMap.has(lastRotatedTargetId))
          ? lastRotatedTargetId
          : (lastSelectedApparatusId && activeApparatusMap.has(lastSelectedApparatusId) ? lastSelectedApparatusId : null);
        if (reselectId) {
          selectApparatus(reselectId, { focus: false, render: false });
        } else {
          showToast("Select an apparatus first, then hold R to rotate");
        }
      }
      isRKeyDown = true;
      isShiftKeyDown = evt.shiftKey;
      // Fresh R press also queues a small immediate 15° turn step (v2.5):
      // the hold is frame-sampled, so rapid taps can fall between frames,
      // and a 3 s hold ≈ a full turn ends where it started — both made
      // rotation look dead in live tests. One tap = one visible 15° step.
      if (!evt.repeat) {
        // v2.15.6 — tap step works for every equipment/tool, Shift+R reverses.
        const step = (evt.shiftKey ? -1 : 1) * Math.PI / 12;
        const toolId = isPhMeterToolActive ? "phmeter"
          : (isSpatulaToolActive ? "spatula" : (isPipetteToolActive ? "dropper" : (isThermometerToolActive ? "thermometer" : null))); // v2.17.0
        const targetId = (selectedApparatusId && activeApparatusMap.has(selectedApparatusId))
          ? selectedApparatusId
          : (toolId || lastRotatedTargetId || lastSelectedApparatusId);
        if (targetId && (activeApparatusMap.has(targetId) || targetId === "phmeter" || targetId === "dropper" || targetId === "thermometer" || targetId === "spatula")) {
          rotateTurnTargetId = targetId;
          rotateTurnQueue += step;
          const item = activeApparatusMap.get(targetId);
          if (item) toastRotationTurn(item, step);
          else showToast(`${targetId === "phmeter" ? "pH Meter" : targetId === "dropper" ? "Dropper" : targetId === "spatula" ? "Spatula" : "Thermometer"} rotated ${step > 0 ? "+" : ""}${Math.round(step * 180 / Math.PI)}°`);
        }
      }
      return;
    }

    // v2.14.7 — 'S' / 's' hotkey: hold to hand-shake the selected vessel.
    if (evt.key === "s" || evt.key === "S" || evt.code === "KeyS") {
      if (activeEl && (activeEl.tagName === "INPUT" || activeEl.tagName === "TEXTAREA")) return;
      evt.preventDefault();
      if (!evt.repeat) {
        // v2.14.10 — reselect fallback, mirroring the R key: a dropper flow
        // leaves no vessel (or a tool) selected, so plain S taps used to
        // do nothing but toast.
        const selItem = selectedApparatusId ? activeApparatusMap.get(selectedApparatusId) : null;
        if ((!selectedApparatusId || !selItem?.liquid) && lastSelectedApparatusId && activeApparatusMap.has(lastSelectedApparatusId)) {
          selectApparatus(lastSelectedApparatusId, { focus: false, render: false });
        }
        startShaking();
      }
      return;
    }

    if (isInputActive) return;

    // Time Machine (v2.6): [ steps lab time down, ] steps it up.
    if (evt.key === "[") { stepTimeScale(-1); return; }
    if (evt.key === "]") { stepTimeScale(1); return; }

    if (evt.key === "Shift") {
      isShiftKeyDown = true;
      return;
    }

    // 'Space' hotkey: Quick Pick / Drop (do not hijack focused buttons/links)
    const isButtonFocused = !!(activeEl && (activeEl.tagName === "BUTTON" || activeEl.tagName === "A" || activeEl.getAttribute?.("role") === "button")); // v2.15.11 focused card = button, no double-fire
    if (evt.code === "Space" && !isPlacementActive && !isButtonFocused) {
      evt.preventDefault();
      if (!evt.repeat) { // v2.15.11 holding Space must not machine-gun
        // v2.17.0 — Space follows the tool in hand.
        if (isSpatulaHeld || (isSpatulaToolActive && !isLitmusHeld)) { if (evt.shiftKey) executeSpatulaDrop(); else executeSpatulaPick(); } // v2.21.2 held tool owns keys
        else if (isLitmusToolActive) { if (evt.shiftKey) dipLitmusStrip(); else pickLitmusStrip(); }
        else if (isSpatulaToolActive) { if (evt.shiftKey) executeSpatulaDrop(); else executeSpatulaPick(); }
        else if (evt.shiftKey) executeDirectDrop();
        else executeDirectPick();
      }
      return;
    }

    // 1. Backspace: RETURN TO STORAGE DOCK / SHELF (Wapis lab se hat kar apni jagah par wapis chala jaye)
    if (evt.key === "Backspace" || evt.code === "Backspace") {
      if (isSpatulaToolActive || selectedApparatusId === "spatula") { // v2.17.0
        evt.preventDefault();
        toggleSpatulaTool(false);
        removeToolFromLab("spatula"); // v2.20.0 explicit removal
        returnSpatulaSolid();
        if (selectedApparatusId === "spatula") selectApparatus(null);
        showToast("Spatula returned to dock storage");
        return;
      }
      if (isLitmusToolActive || selectedApparatusId === "litmus") { // v2.21.0
        evt.preventDefault();
        toggleLitmusTool(false);
        removeToolFromLab("litmus");
        if (selectedApparatusId === "litmus") selectApparatus(null);
        showToast("Litmus Paper returned to dock storage");
        return;
      }
      if (isPhMeterToolActive || selectedApparatusId === "phmeter") {
        evt.preventDefault();
        togglePhMeterTool(false);
        phMeterMountedContainerId = null; removeToolFromLab("phmeter"); // v2.20.0
        if (selectedApparatusId === "phmeter") selectApparatus(null);
        showToast("pH Meter returned to dock storage");
        return;
      }
      if (isThermometerToolActive || selectedApparatusId === "thermometer") {
        evt.preventDefault();
        toggleThermometerTool(false);
        isThermometerHeld = false;
        thermometerMountedContainerId = null;
        if (selectedApparatusId === "thermometer") {
          selectApparatus(null);
        }
        removeToolFromLab("thermometer"); // v2.20.0 explicit removal
        showToast("Thermometer returned to dock storage");
        return;
      }
      if (isPipetteToolActive || selectedApparatusId === "dropper") {
        evt.preventDefault();
        togglePipetteTool(false);
        flushPipette();
        isPipetteHeld = false;
        pipetteMountedContainerId = null;
        if (selectedApparatusId === "dropper") {
          selectApparatus(null);
        }
        removeToolFromLab("dropper"); // v2.20.0 explicit removal
        showToast("Dropper returned to dock storage");
        return;
      }
      if (selectedApparatusId) {
        evt.preventDefault();
        returnApparatusToStorage(selectedApparatusId);
        return;
      }
    }

    // 2. Delete: PERMANENTLY REMOVE / SEND TO RECYCLE BIN (Khatam / Delete ho jaye)
    if (evt.key === "Delete" || evt.code === "Delete") {
      // v2.14.11 — Delete on a selected TOOL falls back to the last selected
      // vessel: one stem-click must not turn Delete into "remove the
      // dropper and flush its contents". (lastSelectedApparatusId is only
      // ever a vessel id, and .has() guards a stale one.)
      let deleteTargetId = selectedApparatusId;
      // v2.14.12 — fallback also covers the null case: a card click leaves
      // no vessel scene-selected, so a null selection must resolve through
      // lastSelectedApparatusId (refreshed by setApparatusType) instead of
      // falling through to the tool blocks below.
      if (!deleteTargetId || deleteTargetId === "dropper" || deleteTargetId === "thermometer" || deleteTargetId === "gassyringe" || deleteTargetId === "phmeter" || deleteTargetId === "spatula" || deleteTargetId === "litmus") {
        deleteTargetId = lastSelectedApparatusId && activeApparatusMap.has(lastSelectedApparatusId) ? lastSelectedApparatusId : null;
      }
      if (deleteTargetId && deleteTargetId !== "dropper" && deleteTargetId !== "thermometer" && deleteTargetId !== "gassyringe") {
        evt.preventDefault();
        const idToRemove = deleteTargetId;
        const itemToRemove = activeApparatusMap.get(idToRemove);
        if (itemToRemove) itemToRemove.recycleReason = "deleted"; // v2.11.1 — bin label tells the truth
        removeToRecycleBin(idToRemove);
        showToast("Apparatus sent to Recycle Bin");
        return;
      }
      // v2.14.12 — no vessel to delete: say so and stop. Delete must never
      // reach the tool blocks below when nothing is selected.
      showToast("Select an equipment in the 3D scene first, then press Delete");
      return;
      if (isThermometerToolActive || selectedApparatusId === "thermometer") {
        evt.preventDefault();
        toggleThermometerTool(false);
        isThermometerHeld = false;
        thermometerMountedContainerId = null;
        if (selectedApparatusId === "thermometer") {
          selectApparatus(null);
        }
        showToast("Thermometer removed from lab");
        return;
      }
      if (isPipetteToolActive || selectedApparatusId === "dropper") {
        evt.preventDefault();
        togglePipetteTool(false);
        flushPipette();
        isPipetteHeld = false;
        pipetteMountedContainerId = null;
        if (selectedApparatusId === "dropper") {
          selectApparatus(null);
        }
        showToast("Dropper removed from lab");
        return;
      }
    }

    // v2.14.22 — 'P' = dropper PICK, 'D' = dropper DROP (Abuzer directed):
    // the exact same functions as Space / Shift+Space. This replaces P's
    // old dropper-tool toggle — executeDirectPick auto-activates the
    // dropper, so one press still puts it in hand and picks; tool-off
    // stays on Escape / Backspace / the dock card. After the input guard
    // above, so typing p/d in dock fields never triggers pick/drop.
    // Repeat-guarded: holding the key must not machine-gun picks.
    if ((evt.key === "p" || evt.key === "P" || evt.code === "KeyP") && !isPlacementActive && !evt.ctrlKey && !evt.metaKey && !evt.altKey) {
      evt.preventDefault();
      // v2.17.0 — P follows the tool in hand: spatula scoops solid.
      if (!evt.repeat) { if (isSpatulaHeld || (isSpatulaToolActive && !isLitmusHeld)) executeSpatulaPick(); else if (isLitmusToolActive) pickLitmusStrip(); else executeDirectPick(); } // v2.21.2
      return;
    }
    if ((evt.key === "d" || evt.key === "D" || evt.code === "KeyD") && !isPlacementActive && !evt.ctrlKey && !evt.metaKey && !evt.altKey) {
      evt.preventDefault();
      if (!evt.repeat) { if (isSpatulaHeld || (isSpatulaToolActive && !isLitmusHeld)) executeSpatulaDrop(); else if (isLitmusToolActive) dipLitmusStrip(); else executeDirectDrop(); } // v2.21.2
      return;
    }

    // Key 'T' hotkey toggles Thermometer Tool!
    if (evt.key === "t" || evt.key === "T") {
      evt.preventDefault();
      toggleThermometerTool();
      return;
    }

    if (evt.key === "Escape") {
      if (isPipetteToolActive) {
        evt.preventDefault();
        togglePipetteTool(false);
      }
      if (isThermometerToolActive) {
        evt.preventDefault();
        toggleThermometerTool(false);
      }
      if (isPhMeterToolActive) {
        evt.preventDefault();
        togglePhMeterTool(false);
      }
      if (isSpatulaToolActive) { // v2.17.0
        evt.preventDefault();
        toggleSpatulaTool(false);
      }
      if (isGasSyringeToolActive) { // v2.20.0 Escape parks resting, stays visible
        evt.preventDefault();
        toggleGasSyringeTool(false);
      }
      if (isLitmusToolActive) { // v2.21.1 Escape parks strip resting, stays visible
        evt.preventDefault();
        toggleLitmusTool(false);
      }
      if (isPlacementActive) {
        evt.preventDefault();
        togglePlacementMode(false);
      }
      const drawer = $("#recycle-drawer");
      if (drawer && !drawer.hidden) {
        toggleRecycleDrawer(false);
      }
      const details = $("#capacity-details");
      if (details && !details.hidden) {
        details.hidden = true;
        $("#capacity-info")?.setAttribute("aria-expanded", "false");
      }
      if (selectedApparatusId) {
        selectApparatus(null);
      }
    }

    if (evt.key === "+" || evt.key === "=") {
      evt.preventDefault();
      if (activeApparatusType === "phmeter") {
        showToast("pH Meter is a tool — click a vessel to dip the probe");
        return;
      }
      const targetType = (activeApparatusType === "flask" || activeApparatusType === "roundflask" || activeApparatusType === "gaschamber" || activeApparatusType === "testtube" || activeApparatusType === "burner")
        ? activeApparatusType
        : "beaker";
      addApparatus(targetType, getActiveCapacityForType(targetType));
    }
  });

  on(window, "keyup", evt => {
    if (evt.key === "r" || evt.key === "R" || evt.code === "KeyR") {
      isRKeyDown = false;
    }
    if (evt.key === "s" || evt.key === "S" || evt.code === "KeyS") {
      stopShaking();
    }
    if (evt.key === "Shift") {
      isShiftKeyDown = false;
    }
  });

  on(window, "blur", () => {
    isRKeyDown = false;
    isShiftKeyDown = false;
    isMouseRotatingId = null;
    stopShaking();
  });

  on($("#capacity-select"), "change", evt => {
    const preset = getPreset(activeApparatusType, evt.target.value);
    updateDetailsCard(preset, !$("#capacity-details")?.hidden);
    if (isPlacementActive && placementReticle) {
      const rEff = getApparatusWorldRadius(preset);
      placementReticle.scale.set(rEff, 1, rEff);
    }
  });

  on($("#capacity-info"), "click", () => {
    showActiveApparatusSpecs();
  });

  // Recycle Bin actions
  on($("#recycle-list"), "click", evt => {
    const btn = evt.target.closest("button[data-action]");
    const article = evt.target.closest(".recycle-item");
    if (!btn || !article) return;

    const id = article.dataset.id;
    const action = btn.dataset.action;

    if (action === "restore") restoreFromRecycleBin(id);
    if (action === "delete") permanentlyDelete(id);
  });

  // Control Dock Collapse & Reopen
  const panel = $("#control-panel");
  const reopenBtn = $("#panel-reopen");

  on($("#panel-collapse"), "click", () => {
    panel?.classList.add("is-hidden");
    if (reopenBtn) reopenBtn.hidden = false;
  });

  // v2.21.3 — Reset view: one click restores the exact boot camera
  // (was autoFrameScene, which never matched boot and fought damping).
  on($("#reset-view-btn"), "click", () => resetCameraToBoot());

  // v2.11 — Lab sound mute (mandatory with the louder shatter): persists in
  // localStorage "lab_sound_on" ("0" = muted). Gates both sound functions.
  syncLabSoundUI();
  on($("#lab-sound-toggle"), "click", toggleLabSound);
  // v2.15.4 — stirrer panel sound chip (same toggle) + first-gesture
  // audio unlock for stirrers restored ON from saved state.
  on($("#stirrer-sound-chip"), "click", toggleLabSound);
  armStirrerAudioUnlock();

  on(reopenBtn, "click", () => {
    panel?.classList.remove("is-hidden");
    if (reopenBtn) reopenBtn.hidden = true;
  });

  // In-Lab Floating Recycle Hub Trigger
  const toggleRecycleDrawer = open => {
    const drawer = $("#recycle-drawer");
    if (drawer) drawer.hidden = !open;
    $("#recycle-trigger")?.setAttribute("aria-expanded", String(open));
    // v2.9 — the Time Machine now lives bottom-left beside the Recycle Bin,
    // and its expanded dial would cover this drawer (TM z-40 > drawer z-22).
    // Collapse it while the drawer is open; the small chip stays usable.
    if (open && timeMachineEl && !timeMachineEl.classList.contains("is-collapsed")) {
      timeMachineEl.classList.add("is-collapsed");
      if (timeMachineChipEl) timeMachineChipEl.hidden = false;
      try { localStorage.setItem("lab_tm_open", "0"); } catch {}
    }
  };

  on($("#recycle-trigger"), "click", () => {
    const drawer = $("#recycle-drawer");
    toggleRecycleDrawer(drawer ? drawer.hidden : true);
  });

  on($("#recycle-close"), "click", () => toggleRecycleDrawer(false));
  on($("#empty-bin"), "click", emptyRecycleBin);

  // Scene pointer interactions
  const sceneElem = $("#scene");
  on(sceneElem, "contextmenu", evt => {
    evt.preventDefault();
  });
  on(sceneElem, "pointerdown", onPointerDown, true);
  on(sceneElem, "pointermove", onPointerMove);
  on(sceneElem, "wheel", cancelCameraAnimation, { passive: true });
  on(sceneElem, "dblclick", evt => {
    const hit = findApparatusUnderPointer(evt);
    if (hit) {
      selectApparatus(hit.record.id, { focus: true });
    }
  });
  on(sceneElem, "pointerleave", () => {
    if (!activeDragSession) sceneElem.classList.remove("is-hovered");
    if (isPlacementActive && placementReticle) placementReticle.visible = false;
    // v2.20.0 — never hide a tool when the pointer leaves; it stays
    // exactly where it is (in hand, resting, or dipped).
    if (thermometerGroundReticle) thermometerGroundReticle.visible = false;
  });

  // Global window listeners for dock drag and bench drop
  on(window, "pointermove", handleDockDragMove);
  on(window, "pointerup", handleDockDragEnd);
  on(window, "pointercancel", handleDockDragEnd);
  on(window, "pointerup", evt => { onPointerUp(evt); savePlacedTools(); saveBenchApparatus(); }); // v2.20.0/1 persist bench
  on(window, "keyup", () => saveBenchApparatus()); // v2.20.1 P/D/Delete contents
  setInterval(saveBenchApparatus, 3000); // v2.20.1 contents/temp drift
  on(window, "pointercancel", onPointerUp);
  on(window, "blur", () => {
    onPointerUp();
    handleDockDragEnd();
  });
}

// --- THREE.JS INITIALIZATION & SCENE SETUP ---
function initRenderer(container) {
  renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: false,
    powerPreference: "high-performance",
    precision: "highp"
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, MAX_DEVICE_PIXEL_RATIO));
  renderer.setSize(container.clientWidth, container.clientHeight, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.02;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.domElement.setAttribute(
    "aria-label",
    "3D chemistry apparatus stage. Drag glassware to move, or drag bench background to orbit."
  );
  container.prepend(renderer.domElement);
}

function createStudioSkyDome(horizonHex = "#124a66", midHex = "#0a1f30", zenithHex = "#04060c") {
  const geo = new THREE.SphereGeometry(180, 48, 32);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uHorizonColor: { value: new THREE.Color(horizonHex) },
      uMidColor: { value: new THREE.Color(midHex) },
      uZenithColor: { value: new THREE.Color(zenithHex) }
    },
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uHorizonColor;
      uniform vec3 uMidColor;
      uniform vec3 uZenithColor;
      varying vec3 vWorldPos;
      void main() {
        float h = clamp(normalize(vWorldPos).y, 0.0, 1.0);
        float curve = pow(h, 0.58);
        // Three-stop gradient: teal horizon -> deep indigo mid -> near-black zenith.
        // NOTE: no warm glow is added here — in linear space even a small amber
        // addition overpowers the teal and the horizon renders dusty-rose
        // (verified in node: amber x0.18 turns #0f3a52 into sRGB 0.33,0.27,0.32).
        vec3 col = mix(uHorizonColor, uMidColor, smoothstep(0.0, 0.38, curve));
        col = mix(col, uZenithColor, smoothstep(0.32, 0.78, curve));
        // Subtle 4K filmic dither to prevent 8-bit gradient banding
        float dither = (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0;
        gl_FragColor = vec4(col + dither, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
  const dome = new THREE.Mesh(geo, mat);
  dome.name = "Studio4KSkyDome";
  return dome;
}

function initScene() {
  const horizonHex = "#124a66";
  scene = new THREE.Scene();
  scene.background = new THREE.Color(horizonHex);
  // Zero scene fog so 3D Burner OLED & Vessel badges have 0% blurriness from any distance
  scene.fog = null;

  scene.add(createStudioSkyDome(horizonHex, "#0a1f30", "#04060c"));

  const hemi = new THREE.HemisphereLight(0xdbeafe, 0x0a0e16, 1.32);
  scene.add(hemi);

  const keyLight = new THREE.DirectionalLight(0xf1f5f9, 2.2);
  keyLight.position.set(-5, 11, 7);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.camera.left = -20; // v2.11 — was ±14; shadows ended mid-bench
  keyLight.shadow.camera.right = 20;
  keyLight.shadow.camera.top = 20;
  keyLight.shadow.camera.bottom = -20;
  keyLight.shadow.bias = -0.0001;
  keyLight.shadow.radius = 2.0;
  scene.add(keyLight);

  // Optical Borosilicate Rim Light (Right-Back, calibrated for glassware highlights without redundant per-pixel lights)
  const rimLight = new THREE.DirectionalLight(0x7dd3fc, 1.55);
  rimLight.position.set(8, 6, -7);
  scene.add(rimLight);

  // Pure opaque matte cast-iron bench with embedded shader anti-aliased grid (ZERO separate transparent plane sorting conflicts!)
  const benchGeo = new THREE.PlaneGeometry(240, 240);
  const benchMat = new THREE.MeshStandardMaterial({
    color: 0x1c2330,
    roughness: 0.88,
    metalness: 0.14,
    envMapIntensity: 0.08
  });
  benchMat.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vBenchWorldPos;")
      .replace("#include <worldpos_vertex>", "#include <worldpos_vertex>\nvBenchWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>
varying vec3 vBenchWorldPos;
float benchGridMask(vec2 coord, float scale, float widthPx) {
  vec2 p = coord / scale;
  vec2 g = abs(fract(p - 0.5) - 0.5) / max(fwidth(p), vec2(0.0001));
  float line = min(g.x, g.y);
  return 1.0 - min(line / widthPx, 1.0);
}`)
      .replace("#include <color_fragment>", `#include <color_fragment>
float bDist = length(vBenchWorldPos.xz);
float bFade = 1.0 - smoothstep(8.0, 26.0, bDist);
float gMinor = benchGridMask(vBenchWorldPos.xz, 1.0, 1.05) * 0.16 * bFade;
float gMajor = benchGridMask(vBenchWorldPos.xz, 5.0, 1.25) * 0.32 * bFade;
vec3 gCol = mix(vec3(0.20, 0.38, 0.46), vec3(0.30, 0.55, 0.62), step(gMinor, gMajor));
diffuseColor.rgb = mix(diffuseColor.rgb, gCol, max(gMinor, gMajor));
// v2.11 — a distance fade from r=26 to r=115, so the 240×240 plane has no
// hard straight edge at ±120 when zoomed out. The grid already faded by
// r=26; the base colour never did, which left the visible seam.
// v2.14.4 — fade target is the bench base colour 0x1c2330 (linear
// vec3(0.0116, 0.0168, 0.0296)), so the whole ground reads as the bench
// instead of dissolving to near-black. (v2.11.1 had darkened it to
// vec3(0.002, 0.022, 0.036) to match the unlit dome; that is what made
// the ground dissolve.) Tradeoff: the plane edge at ±120 may show at max
// zoom-out — verify live.
float bEdge = smoothstep(26.0, 115.0, bDist);
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.0116, 0.0168, 0.0296), bEdge);`);
  };
  const benchMesh = new THREE.Mesh(benchGeo, benchMat);
  benchMesh.rotation.x = -Math.PI / 2;
  benchMesh.position.y = 0.0;
  benchMesh.renderOrder = -2;
  benchMesh.receiveShadow = true;
  scene.add(benchMesh);

  try {
    const pmremGen = new THREE.PMREMGenerator(renderer);
    const room = new RoomEnvironment();
    const envTexture = pmremGen.fromScene(room, 0.04).texture;
    scene.environment = envTexture;
    room.dispose?.();
    pmremGen.dispose();
  } catch (err) {
    console.warn("PMREM environment map could not be initialized:", err);
  }

  initPlacementReticle();
  initPipette3DModel();
  initSpatula3DModel(); // v2.17.0
  initLitmus3DModel(); // v2.21.0
  initThermometer3DModel();
  initPhMeter3DModel();
  initGasSyringe3DModel();
}

function initCameraAndControls(container) {
  camera = new THREE.PerspectiveCamera(
    38,
    container.clientWidth / Math.max(1, container.clientHeight),
    0.025, // High depth-buffer precision across foreground and horizon
    400 // v2.11 — was 260; the sky dome (r=180) clipped at max zoom-out (120)
  );
  camera.position.set(BOOT_CAMERA_POS.x, BOOT_CAMERA_POS.y, BOOT_CAMERA_POS.z); // v2.21.3

  controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.045; // v2.15.6 — longer silky glide, no jumpy stops
  controls.zoomSpeed = 0.9;       // smooth controlled zoom
  controls.rotateSpeed = 0.75;    // buttery turntable orbit
  controls.panSpeed = 0.8;        // smooth panning
  controls.enablePan = true;
  controls.screenSpacePanning = false;
  controls.enableRotate = true;
  controls.enableZoom = true;
  controls.zoomToCursor = true;   // Cursor-aimed zoom
  controls.minDistance = 0.60;    // Prevent clipping inside glassware/burners where zoomToCursor stalls
  controls.maxDistance = 120;
  controls.minPolarAngle = 0.06;
  controls.maxPolarAngle = Math.PI * 0.445;
  controls.target.set(BOOT_CAMERA_TARGET.x, BOOT_CAMERA_TARGET.y, BOOT_CAMERA_TARGET.z); // v2.21.3
  controls.update();

  // Immediately yield any automatic focus/auto-frame animation when the user zooms or orbits
  controls.addEventListener("start", cancelCameraAnimation);
}

function handleResize() {
  const container = $("#scene");
  if (!renderer || !camera || !container) return;

  cachedCanvasRect = null;
  cachedCanvasRectAtMs = 0;
  const w = Math.max(1, container.clientWidth);
  const h = Math.max(1, container.clientHeight);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, MAX_DEVICE_PIXEL_RATIO));
  renderer.setSize(w, h, false);
}

// ── TIME MACHINE (v2.6) ──────────────────────────────────────────────
// One lab clock for the whole simulation. The render loop's real frame dt
// is multiplied by timeScale before it reaches any chemistry — heating,
// cooling, freezing, boiling-off, venting, gas reactions, the thermometer
// probe and the gas particles all run on lab time. Camera, rotation,
// toasts and the 5 Hz dock sync stay on real time, so the controls never
// feel laggy. 0 = paused, 1 = real time, 50 = fifty lab seconds per real
// second (a ~5-minute boil finishes in ~6 seconds).
const TIME_SCALE_PRESETS = [0, 0.25, 0.5, 1, 2, 5, 10, 20, 50];
const TIME_SCALE_LABELS = ["⏸", "¼×", "½×", "1×", "2×", "5×", "10×", "20×", "50×"];
const TIME_SCALE_ANGLES = TIME_SCALE_PRESETS.map((_, i) => -135 + (i * 270) / (TIME_SCALE_PRESETS.length - 1));
let timeScale = 1;
let restoredExtremeTimeScale = null; // v2.15.11
let simTimeSec = 0;
let timeMachineEl = null;
let timeMachineNeedleEl = null;
let timeMachineSpeedEl = null;
let timeMachineClockEl = null;
let timeMachineRateEl = null;
let timeMachineChipEl = null;
let timeMachineStartBtnEl = null;
let timeScaleBeforePause = 1;
let lastTimeMachineClockStr = "";

function formatTimeScaleLabel(v) {
  if (v === 0) return "⏸";
  if (v === 0.25) return "¼×";
  if (v === 0.5) return "½×";
  return `${v}×`;
}
function formatLabClock(sec) {
  const s = Math.max(0, Math.floor(sec));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), ss = s % 60;
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${String(ss).padStart(2, "0")}` : `${String(m).padStart(2, "0")}:${String(ss).padStart(2, "0")}`;
}
function timeScaleIndexOf(v) {
  const i = TIME_SCALE_PRESETS.indexOf(v);
  return i < 0 ? TIME_SCALE_PRESETS.indexOf(1) : i;
}
function syncTimeMachineUI() {
  const idx = timeScaleIndexOf(timeScale);
  if (timeMachineNeedleEl) timeMachineNeedleEl.style.transform = `rotate(${TIME_SCALE_ANGLES[idx]}deg)`;
  if (timeMachineSpeedEl) timeMachineSpeedEl.textContent = formatTimeScaleLabel(timeScale);
  if (timeMachineRateEl) timeMachineRateEl.textContent = timeScale === 0 ? "Lab time is paused" : `1 real sec = ${timeScale} lab sec`;
  const chipSpeed = document.getElementById("tm-chip-speed");
  if (chipSpeed) chipSpeed.textContent = formatTimeScaleLabel(timeScale);
  // Start/Stop button follows the running state (v2.6.1): while the lab runs
  // it offers STOP, while paused it offers START.
  if (timeMachineStartBtnEl) {
    const running = timeScale !== 0;
    timeMachineStartBtnEl.textContent = running ? "⏸ STOP" : "▶ START";
    timeMachineStartBtnEl.classList.toggle("is-stopped", !running);
    timeMachineStartBtnEl.title = running ? "Stop time — freeze the whole lab" : "Start time — resume at the previous speed";
  }
  document.querySelectorAll("#tm-presets .tm-preset").forEach(btn => {
    btn.classList.toggle("is-active", Number(btn.dataset.scale) === timeScale);
  });
  // Colour the widget by zone: paused grey, slow blue, real green, fast amber, warp red.
  if (timeMachineEl) {
    timeMachineEl.dataset.zone = timeScale === 0 ? "paused" : timeScale < 1 ? "slow" : timeScale === 1 ? "real" : timeScale <= 5 ? "fast" : "warp";
  }
}
function syncTimeMachineClock() {
  const str = formatLabClock(simTimeSec);
  if (str === lastTimeMachineClockStr) return;
  lastTimeMachineClockStr = str;
  if (timeMachineClockEl) timeMachineClockEl.textContent = `Lab ${str}`;
  const chipClock = document.getElementById("tm-chip-clock");
  if (chipClock) chipClock.textContent = str;
}
function setTimeScale(next, { announce = true } = {}) {
  const v = TIME_SCALE_PRESETS.includes(next) ? next : 1;
  if (v === timeScale) { syncTimeMachineUI(); return; }
  // Remember the running speed so START resumes where STOP left off (v2.6.1).
  if (v === 0) timeScaleBeforePause = timeScale;
  timeScale = v;
  try { localStorage.setItem("lab_time_scale", String(v)); } catch {}
  syncTimeMachineUI();
  if (announce) {
    showToast(v === 0
      ? "⏱ Time Machine: STOPPED — the lab is frozen. Press ▶ START to resume."
      : v === 1
        ? "⏱ Time Machine: 1× real time."
        : `⏱ Time Machine: ${formatTimeScaleLabel(v)} — heating, reactions and freezing now run ${v}× faster. 1 real second = ${v} lab seconds.`);
  }
}
function toggleTimeMachineRunning() {
  // STOP freezes the whole lab; START resumes at the speed it had before stopping.
  setTimeScale(timeScale === 0 ? (timeScaleBeforePause > 0 ? timeScaleBeforePause : 1) : 0);
}
function resetTimeMachineClock() {
  // A fresh experiment starts at Lab 00:00 — only the clock resets, nothing else.
  simTimeSec = 0;
  lastTimeMachineClockStr = "";
  syncTimeMachineClock();
  showToast("⏱ Lab clock reset to 00:00 — a fresh experiment starts now.");
}
function stepTimeScale(dir) {
  const i = timeScaleIndexOf(timeScale);
  const next = TIME_SCALE_PRESETS[Math.max(0, Math.min(TIME_SCALE_PRESETS.length - 1, i + dir))];
  setTimeScale(next);
}
function initTimeMachineUI() {
  if (timeMachineEl || typeof document === "undefined") return;
  // Restore the saved speed (the lab remembers how fast you like time).
  try {
    const saved = parseFloat(localStorage.getItem("lab_time_scale") || "");
    // v2.15.11 — never silently restore a frozen (0x) or racing (10-50x)
    // lab; gentle speeds restore, extremes reset to 1x with a toast below.
    if (TIME_SCALE_PRESETS.includes(saved) && saved >= 0.25 && saved <= 5) timeScale = saved;
    else if (TIME_SCALE_PRESETS.includes(saved)) restoredExtremeTimeScale = saved;
  } catch {}
  const el = document.createElement("div");
  el.id = "time-machine";
  el.className = "time-machine";
  el.innerHTML = `
    <div class="tm-head">
      <span class="tm-eyebrow">⏱ TIME MACHINE</span>
      <button type="button" class="tm-collapse" id="tm-collapse" title="Minimise the Time Machine">–</button>
    </div>
    <div class="tm-body" id="tm-body">
      <div class="tm-dial" id="tm-dial" title="Drag the dial to turn time faster or slower">
        ${TIME_SCALE_PRESETS.map((_, i) => `<span class="tm-tick" style="--a:${TIME_SCALE_ANGLES[i]}deg"></span>`).join("")}
        <div class="tm-needle" id="tm-needle"></div>
        <button type="button" class="tm-centre" id="tm-centre" title="Back to real time (1×)">
          <span class="tm-speed" id="tm-speed">1×</span>
          <span class="tm-centre-sub">LAB TIME</span>
        </button>
      </div>
      <div class="tm-clock"><span id="tm-lab-clock">Lab 00:00</span><span class="tm-dot">·</span><span id="tm-rate-line">1 real sec = 1 lab sec</span></div>
      <div class="tm-presets" id="tm-presets">
        ${TIME_SCALE_PRESETS.map((v, i) => `<button type="button" class="tm-preset" data-scale="${v}" title="${v === 0 ? "Pause time — freeze the lab" : v === 1 ? "Real time" : `${v}× faster — 1 real second = ${v} lab seconds`}">${TIME_SCALE_LABELS[i]}</button>`).join("")}
      </div>
      <div class="tm-controls">
        <button type="button" class="tm-start" id="tm-start" title="Stop time — freeze the whole lab">⏸ STOP</button>
        <button type="button" class="tm-reset" id="tm-reset" title="Reset the lab clock to 00:00">↺ Reset clock</button>
      </div>
      <p class="tm-hint">Heating · cooling · freezing · boiling · reactions — everything in the lab runs at this speed. Camera and rotation stay real-time.</p>
    </div>
    <button type="button" class="tm-chip" id="tm-chip" hidden>⏱ <span id="tm-chip-speed">1×</span> · Lab <span id="tm-chip-clock">00:00</span></button>`;
  document.body.appendChild(el);
  timeMachineEl = el;
  timeMachineNeedleEl = el.querySelector("#tm-needle");
  timeMachineSpeedEl = el.querySelector("#tm-speed");
  timeMachineClockEl = el.querySelector("#tm-lab-clock");
  timeMachineRateEl = el.querySelector("#tm-rate-line");
  timeMachineChipEl = el.querySelector("#tm-chip");

  el.querySelectorAll(".tm-preset").forEach(btn => {
    btn.addEventListener("click", () => setTimeScale(Number(btn.dataset.scale)));
  });
  timeMachineStartBtnEl = el.querySelector("#tm-start");
  el.querySelector("#tm-start").addEventListener("click", () => toggleTimeMachineRunning());
  el.querySelector("#tm-reset").addEventListener("click", () => resetTimeMachineClock());
  el.querySelector("#tm-centre").addEventListener("click", () => setTimeScale(1));
  el.querySelector("#tm-collapse").addEventListener("click", () => {
    el.classList.add("is-collapsed");
    timeMachineChipEl.hidden = false;
    try { localStorage.setItem("lab_tm_open", "0"); } catch {}
  });
  timeMachineChipEl.addEventListener("click", () => {
    el.classList.remove("is-collapsed");
    timeMachineChipEl.hidden = true;
    try { localStorage.setItem("lab_tm_open", "1"); } catch {}
  });
  // Mouse wheel over the dial steps the speed.
  el.querySelector("#tm-dial").addEventListener("wheel", (evt) => {
    evt.preventDefault();
    stepTimeScale(evt.deltaY < 0 ? 1 : -1);
  }, { passive: false });
  // Drag the dial to turn it — snaps to the nearest speed detent.
  const dial = el.querySelector("#tm-dial");
  let dialDrag = false;
  let dialDragStartScale = timeScale;
  const dialAngleFromEvent = (evt) => {
    const r = dial.getBoundingClientRect();
    const dx = evt.clientX - (r.left + r.width / 2);
    const dy = evt.clientY - (r.top + r.height / 2);
    return (Math.atan2(dx, -dy) * 180) / Math.PI; // 0° = 12 o'clock, clockwise +
  };
  dial.addEventListener("pointerdown", (evt) => {
    if (evt.target.closest("button")) return; // centre button keeps its own click
    dialDrag = true;
    dialDragStartScale = timeScale;
    dial.setPointerCapture(evt.pointerId);
    evt.preventDefault();
  });
  dial.addEventListener("pointermove", (evt) => {
    if (!dialDrag) return;
    const a = Math.max(-135, Math.min(135, dialAngleFromEvent(evt)));
    const idx = Math.round((a + 135) / (270 / (TIME_SCALE_PRESETS.length - 1)));
    setTimeScale(TIME_SCALE_PRESETS[idx], { announce: false });
  });
  const endDialDrag = () => {
    if (!dialDrag) return;
    dialDrag = false;
    if (timeScale !== dialDragStartScale) {
      showToast(timeScale === 0
        ? "⏱ Time Machine: STOPPED — the lab is frozen. Press ▶ START to resume."
        : timeScale === 1
          ? "⏱ Time Machine: 1× real time."
          : `⏱ Time Machine: ${formatTimeScaleLabel(timeScale)} — 1 real second = ${timeScale} lab seconds.`);
    }
  };
  dial.addEventListener("pointerup", endDialDrag);
  dial.addEventListener("pointercancel", () => { dialDrag = false; });
  // Compact by default (v2.6.1): the widget lives as a small chip in the
  // bottom-left corner, beside the Recycle Bin, and takes almost no space
  // until you open it. v2.14.4 — always closed at boot: the saved open
  // state is no longer restored, so the timer opens as a chip every time.
  let tmOpen = false;
  if (!tmOpen) {
    el.classList.add("is-collapsed");
    timeMachineChipEl.hidden = false;
  }
  syncTimeMachineUI();
  syncTimeMachineClock();
  if (restoredExtremeTimeScale != null) {
    showToast(`⏱ Time reset to 1× (saved ${formatTimeScaleLabel(restoredExtremeTimeScale)} is not restored, so the lab never opens frozen or racing)`, 4200);
    restoredExtremeTimeScale = null;
  }
}

function renderLoop() {
  animFrameId = requestAnimationFrame(renderLoop);
  const nowMs = performance.now();
  if (typeof document !== "undefined" && document.hidden) {
    lastRenderTimeMs = nowMs;
    return;
  }
  // v2.16.3 — rawDt is the uncapped real frame time. Physical UI
  // motion (freezer lid) must ease on REAL time: the old per-frame
  // 0.12 easing meant at low FPS (Abuzer's live Chrome, rotate/zoom
  // already hanging) the lid took tens of seconds to lower and read
  // as never moving. dt stays capped for chemistry stability.
  const rawDt = Math.min(0.5, Math.max(0.001, (nowMs - lastRenderTimeMs) / 1000));
  const dt = Math.min(0.1, rawDt);
  lastRenderTimeMs = nowMs;
  const timeSec = nowMs / 1000;
  // Time Machine (v2.6): lab time runs at timeScale × real time. simDt is
  // what every chemistry system consumes; dt stays real for camera,
  // rotation, toasts and the 5 Hz dock sync.
  const simDt = dt * timeScale;
  simTimeSec += simDt;

  controls?.update();

  // Smooth Ground Clearance Guard (never call lookAt here so OrbitControls zoom/orbit never jams!)
  if (controls && camera) {
    if (controls.target.y < 0.05) controls.target.y = 0.05;
    if (camera.position.y < 0.16) camera.position.y = 0.16;
  }

  // Animate Electric Burners & advance thermal transfer (direct mount + radiant fire proximity!)
  let anyThermalChanged = false;
  const activeBurners = getActiveBurners();
  for (const burner of activeBurners) {
    syncBurner3DVisuals(burner, simTimeSec);
  }

  // v2.16.0 — freezers: chamber actual temperature approaches setpoint
  // when ON (fast far, slow near), drifts back to ambient when OFF.
  // Time Machine coupling: simDt, like burner/stirrer chemistry.
  // v2.16.1 — real settings bite honestly: dimmer power sets pull-down
  // speed AND reachable floor; open lid leaks cold + builds frost; frost
  // insulates until defrost; defrost pauses cooling and warms the
  // chamber a little; high-temp alarm arms at/below its setpoint and
  // fires if the chamber warms back above it.
  for (const fz of getActiveFreezers()) {
    const st = fz.freezerState;
    const defrosting = simTimeSec < (st.defrostUntilSec || 0);
    if (st.on && !defrosting) {
      const powerFrac = Math.max(0.1, Math.min(1, (st.powerPct ?? 100) / 100)) * (st.eco ? 0.5 : 1);
      // Reachable floor: a weak compressor cannot pull to deep setpoints.
      const floorC = st.setpointC + (1 - powerFrac) * 60
        + (st.lidOpen ? Math.min(10, Math.max(0, (-st.setpointC - 40) * 0.08)) : 0);
      const target = Math.min(BURNER_THERMAL_MODEL.ambientC, Math.max(st.setpointC, floorC));
      const tau = (12 / powerFrac) * (st.lidOpen ? 1.8 : 1) * (1 + (st.frostLevel ?? 0) * 1.2);
      if (Math.abs(st.actualC - target) > 0.02) {
        st.actualC += (target - st.actualC) * (1 - Math.exp(-simDt / tau));
        if (Math.abs(st.actualC - target) < 0.08) st.actualC = target;
        anyThermalChanged = true;
      }
      // Frost grows on a cold plate with the lid open (moist room air).
      if (st.lidOpen && st.actualC < 0) {
        st.frostLevel = Math.min(1, (st.frostLevel ?? 0) + simDt / 240);
      }
    } else {
      const target = defrosting ? 2 : BURNER_THERMAL_MODEL.ambientC;
      if (Math.abs(st.actualC - target) > 0.02) {
        st.actualC += (target - st.actualC) * (1 - Math.exp(-simDt / (defrosting ? 14 : 45)));
        if (Math.abs(st.actualC - target) < 0.08) st.actualC = target;
        anyThermalChanged = true;
      }
      if (defrosting) st.frostLevel = Math.max(0, (st.frostLevel ?? 0) - simDt / 10);
    }
    // High-temperature alarm (real ULT freezers): arms once cold enough,
    // fires on warm-back above the alarm setpoint.
    if (st.alarmEnabled && st.on) {
      if (st.actualC <= st.alarmC) { st.alarmArmed = true; st.alarmActive = false; }
      else if (st.alarmArmed && !st.alarmActive) {
        st.alarmActive = true;
        showToast(`🚨 Freezer ${fz.id} HIGH-TEMP ALARM — chamber ${formatBurnerTemp(st.actualC, burnerTempUnit, 1)} is above alarm ${formatBurnerTemp(st.alarmC, burnerTempUnit, 1)}. Close the lid / raise cooling power.`, 5600);
        anyThermalChanged = true;
      }
    } else {
      st.alarmActive = false;
      if (!st.on) st.alarmArmed = false;
    }
    syncFreezer3DVisuals(fz, simTimeSec, rawDt);
    syncFreezerHum(fz);
  }

  // Keep every Digital Balance LCD live (mass changes on transfer, heating, tare…)
  for (const scale of getActiveScales()) {
    syncScale3DVisuals(scale);
  }

  for (const vessel of activeApparatusMap.values()) {
    const isGasChamber = vessel.type === "gaschamber" && Boolean(vessel.gasState);
    if (vessel.deleted || vessel.type === "burner" || (!vessel.liquid && !isGasChamber)) continue;
    const curT = isGasChamber
      ? (vessel.gasState.temperatureC ?? BURNER_THERMAL_MODEL.ambientC)
      : (vessel.liquid.temperatureC ?? BURNER_THERMAL_MODEL.ambientC);
    let totalHeatW = 0;
    let maxCapTempC = BURNER_THERMAL_MODEL.ambientC;
    const hasLiquid = !isGasChamber && (vessel.liquid.volumeMl ?? 0) > 0.005;
    // v2.8 — boiling flags reset each frame; the heating branch below sets
    // them while water is actually boiling (see the boil block).
    if (!isGasChamber && vessel.liquid) { vessel.isBoiling = false; vessel.boilRateGPerSec = 0; }
    // v2.11 — warning-flag resets run EVERY frame, regardless of burner
    // state, so a refilled-then-reboiled beaker warns again instead of
    // shattering silently (dryWarned used to reset only inside the boil
    // block, which needs ≥99.5 °C + net power; emptyHotWarned used to reset
    // only inside the heating branch, which the burner-off path skips).
    if (!isGasChamber && vessel.liquid && vessel.liquid.volumeMl > 25) vessel.dryWarned = false;
    if (!vessel.mountedOnBurnerId || !activeApparatusMap.get(vessel.mountedOnBurnerId)?.burnerState?.lit) vessel.emptyHotWarned = false;

    for (const burner of activeBurners) {
      const powerW = computeBurnerPowerW(burner);
      if (powerW <= 0) continue;
      const spec = getBurnerFlameSpecById(burner.burnerState.fuelSpecId);
      const flameMaxC = spec.flameTempC ?? 1950;
      const eff = computeBurnerCouplingEff(burner.burnerState);

      if (vessel.mountedOnBurnerId === burner.id) {
        totalHeatW += powerW * eff;
        // The cap is the flame-limited ceiling for THIS power setting, so the dimmer
        // genuinely sets how hot the vessel can get — it is no longer a fixed 100 °C.
        // Liquids pin at their boiling point (water 100 °C) while liquid remains:
        // extra heat boils the liquid away, it does not raise the temperature.
        // Dry glassware is limited by its burst point first (beaker 505 °C) — only
        // the gas chamber (1150 °C) can carry elements to their 750 °C+ transitions.
        const flameTempC = computeBurnerFlameTempC(burner);
        const powerFrac = Math.max(0, Math.min(1, powerW / Math.max(1, Number(burner.preset?.capacityMl) || 1200)));
        const flameCapC = BURNER_THERMAL_MODEL.ambientC + (flameTempC - BURNER_THERMAL_MODEL.ambientC) * (0.35 + 0.65 * powerFrac);
        maxCapTempC = Math.max(
          maxCapTempC,
          isGasChamber
            ? Math.min(1140, flameCapC * 0.62)
            : (hasLiquid ? BURNER_THERMAL_MODEL.boilingPointC : Math.min(620, flameCapC * 0.42))
        );
      } else {
        const dx = vessel.position.x - burner.position.x;
        const dz = vessel.position.z - burner.position.z;
        const surfaceGap = Math.max(0, Math.hypot(dx, dz) - (burner.radiusWorld + vessel.radiusWorld));
        const crownY = burner.burnerState?.crownWorldY ?? 1.4;
        const dy = Math.abs((vessel.baseY || 0) - crownY);
        if (surfaceGap <= 1.65 && dy <= 2.4) {
          const prox = Math.pow(1 - surfaceGap / 1.65, 1.85);
          totalHeatW += powerW * eff * 0.42 * prox;
          const proxLimitC = BURNER_THERMAL_MODEL.ambientC + (flameMaxC * 0.14) * prox;
          maxCapTempC = Math.max(
            maxCapTempC,
            isGasChamber
              ? Math.min(580, proxLimitC * 1.15)
              : (hasLiquid ? Math.min(BURNER_THERMAL_MODEL.boilingPointC, proxLimitC) : Math.min(480, proxLimitC))
          );
        }
      }
    }

    // Freeze (v2.3): a chamber with a cold target cools gradually toward it
    // (ice 0 °C / dry ice −78 °C / liquid N₂ −196 °C, τ ≈ 20 s) so each gas can
    // be watched liquefying/solidifying at its own point. Burner heat always
    // wins while a burner is on.
    const freezeTargetC = isGasChamber ? (vessel.gasState?.coldTargetC ?? null) : null;
    // v2.16.0 — vessel inside a running freezer cools toward the chamber
    // actual temperature with freezing-point plateau (advanceVesselPhase).
    const mountedFreezer = vessel.mountedOnFreezerId ? activeApparatusMap.get(vessel.mountedOnFreezerId) : null;
    if (mountedFreezer?.freezerState?.on && !mountedFreezer.deleted) {
      const fzSt = mountedFreezer.freezerState;
      // Thermal shock: a HOT vessel plunged into deep cold cracks.
      const shockKey = `${mountedFreezer.id}:on`;
      if (vessel._freezerShockKey !== shockKey) {
        vessel._freezerShockKey = shockKey;
        const tLimShock = GLASS_THERMAL_LIMITS[vessel.type];
        if (tLimShock && curT > 60 && (curT - fzSt.actualC) > tLimShock.shockDeltaC) {
          showToast(`💥 Thermal shock! Hot ${getApparatusDisplayName(vessel)} plunged into deep cold cracked the glass.`, 5200);
          shatterVessel(vessel, "cryo", curT);
          continue;
        }
      }
      if (isGasChamber) {
        const coolT = curT + (fzSt.actualC - curT) * (1 - Math.exp(-simDt / 20));
        vessel.gasState.temperatureC = Math.abs(coolT - fzSt.actualC) < 0.08 ? fzSt.actualC : coolT;
      } else {
        advanceVesselPhase(vessel, fzSt.actualC, simDt);
      }
      vessel.wasBurnerHeated = false;
      anyThermalChanged = true;
      syncVesselThermalBadge(vessel);
      if (thermometerMountedContainerId === vessel.id || thermometerTargetApparatus?.id === vessel.id) {
        currentMeasuredTempC = isGasChamber ? vessel.gasState.temperatureC : vessel.liquid.temperatureC;
        autoSwitchModuleForTemp(currentMeasuredTempC);
      }
    } else if (!isGasChamber && (vessel.liquid?.frozenFraction ?? 0) > 0 && totalHeatW > 0.5) {
      // Burner melts ice first (latent heat) — never snap frozen to ambient.
      vessel._freezerShockKey = null;
      advanceVesselPhase(vessel, BURNER_THERMAL_MODEL.boilingPointC, simDt * Math.min(3, 0.4 + totalHeatW / 250));
      vessel.wasBurnerHeated = true;
      anyThermalChanged = true;
      syncVesselThermalBadge(vessel);
    } else if (freezeTargetC != null && totalHeatW <= 0.5) {
      if (Math.abs(curT - freezeTargetC) > 0.05) {
        let coolT = curT + (freezeTargetC - curT) * Math.min(1, simDt * 0.05);
        // Snap the last half-degree: exponential cooling asymptotes just
        // above the target, so without this N₂ (bp −196 °C) sits at −195.6 °C
        // for minutes and never liquefies (live-tested).
        if (Math.abs(coolT - freezeTargetC) < 0.5) coolT = freezeTargetC;
        vessel.gasState.temperatureC = coolT;
        anyThermalChanged = true;
        syncVesselThermalBadge(vessel);
        if (thermometerMountedContainerId === vessel.id || thermometerTargetApparatus?.id === vessel.id) {
          currentMeasuredTempC = coolT;
          autoSwitchModuleForTemp(currentMeasuredTempC);
        }
      }
    } else if (totalHeatW > 0.5) {
      // Real energy balance: dT/dt = net power / heat capacity. No time accelerator
      // (the old rateScale made heating 4.5x-26x too fast). 250 mL water now takes
      // ~5 minutes to boil, like the real lab (t = m·cp·ΔT / η·P). The heat capacity
      // counts the vessel itself, not just the liquid: glass ~0.84 J/g·°C, steel ~0.50.
      const emptyMassG = getVesselEmptyMassG(vessel);
      let heatCapacityJperC;
      if (isGasChamber) {
        // Mixture mass: Σ molesᵢ × Mᵢ (Dalton mixture), not the first gas alone.
        const mixTel = vessel.gasState?.lastMixtureTelemetry;
        const gasMassG = mixTel
          ? mixTel.gasMassG
          : (vessel.gasState?.moles ?? 0) * (vessel.gasState?.lastTelemetry?.spec?.molarMassG ?? 28);
        heatCapacityJperC = Math.max(20, emptyMassG * BURNER_THERMAL_MODEL.steelCp + gasMassG * 1.0);
      } else if (hasLiquid) {
        heatCapacityJperC = Math.max(30, (vessel.liquid.volumeMl ?? 0) * 0.998 * BURNER_THERMAL_MODEL.waterCp + emptyMassG * BURNER_THERMAL_MODEL.glassCp);
      } else {
        heatCapacityJperC = Math.max(30, emptyMassG * BURNER_THERMAL_MODEL.glassCp);
      }
      const heatLossW = BURNER_THERMAL_MODEL.heatLossWPerC * Math.max(0, curT - BURNER_THERMAL_MODEL.ambientC);
      const netPowerW = totalHeatW - heatLossW;
      const dT = (netPowerW / heatCapacityJperC) * simDt;
      const nextT = curT > maxCapTempC
        ? curT + (maxCapTempC - curT) * Math.min(1, simDt * 0.14)
        : Math.max(BURNER_THERMAL_MODEL.ambientC, Math.min(maxCapTempC, curT + dT));
      // v2.15.11 — always assign: the old >0.0005 °C/frame gate discarded
      // slow heating forever (5 L water at net 500 W never warmed).
      if (nextT !== curT) {
        if (isGasChamber) vessel.gasState.temperatureC = nextT;
        else vessel.liquid.temperatureC = nextT;
        vessel.wasBurnerHeated = true;
        anyThermalChanged = true;

        // ── Thermal Burst Check (real Borosilicate 3.3 / Quartz limits) ──
        const tLim = GLASS_THERMAL_LIMITS[vessel.type];
        if (tLim) {
          if (nextT >= tLim.burstC) {
            shatterVessel(vessel, "overheat", nextT);
            continue;
          }
          if (nextT < tLim.minC - 0.5) {
            shatterVessel(vessel, "cryo", nextT);
            continue;
          }
          // Stress warning zone (85–99% of burst threshold)
          if (nextT >= tLim.warnC && !vessel.thermalStressWarned) {
            vessel.thermalStressWarned = true;
            showToast(`⚠️ ${getApparatusDisplayName(vessel)} approaching thermal limit — ${Math.round(nextT)}°C!`, 3200);
          } else if (nextT < tLim.warnC - 20) {
            // v2.11 hysteresis: re-arm the warning once the vessel cools
            // 20 °C below the warn line, so a re-heated vessel warns again.
            vessel.thermalStressWarned = false;
          }
        }

        // ── Boiling-off moved to the v2.8 boil block below (outside the
        // temp-change gate — at the 100 °C pin the gate never opened, so the
        // level never fell while boiling).

        syncVesselThermalBadge(vessel);
        if (thermometerMountedContainerId === vessel.id || thermometerTargetApparatus?.id === vessel.id) {
          currentMeasuredTempC = nextT;
          autoSwitchModuleForTemp(currentMeasuredTempC);
        }
        // Known gas reactions fire when their temperature/spark condition is met.
        if (isGasChamber) checkGasMixtureReactions(vessel);
      }
      // ── v2.10.1 — empty glass on a lit burner cracks: warn once while it
      // is still cool enough to save (real lab safety — never heat empty
      // glassware). The dry-boiling warning below covers the low-water case.
      if (!isGasChamber && !hasLiquid && vessel.mountedOnBurnerId) {
        const b = activeApparatusMap.get(vessel.mountedOnBurnerId);
        if (b?.burnerState?.lit && curT > 150 && !vessel.emptyHotWarned) {
          vessel.emptyHotWarned = true;
          showToast(`⚠️ ${getApparatusDisplayName(vessel)} is EMPTY on a lit burner — it will crack! Add liquid or turn the burner off.`, 5000);
        } else if (!b?.burnerState?.lit || curT < 100) {
          vessel.emptyHotWarned = false;
        }
      }
      // ── v2.8 Boiling (real water): at the boiling point, extra heat
      // vaporises liquid instead of raising temperature — and the level
      // REALLY falls. This block has its OWN gate on purpose: the old
      // boil-off sat inside the temp-change if above, so once the liquid
      // pinned at exactly 100 °C the gate closed and the level never fell
      // (verified in node: 300 s at full power left 99.88 mL; with this gate
      // the same 300 s leaves 66.25 mL — the real-world rate, net power /
      // 2260 J/g). The steam/bubble visuals read vessel.isBoiling +
      // vessel.boilRateGPerSec from here (see syncBoilingVisuals).
      if (!isGasChamber && hasLiquid && (vessel.liquid.temperatureC ?? 0) >= BURNER_THERMAL_MODEL.boilingPointC - 0.5 && netPowerW > 0) {
        // v2.15.11 — accumulate sub-threshold evaporation across frames;
        // discarding evapG<=0.0005/frame stopped boil-off at low power/0.25x.
        vessel._evapCreditG = (vessel._evapCreditG || 0) + (netPowerW * simDt) / BURNER_THERMAL_MODEL.latentHeatJperG;
        const evapG = Math.min(vessel.liquid.volumeMl * 0.998, vessel._evapCreditG);
        vessel.boilRateGPerSec = (netPowerW / BURNER_THERMAL_MODEL.latentHeatJperG);
        if (evapG > 0.0005) {
          vessel._evapCreditG = Math.max(0, vessel._evapCreditG - evapG);
          vessel.liquid.volumeMl = Math.max(0, vessel.liquid.volumeMl - evapG / 0.998);
          // v2.14.7 — steam leaves from the top, so boil-off eats the top
          // layer first (keeps the layer volume <= total volume).
          if (vessel.liquid.layers) {
            const fromLayer = Math.min(vessel.liquid.layers.volumeMl, evapG / 0.998);
            // Water vapour leaves; dissolved solute stays as residue, so
            // layer moles are kept while its volume shrinks (pH concentrates).
            vessel.liquid.layers.volumeMl = Math.max(0, vessel.liquid.layers.volumeMl - fromLayer);
            if (vessel.liquid.layers.volumeMl <= 0.005 || vessel.liquid.volumeMl <= 0) {
              vessel.liquid.chemComposition = addChemComposition(vessel.liquid.chemComposition, vessel.liquid.layers.chemComposition);
              vessel.liquid.layers = null;
              vessel.liquid.mixedness = 1;
            } else {
              vessel.liquid.mixedness = Math.max(0, Math.min(1, 1 - vessel.liquid.layers.volumeMl / vessel.liquid.volumeMl));
            }
          }
          syncLiquidChemistry(vessel);
          updatePhHud();
          updateApparatusLiquid(vessel);
          anyThermalChanged = true;
        }
        vessel.isBoiling = true;
        if (!vessel.boilingNotified) {
          vessel.boilingNotified = true;
          showToast(`💨 ${getApparatusDisplayName(vessel)} is boiling — steam is rising and the water level is falling.`);
        }
        // v2.10.1 — dry warning: once the liquid is nearly gone the glass
        // keeps heating toward the flame and WILL crack past 505 °C. Warn
        // once, while there is still time to turn the burner off.
        if (vessel.liquid.volumeMl < 10 && !vessel.dryWarned) {
          vessel.dryWarned = true;
          showToast(`⚠️ ${getApparatusDisplayName(vessel)} is almost dry — turn the burner OFF or the glass will crack!`, 5000);
        } else if (vessel.liquid.volumeMl > 25) {
          vessel.dryWarned = false;
        }
      }
    } else if (vessel.wasBurnerHeated || (!isGasChamber && (curT < BURNER_THERMAL_MODEL.ambientC - 0.05 || (vessel.liquid?.frozenFraction ?? 0) > 0))) {
      vessel._freezerShockKey = null;
      if (!isGasChamber && (curT < BURNER_THERMAL_MODEL.ambientC - 0.05 || (vessel.liquid?.frozenFraction ?? 0) > 0)) {
        // v2.16.0 — cold/frozen vessel warms back to ambient, melting at
        // the freezing-point plateau on the way.
        advanceVesselPhase(vessel, BURNER_THERMAL_MODEL.ambientC, simDt);
        anyThermalChanged = true;
        syncVesselThermalBadge(vessel);
        if (thermometerMountedContainerId === vessel.id || thermometerTargetApparatus?.id === vessel.id) {
          currentMeasuredTempC = vessel.liquid.temperatureC;
        }
        if (Math.abs(vessel.liquid.temperatureC - BURNER_THERMAL_MODEL.ambientC) <= 0.05 && (vessel.liquid.frozenFraction ?? 0) <= 0) {
          vessel.liquid.temperatureC = BURNER_THERMAL_MODEL.ambientC;
          vessel.wasBurnerHeated = false;
        }
      } else if (Math.abs(curT - BURNER_THERMAL_MODEL.ambientC) > 0.05) {
        // Real cooling is gradual too (τ ≈ 50 s, was ≈ 17 s).
        const coolT = curT + (BURNER_THERMAL_MODEL.ambientC - curT) * Math.min(1, simDt * 0.02);
        if (isGasChamber) vessel.gasState.temperatureC = coolT;
        else vessel.liquid.temperatureC = coolT;
        anyThermalChanged = true;
        syncVesselThermalBadge(vessel);
        if (thermometerMountedContainerId === vessel.id || thermometerTargetApparatus?.id === vessel.id) {
          currentMeasuredTempC = coolT;
        }
      } else {
        if (isGasChamber) vessel.gasState.temperatureC = BURNER_THERMAL_MODEL.ambientC;
        else vessel.liquid.temperatureC = BURNER_THERMAL_MODEL.ambientC;
        vessel.wasBurnerHeated = false;
        anyThermalChanged = true;
        syncVesselThermalBadge(vessel, true);
      }
    }

    // ── v2.14.6 — Pressure relief, moved OUT of the heating gate: it used
    // to sit inside the temp-change gate inside the heating branch, so a
    // COLD chamber pushed above 4 atm by a syringe never
    // vented and showed no warning until it was heated. Same threshold,
    // same toast, same hysteresis — now it runs for every chamber every
    // frame, so the inject/fill WARN toast promises a valve that works.
    if (isGasChamber) {
      const mixTel = vessel.gasState?.lastMixtureTelemetry;
      const pressAtm = mixTel?.totalPressureAtm ?? vessel.gasState?.lastTelemetry?.pressureAtm;
      const totalMoles = mixTel?.totalMoles ?? vessel.gasState.moles ?? 0;
      if (pressAtm != null && pressAtm > GAS_PRESSURE_WARN_ATM && totalMoles > 0) {
        ensureGasComponents(vessel.gasState, vessel.preset.capacityMl).forEach((c) => {
          c.moles = Math.max(0, c.moles * (1 - simDt * 0.05));
        });
        syncGasComponentAliases(vessel.gasState);
        if (!vessel.ventWarned) {
          vessel.ventWarned = true;
          showToast(`⚠️ ${getApparatusDisplayName(vessel)} pressure relief venting above 4 atm — gas escaping, mass falling!`, 4200);
        }
        anyThermalChanged = true;
      } else if (pressAtm != null && pressAtm <= 3.5) {
        vessel.ventWarned = false;
      }
    }

    // v2.15.9 — break limit is absolute: checked EVERY frame for every
    // vessel, outside the heating/temp-change gates. However the vessel
    // got past its limit (burner, set-temp, restored state, proximity),
    // it shatters now — never silently sits above "Breaks at X °C".
    if (!vessel.deleted && !vessel.shattered) {
      const tLimAbs = GLASS_THERMAL_LIMITS[vessel.type];
      const vesselTempAbs = (isGasChamber ? vessel.gasState?.temperatureC : vessel.liquid?.temperatureC) ?? BURNER_THERMAL_MODEL.ambientC;
      if (tLimAbs && vesselTempAbs >= tLimAbs.burstC) {
        shatterVessel(vessel, "overheat", vesselTempAbs);
        continue;
      }
      if (tLimAbs && vesselTempAbs < tLimAbs.minC - 0.5) {
        shatterVessel(vessel, "cryo", vesselTempAbs);
        continue;
      }
    }

    // v2.14.7 — boiling is convection: a boiling vessel mixes itself, slowly.
    if (!isGasChamber && vessel.isBoiling && vessel.liquid?.layers) {
      mergeLiquidLayer(vessel, Math.min(1, simDt * MIX_BOIL_RATE), { announce: true });
    }
    if (isGasChamber) {
      // Gas particles drift in LAB time (v2.6): at 10× they zip, paused they freeze.
      syncGasChamberVisuals(vessel, simTimeSec);
    } else if (vessel.liquid) {
      // v2.8 — steam + bubbles + surface churn for boiling water (lab time).
      syncBoilingVisuals(vessel, simDt);
    }
  }

  if (anyThermalChanged && Math.floor(timeSec * 5) !== Math.floor((timeSec - dt) * 5)) {
    syncBurnerControlRoomUI();
    syncGasChamberControlRoomUI();
    syncScaleControlRoomUI();
    syncFreezerControlRoomUI();
  }

  // Real-time Thermometer Probe Thermal Exchange (Heats dynamically on active Burner, cools with environment when removed/off)
  // v2.15.10 — vessel wins over burner (see resolveThermometerProbe):
  // a probe in a vessel on a lit burner reads the VESSEL, never the flame.
  const probeResolution = resolveThermometerProbe();
  const probeTarget = probeResolution.item;

  if (probeResolution.kind === "flame" && probeTarget?.type === "burner") {
    isManualTempSet = false;
    const flameTargetC = computeBurnerFlameTempC(probeTarget);
    const rate = flameTargetC > currentMeasuredTempC ? 1.15 : 0.38;
    const delta = flameTargetC - currentMeasuredTempC;
    if (Math.abs(delta) > 0.01) {
      currentMeasuredTempC += delta * Math.min(1, simDt * rate);
      autoSwitchModuleForTemp(currentMeasuredTempC);
    } else {
      currentMeasuredTempC = flameTargetC;
    }
  } else if (probeTarget && (probeTarget.liquid || probeTarget.gasState)) {
    // v2.15.9 — single source of truth: the probe reads the vessel's own
    // temperature exactly (no lag chase), so HUD, badge and panel agree.
    const liqTempC = probeTarget.type === "gaschamber"
      ? (probeTarget.gasState.temperatureC ?? BURNER_THERMAL_MODEL.ambientC)
      : (probeTarget.liquid.temperatureC ?? BURNER_THERMAL_MODEL.ambientC);
    if (currentMeasuredTempC !== liqTempC) {
      currentMeasuredTempC = liqTempC;
      autoSwitchModuleForTemp(currentMeasuredTempC);
    }
  } else if (!isManualTempSet) {
    // Removed from burner / resting on cold Iron bench -> cool steadily toward ambient room temp (21.5 °C)
    const amb = BURNER_THERMAL_MODEL.ambientC;
    const delta = amb - currentMeasuredTempC;
    if (Math.abs(delta) > 0.015) {
      currentMeasuredTempC += delta * Math.min(1, simDt * 0.42);
      autoSwitchModuleForTemp(currentMeasuredTempC);
    } else {
      currentMeasuredTempC = amb;
    }
  }

  // Smooth physical liquid expansion / contraction in thermometer stem & live HUD sync (°C / °F / Kelvin)
  if (isThermometerToolActive || selectedApparatusId === "thermometer") {
    // v2.15.9 — display = measured exactly (the old smoothing was the
    // second lag that made HUD/badge/panel disagree at 50x).
    if (displayTempC !== currentMeasuredTempC) {
      displayTempC = currentMeasuredTempC;
      updateThermometerVisuals();
      updateThermometerHud();
    }
  } else if (Math.abs(displayTempC - currentMeasuredTempC) > 0.01) {
    // Keep displayTempC cooling in background even when probe rests on Iron bench
    displayTempC += (currentMeasuredTempC - displayTempC) * Math.min(1, simDt * 8.5);
  }

  syncPhMeterPose();

  // Keep each vessel's compact thermal display cleanly oriented along the glass wall facing camera
  orientVesselBadgesToCamera();

  // Instant-Stop Smooth Turntable Rotation (stops immediately when [R] or Rotate button is released!)
  const isRotating = (isRKeyDown || isMouseRotatingId) && (selectedApparatusId || isMouseRotatingId || isPipetteToolActive || isThermometerToolActive || isPhMeterToolActive || isSpatulaToolActive);
  const rotTargetId = (selectedApparatusId && activeApparatusMap.has(selectedApparatusId) ? selectedApparatusId : null)
    || isMouseRotatingId
    || (isPhMeterToolActive ? "phmeter" : null)
    || (isSpatulaToolActive ? "spatula" : null)
    || (isPipetteToolActive ? "dropper" : null)
    || (isThermometerToolActive ? "thermometer" : null);
  if (isRotating && rotTargetId) {
    lastRotatedTargetId = rotTargetId;
    const targetRotSpeed = (isShiftKeyDown ? -1 : 1) * 2.15;
    const smoothAlpha = 1 - Math.exp(-16 * dt);
    currentRotVelocity += (targetRotSpeed - currentRotVelocity) * smoothAlpha;

    const rotStep = currentRotVelocity * dt;
    if (lastRotatedTargetId === "dropper") {
      if (pipette3DGroup) pipette3DGroup.rotation.y += rotStep;
    } else if (lastRotatedTargetId === "thermometer") {
      if (thermometer3DGroup) thermometer3DGroup.rotation.y += rotStep;
    } else if (lastRotatedTargetId === "phmeter") {
      if (phMeter3DGroup) phMeter3DGroup.rotation.y += rotStep;
    } else if (lastRotatedTargetId === "spatula") { // v2.17.0
      if (spatula3DGroup) spatula3DGroup.rotation.y += rotStep;
    } else {
      rotateApparatusBy(activeApparatusMap.get(lastRotatedTargetId), rotStep);
    }
    // Shadow maps are expensive: refresh at most every 90 ms while turning, not every frame.
    const nowRotMs = performance.now();
    if (nowRotMs - lastRotShadowMs > 90) {
      markShadowMapDirty();
      lastRotShadowMs = nowRotMs;
    }
  } else {
    currentRotVelocity = 0;
  }

  // Smoothly consume rotate-button turns queued by clicks (45 degrees each).
  if (rotateTurnQueue !== 0 && rotateTurnTargetId) {
    const turnStep = Math.max(-2.15 * dt, Math.min(2.15 * dt, rotateTurnQueue));
    const turnItem = activeApparatusMap.get(rotateTurnTargetId);
    const turnGroup = turnItem?.group
      || (rotateTurnTargetId === "phmeter" ? phMeter3DGroup
        : rotateTurnTargetId === "spatula" ? spatula3DGroup
        : rotateTurnTargetId === "dropper" ? pipette3DGroup
        : rotateTurnTargetId === "thermometer" ? thermometer3DGroup : null);
    if (turnGroup) {
      if (turnItem) rotateApparatusBy(turnItem, turnStep);
      else turnGroup.rotation.y += turnStep;
      rotateTurnQueue -= turnStep;
      if (Math.abs(rotateTurnQueue) < 0.0005) rotateTurnQueue = 0;
      const nowTurnMs = performance.now();
      if (nowTurnMs - lastRotShadowMs > 90) {
        markShadowMapDirty();
        lastRotShadowMs = nowTurnMs;
      }
    } else {
      rotateTurnQueue = 0;
    }
  }

  // Time Machine lab clock (v2.6): updates only when the displayed second changes.
  syncTimeMachineClock();

  updateDroplets(dt);
  updateSolidStreams(dt); // v2.17.0 grain stream visual
  tickDissolving(simDt); // v2.17.0 solid dissolving / ice melting on lab time
  tickFiltrationAnim(dt); // v2.23.0 visible filtration drain (real seconds)
  updateDropletFx(); // v2.14.15 — ripple ring + specks after a droplet lands
  updateGlassShards(); // v2.11 — 10 s shard lifetime, fade 8→10 s
  tickMixing(dt, simDt); // shake = real time; stirrer = lab time (v2.14.22)
  renderer?.render(scene, camera);
}

function disposeLabStage() {
  stopAllStirrerHums(); // v2.14.22 — no hum outlives the stage
  cancelCameraAnimation();
  if (animFrameId) {
    cancelAnimationFrame(animFrameId);
    animFrameId = 0;
  }
  if (loadingTimeoutId) {
    clearTimeout(loadingTimeoutId);
    loadingTimeoutId = null;
  }
  if (toastTimeoutId) {
    clearTimeout(toastTimeoutId);
    toastTimeoutId = null;
  }
  sceneResizeObserver?.disconnect();
  sceneResizeObserver = null;
  labAbortController?.abort();
  labAbortController = null;

  for (const d of activeDroplets) {
    scene?.remove(d.mesh);
    d.mesh.geometry?.dispose?.();
    d.mesh.material?.dispose?.();
  }
  activeDroplets.length = 0;
  for (const fx of activeDropletFx) { // v2.14.15 — ripple/speck meshes
    scene?.remove(fx.mesh);
    fx.mesh.geometry?.dispose?.();
    fx.mesh.material?.dispose?.();
  }
  activeDropletFx.length = 0;
  clearGlassShards(); // ── Dispose all persistent glass shard meshes ──

  for (const item of [...activeApparatusMap.values(), ...recycledApparatusMap.values()]) {
    disposeItemCustomGpuResources(item);
    item.group?.traverse(child => {
      if (!child.isMesh) return;
      if (item.type === "burner") {
        child.geometry?.dispose?.();
        const mats = Array.isArray(child.material) ? child.material : [child.material];
        mats.forEach(m => m?.dispose?.());
      } else if (child.userData?.isHighlightRing && child.material) {
        child.material.dispose?.();
      } else if (child.parent?.name === "ApparatusLiquidGroup") {
        child.geometry?.dispose?.();
      }
    });
    item.group?.clear?.();
  }
  activeApparatusMap.clear();
  recycledApparatusMap.clear();

  const disposeSimpleGroup = grp => {
    if (!grp) return;
    grp.traverse(child => {
      if (!child.isMesh) return;
      child.geometry?.dispose?.();
      const mats = Array.isArray(child.material) ? child.material : [child.material];
      mats.forEach(m => {
        m?.map?.dispose?.();
        m?.dispose?.();
      });
    });
    grp.clear?.();
  };
  disposeSimpleGroup(pipette3DGroup);
  pipette3DGroup = null;
  disposeSimpleGroup(spatula3DGroup); // v2.17.0
  spatula3DGroup = null;
  spatulaGrainMesh = null;
  spatulaIceGroup = null;
  for (const p of activeSolidStreams) scene?.remove(p.mesh);
  activeSolidStreams.length = 0;
  pipetteBulbMesh = null;
  pipetteInternalLiquidMesh = null;
  pipetteGraduationMesh = null;
  thermometerStemMesh?.userData?.glassMat?.dispose?.();
  thermometerStemMesh?.userData?.solidMat?.dispose?.();
  disposeSimpleGroup(thermometer3DGroup);
  thermometer3DGroup = null;
  thermometerLiquidColumn = null;
  thermometerBulbMesh = null;
  thermometerStemMesh = null;
  thermometerTipMesh = null;
  thermometerGraduationMesh = null;
  thermometerPointerCollar = null;
  cachedCanvasRect = null;
  cachedCanvasRectAtMs = 0;
  disposeSimpleGroup(thermometerGroundReticle);
  thermometerGroundReticle = null;
  disposeSimpleGroup(placementReticle);
  placementReticle = null;

  if (scene) {
    scene.environment?.dispose?.();
    scene.traverse(obj => {
      if (obj.isMesh) {
        obj.geometry?.dispose?.();
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach(m => m?.dispose?.());
      }
    });
    scene.clear?.();
  }

  controls?.dispose?.();
  controls = null;
  if (renderer?.domElement?.parentNode) {
    renderer.domElement.parentNode.removeChild(renderer.domElement);
  }
  renderer?.dispose?.();
  renderer = null;
  scene = null;
  camera = null;

  sharedContactShadowTex?.dispose?.();
  sharedContactShadowTex = null;

  for (const tex of graduationTextureCache.values()) {
    tex?.dispose?.();
  }
  graduationTextureCache.clear();

  for (const asset of modelAssetCache.values()) {
    asset.glassGeometry?.dispose();
    asset.holderGeometry?.dispose();
    asset.holderMaterial?.dispose();
    asset.labelGeometry?.dispose();
    asset.spoutGeometry?.dispose();
    asset.selectionGeometry?.dispose();
    asset.glassMaterial?.dispose();
    asset.edgeMaterial?.dispose();
    asset.labelMaterial?.map?.dispose();
    asset.labelMaterial?.dispose();
  }
  modelAssetCache.clear();
  isSceneBooted = false;
  bootCameraState = null; // v2.21.3
  isPipetteToolActive = false;
  isPipetteHeld = false;
  isThermometerToolActive = false;
  isThermometerHeld = false;
  isPhMeterToolActive = false;
  isPhMeterHeld = false;
  isSpatulaToolActive = false; // v2.17.0
  isSpatulaHeld = false;
  spatulaTargetApparatus = null;
  phMeterMountedContainerId = null;
  phMeterTargetApparatus = null;
  isPlacementActive = false;
  if (typeof document !== "undefined") {
    const tHud = $("#thermometer-hud");
    if (tHud) tHud.hidden = true;
    const phHud = $("#ph-hud");
    if (phHud) phHud.hidden = true;
    $("#scene")?.classList.remove("is-pipette", "is-thermometer", "is-placing", "is-dragging", "is-hovered");
  }
}

function initLabStage() {
  if (typeof window === "undefined" || typeof document === "undefined") return;
  const prevDispose = globalThis.__chemistryLabDispose;
  if (typeof prevDispose === "function") {
    prevDispose();
  }
  globalThis.__chemistryLabDispose = disposeLabStage;

  const container = $("#scene");
  const loading = $("#scene-loading");
  if (!container) return;

  try {
    initRenderer(container);
    initScene();
    initCameraAndControls(container);

    raycaster = new THREE.Raycaster();
    mouseCoords = new THREE.Vector2();

    bindEventListeners();
    populateBurnerSpectraSelect("", defaultBurnerSettings.fuelSpecId);
    populateBalanceControls();
    syncScaleControlRoomUI(true);
    navigateToDockPage("categories");
    setApparatusType("beaker", false);
    updateDetailsCard(getPreset("beaker", 250), false);
    setTransferDose(1);
    initGlassBreakAudio(); // v2.12 — preload the real glass-break mp3 so the first shatter plays instantly
    updateUI();
    initTimeMachineUI();

    sceneResizeObserver = new ResizeObserver(handleResize);
    sceneResizeObserver.observe(container);
    window.addEventListener("resize", () => { handleResize(); layoutMeterHuds(); }, { passive: true, signal: labAbortController?.signal }); // v2.23.0 HUDs re-layout
    window.addEventListener("beforeunload", disposeLabStage, { signal: labAbortController?.signal });

    renderLoop();

    if (loading) {
      loading.classList.add("is-hidden");
      loadingTimeoutId = window.setTimeout(() => { loading.hidden = true; }, 550);
    }

    // Default starting apparatus pair:
    // 1. 250 mL Beaker initialized with 100 mL Blue Copper Sulfate Solution (Liquid source)
    // 2. 250 mL Conical Flask initialized Clean & Empty (0 mL) for precise liquid transfer testing
    // v2.20.1 — bench apparatus persists: restore saved bench exactly;
    // boot defaults only when no valid save exists.
    if (!restoreBenchApparatus()) {
      addApparatus("beaker", 250, {
        position: { x: -1.3, z: 0 },
        frame: false,
        liquidMl: 100,
        liquidColor: CHEMICAL_BLUE,
        chemId: "cuso4"
      });
      addApparatus("flask", 250, {
        position: { x: 1.3, z: 0 },
        frame: false,
        liquidMl: 0,
        liquidColor: CHEMICAL_PINK
      });
    }

    restorePlacedTools(); // v2.20.0 tools left in lab come back resting/dipped
    isSceneBooted = true;
    autoFrameScene({ animate: !prefersReducedMotion, captureBoot: true }); // v2.21.3

  } catch (err) {
    console.error("Chemistry Lab failed to initialize:", err);
    if (loading) {
      loading.classList.remove("is-hidden");
      loading.innerHTML = "<strong>3D stage could not start</strong><span>Check WebGL hardware support and reload.</span>";
    }
  }
}

// Boot on client
if (typeof window !== "undefined") {
  initLabStage();
}
