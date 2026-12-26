const RAW_SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL?.trim() ||
  "https://chemistry-beaker-lab.vercel.app";

function validSiteUrl(u: string): string { try { const p = new URL(u); return (p.protocol === "https:" || p.protocol === "http:") ? u.replace(/\/+$/, "") : "https://chemistry-beaker-lab.vercel.app"; } catch { return "https://chemistry-beaker-lab.vercel.app"; } }
export const SITE_URL = validSiteUrl(RAW_SITE_URL);

export const SITE_NAME = "Chemistry 3D Virtual Lab";
export const SITE_SHORT_NAME = "ChemLab 3D";
export const SITE_TITLE =
  "Chemistry 3D Virtual Lab — Interactive Beakers & Flame Tests";
export const SITE_DESCRIPTION =
  "Interactive 3D virtual chemistry lab: beakers and flasks, pH meter, magnetic stirrer, digital balance, flame tests and thermal physics in your browser — free, no install.";
