/**
 * Periodic Table -> Chemistry Lab element import (Step 2, v2.31.0).
 *
 * The Periodic Table specimen drag carries:
 *  - application/x-periodic-element+json  (schema v3, exact values)
 *  - text/plain                          (human summary, fallback)
 * Cross-tab drag does not carry the custom MIME in every browser, so the
 * paste box accepts either the JSON or the plain-text summary.
 *
 * Honesty rule: an imported sample is a labelled element specimen on the
 * bench. It is NOT reacted, dissolved or put inside equipment by this code.
 */

export interface ElementSample {
  id: string
  symbol: string
  name: string
  atomicNumber: number | null
  particleFormula: string | null
  state: string
  amount: number | null
  unit: string | null
  massGrams: number | null
  temperatureK: number | null
  pressureAtm: number | null
  colorHex: string | null
  hazardNote: string | null
  source: 'drop-json' | 'drop-text' | 'paste-json' | 'paste-text'
  importedAt: number
}

const num = (v: unknown): number | null =>
  typeof v === 'number' && Number.isFinite(v) ? v : null
const str = (v: unknown): string | null =>
  typeof v === 'string' && v.trim() !== '' ? v.trim() : null

export function parseElementPayload(
  raw: string,
  source: ElementSample['source'],
): ElementSample | null {
  const text = raw.trim()
  if (!text) return null
  if (text.startsWith('{')) {
    try {
      const j = JSON.parse(text) as Record<string, unknown>
      if (j.schemaVersion !== 3) return null
      const symbol = str(j.symbol)
      const name = str(j.element)
      if (!symbol || !name || j.valid === false) return null
      return {
        id: `${symbol}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        symbol,
        name,
        atomicNumber: num(j.atomicNumber),
        particleFormula: str(j.particleFormula),
        state: str(j.state) ?? 'unknown',
        amount: num(j.selectedAmount),
        unit: str(j.selectedUnit),
        massGrams: num(j.massGrams),
        temperatureK: num(j.temperatureK),
        pressureAtm: num(j.pressureAtm),
        colorHex: str(j.colorHex),
        hazardNote: str(j.hazardNote),
        source,
        importedAt: Date.now(),
      }
    } catch {
      return null
    }
  }
  // Plain-text summary, e.g.:
  // Fe (Iron, Z=26) — Fe solid at 298 K (25 °C), 1 atm
  // Selected: 10 g
  // Mass: 10 g
  const head = /^([A-Z][a-z]?)\s*\(([^,]+),\s*Z=(\d+)\)\s*—\s*(\S+)\s+(\w+)(?:\s*\(estimated\))?\s+at\s+([\d.]+)\s*K/.exec(text)
  if (!head) return null
  const selected = /Selected:\s*([\d.]+)\s*(\S+)/.exec(text)
  const mass = /Mass:\s*([\d.]+)\s*g/.exec(text)
  return {
    id: `${head[1]}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    symbol: head[1],
    name: head[2].trim(),
    atomicNumber: Number(head[3]),
    particleFormula: head[4],
    state: head[5].toLowerCase(),
    amount: selected ? Number(selected[1]) : null,
    unit: selected ? selected[2] : null,
    massGrams: mass ? Number(mass[1]) : null,
    temperatureK: Number(head[6]),
    pressureAtm: null,
    colorHex: null,
    hazardNote: null,
    source,
    importedAt: Date.now(),
  }
}

export const ELEMENT_SAMPLES_KEY = 'chemistry-lab-element-samples-v1'

export function loadElementSamples(): ElementSample[] {
  try {
    const raw = localStorage.getItem(ELEMENT_SAMPLES_KEY)
    const parsed = raw ? (JSON.parse(raw) as ElementSample[]) : []
    return Array.isArray(parsed) ? parsed.filter((s) => s && s.symbol && s.name) : []
  } catch {
    return []
  }
}

export function saveElementSamples(samples: ElementSample[]): void {
  try {
    localStorage.setItem(ELEMENT_SAMPLES_KEY, JSON.stringify(samples))
  } catch {
    // storage full/blocked: samples stay for this session only
  }
}
