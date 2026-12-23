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
                    <strong>Orbit &amp; Zoom — no limits:</strong> Drag the dark bench background to orbit around the pointed area; scroll zooms to your cursor anywhere — the ground has no border and no edge, equipment and tools can be placed and used as far out as you like, for everything we add in future too. Zoom out goes very far (about 22 wheel notches from home to the widest view), right-drag pans anywhere, double-click equipment or empty ground to set the focus point there. <strong>Timer:</strong> the small <strong>⏱ Timer</strong> chip at the bottom-left shows lab speed and the lab clock — click it to open the dial and presets (pause to 50×), Start/Stop and Reset clock; choosing a speed closes it back to the small chip. Thermometer and pH displays close with their ✕ button or Escape and stay closed until you pick the tool again. Heating, cooling, freezing, boiling and reactions run at Timer speed; the camera stays real-time.</li>
                  <li>
                    <strong>On a phone:</strong> tap an equipment card to add it to the bench (or drag the card up onto the bench), drag equipment with one finger to move it, drag the empty bench to orbit, and pinch with two fingers to zoom. The Timer chip sits at the top-right and the Recycle Bin under the Lab Guide on small screens.
                  </li>
                  <li>
                    <strong>Move Apparatus:</strong> Drag any beaker, flask, test tube, or burner across the bench (with live collision avoidance).
                  </li>
                  <li>
                    <strong>Rotate Apparatus:</strong> Tap or hold <code>R</code> to rotate any selected equipment — beaker, flask, stirrer, burner, balance, dropper, thermometer or pH probe (<code>Shift + R</code> turns the other way). A vessel sitting on a stirrer, burner or balance turns with it.
                  </li>
                  <li>
                    <strong>Pipette Dropper:</strong> hover a vessel and press <code>P</code> to <em>Pick</em> exact mL, <code>D</code> to <em>Drop</em> (or the Pick/Drop buttons). Clicks only aim — they never pick or drop liquid. Drag the dropper to the bench or a vessel to place it.
                  </li>
                  <li>
                    <strong>Liquid select + pH Meter:</strong> In the Dropper section, choose <em>Liquid</em> (Water, 0.1 M HCl, 0.1 M NaOH, 0.1 M AgNO₃, 0.1 M NaCl, or 0.1 M CuSO₄ solution) to load the dropper from stock, then Drop it into a vessel. Pick still draws liquid from a vessel. Select the <strong>pH Meter</strong> card and click a vessel to dip its probe: the HUD reads live pH on a 0–14 scale — red is acid, green near 7 is neutral, blue/purple is base. The small left display comes automatically when you select or pick up the meter — like a real pH meter it shows pH, zone, temperature (ATC), mV and a STABLE light; pick another tool and the probe stays dipped in the vessel, still reading — click the probe itself to pick it up again. Equal moles of strong acid and strong base neutralise to pH 7; adding water moves pH toward 7. The compound detail — which elements are inside, the bond type and why, molar mass, state, and melting/boiling points (mixtures list every component) — shows inside the control display, above the <strong>118 Elements · pH Explorer</strong>: search any element and see its related gas, solid and liquid (in water) substances with their pH. Remember the honest rule — pH is only for water solutions, so a pure gas or solid shows “Not applicable” with the reason, while its related solution shows a value labelled <em>Exact</em> (strong acid/base at the stated concentration) or <em>Typical</em> (normal school-lab value).
                  </li>
                  <li>
                    <strong>Equipment stays where you put it:</strong> every tool — dropper, spatula, thermometer, pH meter, gas syringe — stays in the lab until you remove it. Pick one tool and the others rest on the bench or stay dipped in their vessel; nothing disappears. Click a resting tool to pick it up, click the bench to place it there, click a vessel to dip/mount it there. <code>Escape</code> puts the tool in hand down resting. Only <code>Backspace</code> returns a tool to storage, and <code>Delete</code> sends selected bench equipment to the Recycle Bin. Tools you left in the lab are still there when you reload. <strong>Thermometer + pH Meter together:</strong> dip both probes at once — in the same vessel or different vessels — and their two displays sit side by side at the top-left, each labelled with the vessel it reads, so you can watch temperature and pH together. <strong>Spatula — moving solid (grams / kg):</strong> Liquid moves with the dropper, gas with the syringe, and <em>solid moves with the spatula</em>. Select the <strong>Spatula</strong> card, choose a <em>Solid</em> — sodium chloride NaCl, copper(II) sulfate crystals CuSO₄·5H₂O, sugar, sodium hydroxide pellets NaOH, or ice cubes — set the exact mass with the slider, pills or Exact box (0.1–1000 g, that is, up to 1 kg; the panel also shows kg, where 1000 g = 1 kg, and moles = grams ÷ molar mass), then press <strong>Pick</strong> (key <code>P</code>) to scoop it <em>from stock</em> and <strong>Drop</strong> (key <code>D</code>) to pour it into the selected vessel — repeat Pick→Drop and the pile keeps adding up (10 × 100 g = 1 kg). To take solid <em>out</em> of a vessel, jar or pan, click that pile with an empty spatula. To <em>weigh</em> like a real chemist: put the vessel on the Digital Balance, press <strong>TARE</strong> so it reads zero, then add solid — the balance shows the exact grams you added. You can also drop solid straight onto the balance pan. In liquid the solid <em>dissolves over time</em>: stirring, shaking or heating makes it faster, cold makes it slower, and there is an honest limit (solubility, e.g. about 35.9 g NaCl per 100 mL water) — extra solid stays as a labelled pile at the bottom until you add more water or heat. Dissolved NaOH pellets raise pH (and warm the water — dissolving NaOH releases heat), blue CuSO₄ crystals deepen the blue colour and give pH ≈ 4.2 at 0.1 M, NaCl and sugar stay neutral, and ice cubes melt at 0 °C while cooling the liquid. Solid dropped into an empty vessel just sits as a pile; add liquid later and it dissolves. The panel guides you in 4 steps — <strong>1 Choose solid, 2 Set grams, 3 Pick, 4 Drop</strong> — and the next step is highlighted. Hover a vessel or the balance pan and the panel tells you <em>“Pick from here”</em> (when it holds a solid pile) or <em>“Drop here”</em> (when the spatula is loaded), so you can pick solid from one place and drop it in another: stock → vessel, vessel → vessel, or onto the pan to weigh it. The spatula is the real double-ended lab type — spoon bowl one end, flat blade the other. <strong>Litmus paper — acid or base:</strong> select the <strong>Litmus Paper</strong> card (or press <code>P</code>) and a fresh strip comes into your hand — choose <em>red</em> or <em>blue</em> in step 1, <strong>Pick</strong> in step 2, then hover a vessel (<em>“Dip here”</em>) and click it or press <code>D</code> to <strong>Dip</strong> in step 3. Click the bench to rest the strip there; <code>Escape</code> parks it. The panel Dip button also works. Blue litmus turns <em>red in acid</em>, red litmus turns <em>blue in base</em>, and near neutral there is no clear change. Litmus is only an indicator — it tells acid/base and a rough range, never the exact pH; for the exact number use the pH Meter. Use a fresh strip for every test. <strong>Getting solid back out of liquid — two real lab methods:</strong> if the solid is <em>undissolved</em> (pile/precipitate), use <strong>filtration</strong>: drag the Filter Funnel onto any vessel mouth (beaker, conical flask, test tube, round flask or evaporating dish) so it seats there — or choose the Into vessel and press “Set funnel” — then choose/click the From source vessel and press FILTER (dragging the source vessel onto the seated funnel also filters); drag the funnel back to the bench to rest it in the ring of its retort stand — the funnel is clear glass with a long stem and a white pleated (folded) filter paper whose rim sits above the glass rim, and you can watch the liquid (filtrate) stream and drip through the paper (it darkens as it gets wet) into the receiver over a few seconds while the undissolved solid builds up on the paper as residue, which you can scoop with the spatula and weigh. Dissolved solid passes through the paper with the liquid, so for that use <strong>evaporation/crystallisation</strong>: put the solution in the Evaporating Dish (dropper), set the dish on the burner and heat gently — water evaporates, crystals form, and stopping before it is fully dry leaves crystals plus a little mother liquor. Turn the burner off before dryness; overheated dry crystals can scorch. Scoop the crystals with the spatula to recover exact grams. <strong>Storage — sealing and storing liquid, solid and gas:</strong> open the <strong>Storage</strong> category. The <strong>Reagent Bottle</strong> (250 mL) and <strong>Sample Vial</strong> (20 mL, for small samples and crystals) are glass bottles with a screw cap and a printed label that always shows what is inside and how much. Drag a vessel onto the bottle to <em>store</em> its liquid and solid, or drag the bottle onto a vessel to <em>pour</em> back — or use the panel: choose the vessel, Liquid (mL) or Solid (g), an exact amount (blank = all), then STORE or POUR. Click the cap (or the panel button) to <em>seal</em> it: a sealed bottle refuses every transfer — dropper and spatula included — until you open the cap again, exactly like a real reagent bottle. The mixture inside keeps its exact composition, so pouring it back gives the same pH. There is a vessel for every job: <strong>Wide-Mouth Jar</strong> (wide mouth, 1 kg solid / 1 L — solid fits easily, and the spatula can scoop/drop here), <strong>Storage Bucket</strong> (clear borosilicate glass so contents are visible, lid, 5 kg / 5 L, litre marks) and <strong>Carboy</strong> (10 L, liquid only — solid is refused at the small mouth; use Jar/Bucket for solid). In their panels, enter the exact amount <em>g/kg</em> or <em>mL/L</em> (blank = all); too much is refused, never silently reduced. Click the lid/cap to seal/open — a sealed vessel refuses every transfer, and every vessel has a large label showing the contents, amount and OPEN/SEALED. The <strong>Gas Cylinder</strong> (1 L steel, valve wheel + pressure gauge) holds pressurised gas — O₂, N₂, H₂, CO₂ or Cl₂ at 10 atm when full. Open the valve (click the red wheel), then FILL a Gas Chamber from the panel or drag the cylinder onto the chamber; the gauge falls as gas is used, and the gas syringe can draw straight from the cylinder too. Refill swaps in a full stock cylinder. Never heat a sealed bottle.
                  </li>
                  <li>
                    <strong>Gas Syringe:</strong> Left-click a chamber to <em>Draw</em> exact mol; right-click a chamber to <em>Inject</em>. A mixed chamber gives only its dominant gas.
                  </li>
                  <li>
                    <strong>Heating:</strong> Drag a vessel onto an active Lab Burner tripod grate or place it nearby for radiant heating.
                  </li>
                  <li>
                    <strong>Freezing (Lab Freezer):</strong> In <em>Heating &amp; Weighing</em>, double-click <strong>Lab Freezer</strong> to add it, drag a vessel into the open chest, choose a preset like <strong>-20 Freezer</strong> and cooling starts at once (or set the temperature and press <strong>START COOLING</strong>). Watch <strong>Actual</strong> temperature fall below zero. A thermometer dipped in the vessel reads the vessel; dropped directly into the freezer it reads <strong>freezer air</strong>. The slider goes from +10 °C down to <code>-273.15 °C</code> — absolute zero (0 K), the coldest possible; nothing can be colder. Presets: Freezer −20 °C, Ultra-low −80 °C, Liquid nitrogen −196 °C, Helium −269 °C. Switch <strong>°C / °F / K</strong> any time — conversions are exact (K = °C + 273.15, °F = °C × 9/5 + 32), so 0 °C = 32 °F = 273.15 K and −40 °C = −40 °F. Water freezes at exactly 0 °C: the temperature pauses there while ice forms (latent heat), the surface turns pale and frosty, and ice takes about 9% more space. Solutions freeze a little below 0 °C. A frozen vessel is solid — the dropper cannot pick it, the pH probe honestly shows <strong>FROZEN · NO READING</strong>, and the stir bar stalls. Take it out or warm it on the burner and it melts at the same point. Element freezing points: helium −272.2 °C (needs pressure), hydrogen −259.2 °C, neon −248.6 °C, oxygen −218.8 °C, nitrogen −210.0 °C, mercury −38.8 °C. Careful: a hot vessel plunged into deep cold can crack from thermal shock, and glass itself fails below about −196 °C. Every vessel badge shows both limits together — <strong>Breaks below −196 °C · above 505 °C</strong> (borosilicate glass, liquid-nitrogen safe; cool and warm it slowly, in steps under 100 °C). Other real limits: a <strong>pH probe must never freeze</strong> (below 0 °C its glass bulb can crack — below −5 °C it breaks and must be replaced), dropper/syringe plastic goes brittle below −20 °C, the PTFE stir bar works −200…+260 °C, and the balance only reads truly between +10…+30 °C. Freezer settings like a real lab freezer: <strong>Cooling power dimmer</strong> (low power = slower cooling and it cannot reach deep temperatures), <strong>Lid</strong> (closed cools much faster; open lid leaks cold and builds frost), <strong>Defrost</strong> (melts frost, cooling pauses briefly), <strong>High-temp alarm</strong> (warns if the chamber warms above your alarm temperature), <strong>Display AIR/SAMPLE</strong> (chamber air vs the vessel inside), <strong>Eco</strong> (half compressor power) and <strong>Lock</strong> (nobody can change the controls).
                  </li>
                  <li>
                    <strong>Mixing (physical, colour only):</strong> Drop a different colour into a vessel and it sits as a visible top layer — it does <em>not</em> blend instantly. Select the vessel and hold <strong>Shake</strong> in the action dock (or hold <code>S</code>) to swirl it uniform: about 3–5 s for a 250 mL vessel, longer for bigger vessels. Or drag the vessel onto a <strong>Magnetic Stirrer</strong> (Heating &amp; Weighing) — the graphite-and-steel machine like the burner — a white stir bar spins inside at 200–1200 RPM and mixes hands-free — watch the liquid swirl into a vortex (deeper at higher RPM) with white foam arms orbiting the surface and streaks racing around the wall. The stirrer also has controls on its own body: click the brass power button, drag the speed knob up/down; the big gold comet marker on its steel top plate orbits with the bar, the gold light rings glow while it runs (dark when off), and the motor hum + liquid swirl sound rise with speed (the Sound chip in the stirrer panel shows On/Off — tap it to mute or unmute). Boiling also mixes slowly on its own. Temperature is <em>not</em> layered — it blends instantly, so the thermometer reads one temperature throughout. Mixing homogenises colour and composition; colour-change reactions are not in this foundation step.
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
                    <strong>Magnetic Stirrer (DIN 12880):</strong> 180–260 mm stir plates, 200–1200 RPM. It is <em>not</em> a heater — it only spins the stir bar inside the vessel. Stirring mixes layered liquids hands-free until the colour is uniform.
                  </li>
                  <li>
                    <strong>Round-Bottom Flasks (DIN 12347 / ISO 1773):</strong> 0.5 mL to 15 L spherical boiling flasks with stabilizing bench collars and spherical meniscus fill.
                  </li>
                  <li>
                    <strong>Gas &amp; Ionization Chamber (DIN 12463):</strong> 50 mL to 5 L sealed fused-quartz cell — it starts empty; gas can only move between chambers that already hold it, using the gas syringe. Once filled it tracks melting/boiling points, phase (Solid/Liquid/Gas/Plasma), Ideal Gas pressure, RMS velocity, and released electrons (e⁻).
                  </li>
                  <li>
                    <strong>Test Tubes (ISO 4142):</strong> 5 mL to 250 mL round-bottom borosilicate tubes with brushed pedestal collars.
                  </li>
                  <li>
                    <strong>Optics &amp; Meniscus:</strong> Borosilicate 3.3 glass (<code>n = 1.474</code>) paired with aqueous concave meniscus (<code>n = 1.333</code>). Read the volume at the dark meniscus ring's front edge — it sits exactly on the graduation tick for the liquid inside.
                  </li>
                </ul>
              </section>

              <section className="lab-guide-section">
                <h3>3. Thermal Limits &amp; Flame Spectroscopy</h3>
                <ul>
                  <li>
                    <strong>Borosilicate 3.3 &amp; Fused-Quartz Safety Limits:</strong> Overheat shatter at <code>1150 °C</code> (Quartz Gas Chamber), <code>505 °C</code> (Beaker), <code>500 °C</code> (Round Flask), <code>485 °C</code> (Conical Flask), and <code>455 °C</code> (Test Tube); thermal shock shatter on a sudden temperature jump (ΔT limit per vessel, 160 °C for glassware, 280 °C for the quartz chamber). The limit is absolute: glass reaching its break temperature always shatters. In an empty vessel the thermometer honestly reads <strong>NO LIQUID · GLASS/AIR TEMP</strong>, and the HUD, vessel badge and panel show the same temperature (rounding may differ by 0.1 °C). A probe dipped in a vessel on a lit burner reads the vessel, never the flame; only a probe held in open flame (no vessel) reads <strong>FLAME TEMP</strong>.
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
