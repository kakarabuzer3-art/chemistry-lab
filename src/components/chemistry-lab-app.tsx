"use client";

import { useEffect, useRef } from "react";

// v2.34.1 loading: start engine download in parallel with hydration,
// not after it. Markup is server-rendered in page.tsx (out of client JS).
const enginePromise =
  typeof window !== "undefined"
    ? import("@/lib/beaker-engine.js")
    : Promise.resolve(null);

export default function ChemistryLabApp() {
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;

    void enginePromise.catch((error: unknown) => {
      console.error("Chemistry Lab engine failed to load:", error);
      const loading = document.getElementById("scene-loading");
      const status = document.getElementById("scene-status-text");
      if (loading) {
        loading.classList.remove("is-hidden");
        loading.textContent = "3D scene could not start. Check WebGL support and reload.";
      }
      if (status) status.textContent = "SCENE ERROR";
    });
  }, []);

  return null;
}
