import ChemistryLabApp from "@/components/chemistry-lab-app";
import PeriodicPanelPrototype from "@/components/periodic-panel-prototype";
import { legacyMarkup } from "@/lib/legacy-markup";
import dynamic from "next/dynamic";
// v2.34.0 lazy: guide modal out of first load
const LabGuideModal = dynamic(() => import("@/components/lab-guide-modal"));

export default function HomePage() {
  return (
    <>
      <header className="sr-only">
        <h1>
          Chemistry 3D Virtual Lab — Interactive Beakers, Conical Flasks, Flame Tests &amp; Thermal Physics
        </h1>
        <p>
          Browser-native WebGL 3D chemistry laboratory featuring DIN/ISO borosilicate 3.3 beakers
          (0.5 mL to 15 L), Erlenmeyer conical flasks, DIN 12347 round-bottom boiling flasks, DIN
          12463 fused-quartz gas containment &amp; electron-emission testing chambers, ISO 4142 test
          tubes, calibrated volumetric pipette droppers, an ITS-90 multi-range thermometer studio (-200 °C to 2315 °C), and a 118-element flame-test burner with real-time
          thermal shock physics.
        </p>
      </header>
      <div id="chemistry-lab-root" className="min-h-dvh w-full bg-[#090c0d]"
        dangerouslySetInnerHTML={{ __html: legacyMarkup }} />
      <noscript><p style={{padding:24}}>This 3D chemistry lab needs JavaScript and WebGL enabled.</p></noscript>
      <ChemistryLabApp />
      <PeriodicPanelPrototype />
      <LabGuideModal />
    </>
  );
}
