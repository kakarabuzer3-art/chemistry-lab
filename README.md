# Chemistry 3D Virtual Lab · Apparatus, Flame Burner & Thermal Stage

An ultra-high-fidelity interactive 3D chemistry laboratory simulator built with Next.js 16, React 19, TypeScript, Tailwind CSS 4, and Three.js WebGL.

## Features
- **Periodic Table Element Import (v2.31.0)**: Drag an element specimen from the Periodic Table Lab Measure into this lab (or paste its JSON/text payload). It lands as a labelled bench specimen with exact symbol, amount, phase, mass and temperature — not reacted, not placed inside equipment.
- **Procedural Borosilicate 3.3 Glassware**:
  - **Griffin Beakers** (`0.5 mL` to `15 L`, DIN 12331 / ISO 3819) with integrated pour spouts.
  - **Conical Flasks** (`0.5 mL` to `15 L`, DIN 12380 / ISO 1773) Erlenmeyer narrow-neck geometry.
  - **Round-Bottom Flasks** (`0.5 mL` to `15 L`, DIN 12347 / ISO 1773) spherical boiling geometry with stabilizing support collars and spherical liquid meniscus.
  - **Gas & Ionization Chambers** (`50 mL` to `5 L`, DIN 12463) fused-quartz pressure cells supporting 16 gases + 118 elements, melting/boiling phase transitions (`SOLID`/`LIQUID`/`GAS`/`PLASMA`), Ideal Gas pressure (`atm`), RMS molecular speed, and HV cathode / thermal electron emission (`e⁻`) telemetry up to `1150 °C`.
  - **Test Tubes** (`5 mL` to `250 mL`, ISO 4142) round-bottom tubes with brushed-titanium pedestal collars.
- **Physical Optics & Meniscus**: Single-pass Schlick-Fresnel Borosilicate 3.3 glass ($n = 1.474$) paired with aqueous concave capillary meniscus ($n = 1.333$) and calibrated DIN/ISO metric graduations.
- **Volumetric Pipette Dropper**: Exact mL aspirate/dispense (`0.05 mL` to `15 L`), animated falling droplets, and live color/thermal blending.
- **118-Element Flame Burner (`800 W` – `2500 W`)**: 16 real-world lab gases (CH₄, O₂+CH₄, H₂, C₃H₈, C₄H₁₀, C₂H₂, CO, NH₃, N₂O+C₂H₂, C₂N₂+O₂, and inert gases) plus all 118 periodic table flame-test spectra, live OLED readout, and tripod grate snap-mounting.
- **ITS-90 Thermometer Studio**: 4 interchangeable metallurgy probes (`-273.15 °C` to `3650 °C`+) with °C / °F / K switching and 118-element phase-transition presets.
- **Borosilicate Thermal Limits & Acoustics**: Overheat shatter (`505 °C` beaker / `485 °C` flask / `455 °C` test tube), cryo shatter, thermal shock shatter (`ΔT > 160 °C`), and procedural Web Audio glass/bench acoustics.
- **Right-Aligned Ergonomic Control Room & Recycle Bin**: Resizable multi-page control dock, scene inventory with camera focus fly-in, accessible **Lab Guide**, and non-destructive bench Recycle Bin.
- **SEO & Chrome PWA**: Dynamic `robots.txt`, `sitemap.xml`, `manifest.webmanifest`, dynamic OpenGraph/app icons, and Schema.org `WebApplication` / `LearningResource` JSON-LD.

## Stack
- Next.js 16 App Router
- React 19
- TypeScript 5.9
- Tailwind CSS 4
- Three.js 0.187 WebGL

## Configuration
Set your production canonical URL in `.env.local` (used for `metadataBase`, `sitemap.xml`, `robots.txt`, OpenGraph, and JSON-LD):
```bash
NEXT_PUBLIC_SITE_URL=https://your-domain.com
```

## Development
- `npm run dev`
- `npm run build`
- `npm run start`
