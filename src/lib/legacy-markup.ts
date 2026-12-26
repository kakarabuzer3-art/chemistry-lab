// Clean UI markup with Multi-Page Control Room (Categories -> Measurement Equipments Sub-Page)
// Built with 2x2 Equipment Grid, Corner '+' Buttons, Inline mL Selectors, and Clean Dock (No Recycle Bin)
export const legacyMarkup = `<main class="app-shell">
    <section id="scene" class="scene" aria-label="Interactive 3D chemistry apparatus laboratory scene">
      <div class="scene-loading" id="scene-loading" role="status">
        <span class="loading-ring" aria-hidden="true"></span>
        <span>Preparing your chemistry lab…</span>
      </div>

      <!-- In-Lab Floating Recycle Hub (Directly on 3D Lab Bench, Outside Control Room) -->
      <button class="lab-recycle-hub" id="recycle-trigger" type="button" aria-expanded="false" aria-controls="recycle-drawer" title="Open Lab Recycle Bin">
        <span class="hub-trash-icon" aria-hidden="true">
          <svg viewBox="0 0 24 24"><path d="M4 7h16M9 7V4h6v3m-9 0 1 13h10l1-13M10 11v5m4-5v5"/></svg>
        </span>
        <span class="hub-label">Recycle Bin</span>
        <span class="hub-count" id="recycle-count">0</span>
      </button>



      <!-- Mini Thermometer HUD (v2.12 — compact 232 px: hero + unit chip + gauge + Kelvin line; tiles/ticker/flange moved to the Studio dock page) -->
      <div class="thermometer-telemetry-chassis thermometer-floating-hud" id="thermometer-hud" hidden>
        <div class="telemetry-screen-bezel">
          <div class="telemetry-mini-top-row">
            <button class="telemetry-soft-btn soft-sw1 is-active" id="telemetry-btn-sw1" type="button" title="Active scale: Celsius (°C) · Click for Fahrenheit (°F)">°C</button>
            <button class="telemetry-chassis-exit" id="thermometer-exit-btn" type="button" aria-label="Close thermometer display" title="Close display (Esc)">✕</button>
          </div>
          <div class="telemetry-hero-temp-row">
            <div class="telemetry-hero-value" id="thermometer-temp-display">
              <span id="temp-celsius">21.50</span>
            </div>
            <div class="telemetry-hero-unit-tag" id="telemetry-hero-unit-tag">°C (Celsius)</div>
            <div class="telemetry-sub-hero-num" id="telemetry-sub-k-readout">294.65 K</div>
          </div>
          <div class="telemetry-top-bar-area">
            <div class="telemetry-scale-ticks" id="telemetry-scale-ticks">
              <span>0°</span>
              <span>250°</span>
              <span>500°</span>
              <span>750°</span>
              <span>1000°C</span>
            </div>
            <div class="telemetry-sweeping-gauge-track">
              <div class="telemetry-sweeping-gauge-fill" id="telemetry-sweeping-fill" style="width: 25%;"></div>
              <div class="telemetry-scale-cursor" id="telemetry-scale-cursor" style="left: 25%;"></div>
            </div>
            <span class="telemetry-gauge-label" id="telemetry-gauge-zone-label">ROOM TEMP · 0–1000°C</span>
            <span class="telemetry-gauge-label thermometer-vessel-label" id="thermometer-vessel-label">THERMOMETER</span>
          </div>

          <!-- Compatibility elements for existing JS selectors -->
          <span id="thermometer-metallurgy-pill" style="display:none;"></span>
          <span id="thermometer-state-pill" style="display:none;"></span>
          <span id="thermometer-sub-temp-display" style="display:none;"><span id="temp-sub-readout"></span></span>
          <button type="button" tabindex="-1" aria-hidden="true" id="unit-btn-c" style="display:none;"></button>
          <button type="button" tabindex="-1" aria-hidden="true" id="unit-btn-f" style="display:none;"></button>
          <button type="button" tabindex="-1" aria-hidden="true" id="unit-btn-k" style="display:none;"></button>
          <button type="button" tabindex="-1" aria-hidden="true" id="unit-btn-all" style="display:none;"></button>
        </div>
      </div>

      <!-- Mini pH Meter HUD (v2.15.8 — small cute real-meter display:
           pH + zone + ATC temp + mV + STABLE only; compound detail lives
           in the control panel. Shows on select/pickup/dip, closes on
           park/✕/Escape/other tool) -->
      <div class="ph-floating-hud" id="ph-hud" hidden>
        <div class="ph-hud-top-row">
          <span class="ph-hud-chip">pH METER</span>
          <span class="ph-stable" id="ph-stable"><span class="ph-stable-dot"></span>STABLE</span>
          <button class="telemetry-chassis-exit" id="ph-exit-btn" type="button" aria-label="Close pH display" title="Close display (Esc)">✕</button>
        </div>
        <div class="ph-hero-row">
          <div class="ph-hero-value" id="ph-value-display">--.-</div>
          <div class="ph-hero-meta">
            <strong id="ph-zone-label">DIP PROBE IN LIQUID</strong>
            <span id="ph-target-label">No vessel selected</span>
            <span class="ph-hplus" id="ph-hplus-label">No liquid — no reading</span>
          </div>
        </div>
        <div class="ph-meter-row">
          <span id="ph-temp-label">--.- °C · ATC</span>
          <span id="ph-mv-label">--- mV</span>
        </div>
        <div class="ph-scale" aria-hidden="true">
          <span class="ph-scale-marker" id="ph-scale-marker"></span>
        </div>
        <div class="ph-scale-ticks" aria-hidden="true"><span>0 ACID</span><span>3</span><span>7 NEUTRAL</span><span>11</span><span>14 BASE</span></div>
        <div class="ph-hud-note" id="ph-liquid-label">Click a vessel to dip the probe</div>
      </div>

      <!-- Drag Ghost for Pointer (Shows structure in control room, transitions to 3D on stage) -->
      <div class="drag-ghost" id="drag-ghost" aria-hidden="true">
        <span class="drag-ghost-icon" id="drag-ghost-icon">
          <svg viewBox="0 0 24 24" fill="none" id="drag-ghost-svg" aria-hidden="true">
            <path d="M6 4h12l-1.2 15H7.2L6 4Z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>
            <path d="M7 7h10M8.5 10h7M9 14h6" stroke="currentColor" stroke-width="1.1" stroke-linecap="round"/>
            <path d="M5 3h14" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
          </svg>
        </span>
        <span class="drag-ghost-title" id="drag-ghost-title">250 mL Beaker</span>
      </div>
    </section>

      <div id="nose-hud" hidden role="status" aria-live="polite" style="position:absolute;left:14px;bottom:64px;z-index:33;width:min(350px,calc(100vw - 28px));background:rgba(6,26,24,.96);border:2px solid rgba(216,185,120,.8);border-radius:18px;padding:14px 16px;color:#e7f5ef;font:14px/1.4 system-ui;box-shadow:0 12px 34px rgba(0,0,0,.45)">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><div style="font-weight:900;letter-spacing:.05em;font-size:15px">👃 SMELL NOSE</div><button id="nose-hud-close" type="button" aria-label="Close smell card" style="background:rgba(255,255,255,.1);border:1px solid rgba(255,255,255,.3);color:#fff;border-radius:99px;width:30px;height:30px;cursor:pointer;font-size:15px">✕</button></div>
        <div id="nose-steps" style="display:flex;gap:6px;margin:10px 0;flex-wrap:wrap;font:800 11.5px system-ui"><span style="background:#d8b978;color:#12312c;border-radius:99px;padding:5px 9px">1 · Pick nose ✓</span><span style="background:rgba(255,255,255,.13);border-radius:99px;padding:5px 9px">2 · Hover or click a beaker</span><span style="background:rgba(255,255,255,.13);border-radius:99px;padding:5px 9px">3 · Read smell here</span></div>
        <div id="nose-hud-vessel" style="font:800 12px system-ui;color:#d8b978;letter-spacing:.04em">No beaker yet</div>
        <div id="nose-hud-smell" style="font:900 21px/1.25 system-ui;margin:4px 0">Move the nose over a beaker</div>
        <div id="nose-hud-intensity" style="font:800 14px system-ui;color:#fbbf24"></div>
        <div id="nose-hud-text" style="margin-top:6px;line-height:1.4"></div>
      </div>
      <button id="atom-lens-btn" type="button" aria-pressed="false" title="Atom Filter Lens" style="position:absolute;left:12px;top:104px;z-index:31;background:rgba(8,30,28,.92);color:#e7f5ef;border:1px solid rgba(216,185,120,.7);border-radius:99px;padding:8px 12px;font:700 13px system-ui;cursor:pointer">⚛ Atom Lens</button>
      <div id="atom-lens-summary" hidden style="position:absolute;left:132px;top:104px;z-index:31;display:flex;align-items:center;gap:8px;max-width:min(430px,calc(100vw - 28px));background:rgba(6,26,24,.88);border:1px solid rgba(216,185,120,.55);border-radius:99px;padding:6px 7px 6px 12px;color:#e7f5ef;font:700 12px system-ui;box-shadow:0 6px 20px rgba(0,0,0,.30)"><span id="atom-lens-summary-text">⚛ 0 substances · Atoms 0 · e⁻ 0</span><button id="atom-lens-details-btn" type="button" aria-expanded="false" aria-controls="atom-lens-panel" style="background:rgba(216,185,120,.95);color:#12312c;border:0;border-radius:99px;padding:6px 10px;font:800 12px system-ui;cursor:pointer;white-space:nowrap">Details</button></div>
      <div id="atom-lens-layer" hidden style="position:absolute;inset:0;pointer-events:none;z-index:23;overflow:hidden;background:radial-gradient(ellipse at 50% 42%,rgba(45,212,191,.10),rgba(8,47,73,.20) 62%,rgba(2,20,28,.38));backdrop-filter:saturate(1.35) hue-rotate(-8deg);box-shadow:inset 0 0 0 2px rgba(216,185,120,.55),inset 0 0 90px rgba(45,212,191,.28)">
        <style>@keyframes atomFloat{0%{transform:translate(-50%,-50%) translateY(0)}50%{transform:translate(-50%,-50%) translateY(-14px)}100%{transform:translate(-50%,-50%) translateY(0)}}@keyframes electronOrbit{from{transform:rotate(0deg) translateX(17px) rotate(0deg)}to{transform:rotate(360deg) translateX(17px) rotate(-360deg)}}@keyframes atomOrbit{from{transform:translate(-50%,-50%) rotate(0deg) translateX(var(--r,44px)) rotate(0deg)}to{transform:translate(-50%,-50%) rotate(360deg) translateX(var(--r,44px)) rotate(-360deg)}}@keyframes flowRise{0%{margin-top:6px;opacity:.75}50%{margin-top:-8px;opacity:1}100%{margin-top:6px;opacity:.75}}@keyframes emitRise{0%{transform:translateY(26px) scale(.82);opacity:0}14%{opacity:1}78%{opacity:.95}100%{transform:translateY(-115px) scale(1.08);opacity:0}}@keyframes emitReturn{0%{transform:translateY(-115px) scale(1.08);opacity:0}14%{opacity:1}78%{opacity:.95}100%{transform:translateY(26px) scale(.82);opacity:0}}</style>
        <div style="position:absolute;inset:0;background-image:linear-gradient(rgba(125,211,252,.10) 1px,transparent 1px),linear-gradient(90deg,rgba(125,211,252,.10) 1px,transparent 1px);background-size:44px 44px"></div>
        <div id="atom-lens-particles" style="position:absolute;inset:0"></div><div id="atom-lens-emissions" aria-hidden="true" style="position:absolute;inset:0;overflow:hidden"></div>
        <div id="atom-lens-legend" style="position:absolute;left:14px;bottom:14px;max-width:min(520px,calc(100vw - 28px));background:rgba(6,26,24,.88);border:1px solid rgba(216,185,120,.55);border-radius:99px;padding:6px 10px;color:#e7f5ef;font:700 12px/1.45 system-ui;pointer-events:auto"></div>
      </div>
      <div id="atom-lens-labels" aria-hidden="true" style="position:absolute;inset:0;pointer-events:none;z-index:24;overflow:hidden"></div>
      <div id="atom-lens-panel" hidden style="position:absolute;left:224px;top:148px;z-index:32;width:min(390px,calc(100vw - 28px));max-height:50dvh;overflow:auto;background:rgba(6,26,24,.94);border:1px solid rgba(216,185,120,.65);border-radius:16px;padding:12px;color:#e7f5ef;font:13px/1.45 system-ui;box-shadow:0 10px 30px rgba(0,0,0,.4)">
        <div id="atom-lens-sheet-handle" title="Swipe down to close details" style="width:52px;height:5px;border-radius:99px;background:rgba(216,185,120,.75);margin:0 auto 8px;touch-action:none;cursor:grab"></div><div id="atom-lens-sheet-head" style="display:flex;justify-content:space-between;align-items:center;gap:8px;touch-action:none"><strong style="letter-spacing:.05em">⚛ ATOM FILTER LENS</strong><button id="atom-lens-close" type="button" aria-label="Close Atom Lens details" title="Close details — layer stays on" style="background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.25);border-radius:99px;color:#fff;font-size:16px;cursor:pointer;width:34px;height:34px;flex:none;position:relative;z-index:2">✕</button></div>
        <label style="display:flex;gap:7px;align-items:center;margin:8px 0"><input id="atom-lens-electrons" type="checkbox"> Show electrons (sample molecules)</label>
        <div id="atom-lens-body">Open lens to count substances, atoms and electrons.</div>
      </div>
      <div id="nose-particles" aria-hidden="true" style="position:absolute;inset:0;pointer-events:none;z-index:25;overflow:hidden"></div>
    <!-- Sleek Studio Control Dock (Right Side · Ergonomic Multi-Page Control Room) -->
    <aside class="control-panel is-right is-compact" id="control-panel" aria-label="Lab controls dock">
      <header class="panel-header">
        <div class="panel-heading">
          <span class="panel-kicker">CHEMISTRY LAB <span class="version-text">v2.49.2</span></span>
          <h2 id="panel-main-title">Tools &amp; Bench</h2>
          <!-- v2.9 — one-line bench status (replaces the removed Stage Inventory list) -->
          <span class="bench-status" id="bench-status">Bench is empty</span>
          <a class="saved-lab-link" id="saved-lab-link" href="/" hidden>Open saved lab</a>
        </div>
        <!-- v2.11 — dock header quick actions: sound mute, next to collapse -->
        <button class="icon-button" id="lab-sound-toggle" type="button" aria-label="Lab sounds" aria-pressed="true" title="Lab sounds on/off">🔊</button>
        <button class="icon-button panel-collapse" id="panel-collapse" type="button" aria-label="Collapse controls" aria-expanded="true" aria-controls="control-panel" title="Collapse controls">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg>
        </button>
      </header>

      <div class="panel-content">
        <!-- ========================================== -->
        <!-- VIEW PAGE 1: CATEGORIES ROOT MENU           -->
        <!-- ========================================== -->
        <div class="dock-page is-active" id="dock-page-categories">
          <div class="category-list-header">
            <span class="section-eyebrow">EQUIPMENT</span>
          </div>

          <div class="category-cards-stack" role="region" aria-label="Equipment categories">
            <!-- Main Category Button: Measurement Equipments (Same sleek card design as apparatus!) -->
            <button class="category-nav-card" id="cat-card-measuring" type="button" aria-label="Open Measurement Equipment">
              <div class="cat-card-left">
                <span class="cat-card-icon">
                  <svg viewBox="0 0 24 24" fill="none" class="m-svg" aria-hidden="true">
                    <path d="M6 4h12l-1.2 15H7.2L6 4Z" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>
                    <path d="M7 7.5h10M8.5 11h7" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/>
                    <path d="M5 3.5h14" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>
                  </svg>
                </span>
                <div class="cat-card-text">
                  <strong class="cat-card-title">Measurement Equipment</strong>
                </div>
              </div>
              <div class="cat-card-right">
                <span class="cat-card-arrow" aria-hidden="true">
                  <svg viewBox="0 0 24 24" fill="none"><path d="m9 18 6-6-6-6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>
                </span>
              </div>
            </button>

            <!-- Category Button: Heating & Weighing -->
            <button class="category-nav-card" id="cat-card-heating" type="button" aria-label="Open Heating and Weighing">
              <div class="cat-card-left">
                <span class="cat-card-icon">
                  <svg viewBox="0 0 24 24" fill="none" class="m-svg" aria-hidden="true">
                    <path d="M12 2.5c2.2 3.2 4.5 5.6 4.5 9a4.5 4.5 0 1 1-9 0c0-2.1 1-4 2.4-5.7.2 1.4 1.1 2.4 2.1 2.7 0-2.3.4-4.2 0-6Z" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>
                    <path d="M7 20.5h10M9 17.5h6M10.5 17.5v3M13.5 17.5v3" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
                  </svg>
                </span>
                <div class="cat-card-text">
                  <strong class="cat-card-title">Heating &amp; Weighing</strong>
                </div>
              </div>
              <div class="cat-card-right">
                <span class="cat-card-arrow" aria-hidden="true">
                  <svg viewBox="0 0 24 24" fill="none"><path d="m9 18 6-6-6-6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>
                </span>
              </div>
            </button>

            <!-- Category Button: Storage (v2.25.0) -->
            <button class="category-nav-card" id="cat-card-storage" type="button" aria-label="Open Storage">
              <div class="cat-card-left">
                <span class="cat-card-icon">
                  <svg viewBox="0 0 24 24" fill="none" class="m-svg" aria-hidden="true">
                    <path d="M10 3h4M10 3v3l-2.5 3v10a2 2 0 0 0 2 2h5a2 2 0 0 0 2-2V9L14 6V3" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>
                    <path d="M7.5 14h9" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/>
                  </svg>
                </span>
                <div class="cat-card-text">
                  <strong class="cat-card-title">Storage</strong>
                </div>
              </div>
              <div class="cat-card-right">
                <span class="cat-card-arrow" aria-hidden="true">
                  <svg viewBox="0 0 24 24" fill="none"><path d="m9 18 6-6-6-6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>
                </span>
              </div>
            </button>

          </div>
        </div>

        <!-- ========================================== -->
        <!-- VIEW PAGE 2: MEASUREMENT EQUIPMENTS SUB-PAGE -->
        <!-- ========================================== -->
        <div class="dock-page" id="dock-page-measuring" hidden>
          <!-- Navigation Back Bar -->
          <div class="subpage-nav-bar">
            <button class="subpage-back-button" id="measuring-back-btn" type="button" title="Return to Categories">
              <svg viewBox="0 0 24 24" fill="none" class="back-svg" aria-hidden="true"><path d="m15 18-6-6 6-6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>
              <span>Back to Categories</span>
            </button>
          </div>

          <div class="subpage-header" id="measuring-subpage-header">
            <div class="subpage-header-left">
              <span class="subpage-header-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none" class="m-svg">
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>
                  <path d="M14 2v6h6" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>
                  <path d="M8 13h8M8 17h6M8 9h2" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>
                </svg>
              </span>
              <span class="section-eyebrow subpage-title-text">MEASURING EQUIPMENT</span>
            </div>
            <div class="subpage-header-right">
              <span class="version-text">v2.49.2 · 2026-12-26</span>
              <button class="subpage-dropdown-arrow" id="measuring-dropdown-toggle" type="button" aria-label="Hide equipment grid" aria-expanded="true">
                <svg viewBox="0 0 24 24" fill="none" class="arrow-svg"><path d="m6 9 6 6 6-6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>
              </button>
            </div>
          </div>

          <!-- Measuring Equipment 2-by-2 Grid (Equal Margin, Equal Padding & Balanced Symmetry) -->
          <div class="equipment-info" aria-live="polite"><strong class="equipment-info-title">Tap any equipment</strong><p>Its simple meaning, use, exact values and safety will show here. Press the green Add button for the selected equipment.</p></div>
          <div class="measuring-grid" role="region" aria-label="Measurement equipment list">
            <!-- Card 1: Griffin Beaker -->
            <article class="measuring-card" id="card-beaker" data-type="beaker" tabindex="0" role="button" aria-label="Select Beaker (Griffin Low Form)">
              <div class="card-header-row">
                <div class="card-type-icon">
                  <svg viewBox="0 0 24 24" fill="none" class="m-svg" aria-hidden="true">
                    <path d="M6 4h12l-1.2 15H7.2L6 4Z" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>
                    <path d="M7 7.5h10M8.5 11h7" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/>
                    <path d="M5 3.5h14" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>
                  </svg>
                </div>
              </div>
              <div class="card-info">
                <strong class="card-title">Beaker</strong>
              </div>
            </article>

            <!-- Card 2: Conical Flask -->
            <article class="measuring-card is-active" id="card-flask" data-type="flask" tabindex="0" role="button" aria-label="Select Conical Flask (Erlenmeyer Narrow)">
              <div class="card-header-row">
                <div class="card-type-icon">
                  <svg viewBox="0 0 24 24" fill="none" class="m-svg" aria-hidden="true">
                    <path d="M9 3.5h6M10 3.5v4l-4.8 11c-.7 1.6.4 3.5 2.2 3.5h11.2c1.8 0 2.9-1.9 2.2-3.5L14 7.5V3.5" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>
                    <path d="M8.5 14.5h7M7.5 18h9" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/>
                  </svg>
                </div>
              </div>
              <div class="card-info">
                <strong class="card-title">Conical Flask</strong>
              </div>
            </article>

            <!-- Card 3: Pipette Dropper -->
            <article class="measuring-card" id="card-dropper" data-type="dropper" tabindex="0" role="button" aria-label="Select Dropper (Calibrated Volumetric)">
              <div class="card-header-row">
                <div class="card-type-icon dropper-accent">
                  <svg viewBox="0 0 24 24" fill="none" class="m-svg" aria-hidden="true">
                    <path d="M14 4l6 6M17 7l-9 9-4 1 1-4 9-9" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
                    <path d="M4 20l-1 1" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
                  </svg>
                </div>
                <span class="card-badges">
                  <span class="card-standard-badge" id="pipette-dock-badge">1 mL Dose</span>
                </span>
              </div>
              <div class="card-info">
                <strong class="card-title">Dropper</strong>
              </div>
            </article>

            <!-- Card 3b: Lab Spatula (v2.17.0 — solid handling, exact grams) -->
            <article class="measuring-card" id="card-spatula" data-type="spatula" tabindex="0" role="button" aria-label="Select Spatula (Solid, exact grams)">
              <div class="card-header-row">
                <div class="card-type-icon spatula-accent">
                  <svg viewBox="0 0 24 24" fill="none" class="m-svg" aria-hidden="true">
                    <path d="M13.5 10.5 20 4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
                    <path d="M17.5 3.5 20.5 6.5" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>
                    <ellipse cx="8" cy="16" rx="5.2" ry="3.4" transform="rotate(-38 8 16)" stroke="currentColor" stroke-width="1.6"/>
                    <circle cx="7" cy="15" r="0.9" fill="currentColor"/>
                    <circle cx="9.5" cy="17.5" r="0.8" fill="currentColor"/>
                    <circle cx="5.5" cy="17.8" r="0.7" fill="currentColor"/>
                  </svg>
                </div>
                <span class="card-badges">
                  <span class="card-standard-badge" id="spatula-dock-badge">5.00 g Dose</span>
                </span>
              </div>
              <div class="card-info">
                <strong class="card-title">Spatula</strong>
              </div>
            </article>

            <!-- Card 4: Smart Modular Thermometer (118 Elements Multi-Range Hub) -->
            <article class="measuring-card" id="card-thermometer" data-type="thermometer" tabindex="0" role="button" aria-label="Select Smart Thermometer Hub">
              <div class="card-header-row">
                <div class="card-type-icon thermometer-accent">
                  <svg viewBox="0 0 24 24" fill="none" class="m-svg" aria-hidden="true">
                    <path d="M14 14.76V5a2 2 0 1 0-4 0v9.76a4 4 0 1 0 4 0Z" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>
                    <path d="M12 9v6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
                    <circle cx="12" cy="17" r="1.6" fill="currentColor"/>
                    <path d="M10 7h1.5M10 9h1.5M10 11h1.5" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/>
                  </svg>
                </div>
              </div>
              <div class="card-info">
                <strong class="card-title">Thermometer</strong>
              </div>
            </article>

            <!-- Card 5: pH Meter (v2.15 — thermometer twin, directly after Thermometer) -->
            <article class="measuring-card" id="card-ph" data-type="phmeter" tabindex="0" role="button" aria-label="Select pH Meter">
              <div class="card-header-row">
                <div class="card-type-icon ph-accent">
                  <svg viewBox="0 0 24 24" fill="none" class="m-svg" aria-hidden="true">
                    <path d="M9 3h6M10 3v7l-4.5 8.2A2.4 2.4 0 0 0 7.6 22h8.8a2.4 2.4 0 0 0 2.1-3.8L14 10V3" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>
                    <path d="M7.5 15h9" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>
                    <path d="M10 18.2c1.2-1 2.8-1 4 0" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/>
                  </svg>
                </div>
                <span class="card-badges"><span class="card-standard-badge">pH 0–14</span></span>
              </div>
              <div class="card-info">
                <strong class="card-title">pH Meter</strong>
              </div>
            </article>


            <!-- Card 5b: Litmus Paper (v2.21.0 — red/blue indicator strips) -->
            <article class="measuring-card" id="card-litmus" data-type="litmus" tabindex="0" role="button" aria-label="Select Litmus Paper (acid or base test)">
              <div class="card-header-row">
                <div class="card-type-icon litmus-accent">
                  <svg viewBox="0 0 24 24" fill="none" class="m-svg" aria-hidden="true">
                    <rect x="5" y="3" width="5" height="18" rx="1" stroke="currentColor" stroke-width="1.6"/>
                    <rect x="14" y="3" width="5" height="18" rx="1" stroke="currentColor" stroke-width="1.6"/>
                    <path d="M5 15h5M14 15h5" stroke="currentColor" stroke-width="1.4"/>
                  </svg>
                </div>
              </div>
              <div class="card-info">
                <strong class="card-title">Litmus Paper</strong>
              </div>
            </article>


            <!-- Card: Smell Nose (v2.45.0) -->
            <article class="measuring-card" id="card-nose" data-type="nose" tabindex="0" role="button" aria-label="Select Smell Nose">
              <div class="card-header-row">
                <div class="card-type-icon">
                  <svg viewBox="0 0 24 24" fill="none" class="m-svg" aria-hidden="true"><path d="M12 3c1 4 3.5 7 3.5 10.2A3.5 3.5 0 0 1 12 16.7a3.5 3.5 0 0 1-3.5-3.5C8.5 10 11 7 12 3Z" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M8.8 19.5c1 .8 2.1 1.2 3.2 1.2s2.2-.4 3.2-1.2M5 9c-1 .8-1.6 1.8-1.8 3M19 9c1 .8 1.6 1.8 1.8 3" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>
                </div>
                <span class="card-badges"><span class="card-standard-badge">Waft only</span></span>
              </div>
              <div class="card-info"><strong class="card-title">Smell Nose</strong></div>
            </article>

            <!-- Card 5c: Filtration Funnel (v2.21.0 — undissolved solid out of liquid) -->
            <article class="measuring-card" id="card-funnel" data-type="funnel" tabindex="0" role="button" aria-label="Select Filtration Funnel with filter paper">
              <div class="card-header-row">
                <div class="card-type-icon funnel-accent">
                  <svg viewBox="0 0 24 24" fill="none" class="m-svg" aria-hidden="true">
                    <path d="M4 4h16l-6.5 8v6l-3 2v-8L4 4Z" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>
                    <path d="M7 8h10" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/>
                  </svg>
                </div>
                <span class="card-badges"><span class="card-standard-badge">Filter</span></span>
              </div>
              <div class="card-info">
                <strong class="card-title">Filter Funnel</strong>
              </div>
            </article>

            <!-- Card 5d: Evaporating Dish (v2.21.0 — dissolved solid back as crystals) -->
            <article class="measuring-card" id="card-dish" data-type="dish" tabindex="0" role="button" aria-label="Select Evaporating Dish (crystallisation)">
              <div class="card-header-row">
                <div class="card-type-icon dish-accent">
                  <svg viewBox="0 0 24 24" fill="none" class="m-svg" aria-hidden="true">
                    <path d="M3 10h18c0 5-4 9-9 9s-9-4-9-9Z" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>
                    <path d="M8 6c0-1.5 1.5-1.5 1.5-3M13 6c0-1.5 1.5-1.5 1.5-3" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/>
                  </svg>
                </div>
                <span class="card-badges"><span class="card-standard-badge">Crystals</span></span>
              </div>
              <div class="card-info">
                <strong class="card-title">Evaporating Dish</strong>
              </div>
            </article>

            <!-- Card 6: Test Tube (ISO 4142 Borosilicate Round-Bottom w/ Pedestal Collar) -->
            <article class="measuring-card" id="card-testtube" data-type="testtube" tabindex="0" role="button" aria-label="Select Test Tube (ISO 4142 Borosilicate)">
              <div class="card-header-row">
                <div class="card-type-icon testtube-accent">
                  <svg viewBox="0 0 24 24" fill="none" class="m-svg" aria-hidden="true">
                    <path d="M8.5 3h7M9.5 3v12.5a2.5 2.5 0 0 0 5 0V3" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
                    <path d="M9.5 9.5h3M9.5 13h2.2" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/>
                  </svg>
                </div>
              </div>
              <div class="card-info">
                <strong class="card-title">Test Tube</strong>
              </div>
            </article>

            <!-- Card 7: Round-Bottom Flask (DIN 12347 / ISO 1773 Spherical Boiling Flask) -->
            <article class="measuring-card" id="card-roundflask" data-type="roundflask" tabindex="0" role="button" aria-label="Select Round-Bottom Flask (DIN 12347 Boiling Flask)">
              <div class="card-header-row">
                <div class="card-type-icon roundflask-accent">
                  <svg viewBox="0 0 24 24" fill="none" class="m-svg" aria-hidden="true">
                    <path d="M9 3h6M10 3v5.4a6.2 6.2 0 1 0 4 0V3" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
                    <path d="M8.5 15.5h7M9.5 18h5" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/>
                  </svg>
                </div>
              </div>
              <div class="card-info">
                <strong class="card-title">Round Flask</strong>
              </div>
            </article>

            <!-- Card 8: Gas Containment & Ionization Chamber (DIN 12463 Quartz-Boro Cell) -->
            <article class="measuring-card" id="card-gaschamber" data-type="gaschamber" tabindex="0" role="button" aria-label="Select Gas Chamber (Phase, Boiling/Melting Point &amp; Electron Ionizer)">
              <div class="card-header-row">
                <div class="card-type-icon gaschamber-accent">
                  <svg viewBox="0 0 24 24" fill="none" class="m-svg" aria-hidden="true">
                    <rect x="7" y="6" width="10" height="14" rx="3" stroke="currentColor" stroke-width="1.6"/>
                    <path d="M9.5 6V3.5h5V6M8.5 3.5h7M12 3.5V2" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
                    <path d="M10 11.5l1.5 2h2l-1.5 2.5" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>
                    <path d="M7 20h10" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
                  </svg>
                </div>
              </div>
              <div class="card-info">
                <strong class="card-title">Gas Chamber</strong>
              </div>
            </article>

            <!-- Card 9: Gas Syringe (250 mL gas-tight sampling syringe, exact mol) -->
            <article class="measuring-card" id="card-gassyringe" data-type="gassyringe" tabindex="0" role="button" aria-label="Select Gas Syringe (Exact mol)">
              <div class="card-header-row">
                <div class="card-type-icon gassyringe-accent">
                  <svg viewBox="0 0 24 24" fill="none" class="m-svg" aria-hidden="true">
                    <path d="M12 2.5v3M10 5.5h4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>
                    <rect x="9" y="5.5" width="6" height="13" rx="2" stroke="currentColor" stroke-width="1.6"/>
                    <path d="M9 9.5h6M9 13h6M9 16.5h6" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/>
                    <path d="M12 18.5v4.5M10.5 23h3" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>
                  </svg>
                </div>
              </div>
              <div class="card-info">
                <strong class="card-title">Gas Syringe</strong>
              </div>
            </article>
          </div>

          <!-- Selected Apparatus Interactive Action Dock (Shown cleanly below the 2x2 grid) -->
          <div class="apparatus-action-dock" id="apparatus-action-dock">
            <div class="action-dock-header">
              <span class="action-dock-tag" id="action-dock-tag">CONICAL FLASK SELECTED</span>
              <span class="action-dock-sub" id="action-dock-sub">ISO 1773 Narrow Neck</span>
            </div>
            
            <div class="action-dock-controls">
              <!-- Capacity or Dose or Module Selector -->
              <div class="action-dock-field">
                <label class="action-dock-label" for="apparatus-capacity-select" id="action-field-label">Capacity (Volume):</label>
                <select class="action-dock-select" id="apparatus-capacity-select">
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
                  <option value="1000">1,000 mL (1 L)</option>
                  <option value="2000">2000 mL (2 L)</option>
                  <option value="5000">5000 mL (5 L)</option>
                  <option value="10000">10,000 mL (10 L)</option>
                  <option value="15000">15,000 mL (15 L)</option>
                </select>
              </div>

              <!-- Exact Dropper Transfer Dose Controls (Visible when Dropper is selected) -->
              <div class="transfer-dose-section" id="dropper-exact-dock" hidden>
                <div class="dropper-liquid-row">
                  <label class="action-dock-label" for="dropper-liquid-select">Liquid</label>
                  <select class="action-dock-select" id="dropper-liquid-select" aria-label="Reagent liquid for dropper">
                    <option value="water" selected>Water</option>
                    <option value="acid:hcl">0.1 M HCl</option>
                    <option value="base:naoh">0.1 M NaOH</option>
                    <option value="salt:agno3">0.1 M AgNO₃</option>
                    <option value="salt:nacl">0.1 M NaCl</option>
                    <option value="cuso4">0.1 M CuSO₄ solution</option>
                  </select>
                </div>
                <div class="dock-dropper-hint" id="dropper-liquid-hint">Select a liquid to load the dropper from stock. Pick still draws from a vessel.</div>
                <div class="transfer-dose-label-row">
                  <span class="dose-subheading">Exact Pick / Drop Volume</span>
                  <span class="dose-capacity-hint" id="transfer-capacity-hint">Dose: exact</span>
                </div>
                <div class="dose-pills-grid">
                  <button class="dose-pill is-active" data-dose="1" type="button">1 mL</button>
                  <button class="dose-pill" data-dose="10" type="button">10 mL</button>
                  <button class="dose-pill" data-dose="100" type="button">100 mL</button>
                  <button class="dose-pill" data-dose="250" type="button">250 mL</button>
                  <button class="dose-pill" data-dose="400" type="button">400 mL</button>
                  <button class="dose-pill" data-dose="500" type="button">500 mL</button>
                  <button class="dose-pill" data-dose="600" type="button">600 mL</button>
                  <button class="dose-pill" data-dose="1000" type="button">1 L</button>
                  <button class="dose-pill" data-dose="5000" type="button">5 L</button>
                  <button class="dose-pill dose-pill-all" data-dose="all" type="button">All</button>
                </div>
                <div class="custom-dose-row">
                  <span class="custom-dose-prefix">Exact:</span>
                  <input class="custom-dose-input" id="custom-dose-input" type="number" inputmode="decimal" min="0.01" max="15000" step="any" value="1" placeholder="e.g. 1, 400, 600" aria-label="Custom exact volume in mL"/>
                  <span class="custom-dose-unit">mL</span>
                  <button class="custom-dose-apply" id="custom-dose-apply" type="button">Set</button>
                </div>
                <div class="dock-transfer-actions">
                  <button class="dock-action-btn pick-btn" id="dock-pick-btn" type="button" title="Pick the exact dose from the hovered vessel (or press P)"><span class="action-icon">⤓</span> Pick <strong id="dock-pick-val">1 mL</strong></button>
                  <button class="dock-action-btn drop-btn" id="dock-drop-btn" type="button" title="Drop the exact dose into the hovered vessel (or press D)"><span class="action-icon">⤒</span> Drop <strong id="dock-drop-val">1 mL</strong></button>
                </div>
                <button class="dock-action-btn flush-btn" id="dock-flush-btn" type="button" title="Flush / empty the dropper">Flush dropper</button>
                <div class="dock-dropper-hint" id="dropper-target-hint">Hover a vessel — press P to Pick · D to Drop</div>
              </div>

              <!-- Spatula Solid Controls (v2.19.0 step-by-step: pick from one, drop to other) -->
              <div class="transfer-dose-section" id="spatula-exact-dock" hidden>
                <div class="spatula-steps" aria-label="Spatula steps">
                  <span class="spatula-step">1 Choose solid</span>
                  <span class="spatula-step">2 Set grams</span>
                  <span class="spatula-step is-next-step" id="spatula-step-pick">3 Pick</span>
                  <span class="spatula-step" id="spatula-step-drop">4 Drop</span>
                </div>
                <div class="dropper-liquid-row">
                  <label class="action-dock-label" for="spatula-solid-select">1 · Solid</label>
                  <select class="action-dock-select" id="spatula-solid-select" aria-label="Stock solid for spatula">
                    <option value="nacl" selected>Sodium chloride NaCl</option>
                    <option value="cuso4">Copper(II) sulfate crystals CuSO₄·5H₂O</option>
                    <option value="sugar">Sugar (sucrose) C₁₂H₂₂O₁₁</option>
                    <option value="naoh">Sodium hydroxide pellets NaOH</option>
                    <option value="ice">Ice cubes H₂O (s)</option>
                  </select>
                </div>
                <div class="dock-dropper-hint" id="spatula-solid-hint">Sodium chloride NaCl · M = 58.44 g/mol</div>
                <div class="transfer-dose-label-row">
                  <span class="dose-subheading">2 · Dose (grams)</span>
                  <span class="dose-capacity-hint" id="spatula-dose-val">5.00 g = 0.0050 kg · 0.0856 mol</span>
                </div>
                <div class="dose-pills-grid">
                  <button class="solid-dose-pill" data-dose="0.5" type="button">0.5 g</button>
                  <button class="solid-dose-pill" data-dose="1" type="button">1 g</button>
                  <button class="solid-dose-pill is-active" data-dose="5" type="button">5 g</button>
                  <button class="solid-dose-pill" data-dose="10" type="button">10 g</button>
                  <button class="solid-dose-pill" data-dose="25" type="button">25 g</button>
                  <button class="solid-dose-pill" data-dose="50" type="button">50 g</button>
                  <button class="solid-dose-pill" data-dose="100" type="button">100 g</button>
                  <button class="solid-dose-pill" data-dose="250" type="button">250 g</button>
                  <button class="solid-dose-pill" data-dose="500" type="button">500 g</button>
                  <button class="solid-dose-pill" data-dose="1000" type="button">1 kg</button>
                </div>
                <input class="spatula-dose-slider" id="spatula-dose-slider" type="range" min="0.1" max="1000" step="0.1" value="5" aria-label="Spatula dose in grams"/>
                <div class="custom-dose-row">
                  <span class="custom-dose-prefix">Exact:</span>
                  <input class="custom-dose-input" id="spatula-dose-input" type="number" min="0.1" max="1000" step="any" value="5" placeholder="e.g. 0.5, 5, 1000" aria-label="Custom exact mass in grams"/>
                  <span class="custom-dose-unit">g</span>
                  <button class="custom-dose-apply" id="spatula-dose-apply" type="button">Set</button>
                </div>
                <div class="dock-transfer-actions">
                  <button class="dock-action-btn pick-btn spatula-big-btn is-next-step" id="spatula-pick-btn" type="button" title="Pick the exact grams from stock — or click a vessel / balance pan pile to pick from there (P)"><span class="action-icon">⤓</span> 3 · PICK <strong id="spatula-pick-val">5.00 g</strong></button>
                  <button class="dock-action-btn drop-btn spatula-big-btn" id="spatula-drop-btn" type="button" title="Drop the exact grams into a vessel or onto the balance pan (D)"><span class="action-icon">⤒</span> 4 · DROP <strong id="spatula-drop-val">5.00 g</strong></button>
                </div>
                <button class="dock-action-btn flush-btn" id="spatula-return-btn" type="button" title="Return the solid on the spatula back to stock">Return solid to stock</button>
                <div class="spatula-load-line" id="spatula-load-line">Spatula empty — PICK (P) scoops from stock, or click a vessel / pan pile to pick from there.</div>
                <div class="spatula-hover-line" id="spatula-hover-line" hidden></div>
                <div class="dock-dropper-hint">Pick from one place, drop to another. Weigh: vessel on balance → TARE → Pick + Drop = exact grams. Click pile = pick · Right-click = drop · P / D.</div>
              </div>


              <!-- Litmus Paper Controls (v2.21.0) -->
              <div class="transfer-dose-section" id="litmus-dock" hidden>
                <div class="dose-subheading">Litmus test — 1 Choose · 2 Pick · 3 Dip</div>
                <div class="dock-transfer-actions">
                  <button class="dock-action-btn litmus-red-btn" id="litmus-red-btn" type="button">1 · 🔴 Red strip</button>
                  <button class="dock-action-btn litmus-blue-btn" id="litmus-blue-btn" type="button">1 · 🔵 Blue strip</button>
                </div>
                <div class="dock-transfer-actions">
                  <button class="dock-action-btn pick-btn spatula-big-btn" id="litmus-pick-btn" type="button" title="Take a fresh strip in hand (P)">2 · PICK strip (P)</button>
                  <button class="dock-action-btn drop-btn spatula-big-btn" id="litmus-dip-btn" type="button" title="Dip the strip in a vessel (D)">3 · DIP in vessel (D)</button>
                </div>
                <div class="spatula-hover-line" id="litmus-hover-line" hidden></div>
                <div class="spatula-load-line" id="litmus-result-line">Choose a strip and press PICK — the strip comes to your hand; click a vessel to dip. Red→Blue = base · Blue→Red = acid.</div>
                <div class="dock-dropper-hint">P = pick · click vessel or D = dip · bench click = rest · Escape = park. Litmus shows acid/base only; pH Meter gives exact pH. Fresh strip every dip.</div>
              </div>


              <!-- Smell Nose Controls (v2.45.0) -->
              <div class="transfer-dose-section" id="nose-dock" hidden>
                <div class="dose-subheading">Smell Nose — 1 Pick nose · 2 Hover/click beaker · 3 Read the big smell card</div>
                <div class="spatula-load-line" id="nose-result-line" role="status">Step 2: move the nose over any beaker, or click the beaker. The big card on the left shows the smell. Empty, sealed and odourless chemicals show NO SMELL with the reason — that is the answer, not a bug. The screen cannot make a real smell — words describe the real scent.</div>
                <div style="height:8px;background:rgba(255,255,255,.14);border-radius:99px;overflow:hidden;margin:8px 0"><div id="nose-intensity-bar" style="height:100%;width:0%;background:#d8b978;transition:width .35s"></div></div>
                <button class="dock-action-btn pick-btn spatula-big-btn" id="nose-waft-btn" type="button">👃 3 · SMELL the selected beaker</button>
                <div class="dock-dropper-hint">Sealed cap/valve = no smell escapes. Empty = no smell. Dangerous gas = warning, do not sniff. In a real lab, waft air toward your nose with your hand — never put your nose over a chemical.</div>
              </div>

              <!-- Filtration Controls (v2.21.0, seating v2.22.0, visible drain v2.23.0) -->
              <div class="transfer-dose-section" id="funnel-dock" hidden>
                <div class="dose-subheading">Filtration — 1 Seat the funnel · 2 Source · 3 FILTER</div>
                <div class="spatula-load-line" id="filter-seat-line">1 · Drag the Filter Funnel card to the bench, then drag the funnel onto a vessel mouth to seat it.</div>
                <div class="spatula-hover-line" id="filter-hover-line" hidden></div>
                <div class="dropper-liquid-row">
                  <label class="action-dock-label" for="filter-receiver-select">1 · Into</label>
                  <select class="action-dock-select" id="filter-receiver-select" aria-label="Receiver vessel for filtrate"></select>
                </div>
                <button class="dock-action-btn flush-btn" id="filter-seat-btn" type="button">1 · Set funnel on Into vessel</button>
                <div class="dropper-liquid-row">
                  <label class="action-dock-label" for="filter-source-select">2 · From</label>
                  <select class="action-dock-select" id="filter-source-select" aria-label="Vessel to filter from"></select>
                </div>
                <button class="dock-action-btn pick-btn spatula-big-btn" id="filter-run-btn" type="button">3 · FILTER — liquid passes through paper</button>
                <div class="spatula-load-line" id="filter-residue-line">The filter paper is empty.</div>
                <button class="dock-action-btn flush-btn" id="filter-scoop-btn" type="button">Scoop residue with spatula</button>
                <div class="dock-dropper-hint">Drag funnel → vessel mouth to seat · funnel → bench to rest · click source to select From · drag source onto funnel to FILTER. Dissolved solid passes with liquid — use the Evaporating Dish for that.</div>
              </div>

              <!-- Evaporating Dish Controls (v2.21.0) -->
              <div class="transfer-dose-section" id="dish-dock" hidden>
                <div class="dose-subheading">Evaporation — dissolved solid back to crystals</div>
                <div class="spatula-load-line" id="dish-status-line">Dish is empty — add solution with the dropper, place the dish on the burner and heat gently.</div>
                <button class="dock-action-btn pick-btn spatula-big-btn" id="dish-on-burner-btn" type="button">Place dish on burner</button>
                <button class="dock-action-btn flush-btn" id="dish-scoop-btn" type="button">Scoop crystals with spatula</button>
                <div class="dock-dropper-hint">Water evaporates and crystals form. Turn the burner off before it is fully dry — overheated crystals can be damaged.</div>
              </div>

              <!-- Exact Gas Syringe Dose Controls (Visible when Gas Syringe is selected) -->
              <div class="transfer-dose-section" id="gassyringe-exact-dock" hidden>
                <div class="transfer-dose-label-row">
                  <span class="dose-subheading">Exact Draw / Inject Dose</span>
                  <span class="dose-capacity-hint">Barrel: 0.010 mol Max</span>
                </div>
                <div class="dose-pills-grid">
                  <button class="syringe-dose-pill" data-dose="0.001" type="button">0.001 mol</button>
                  <button class="syringe-dose-pill" data-dose="0.002" type="button">0.002 mol</button>
                  <button class="syringe-dose-pill is-active" data-dose="0.005" type="button">0.005 mol</button>
                  <button class="syringe-dose-pill" data-dose="0.01" type="button">0.010 mol</button>
                  <button class="syringe-dose-pill dose-pill-all" data-dose="all" type="button">All</button>
                </div>
                <div class="dock-transfer-actions">
                  <button class="dock-action-btn pick-btn" id="dock-draw-btn" type="button" title="Draw the exact dose from the hovered / selected chamber (Left-click a chamber works too)"><span class="action-icon">⤓</span> Draw <strong id="dock-draw-val">0.005 mol</strong></button>
                  <button class="dock-action-btn drop-btn" id="dock-inject-btn" type="button" title="Inject the exact dose into the hovered / selected chamber (Right-click a chamber works too)"><span class="action-icon">⤒</span> Inject <strong id="dock-inject-val">0.005 mol</strong></button>
                </div>
                <button class="dock-action-btn flush-btn" id="dock-vent-btn" type="button" title="Vent / empty the syringe">Vent syringe</button>
                <div class="dock-dropper-hint">Press P to pick · D to drop (click only aims)</div>
              </div>

              <!-- v2.14.5 — gas selection removed: the chamber starts empty.
                   Gas arrives by transfer (coming) — no species/fill selects here. -->
                <div id="gaschamber-control-dock" hidden>
                <div class="action-dock-field">
                  <span class="action-dock-label">❄ Freeze</span>
                  <div class="gaschamber-freeze-row">
                    <button class="gaschamber-freeze-btn" data-freeze-target="0" type="button" title="Ice bath">0 °C</button>
                    <button class="gaschamber-freeze-btn" data-freeze-target="-78" type="button" title="Dry ice">−78 °C</button>
                    <button class="gaschamber-freeze-btn" data-freeze-target="-196" type="button" title="Liquid nitrogen">−196 °C</button>
                    <button class="gaschamber-freeze-btn" data-freeze-target="off" type="button" title="Stop cooling">Off</button>
                  </div>
                </div>
                <div class="gaschamber-actions-row">
                  <button class="gaschamber-ionizer-btn" id="gaschamber-ionizer-btn" type="button" aria-pressed="false" title="HV discharge">
                    ⚡ Ioniser
                  </button>
                  <button class="gaschamber-stp-btn" id="gaschamber-stp-btn" type="button" title="Vent &amp; reset to 21.5 °C">
                    ⟲ Vent · room temp
                  </button>
                </div>
                <div class="gaschamber-live-card" id="gaschamber-live-card">
                  <div class="gc-live-head">
                    <strong id="gc-live-title">EMPTY (21.5 °C)</strong>
                    <span class="gc-phase-pill" id="gc-live-phase">—</span>
                  </div>
                  <div class="gc-live-phases" id="gc-live-phases"></div>
                  <div class="gc-live-total" id="gc-live-total">0 gases · 0.000 mol · 0.00 atm</div>
                  <div class="gc-live-grid">
                    <div><span>Pressure</span><strong id="gc-live-press">0.00 atm</strong></div>
                    <div><span>Emitted e⁻</span><strong id="gc-live-electrons">0 e⁻</strong></div>
                    <div><span>M.P. / B.P.</span><strong id="gc-live-mpbp">—</strong></div>
                    <div class="gc-live-wide"><span>Atoms · p / n / e⁻</span><strong id="gc-live-structure">—</strong></div>
                    <div class="gc-live-wide"><span>Gas Colour</span><strong id="gc-live-colour"><span class="gc-colour-dot" id="gc-live-colour-dot"></span><span id="gc-live-colour-text">—</span></strong></div>
                    <div class="gc-live-wide"><span>Electrons</span><strong id="gc-live-behaviour">Empty</strong></div>
                  </div>
                  <div class="gc-live-note" id="gc-live-note" hidden></div>
                  <details class="gc-live-details">
                    <summary>Details</summary>
                    <div class="gc-live-grid">
                      <div><span>Ionisation IE₁</span><strong id="gc-live-ie">—</strong></div>
                      <div><span>RMS Speed</span><strong id="gc-live-speed">—</strong></div>
                      <div><span>λ Spectrum</span><strong id="gc-live-lambda">—</strong></div>
                      <div class="gc-live-wide"><span>Partial pressures</span><strong id="gc-live-partials">—</strong></div>
                    </div>
                  </details>
                </div>
                </div>
              </div>

              <!-- v2.14.7 — Hand Shake / Swirl (visible only when a vessel with liquid is selected) -->
              <div class="transfer-dose-section" id="shake-dock" hidden>
                <div class="transfer-dose-label-row">
                  <span class="dose-subheading">Hand Shake / Swirl</span>
                </div>
                <div class="dock-transfer-actions">
                  <button class="dock-action-btn pick-btn" id="shake-btn" type="button" title="Hold to shake the selected vessel — layers mix into one uniform colour">Shake (hold S)</button>
                </div>
                <div class="dock-dropper-hint" id="shake-mix-line">Uniform colour</div>
              </div>

              <!-- Primary and Secondary Actions -->
              <div class="action-dock-buttons">
                <button class="action-btn-primary" id="apparatus-primary-action-btn" type="button">
                  <svg viewBox="0 0 16 16" fill="currentColor" class="btn-svg"><path d="M8 2a.75.75 0 0 1 .75.75v4.5h4.5a.75.75 0 0 1 0 1.5h-4.5v4.5a.75.75 0 0 1-1.5 0v-4.5h-4.5a.75.75 0 0 1 0-1.5h4.5v-4.5A.75.75 0 0 1 8 2Z"/></svg>
                  <span id="primary-btn-label">Add Flask to Bench</span>
                </button>
                <div class="action-dock-sub-buttons">
                  <button class="action-btn-secondary" id="thermo-settings-launch-btn" type="button" title="Open Thermometer Settings Studio in Control Room" hidden>
                    <span>⚙ Studio Settings</span>
                  </button>
                  <button class="action-btn-secondary" id="apparatus-specs-toggle-btn" type="button" aria-expanded="false" title="View lab standards and specifications">
                    <span>ℹ Standards</span>
                  </button>
                </div>
              </div>
            </div>
          <!-- v2.15.5 — pH section inside the control display: live reading
               mirror + 118-element pH explorer. Shown when the pH Meter
               is the selected/active tool. -->
          <section class="ph-panel-section" id="ph-panel-section" hidden aria-label="pH meter display and element pH explorer">
            <div class="ph-panel-head">
              <span class="ph-panel-title">pH METER · CONTROL DISPLAY</span>
              <span class="ph-panel-state" id="ph-panel-state">NOT DIPPED</span>
            </div>
            <div class="ph-hero-row">
              <div class="ph-hero-value" id="ph-panel-value">--.-</div>
              <div class="ph-hero-meta">
                <strong id="ph-panel-zone">DIP PROBE IN LIQUID</strong>
                <span id="ph-panel-target">No vessel selected</span>
                <span class="ph-hplus" id="ph-panel-hplus">No liquid — no reading</span>
              </div>
            </div>
            <div class="ph-scale" aria-hidden="true">
              <span class="ph-scale-marker" id="ph-panel-marker"></span>
            </div>
            <div class="ph-scale-ticks" aria-hidden="true"><span>0 ACID</span><span>3</span><span>7 NEUTRAL</span><span>11</span><span>14 BASE</span></div>
            <div class="ph-hud-note" id="ph-panel-liquid">Click a vessel with liquid to dip the probe</div>
            <!-- v2.15.8 — compound smart detail lives in the control
                 panel only (left HUD stays small like a real meter) -->
            <div class="ph-smart-card" id="ph-smart-card" hidden></div>

            <div class="ph-explorer-head">
              <strong>118 Elements · pH Explorer</strong>
              <span>pH is only for water solutions. A pure gas or solid has no pH — its related solution does.</span>
            </div>
            <div class="ph-explorer-controls">
              <input class="ph-explorer-search" id="ph-explorer-search" type="search" placeholder="Search element — name, symbol or number" aria-label="Search element by name, symbol or atomic number"/>
              <select class="action-dock-select ph-explorer-select" id="ph-explorer-select" aria-label="Choose an element"></select>
            </div>
            <div class="ph-explorer-result" id="ph-explorer-result" aria-live="polite"></div>
            <div class="ph-explorer-foot">Exact = strong acid/base at the stated concentration. Typical = normal school-lab value, small changes are normal.</div>
          </section>

          </div>

          <!-- Collapsible Micro Specs Card (Shown when info 'i' is clicked) -->
          <div class="details-card" id="capacity-details" hidden>
            <div class="details-title-row">
              <strong id="details-title">250 mL Beaker</strong>
              <span class="details-tag" id="details-tag">ISO REF</span>
            </div>
            <dl class="details-grid">
              <div><dt>Capacity</dt><dd id="details-capacity">250 mL</dd></div>
              <div><dt id="details-diameter-label">Outer Ø</dt><dd id="details-diameter">70 mm</dd></div>
              <div id="details-neck-wrap" hidden><dt>Neck Ø</dt><dd id="details-neck">34 mm</dd></div>
              <div><dt>Height</dt><dd id="details-height">95 mm</dd></div>
              <div><dt>Graduation</dt><dd id="details-graduation">25 mL</dd></div>
              <div id="details-thermal-wrap"><dt>Thermal Limit</dt><dd id="details-thermal-limit">-18°C .. +505°C (ΔT 160°C)</dd></div>
              <div class="detail-material"><dt>Spec / Glass</dt><dd id="details-standard">Borosilicate 3.3 (DIN/ISO)</dd></div>
            </dl>
          </div>

          <!-- Hidden Compatibility Elements for Engine Bindings -->
          <div style="display:none;" aria-hidden="true">
            <select id="capacity-select">
              <option value="0.5">0.5 mL</option><option value="1">1 mL</option><option value="2">2 mL</option><option value="5">5 mL</option><option value="10">10 mL</option><option value="25">25 mL</option><option value="50">50 mL</option><option value="100">100 mL</option><option value="250" selected>250 mL</option><option value="500">500 mL</option><option value="1000">1 L</option><option value="2000">2 L</option><option value="5000">5 L</option><option value="10000">10 L</option><option value="15000">15 L</option>
            </select>
            <select id="beaker-capacity-select">
              <option value="0.5">0.5 mL</option><option value="1">1 mL</option><option value="2">2 mL</option><option value="5">5 mL</option><option value="10">10 mL</option><option value="25">25 mL</option><option value="50">50 mL</option><option value="100">100 mL</option><option value="250" selected>250 mL</option><option value="500">500 mL</option><option value="1000">1 L</option><option value="2000">2 L</option><option value="5000">5 L</option><option value="10000">10 L</option><option value="15000">15 L</option>
            </select>
            <select id="flask-capacity-select">
              <option value="0.5">0.5 mL</option><option value="1">1 mL</option><option value="2">2 mL</option><option value="5">5 mL</option><option value="10">10 mL</option><option value="25">25 mL</option><option value="50">50 mL</option><option value="100">100 mL</option><option value="250" selected>250 mL</option><option value="500">500 mL</option><option value="1000">1 L</option><option value="2000">2 L</option><option value="5000">5 L</option><option value="10000">10 L</option><option value="15000">15 L</option>
            </select>
            <select id="testtube-capacity-select">
              <option value="5">5 mL</option><option value="10">10 mL</option><option value="15">15 mL</option><option value="20">20 mL</option><option value="25" selected>25 mL</option><option value="50">50 mL</option><option value="100">100 mL</option><option value="150">150 mL</option><option value="250">250 mL</option>
            </select>
            <select id="roundflask-capacity-select">
              <option value="0.5">0.5 mL</option><option value="1">1 mL</option><option value="2">2 mL</option><option value="5">5 mL</option><option value="10">10 mL</option><option value="25">25 mL</option><option value="50">50 mL</option><option value="100">100 mL</option><option value="250" selected>250 mL</option><option value="500">500 mL</option><option value="1000">1 L</option><option value="2000">2 L</option><option value="5000">5 L</option><option value="10000">10 L</option><option value="15000">15 L</option>
            </select>
            <select id="gaschamber-capacity-select">
              <option value="50">50 mL</option><option value="100">100 mL</option><option value="250" selected>250 mL</option><option value="500">500 mL</option><option value="1000">1 L</option><option value="2000">2 L</option><option value="5000">5 L</option>
            </select>
            <select id="dropper-dose-select"><option value="1">1 mL</option></select>
            <select id="gassyringe-dose-select"><option value="0.001">0.001 mol</option><option value="0.002">0.002 mol</option><option value="0.005" selected>0.005 mol</option><option value="0.01">0.01 mol</option><option value="all">All</option></select>
            <select id="thermometer-unit-select"><option value="both">both</option></select>
            <button id="add-beaker" type="button"></button>
            <button id="add-dropper" type="button"></button>
            <button id="capacity-info" type="button"></button>
            <button id="plus-beaker" type="button"></button>
            <button id="plus-flask" type="button"></button>
            <button id="plus-dropper" type="button"></button>
            <button id="plus-thermometer" type="button"></button>
            <button id="plus-phmeter" type="button"></button>
            <button id="beaker-info-btn" type="button"></button>
            <button id="flask-info-btn" type="button"></button>
            <button id="thermometer-info-btn" type="button"></button>
            <button id="dropper-flush-corner" type="button"></button>
          </div>

        <!-- ========================================== -->
        <!-- VIEW PAGE 3: SMART THERMOMETER STUDIO       -->
        <!-- ========================================== -->
        <div class="dock-page" id="dock-page-thermometer" hidden>
          <!-- Navigation Back Bar -->
          <div class="subpage-nav-bar">
            <button class="subpage-back-button" id="thermometer-back-btn" type="button" title="Return to Measurement Equipment">
              <svg viewBox="0 0 24 24" fill="none" class="back-svg" aria-hidden="true"><path d="m15 18-6-6 6-6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>
              <span>Back to Equipment</span>
            </button>
          </div>

          <div class="subpage-header" id="thermometer-subpage-header">
            <div class="subpage-header-left">
              <span class="subpage-header-icon therm-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none" class="m-svg">
                  <path d="M14 14.76V5a2 2 0 1 0-4 0v9.76a4 4 0 1 0 4 0Z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>
                  <path d="M12 9v6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
                  <circle cx="12" cy="17" r="1.6" fill="currentColor"/>
                </svg>
              </span>
              <span class="section-eyebrow subpage-title-text">THERMOMETER STUDIO</span>
            </div>
            <div class="subpage-header-right">
            </div>
          </div>

          <!-- Section 1: Modular Probes (4 Interchangeable Metallurgy Sensor Modules) -->
          <div class="thermo-studio-section">
            <div class="studio-section-title">
              <span>INTERCHANGEABLE SENSOR PROBES</span>
            </div>
            <div class="probe-module-cards-grid" role="group" aria-label="Sensor Probe Modules">
              <!-- Mod A: Cryo -->
              <button class="probe-card-btn" id="mod-tab-a" data-mod="mod_a" type="button">
                <div class="probe-card-header">
                  <span class="probe-card-name">MOD A · CRYO</span>
                  <span class="probe-range-pill">-273°C to 0°C</span>
                </div>
                <div class="probe-card-body">
                  <strong>Rhodium-Iron / Cryo Pt1000</strong>
                </div>
              </button>

              <!-- Mod B: Standard Lab -->
              <button class="probe-card-btn is-active" id="mod-tab-b" data-mod="mod_b" type="button">
                <div class="probe-card-header">
                  <span class="probe-card-name">MOD B · STANDARD LAB</span>
                  <span class="probe-range-pill">0°C to 1000°C</span>
                </div>
                <div class="probe-card-body">
                  <strong>Platinum RTD (Pt1000 Class 1/3B)</strong>
                </div>
              </button>

              <!-- Mod C: High-Temp Noble Metals -->
              <button class="probe-card-btn" id="mod-tab-c" data-mod="mod_c" type="button">
                <div class="probe-card-header">
                  <span class="probe-card-name">MOD C · HIGH-TEMP</span>
                  <span class="probe-range-pill">1000°C to 1800°C</span>
                </div>
                <div class="probe-card-body">
                  <strong>Type B Thermocouple (Pt-Rh Alloy)</strong>
                </div>
              </button>

              <!-- Mod D: Ultra-High Refractory -->
              <button class="probe-card-btn" id="mod-tab-d" data-mod="mod_d" type="button">
                <div class="probe-card-header">
                  <span class="probe-card-name">MOD D · REFRACTORY</span>
                  <span class="probe-range-pill">1800°C to 3500°C+</span>
                </div>
                <div class="probe-card-body">
                  <strong>Tungsten-Rhenium (W-Re) / Optical</strong>
                </div>
              </button>
            </div>
          </div>

          <!-- Section 2: 118 Chemical Elements Phase Transition Quick Select -->
          <div class="thermo-studio-section">
            <div class="studio-section-title">
              <span>118 CHEMICAL ELEMENTS PHASE TRANSITIONS</span>
            </div>
            <div class="studio-field">
              <select class="action-dock-select" id="element-phase-select" aria-label="118 Elements Phase Transition Quick Jumps">
                <option value="custom" selected>🔬 Custom Chemical Reading</option>
                <optgroup label="Module A: Cryogenic (-273°C to 0°C / He, H, N, O)">
                  <option value="-268.93">Helium (He) · BP: -268.93 °C (4.22 K)</option>
                  <option value="-259.16">Hydrogen (H₂) · MP: -259.16 °C (13.99 K)</option>
                  <option value="-252.87">Hydrogen (H₂) · BP: -252.87 °C (20.28 K)</option>
                  <option value="-248.59">Neon (Ne) · MP: -248.59 °C (24.56 K)</option>
                  <option value="-195.79">Nitrogen (N₂) · BP: -195.79 °C (77.36 K)</option>
                  <option value="-182.96">Oxygen (O₂) · BP: -182.96 °C (90.19 K)</option>
                  <option value="-78.5">Carbon Dioxide (CO₂) · Sublimation: -78.5 °C</option>
                  <option value="-38.83">Mercury (Hg) · MP: -38.83 °C (ITS-90 Fixed)</option>
                </optgroup>
                <optgroup label="Module B: Standard Lab &amp; Metals (0°C to 1000°C / H₂O, Ga, Al, Ag)">
                  <option value="0.0">Water (H₂O) · Freezing: 0.00 °C (ITS-90 Fixed)</option>
                  <option value="21.5">Standard Ambient Lab Temp (SATP): 21.50 °C</option>
                  <option value="29.76">Gallium (Ga) · MP: 29.76 °C (ITS-90 Fixed)</option>
                  <option value="58.8">Bromine (Br₂) · BP: 58.80 °C (331.95 K)</option>
                  <option value="100.0">Water (H₂O) · Boiling: 100.00 °C (373.15 K)</option>
                  <option value="231.93">Tin (Sn) · MP: 231.93 °C (ITS-90 Fixed)</option>
                  <option value="327.46">Lead (Pb) · MP: 327.46 °C (600.61 K)</option>
                  <option value="419.53">Zinc (Zn) · MP: 419.53 °C (ITS-90 Fixed)</option>
                  <option value="650.0">Magnesium (Mg) · MP: 650.00 °C (923.15 K)</option>
                  <option value="660.32">Aluminium (Al) · MP: 660.32 °C (ITS-90 Fixed)</option>
                  <option value="961.78">Silver (Ag) · MP: 961.78 °C (ITS-90 Fixed)</option>
                </optgroup>
                <optgroup label="Module C: High-Temp Noble Metals (1000°C to 1800°C / Au, Cu, Fe, Pt)">
                  <option value="1064.18">Gold (Au) · MP: 1064.18 °C (ITS-90 Fixed)</option>
                  <option value="1084.62">Copper (Cu) · MP: 1084.62 °C (ITS-90 Fixed)</option>
                  <option value="1414.0">Silicon (Si) · MP: 1414.00 °C (1687.15 K)</option>
                  <option value="1455.0">Nickel (Ni) · MP: 1455.00 °C (1728.15 K)</option>
                  <option value="1538.0">Iron (Fe) · MP: 1538.00 °C (1811.15 K)</option>
                  <option value="1668.0">Titanium (Ti) · MP: 1668.00 °C (1941.15 K)</option>
                  <option value="1768.2">Platinum (Pt) · MP: 1768.20 °C (2041.35 K)</option>
                </optgroup>
                <optgroup label="Module D: Ultra-High Refractory (1800°C to 3500°C+ / Mo, Ta, Re, W, C)">
                  <option value="1855.0">Zirconium (Zr) · MP: 1855.00 °C (2128.15 K)</option>
                  <option value="2446.0">Iridium (Ir) · MP: 2446.00 °C (2719.15 K)</option>
                  <option value="2623.0">Molybdenum (Mo) · MP: 2623.00 °C (2896.15 K)</option>
                  <option value="3017.0">Tantalum (Ta) · MP: 3017.00 °C (3290.15 K)</option>
                  <option value="3186.0">Rhenium (Re) · MP: 3186.00 °C (3459.15 K)</option>
                  <option value="3422.0">Tungsten (W) · MP: 3422.00 °C (Refractory Max)</option>
                  <option value="3642.0">Carbon (C) · Sublimation: 3642.00 °C (3915 K)</option>
                </optgroup>
              </select>
              <div class="studio-field-note">Heats the selected vessel: <span id="phase-target-label">—</span></div>
            </div>
          </div>

          <!-- Section 3: Rapid Thermal Conditioning (Quick Heating / Cooling) -->
          <div class="thermo-studio-section">
            <div class="studio-section-title">
              <span>RAPID THERMAL CONDITIONING</span>
            </div>
            <div class="thermal-quick-grid">
              <button class="thermal-action-btn cool-btn" id="thermal-cool-large-btn" type="button" title="Cool (-50°C)">❄ -50°C</button>
              <button class="thermal-action-btn cool-btn" id="thermal-cool-btn" type="button" title="Cool (-5°C)">❄ -5°C</button>
              <button class="thermal-action-btn heat-btn" id="thermal-heat-btn" type="button" title="Heat (+5°C)">🔥 +5°C</button>
              <button class="thermal-action-btn heat-btn" id="thermal-heat-large-btn" type="button" title="Heat (+50°C)">🔥 +50°C</button>
              <button class="thermal-action-btn ice-btn" id="thermal-ice-btn" type="button" title="Water Freezing Point (0°C)">🧊 0°C Freezing</button>
              <button class="thermal-action-btn boil-btn" id="thermal-boil-btn" type="button" title="Water Boiling Point (100°C)">♨ 100°C Boiling</button>
              <button class="thermal-action-btn reset-btn" id="thermal-reset-btn" type="button" title="Reset to Room Temperature (21.5°C SATP)">⟲ 21.5°C Reset</button>
            </div>
          </div>

          <!-- Section 4: Primary Lab Actions for Thermometer -->
          <div class="thermo-studio-section">
            <div class="action-dock-buttons">
              <button class="action-btn-primary" id="thermo-studio-toggle-tool-btn" type="button">
                <svg viewBox="0 0 16 16" fill="currentColor" class="btn-svg"><path d="M8 2a.75.75 0 0 1 .75.75v4.5h4.5a.75.75 0 0 1 0 1.5h-4.5v4.5a.75.75 0 0 1-1.5 0v-4.5h-4.5a.75.75 0 0 1 0-1.5h4.5v-4.5A.75.75 0 0 1 8 2Z"/></svg>
                <span id="thermo-studio-btn-label">+ Thermometer Active in Lab</span>
              </button>
              <button class="action-btn-secondary" id="thermo-studio-dock-btn" type="button" title="Return to Dock Storage">
                <span>Dock Tool [Backspace]</span>
              </button>
            </div>
          </div>
        </div>

        <!-- ========================================== -->
        <!-- ========================================== -->
        <!-- VIEW PAGE: HEATING & WEIGHING SUB-PAGE      -->
        <!-- ========================================== -->
        <div class="dock-page" id="dock-page-heating" hidden>
          <div class="subpage-nav-bar">
            <button class="subpage-back-button" id="heating-back-btn" type="button" title="Return to Categories">
              <svg viewBox="0 0 24 24" fill="none" class="back-svg" aria-hidden="true"><path d="m15 18-6-6 6-6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>
              <span>Back to Categories</span>
            </button>
          </div>

          <div class="subpage-header" id="heating-subpage-header">
            <div class="subpage-header-left">
              <span class="subpage-header-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none" class="m-svg">
                  <path d="M12 2.5c2.2 3.2 4.5 5.6 4.5 9a4.5 4.5 0 1 1-9 0c0-2.1 1-4 2.4-5.7.2 1.4 1.1 2.4 2.1 2.7 0-2.3.4-4.2 0-6Z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>
                  <path d="M7 20.5h10M9 17.5h6M10.5 17.5v3M13.5 17.5v3" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>
                </svg>
              </span>
              <span class="section-eyebrow subpage-title-text">HEATING &amp; WEIGHING</span>
            </div>
            <div class="subpage-header-right"></div>
          </div>

          <!-- Heating & Weighing cards: click a card to open its details below -->
          <div class="equipment-info" aria-live="polite"><strong class="equipment-info-title">Tap any equipment</strong><p>Its simple meaning, use, exact values and safety will show here. Press the green Add button for the selected equipment.</p></div>
          <div class="measuring-grid" role="region" aria-label="Heating and weighing tools">
            <article class="measuring-card" id="card-burner" data-type="burner" tabindex="0" role="button" aria-label="Lab Burner">
              <div class="card-header-row">
                <div class="card-type-icon">
                  <svg viewBox="0 0 24 24" fill="none" class="m-svg" aria-hidden="true">
                    <path d="M12 2.5c2.2 3.2 4.5 5.6 4.5 9a4.5 4.5 0 1 1-9 0c0-2.1 1-4 2.4-5.7.2 1.4 1.1 2.4 2.1 2.7 0-2.3.4-4.2 0-6Z" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>
                    <path d="M7 20.5h10M9 17.5h6M10.5 17.5v3M13.5 17.5v3" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
                  </svg>
                </div>
              </div>
              <div class="card-info">
                <strong class="card-title">Lab Burner</strong>
              </div>
            </article>

            <article class="measuring-card" id="card-balance" data-type="scale" tabindex="0" role="button" aria-label="Digital Balance">
              <div class="card-header-row">
                <div class="card-type-icon balance-accent">
                  <svg viewBox="0 0 24 24" fill="none" class="m-svg" aria-hidden="true">
                    <path d="M5 9h14M7 9v2h10V9" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
                    <path d="M4 13.5l1.5-2.5h13l1.5 2.5v5a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 18.5v-5Z" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>
                    <rect x="7.5" y="14.2" width="9" height="3.2" rx="0.8" stroke="currentColor" stroke-width="1.3"/>
                  </svg>
                </div>
              </div>
              <div class="card-info">
                <strong class="card-title">Digital Balance</strong>
              </div>
            </article>

            <article class="measuring-card" id="card-stirrer" data-type="stirrer" tabindex="0" role="button" aria-label="Magnetic Stirrer">
              <div class="card-header-row">
                <div class="card-type-icon">
                  <svg viewBox="0 0 24 24" fill="none" class="m-svg" aria-hidden="true">
                    <circle cx="12" cy="12" r="8.5" stroke="currentColor" stroke-width="1.6"/>
                    <path d="M12 7.5v9M7.5 12h9" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>
                  </svg>
                </div>
              </div>
              <div class="card-info">
                <strong class="card-title">Magnetic Stirrer</strong>
              </div>
            </article>
            <article class="measuring-card" id="card-freezer" data-type="freezer" tabindex="0" role="button" aria-label="Lab Freezer">
              <div class="card-header-row">
                <div class="card-type-icon freezer-accent">
                  <svg viewBox="0 0 24 24" fill="none" class="m-svg" aria-hidden="true">
                    <path d="M12 2.5v19M4.8 6.5l14.4 11M19.2 6.5l-14.4 11" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>
                    <path d="M12 2.5 9.8 4.7M12 2.5l2.2 2.2M12 21.5l-2.2-2.2M12 21.5l2.2-2.2" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
                  </svg>
                </div>
              </div>
              <div class="card-info">
                <strong class="card-title">Lab Freezer</strong>
              </div>
            </article>
          </div>

          <!-- Burner details (opens below the cards) -->
          <div id="burner-details" hidden>
            <div class="thermo-studio-section burner-control-studio" id="burner-controls-studio">

              <!-- ── Tier 1: Ignition Command & Unit Scale Header ── -->
              <div class="studio-section-title">
                <span>FLAME &amp; POWER CONTROLS</span>
                <div class="burner-header-controls">
                  <div class="burner-unit-switch" role="group" aria-label="Burner Temperature Scale">
                    <button class="burner-unit-btn is-active" data-burner-unit="C" type="button" title="Centigrade (°C)">°C</button>
                    <button class="burner-unit-btn" data-burner-unit="F" type="button" title="Fahrenheit (°F)">°F</button>
                    <button class="burner-unit-btn" data-burner-unit="K" type="button" title="Kelvin (K)">K</button>
                  </div>
                  <span class="burner-status-pill" id="burner-live-status">STANDBY · CH₄</span>
                </div>
              </div>

              <div class="burner-power-row">
                <button class="burner-rocker-btn" id="burner-power-toggle" type="button" aria-pressed="false">
                  <span class="burner-led" id="burner-power-led" aria-hidden="true"></span>
                  <span id="burner-power-label">IGNITION: OFF</span>
                </button>
                <span class="burner-unit-tag" id="burner-selected-unit">No burner on bench</span>
              </div>

              <!-- ── Tier 2: Gas Identity & Verified Real-World Limits ── -->
              <div class="burner-spectra-studio">
                <div class="burner-spectra-header">
                  <span class="burner-spectra-title">CHEMISTRY LAB GASES</span>
                  <span class="burner-spectra-pill" id="burner-spectrum-badge">CH₄ · 431 nm</span>
                </div>

                <div class="burner-gas-chips" id="burner-gas-chips">
                  <button class="burner-gas-chip is-active" data-flame-id="gas:methane"   type="button" title="Natural Gas / Methane (Max 1950°C in air)">CH₄ Gas</button>
                  <button class="burner-gas-chip"           data-flame-id="gas:oxygen"    type="button" title="Oxy-Methane: Pure O₂ + CH₄ (Max 2810°C)">O₂+CH₄</button>
                  <button class="burner-gas-chip"           data-flame-id="gas:hydrogen"  type="button" title="Pure Hydrogen (Max 2045°C equilibrium)">H₂ Clean</button>
                  <button class="burner-gas-chip"           data-flame-id="gas:propane"   type="button" title="Propane LPG (Max 1967°C)">C₃H₈ LPG</button>
                  <button class="burner-gas-chip"           data-flame-id="gas:butane"    type="button" title="n-Butane (Max 1970°C)">C₄H₁₀</button>
                  <button class="burner-gas-chip"           data-flame-id="gas:acetylene" type="button" title="Acetylene in Air (Max 2500°C)">C₂H₂ Air</button>
                  <button class="burner-gas-chip"           data-flame-id="gas:co"        type="button" title="Carbon Monoxide (Max 2121°C)">CO Gas</button>
                  <button class="burner-gas-chip"           data-flame-id="gas:nitrogen"  type="button" title="Nitrogen (Inert Non-Flammable Gas)">N₂ Inert</button>
                </div>

                <input type="search" id="burner-element-search" class="burner-search-input"
                  placeholder="Search lab gas or flame element (CH4, O2, H2, C3H8, Cu, Na...)"
                  aria-label="Search chemistry lab gas or element"/>

                <select class="action-dock-select burner-element-select" id="burner-element-select"
                  aria-label="Select Chemistry Lab Gas or Flame Test">
                  <option value="gas:methane">CH₄ · Natural Gas / Methane (Max 1950°C)</option>
                </select>

                <!-- Selected Gas Info Banner (untruncated 2-line wrap) -->
                <div class="burner-spectrum-banner" id="burner-spectrum-banner">
                  <span class="burner-flame-orb" id="burner-flame-orb" aria-hidden="true"></span>
                  <div class="burner-spectrum-meta">
                    <strong id="burner-spectrum-name">Natural Gas / Methane (CH₄)</strong>
                    <small id="burner-spectrum-detail">Auto-ignites 537–580°C · Max air flame 1950°C (O₂: 2810°C)</small>
                  </div>
                </div>

                <!-- Hard Real-World Max Ceiling Grid (°C | °F | K) -->
                <div class="burner-maxtemp-card" id="burner-maxtemp-card">
                  <div class="burner-maxtemp-cell">
                    <span>MAX LIMIT °C</span>
                    <strong id="burner-max-c" class="is-c">1950 °C</strong>
                  </div>
                  <div class="burner-maxtemp-cell is-divider">
                    <span>MAX LIMIT °F</span>
                    <strong id="burner-max-f" class="is-f">3542 °F</strong>
                  </div>
                  <div class="burner-maxtemp-cell">
                    <span>MAX LIMIT K</span>
                    <strong id="burner-max-k" class="is-k">2223 K</strong>
                  </div>
                </div>

                <!-- Auto-Ignition & Live Flame Range Strip -->
                <div class="burner-limits-strip">
                  <div class="burner-limit-pill">
                    <span>AUTO-IGNITE / ROLE</span>
                    <strong id="burner-autoignite-val">537–580 °C</strong>
                  </div>
                  <div class="burner-limit-pill">
                    <span>LIVE → MAX RANGE</span>
                    <strong id="burner-range-val">21.5 → 1950 °C</strong>
                  </div>
                </div>
              </div>

              <!-- ── Tier 3: Precision Output & Flow Controls ── -->
              <div class="burner-slider-group">
                <div class="burner-slider-row">
                  <div class="burner-slider-label">
                    <span>Flame Dimmer</span>
                    <strong id="burner-intensity-val">68%</strong>
                  </div>
                  <div class="burner-dimmer-track-wrap">
                    <div class="burner-dimmer-gradient" aria-hidden="true"></div>
                    <input type="range" id="burner-intensity-slider" class="burner-range-input burner-dimmer-slider"
                      min="0" max="100" step="1" value="68" aria-label="Burner Flame Dimmer"/>
                  </div>
                  <div class="burner-preset-row burner-preset-row-5">
                    <button class="burner-preset-btn" data-intensity-preset="10"  type="button">10%</button>
                    <button class="burner-preset-btn" data-intensity-preset="25"  type="button">25%</button>
                    <button class="burner-preset-btn" data-intensity-preset="50"  type="button">50%</button>
                    <button class="burner-preset-btn" data-intensity-preset="75"  type="button">75%</button>
                    <button class="burner-preset-btn" data-intensity-preset="100" type="button">100%</button>
                  </div>
                </div>

                <div class="burner-slider-row">
                  <div class="burner-slider-label">
                    <span>Gas Valve Flow</span>
                    <strong id="burner-fuel-val">75%</strong>
                  </div>
                  <input type="range" id="burner-fuel-slider" class="burner-range-input"
                    min="0" max="100" step="1" value="75" aria-label="Burner Gas Flow"/>
                </div>
              </div>

              <div class="burner-preset-row">
                <button class="burner-preset-btn" data-burner-preset="low"  type="button">Low 25%</button>
                <button class="burner-preset-btn" data-burner-preset="med"  type="button">Med 65%</button>
                <button class="burner-preset-btn" data-burner-preset="max"  type="button">Max 100%</button>
                <button class="burner-preset-btn is-off" data-burner-preset="off" type="button">Turn Off</button>
              </div>

              <!-- ── Tier 4: Live Bench Telemetry Readout ── -->
              <div class="burner-thermal-readout" id="burner-target-readout">
                Turn IGNITION ON, or drag a vessel onto the grate.
              </div>
            </div>
          </div>

          <!-- Balance details (opens below the cards) -->
          <div id="balance-details" hidden>
            <div class="thermo-studio-section balance-control-studio" id="balance-controls-studio">
              <div class="studio-section-title">
                <span>DIGITAL BALANCE</span>
              </div>


              <!-- Backlit LCD Readout Preview -->
              <div class="balance-lcd-panel" id="balance-lcd-panel">
                <div class="balance-lcd-top">
                  <span class="balance-status-pill" id="balance-status-pill">STABLE</span>
                  <span class="balance-target-tag" id="balance-target-tag">No vessel on pan</span>
                </div>
                <div class="balance-lcd-hero">
                  <strong id="balance-hero-val">0.000</strong>
                  <span id="balance-hero-unit">g</span>
                </div>
                <div class="balance-lcd-sub" id="balance-tare-meta">
                  Gross 0.00 g · Tare 0.00 g · Max 2200 g (d = 0.001 g)
                </div>
              </div>

              <!-- Tactile Balance Softkeys: Tare / Clear Tare / Unit Cycle / Hold -->
              <div class="balance-action-row">
                <button class="balance-key-btn is-tare" id="balance-tare-btn" type="button" title="Zero current vessel mass (TARE)">TARE (0)</button>
                <button class="balance-key-btn" id="balance-clear-tare-btn" type="button" title="Restore gross mass">GROSS</button>
                <button class="balance-key-btn" id="balance-unit-cycle-btn" type="button" title="Cycle Measurement Unit (A-Z)">UNIT ⟳</button>
                <button class="balance-key-btn" id="balance-hold-btn" type="button" aria-pressed="false" title="Freeze / Hold Reading">HOLD</button>
              </div>
              <div class="balance-3d-hint">Drag a vessel onto the pan.</div>

              <!-- Unit Selector (A to Z: g, kg, mg, µg, mol, mmol, molecules, N, Da, ct, oz, lb...) -->
              <div class="balance-field-block">
                <div class="balance-field-head">
                  <label class="gaschamber-label" for="balance-unit-select">Unit</label>
                </div>
                <div class="balance-unit-chips" id="balance-unit-chips">
                  <button class="burner-gas-chip is-active" data-bal-unit="g" type="button">g</button>
                  <button class="burner-gas-chip" data-bal-unit="kg" type="button">kg</button>
                  <button class="burner-gas-chip" data-bal-unit="mg" type="button">mg</button>
                  <button class="burner-gas-chip" data-bal-unit="ug" type="button">µg</button>
                  <button class="burner-gas-chip" data-bal-unit="mol" type="button">mol</button>
                  <button class="burner-gas-chip" data-bal-unit="mmol" type="button">mmol</button>
                  <button class="burner-gas-chip" data-bal-unit="molecules" type="button" title="Number of particles">N</button>
                  <button class="burner-gas-chip" data-bal-unit="N" type="button">N</button>
                </div>
                <select class="action-dock-select" id="balance-unit-select" aria-label="All Weight, Mass, Mole &amp; Force Units"></select>
              </div>

              <!-- Chemical Formula & Reagent Calculator -->
              <div class="balance-field-block">
                <div class="balance-field-head">
                  <label class="gaschamber-label" for="balance-substance-select">Substance</label>
                  <span class="balance-molar-pill" id="balance-molar-mass-pill">M = 18.015 g/mol</span>
                </div>
                <select class="action-dock-select" id="balance-substance-select" aria-label="Select Reagent or Element for Balance Formula"></select>
                <div class="balance-formula-row">
                  <input type="text" id="balance-formula-input" class="balance-formula-input" value="H2O" placeholder="Custom formula: CuSO4.5H2O, Ca(OH)2, NaCl..." aria-label="Custom Chemical Formula"/>
                  <button type="button" id="balance-formula-apply-btn" class="balance-key-btn is-apply">Apply M</button>
                </div>
              </div>

              <!-- Kam / Ziorda Calibration & Sample Mass Adjustment -->
              <div class="balance-field-block">
                <div class="balance-field-head">
                  <span class="gaschamber-label">Sample mass</span>
                  <span class="balance-sample-pill" id="balance-added-mass-pill">+0.00 g</span>
                </div>
                <div class="balance-step-row">
                  <button type="button" class="balance-step-btn is-minus" data-bal-delta="-10">-10 g</button>
                  <button type="button" class="balance-step-btn is-minus" data-bal-delta="-1">-1 g</button>
                  <button type="button" class="balance-step-btn is-plus" data-bal-delta="1">+1 g</button>
                  <button type="button" class="balance-step-btn is-plus" data-bal-delta="10">+10 g</button>
                  <button type="button" class="balance-step-btn" id="balance-zero-sample-btn" title="Clear manual calibration sample">0 g</button>
                </div>
                <div class="balance-formula-row">
                  <input type="number" id="balance-sample-mass-input" class="balance-formula-input" min="0" step="any" placeholder="Enter mass in g (e.g. 58.44)" aria-label="Set Sample Mass in Grams"/>
                  <button type="button" id="balance-sample-set-btn" class="balance-key-btn is-apply">Set (g)</button>
                </div>
              </div>

              <!-- All-Quantity Live Telemetry & Formula Substitution -->
              <div class="balance-telemetry-card" id="balance-telemetry-card">
                <div class="balance-metrics-grid">
                  <div><span>Grams — net (g)</span><strong id="bal-val-g">0.000 g</strong></div>
                  <div><span>Kilograms — net (kg)</span><strong id="bal-val-kg">0.00000 kg</strong></div>
                  <div><span>Milligrams — net (mg)</span><strong id="bal-val-mg">0.00 mg</strong></div>
                  <div><span>Micrograms — net (µg)</span><strong id="bal-val-ug">0 µg</strong></div>
                  <div><span>Moles — contents (n = m/M)</span><strong id="bal-val-mol">0.0000 mol</strong></div>
                  <div><span>Millimoles — contents (mmol)</span><strong id="bal-val-mmol">0.00 mmol</strong></div>
                  <div><span>Particles — contents (N = n·Nₐ)</span><strong id="bal-val-molecules">0</strong></div>
                  <div><span>Weight — net (W = m·g)</span><strong id="bal-val-force">0.000 N</strong></div>
                  <div><span>Molarity (C = n/V)</span><strong id="bal-val-molarity">—</strong></div>
                  <div><span>Imperial — net (oz / lb)</span><strong id="bal-val-imperial">0.000 oz</strong></div>
                </div>
                <div class="balance-formula-equations">
                  <code id="bal-formula-line-1">n = m/M = 0.00 g / 18.02 = 0.0000 mol</code>
                  <code id="bal-formula-line-2">W = m·g = 0.0000 N · N = 0</code>
                </div>
              </div>
            </div>
          </div>
          <!-- v2.14.7 — Magnetic Stirrer details (opens below the cards) -->
          <div id="stirrer-details" hidden>
            <div class="thermo-studio-section burner-control-studio" id="stirrer-controls-studio">
              <div class="burner-header-controls">
                <span class="burner-status-pill" id="stirrer-status">No stirrer on bench</span>
                <span class="burner-unit-tag" id="stirrer-selected-unit">No stirrer on bench</span>
              </div>
              <div class="burner-power-row">
                <button class="burner-rocker-btn" id="stirrer-power-toggle" type="button" aria-pressed="false">
                  <span class="burner-led" id="stirrer-power-led" aria-hidden="true"></span>
                  <span id="stirrer-power-label">START STIRRING</span>
                </button>
              </div>
              <div class="burner-slider-group">
                <div class="burner-slider-row">
                  <div class="burner-slider-label">
                    <span>Speed</span>
                    <strong id="stirrer-rpm-val">600 RPM</strong>
                  </div>
                  <input type="range" id="stirrer-rpm-slider" class="burner-range-input" min="200" max="1200" step="50" value="600" aria-label="Stirrer speed in RPM" />
                </div>
                <div class="burner-preset-row">
                  <button class="burner-preset-btn" data-stirrer-rpm="200" type="button">200</button>
                  <button class="burner-preset-btn" data-stirrer-rpm="600" type="button">600</button>
                  <button class="burner-preset-btn" data-stirrer-rpm="1200" type="button">1200</button>
                </div>
              </div>
              <div class="dock-dropper-hint" id="stirrer-vessel-tag">No vessel on the plate — drag a vessel onto it</div>
              <button class="burner-preset-btn" id="stirrer-sound-chip" type="button" aria-pressed="true">🔊 Sound: On</button>
              <div class="dock-dropper-hint">Stirs only, no heat.</div>
            </div>
          </div>
          <!-- v2.16.0 — Lab Freezer details (opens below the cards) -->
          <div id="freezer-details" hidden>
            <div class="thermo-studio-section burner-control-studio" id="freezer-controls-studio">
              <div class="studio-section-title">
                <span>FREEZER &amp; CRYO CONTROLS</span>
                <div class="burner-header-controls">
                  <div class="burner-unit-switch" role="group" aria-label="Freezer Temperature Scale">
                    <button class="burner-unit-btn is-active" data-burner-unit="C" type="button" title="Centigrade (°C)">°C</button>
                    <button class="burner-unit-btn" data-burner-unit="F" type="button" title="Fahrenheit (°F)">°F</button>
                    <button class="burner-unit-btn" data-burner-unit="K" type="button" title="Kelvin (K)">K</button>
                  </div>
                  <span class="burner-status-pill" id="freezer-status">No freezer on bench</span>
                </div>
              </div>
              <div class="burner-power-row">
                <button class="burner-rocker-btn" id="freezer-power-toggle" type="button" aria-pressed="false">
                  <span class="burner-led" id="freezer-power-led" aria-hidden="true"></span>
                  <span id="freezer-power-label">START COOLING</span>
                </button>
                <span class="burner-unit-tag" id="freezer-selected-unit">No freezer on bench</span>
              </div>
              <div class="burner-slider-group">
                <div class="burner-slider-row">
                  <div class="burner-slider-label">
                    <span>Setpoint</span>
                    <strong id="freezer-temp-val">-20.0 °C</strong>
                  </div>
                  <input type="range" id="freezer-temp-slider" class="burner-range-input" min="-273" max="10" step="1" value="-20" aria-label="Freezer setpoint in degrees Centigrade" />
                  <div class="burner-preset-row">
                    <button class="burner-preset-btn" data-freezer-preset="-20" type="button">-20 Freezer</button>
                    <button class="burner-preset-btn" data-freezer-preset="-80" type="button">-80 Ultra-low</button>
                    <button class="burner-preset-btn" data-freezer-preset="-196" type="button">-196 LN₂</button>
                    <button class="burner-preset-btn" data-freezer-preset="-269" type="button">-269 Helium</button>
                  </div>
                </div>
                <div class="balance-formula-row">
                  <input type="number" id="freezer-temp-input" class="balance-formula-input" min="-273.15" max="10" step="0.01" value="-20.00" placeholder="Exact °C (min -273.15)" aria-label="Exact freezer setpoint in degrees Centigrade"/>
                  <button type="button" id="freezer-temp-set-btn" class="balance-key-btn is-apply">Set °C</button>
                </div>
                <!-- v2.16.1 — cooling-power dimmer (like the burner dimmer) -->
                <div class="burner-slider-row">
                  <div class="burner-slider-label">
                    <span>Cooling power (dimmer)</span>
                    <strong id="freezer-power-val">100%</strong>
                  </div>
                  <input type="range" id="freezer-power-slider" class="burner-range-input" min="10" max="100" step="5" value="100" aria-label="Freezer cooling power percent" />
                </div>
                <!-- v2.16.1 — real lab-freezer settings -->
                <div class="burner-preset-row">
                  <button class="burner-preset-btn" id="freezer-lid-btn" type="button" aria-pressed="false" title="Closed lid cools much faster and stops frost">Lid: OPEN</button>
                  <button class="burner-preset-btn" id="freezer-defrost-btn" type="button" title="Melts frost build-up; cooling pauses briefly">Defrost</button>
                  <button class="burner-preset-btn" id="freezer-eco-btn" type="button" aria-pressed="false" title="Caps compressor at 50% power">Eco: OFF</button>
                  <button class="burner-preset-btn" id="freezer-lock-btn" type="button" aria-pressed="false" title="Lock the controls so nobody changes them">Lock</button>
                </div>
                <div class="burner-preset-row">
                  <button class="burner-preset-btn" id="freezer-display-btn" type="button" aria-pressed="false" title="Show chamber air or sample (vessel) temperature">Display: AIR</button>
                  <button class="burner-preset-btn" id="freezer-alarm-btn" type="button" aria-pressed="true" title="Warn if the chamber warms above the alarm temperature">Alarm: ON</button>
                  <input type="number" id="freezer-alarm-input" class="balance-formula-input" min="-273.15" max="30" step="1" value="-10" aria-label="High temperature alarm in degrees Centigrade" title="Alarm above this °C"/>
                </div>
              </div>
              <div class="burner-thermal-readout" id="freezer-target-readout">Add a Lab Freezer, drag a vessel into it, then start cooling.</div>
              <div class="dock-dropper-hint" id="freezer-freezing-point">Freezing points: He −272.2 °C (needs pressure) · H₂ −259.2 · Ne −248.6 · O₂ −218.8 · N₂ −210.0 · Hg −38.8 · Water 0.0 °C</div>
              <div class="dock-dropper-hint" id="freezer-equipment-limits">Equipment break limits (real world): glass beaker/flask breaks below −196 °C (liquid N₂) · above 455–505 °C · pH probe below 0 °C (bulb cracks — never freeze it) · dropper/syringe plastic below −20 °C (brittle) · PTFE stir bar −200…+260 °C · balance works +10…+30 °C. Cool and warm glass slowly (steps under 100 °C).</div>
              <button class="burner-preset-btn" id="freezer-sound-chip" type="button" aria-pressed="true">🔊 Sound: On</button>
              <div class="dock-dropper-hint">Cools only, no heat. Absolute zero −273.15 °C (0 K) is the limit — nothing can be colder.</div>
            </div>
          </div>
        </div>

        <!-- ========================================== -->
        <!-- VIEW PAGE 4: STORAGE (v2.25.0)             -->
        <!-- ========================================== -->
        <div class="dock-page" id="dock-page-storage" hidden>
          <div class="subpage-nav-bar">
            <button class="subpage-back-button" id="storage-back-btn" type="button" title="Return to Categories">
              <svg viewBox="0 0 24 24" fill="none" class="back-svg" aria-hidden="true"><path d="m15 18-6-6 6-6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>
              <span>Back to Categories</span>
            </button>
          </div>
          <div class="subpage-header">
            <div class="subpage-header-left">
              <span class="subpage-header-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none" class="m-svg">
                  <path d="M10 3h4M10 3v3l-2.5 3v10a2 2 0 0 0 2 2h5a2 2 0 0 0 2-2V9L14 6V3" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/>
                  <path d="M7.5 14h9" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
                </svg>
              </span>
              <span class="section-eyebrow subpage-title-text">STORAGE · SEAL AND STORE</span>
            </div>
            <div class="subpage-header-right"></div>
          </div>
          <div class="dock-dropper-hint">Jar (1 kg) and Bucket (5 kg) for solid · Bottle, Vial and Carboy (10 L) for liquid · Cylinder for gas. Tap a card, then press its green Add button (drag or double-click also works).</div>
          <p class="spatula-hover-line" id="storage-hover-line" hidden></p>
          <div class="equipment-info" aria-live="polite"><strong class="equipment-info-title">Tap any equipment</strong><p>Its simple meaning, use, exact values and safety will show here. Press the green Add button for the selected equipment.</p></div>
          <div class="measuring-grid" role="region" aria-label="Storage equipment">
            <article class="measuring-card" id="card-bottle" data-type="bottle" tabindex="0" role="button" aria-label="Reagent Bottle 250 mL">
              <div class="card-header-row"><div class="card-type-icon bottle-accent">
                <svg viewBox="0 0 24 24" fill="none" class="m-svg" aria-hidden="true">
                  <path d="M9.5 2.8h5M10 2.8v3.4L7.8 9v10.2a2 2 0 0 0 2 2h4.4a2 2 0 0 0 2-2V9L14 6.2V2.8" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>
                  <path d="M7.8 14.5h8.4" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>
                </svg>
              </div></div>
              <div class="card-info"><strong class="card-title">Reagent Bottle</strong></div>
            </article>
            <article class="measuring-card" id="card-vial" data-type="vial" tabindex="0" role="button" aria-label="Sample Vial 20 mL">
              <div class="card-header-row"><div class="card-type-icon vial-accent">
                <svg viewBox="0 0 24 24" fill="none" class="m-svg" aria-hidden="true">
                  <path d="M10 3h4v2.5h-4zM10.5 5.5v2L9 9.5V19a2 2 0 0 0 2 2h2a2 2 0 0 0 2-2V9.5L13.5 7.5v-2" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>
                  <path d="M9 15h6" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>
                </svg>
              </div></div>
              <div class="card-info"><strong class="card-title">Sample Vial</strong></div>
            </article>
            <article class="measuring-card" id="card-cylinder" data-type="cylinder" tabindex="0" role="button" aria-label="Gas Cylinder 1 L">
              <div class="card-header-row"><div class="card-type-icon cylinder-accent">
                <svg viewBox="0 0 24 24" fill="none" class="m-svg" aria-hidden="true">
                  <path d="M12 5.5c2.8 0 4.5 1.8 4.5 4.5v8a2.5 2.5 0 0 1-2.5 2.5h-4A2.5 2.5 0 0 1 7.5 18v-8c0-2.7 1.7-4.5 4.5-4.5Z" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>
                  <path d="M12 5.5V3.5M8.5 3.5h7" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>
                  <circle cx="12" cy="12" r="2.2" stroke="currentColor" stroke-width="1.4"/>
                </svg>
              </div></div>
              <div class="card-info"><strong class="card-title">Gas Cylinder</strong></div>
            </article>

            <article class="measuring-card" id="card-jar" data-type="jar" tabindex="0" role="button" aria-label="Wide-Mouth Jar 1 kg solid 1 L">
              <div class="card-header-row"><div class="card-type-icon jar-accent">
                <svg viewBox="0 0 24 24" fill="none" class="m-svg" aria-hidden="true">
                  <path d="M6 3.5h12M6.5 3.5v2L5.5 8v10a2.5 2.5 0 0 0 2.5 2.5h8A2.5 2.5 0 0 0 18.5 18V8l-1-2.5v-2" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>
                  <path d="M5.8 14h12.4" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>
                </svg>
              </div></div>
              <div class="card-info"><strong class="card-title">Wide-Mouth Jar</strong></div>
            </article>
            <article class="measuring-card" id="card-bucket" data-type="bucket" tabindex="0" role="button" aria-label="Storage Bucket 5 kg 5 L">
              <div class="card-header-row"><div class="card-type-icon bucket-accent">
                <svg viewBox="0 0 24 24" fill="none" class="m-svg" aria-hidden="true">
                  <path d="M5 8h14l-1.4 11a2 2 0 0 1-2 1.8H8.4a2 2 0 0 1-2-1.8L5 8Z" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>
                  <path d="M4.5 8h15M7 8c0-3 2.2-4.5 5-4.5S17 5 17 8" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>
                  <path d="M8 13h8M8.5 16.5h7" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/>
                </svg>
              </div></div>
              <div class="card-info"><strong class="card-title">Storage Bucket</strong></div>
            </article>
            <article class="measuring-card" id="card-carboy" data-type="carboy" tabindex="0" role="button" aria-label="Carboy 10 L liquid only">
              <div class="card-header-row"><div class="card-type-icon carboy-accent">
                <svg viewBox="0 0 24 24" fill="none" class="m-svg" aria-hidden="true">
                  <path d="M10 3h4M10.5 3v2.5L7 9v9.5A2.5 2.5 0 0 0 9.5 21h5a2.5 2.5 0 0 0 2.5-2.5V9l-3.5-3.5V3" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>
                  <path d="M7 13h10M7 17h10" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/>
                </svg>
              </div></div>
              <div class="card-info"><strong class="card-title">Carboy 10 L</strong></div>
            </article>
          </div>

          <div id="bottle-details" hidden>
            <div class="transfer-dose-section">
              <span class="transfer-dose-label">REAGENT BOTTLE · 250 mL</span>
              <p class="spatula-load-line" id="bottle-status-line">1 · Press the green Add button below to bring it to the bench (drag or double-click also works).</p>
              <button class="dock-action-btn is-primary" id="bottle-add-btn" type="button">1 · Add Reagent Bottle</button>
              <button class="dock-action-btn" id="bottle-cap-btn" type="button">2 · CLOSE Cap (seal)</button>
              <label class="action-dock-field"><span>3 · Other vessel (not this one)</span>
                <select class="action-dock-select" id="bottle-vessel-select" aria-label="Vessel for bottle store or pour"></select>
              </label>
              <label class="action-dock-field"><span>What to move</span>
                <select class="action-dock-select" id="bottle-mode-select" aria-label="Liquid or solid"></select>
              </label>
              <label class="action-dock-field"><span>Amount (blank = all)</span>
                <input class="action-dock-select" id="bottle-amount-input" type="number" min="0" step="any" placeholder="blank = all" aria-label="Amount in mL or grams, blank means all">
              </label>
              <label class="action-dock-field"><span>Unit</span>
                <select class="action-dock-select" id="bottle-unit-select" aria-label="Amount unit"></select>
              </label>
              <button class="dock-action-btn is-primary" id="bottle-store-btn" type="button">4 · STORE — vessel into bottle</button>
              <button class="dock-action-btn" id="bottle-pour-btn" type="button">POUR — bottle into vessel</button>
              <p class="spatula-load-line" id="bottle-transfer-reason" role="status"></p>
              <div class="dock-dropper-hint">Dragging also works: vessel onto bottle = store · bottle onto vessel = pour. Click the cap to open/close. A closed cap is sealed — nothing goes in or out.</div>
            </div>
          </div>

          <div id="vial-details" hidden>
            <div class="transfer-dose-section">
              <span class="transfer-dose-label">SAMPLE VIAL · 20 mL</span>
              <p class="spatula-load-line" id="vial-status-line">1 · Press the green Add button below to bring it to the bench (drag or double-click also works).</p>
              <button class="dock-action-btn is-primary" id="vial-add-btn" type="button">1 · Add Sample Vial</button>
              <button class="dock-action-btn" id="vial-cap-btn" type="button">2 · CLOSE Cap (seal)</button>
              <label class="action-dock-field"><span>3 · Other vessel (not this one)</span>
                <select class="action-dock-select" id="vial-vessel-select" aria-label="Vessel for vial store or pour"></select>
              </label>
              <label class="action-dock-field"><span>What to move</span>
                <select class="action-dock-select" id="vial-mode-select" aria-label="Liquid or solid"></select>
              </label>
              <label class="action-dock-field"><span>Amount (blank = all)</span>
                <input class="action-dock-select" id="vial-amount-input" type="number" min="0" step="any" placeholder="blank = all" aria-label="Amount in mL or grams, blank means all">
              </label>
              <label class="action-dock-field"><span>Unit</span>
                <select class="action-dock-select" id="vial-unit-select" aria-label="Amount unit"></select>
              </label>
              <button class="dock-action-btn is-primary" id="vial-store-btn" type="button">4 · STORE — vessel into vial</button>
              <button class="dock-action-btn" id="vial-pour-btn" type="button">POUR — vial into vessel</button>
              <p class="spatula-load-line" id="vial-transfer-reason" role="status"></p>
              <div class="dock-dropper-hint">For small samples and crystals. Drag: vessel → vial = store · vial → vessel = pour. Click the cap to open/close.</div>
            </div>
          </div>


          <div id="jar-details" hidden>
            <div class="transfer-dose-section">
              <span class="transfer-dose-label">WIDE-MOUTH JAR · 1 kg SOLID / 1 L</span>
              <p class="spatula-load-line" id="jar-status-line">1 · Press the green Add button below to bring it to the bench (drag or double-click also works).</p>
              <button class="dock-action-btn is-primary" id="jar-add-btn" type="button">1 · Add Wide-Mouth Jar</button>
              <button class="dock-action-btn" id="jar-cap-btn" type="button">2 · CLOSE Lid (seal)</button>
              <label class="action-dock-field"><span>3 · Other vessel (not this one)</span>
                <select class="action-dock-select" id="jar-vessel-select" aria-label="Vessel for store or pour"></select>
              </label>
              <label class="action-dock-field"><span>What to move</span>
                <select class="action-dock-select" id="jar-mode-select" aria-label="Liquid or solid"></select>
              </label>
              <label class="action-dock-field"><span>Amount (blank = all)</span>
                <input class="action-dock-select" id="jar-amount-input" type="number" min="0" step="any" placeholder="blank = all" aria-label="Amount, blank means all">
              </label>
              <label class="action-dock-field"><span>Unit</span>
                <select class="action-dock-select" id="jar-unit-select" aria-label="Amount unit"></select>
              </label>
              <button class="dock-action-btn is-primary" id="jar-store-btn" type="button">4 · STORE — from vessel into this vessel</button>
              <button class="dock-action-btn" id="jar-pour-btn" type="button">POUR / SCOOP — from this vessel into a vessel</button>
              <p class="spatula-load-line" id="jar-transfer-reason" role="status"></p>
              <div class="dock-dropper-hint">Wide mouth — 1 kg solid fits easily; spatula can scoop/drop here. Drag: vessel → jar = store · jar → vessel = pour. Click lid to open/close.</div>
            </div>
          </div>

          <div id="bucket-details" hidden>
            <div class="transfer-dose-section">
              <span class="transfer-dose-label">STORAGE BUCKET · 5 kg SOLID / 5 L</span>
              <p class="spatula-load-line" id="bucket-status-line">1 · Press the green Add button below to bring it to the bench (drag or double-click also works).</p>
              <button class="dock-action-btn is-primary" id="bucket-add-btn" type="button">1 · Add Storage Bucket</button>
              <button class="dock-action-btn" id="bucket-cap-btn" type="button">2 · CLOSE Lid (seal)</button>
              <label class="action-dock-field"><span>3 · Other vessel (not this one)</span>
                <select class="action-dock-select" id="bucket-vessel-select" aria-label="Vessel for store or pour"></select>
              </label>
              <label class="action-dock-field"><span>What to move</span>
                <select class="action-dock-select" id="bucket-mode-select" aria-label="Liquid or solid"></select>
              </label>
              <label class="action-dock-field"><span>Amount (blank = all)</span>
                <input class="action-dock-select" id="bucket-amount-input" type="number" min="0" step="any" placeholder="blank = all" aria-label="Amount, blank means all">
              </label>
              <label class="action-dock-field"><span>Unit</span>
                <select class="action-dock-select" id="bucket-unit-select" aria-label="Amount unit"></select>
              </label>
              <button class="dock-action-btn is-primary" id="bucket-store-btn" type="button">4 · STORE — from vessel into this vessel</button>
              <button class="dock-action-btn" id="bucket-pour-btn" type="button">POUR / SCOOP — from this vessel into a vessel</button>
              <p class="spatula-load-line" id="bucket-transfer-reason" role="status"></p>
              <div class="dock-dropper-hint">Clear glass storage bucket — see liquid/solid inside — with lid and litre marks. Spatula for solid, dropper for liquid. Drag: vessel → bucket = store · bucket → vessel = pour. Click the lid to open/close.</div>
            </div>
          </div>

          <div id="carboy-details" hidden>
            <div class="transfer-dose-section">
              <span class="transfer-dose-label">CARBOY · 10 L LIQUID ONLY</span>
              <p class="spatula-load-line" id="carboy-status-line">1 · Press the green Add button below to bring it to the bench (drag or double-click also works).</p>
              <button class="dock-action-btn is-primary" id="carboy-add-btn" type="button">1 · Add Carboy</button>
              <button class="dock-action-btn" id="carboy-cap-btn" type="button">2 · CLOSE Cap (seal)</button>
              <label class="action-dock-field"><span>3 · Other vessel (not this one)</span>
                <select class="action-dock-select" id="carboy-vessel-select" aria-label="Vessel for store or pour"></select>
              </label>
              <label class="action-dock-field"><span>What to move</span>
                <select class="action-dock-select" id="carboy-mode-select" aria-label="Liquid or solid"></select>
              </label>
              <label class="action-dock-field"><span>Amount (blank = all)</span>
                <input class="action-dock-select" id="carboy-amount-input" type="number" min="0" step="any" placeholder="blank = all" aria-label="Amount, blank means all">
              </label>
              <label class="action-dock-field"><span>Unit</span>
                <select class="action-dock-select" id="carboy-unit-select" aria-label="Amount unit"></select>
              </label>
              <button class="dock-action-btn is-primary" id="carboy-store-btn" type="button">4 · STORE — from vessel into this vessel</button>
              <button class="dock-action-btn" id="carboy-pour-btn" type="button">POUR / SCOOP — from this vessel into a vessel</button>
              <p class="spatula-load-line" id="carboy-transfer-reason" role="status"></p>
              <div class="dock-dropper-hint">Liquid only — the mouth is small, so solid is refused (use Jar/Bucket for solid). Handle, cap and litre marks. Drag: vessel → carboy = store · carboy → vessel = pour. Click the cap to open/close.</div>
            </div>
          </div>

          <div id="cylinder-details" hidden>
            <div class="transfer-dose-section">
              <span class="transfer-dose-label">GAS CYLINDER · 1 L</span>
              <p class="spatula-load-line" id="cylinder-status-line">1 · Press the green Add button below to bring it to the bench (drag or double-click also works).</p>
              <button class="dock-action-btn is-primary" id="cylinder-add-btn" type="button">1 · Add Gas Cylinder</button>
              <label class="action-dock-field"><span>Choose a gas (new full cylinder)</span>
                <select class="action-dock-select" id="cylinder-gas-select" aria-label="Cylinder gas">
                  <option value="gas:oxygen">O₂ · Oxygen</option>
                  <option value="gas:nitrogen">N₂ · Nitrogen</option>
                  <option value="gas:hydrogen">H₂ · Hydrogen</option>
                  <option value="gas:co2">CO₂ · Carbon dioxide</option>
                  <option value="gas:chlorine">Cl₂ · Chlorine</option>
                </select>
              </label>
              <button class="dock-action-btn" id="cylinder-valve-btn" type="button">2 · OPEN Valve</button>
              <label class="action-dock-field"><span>3 · Choose a Gas Chamber</span>
                <select class="action-dock-select" id="cylinder-chamber-select" aria-label="Gas chamber to fill"></select>
              </label>
              <label class="action-dock-field"><span>Fill amount (mol)</span>
                <input class="action-dock-select" id="cylinder-fill-input" type="number" min="0" step="any" value="0.010" aria-label="Fill amount in moles">
              </label>
              <button class="dock-action-btn is-primary" id="cylinder-fill-btn" type="button">4 · FILL CHAMBER</button>
              <button class="dock-action-btn" id="cylinder-syringe-btn" type="button">Draw into the syringe</button>
              <button class="dock-action-btn" id="cylinder-refill-btn" type="button">Refill (full from stock)</button>
              <div class="dock-dropper-hint">Click the valve wheel to open/close. Drag the cylinder onto a chamber to fill 0.010 mol. The gauge shows pressure and falls as gas is used.</div>
            </div>
          </div>
        </div>
      </div>

        <!-- ========================================== -->
      <!-- Draggable Mouse Resizer Handle (Width expansion / resizing like VS Code & Figma) -->
      <div class="panel-resize-handle" id="panel-resize-handle" title="Drag to resize panel width · Double-click to reset · Arrow keys adjust" role="separator" aria-orientation="vertical" tabindex="0" aria-label="Resize panel" aria-valuemin="280" aria-valuemax="640" aria-valuenow="372"></div>
    </aside>

    <!-- In-Lab Floating Recycle Drawer (Bottom-Left bench corner, clear of Right Control Room) -->
    <section class="lab-recycle-drawer" id="recycle-drawer" hidden aria-labelledby="recycle-heading">
      <div class="drawer-header">
        <div>
          <span class="section-eyebrow">REMOVED EQUIPMENT</span>
          <h2 id="recycle-heading">Recycle Bin</h2>
        </div>
        <button class="icon-button" id="recycle-close" type="button" aria-label="Close bin"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg></button>
      </div>
      <p class="drawer-caption">Restore equipment to the 3D bench or delete permanently.</p>
      <div class="recycle-list" id="recycle-list"></div>
      <button class="empty-bin-button" id="empty-bin" type="button" disabled>Empty Recycle Bin</button>
    </section>

    <button class="panel-reopen is-right" id="panel-reopen" type="button" aria-label="Open lab dock" hidden>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/></svg>
      <span>Dock</span>
    </button>

  </main>`;
