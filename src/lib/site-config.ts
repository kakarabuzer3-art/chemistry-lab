const RAW_SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL?.trim() ||
  "https://chemistry-beaker-lab.vercel.app";

export const SITE_URL = RAW_SITE_URL.replace(/\/+$/, "");

export const SITE_NAME = "Chemistry 3D Virtual Lab";
export const SITE_SHORT_NAME = "ChemLab 3D";
export const SITE_TITLE =
  "Chemistry 3D Virtual Lab · Interactive Beakers, Flasks, Flame Tests & Thermal Physics";
export const SITE_DESCRIPTION =
  "Interactive 3D virtual chemistry laboratory powered by WebGL & Three.js. Experiment with DIN/ISO borosilicate 3.3 beakers, Erlenmeyer flasks, test tubes, volumetric pipettes, an ITS-90 thermometer studio, and a 118-element flame-test burner right in Chrome.";
