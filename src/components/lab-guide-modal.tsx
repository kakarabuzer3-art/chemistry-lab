"use client";

import { useEffect, useRef, useState } from "react";

export default function LabGuideModal() {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const closeRef = useRef<HTMLButtonElement | null>(null);
  const dialogRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) return;
    // v2.11 — focus management: autofocus the close button, trap Tab
    // inside the dialog, restore focus to the trigger on close.
    closeRef.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        return;
      }
      if (e.key !== "Tab" || !dialogRef.current) return;
      const focusables = Array.from(
        dialogRef.current.querySelectorAll<HTMLElement>(
          'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
        )
      ).filter((el) => !el.hasAttribute("disabled") && el.offsetParent !== null);
      if (!focusables.length) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      // Focus returns to the trigger that opened the guide.
      triggerRef.current?.focus();
    };
  }, [open]);

  return (
    <>
      <button
        type="button"
        ref={triggerRef}
        onClick={() => setOpen(true)}
        className="lab-guide-trigger"
        aria-haspopup="dialog"
        aria-expanded={open}
        title="Open Chemistry Lab Guide, Standards & Controls"
      >
        <span className="lab-guide-dot" aria-hidden="true" />
        <span>Lab Guide</span>
      </button>

      {open && (
        <div
          className="lab-guide-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="lab-guide-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setOpen(false);
          }}
        >
          <article className="lab-guide-dialog" ref={dialogRef}>
            <header className="lab-guide-header">
              <div>
                <span className="lab-guide-eyebrow">STANDARDS &amp; QUICK REFERENCE</span>
                <h2 id="lab-guide-title">Chemistry 3D Virtual Lab Guide</h2>
              </div>
              <button
                type="button"
                ref={closeRef}
                className="icon-button"
                onClick={() => setOpen(false)}
                aria-label="Close Lab Guide"
              >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="m6 6 12 12M18 6 6 18" />
                </svg>
              </button>
            </header>

            <div className="lab-guide-body">
              <section className="lab-guide-section">
                <h3>1. Interactive Bench Controls</h3>
                <ul>
                  <li>
                    <strong>Orbit &amp; Zoom:</strong> Drag the dark bench background to orbit; scroll to zoom to cursor.
                  </li>
                  <li>
                    <strong>Move Apparatus:</strong> Drag any beaker, flask, test tube, or burner across the bench (with live collision avoidance).
                  </li>
                  <li>
                    <strong>Rotate Apparatus:</strong> Hold <code>R</code> (or <code>Shift + R</code>) to rotate the active vessel, pipette, or thermometer.
                  </li>
                  <li>
                    <strong>Pipette Dropper:</strong> Left-click a vessel to <em>Pick</em> exact mL; right-click a target vessel to <em>Drop</em>.
                  </li>
                  <li>
                    <strong>Gas Syringe:</strong> Left-click a chamber to <em>Draw</em> exact mol; right-click a chamber to <em>Inject</em>. A mixed chamber gives only its dominant gas.
                  </li>
                  <li>
                    <strong>Diffusion Hose:</strong> Click a chamber&apos;s brass valve wheel, then a second valve — gas flows high pressure → low until equal.
                  </li>
                  <li>
                    <strong>Heating:</strong> Drag a vessel onto an active Lab Burner tripod grate or place it nearby for radiant heating.
                  </li>
                  <li>
                    <strong>Mixing (physical, colour only):</strong> Drop a different colour into a vessel and it sits as a visible top layer — it does <em>not</em> blend instantly. Select the vessel and hold <strong>Shake</strong> in the action dock (or hold <code>S</code>) to swirl it uniform: about 3–5 s for a 250 mL vessel, longer for bigger vessels. Or drag the vessel onto a <strong>Magnetic Stirrer</strong> (Heating &amp; Weighing) — a white stir bar spins inside at 200–1200 RPM and mixes hands-free. Boiling also mixes slowly on its own. Temperature is <em>not</em> layered — it blends instantly, so the thermometer reads one temperature throughout. Mixing never causes a chemical reaction.
                  </li>
                </ul>
              </section>

              <section className="lab-guide-section">
                <h3>2. Calibrated Apparatus &amp; Optical Standards</h3>
                <ul>
                  <li>
                    <strong>Griffin Beakers (DIN 12331 / ISO 3819):</strong> 0.5 mL to 15 L with integrated pour spouts and metric graduations.
                  </li>
                  <li>
                    <strong>Conical Flasks (DIN 12380 / ISO 1773):</strong> 0.5 mL to 15 L Erlenmeyer geometry for swirling and titration prep.
                  </li>
                  <li>
                    <strong>Magnetic Stirrer (DIN 12880):</strong> 180–260 mm stir plates, 200–1200 RPM. It is <em>not</em> a heater — it only spins the stir bar inside the vessel. The flask must be stirred while titrant drips in, or the endpoint reads wrong.
                  </li>
                  <li>
                    <strong>Round-Bottom Flasks (DIN 12347 / ISO 1773):</strong> 0.5 mL to 15 L spherical boiling flasks with stabilizing bench collars and spherical meniscus fill.
                  </li>
                  <li>
                    <strong>Gas &amp; Ionization Chamber (DIN 12463):</strong> 50 mL to 5 L sealed fused-quartz cell — it starts empty; gases are moved in by gas cylinder, gas syringe, or diffusion hose. Once filled it tracks melting/boiling points, phase (Solid/Liquid/Gas/Plasma), Ideal Gas pressure, RMS velocity, and released electrons (e⁻).
                  </li>
                  <li>
                    <strong>Gas Cylinders (ISO 9809):</strong> one separate cylinder per gas — H₂, O₂, Cl₂, N₂ — in 5 L / 10 L at 150 bar. Click a cylinder, then click a chamber to fill it with one 1× charge (~1 atm) — or use the Fill Chamber · 1× Charge button on the Gas Supply page.
                  </li>
                  <li>
                    <strong>Test Tubes (ISO 4142):</strong> 5 mL to 250 mL round-bottom borosilicate tubes with brushed pedestal collars.
                  </li>
                  <li>
                    <strong>Optics &amp; Meniscus:</strong> Borosilicate 3.3 glass (<code>n = 1.474</code>) paired with aqueous concave meniscus (<code>n = 1.333</code>).
                  </li>
                </ul>
              </section>

              <section className="lab-guide-section">
                <h3>3. Thermal Limits &amp; Flame Spectroscopy</h3>
                <ul>
                  <li>
                    <strong>Borosilicate 3.3 &amp; Fused-Quartz Safety Limits:</strong> Overheat shatter at <code>1150 °C</code> (Quartz Gas Chamber), <code>505 °C</code> (Beaker), <code>500 °C</code> (Round Flask), <code>485 °C</code> (Conical Flask), and <code>455 °C</code> (Test Tube); thermal shock shatter on sudden <code>ΔT &gt; 160 °C</code>. Gas cylinders are never heated — keep them off the burner and out of direct flame.
                  </li>
                  <li>
                    <strong>ITS-90 Thermometer Studio:</strong> 4 interchangeable metallurgy probes (Cryo Pt1000, Standard Pt1000, Type B Pt-Rh, and W-Re Optical Pyrometer) spanning <code>-273.15 °C</code> to <code>3650 °C</code>.
                  </li>
                  <li>
                    <strong>Lab Burner (800 W – 2500 W):</strong> 16 real-world lab gases (CH₄, O₂+CH₄, H₂, C₃H₈, C₂N₂+O₂, inert gases) plus 118 periodic table flame-test spectra.
                  </li>
                </ul>
              </section>
            </div>
          </article>
        </div>
      )}
    </>
  );
}
