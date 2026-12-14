import type { Metadata, Viewport } from "next";
import {
  SITE_DESCRIPTION,
  SITE_NAME,
  SITE_TITLE,
  SITE_URL,
} from "@/lib/site-config";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: SITE_TITLE,
    template: `%s | ${SITE_NAME}`,
  },
  description: SITE_DESCRIPTION,
  applicationName: SITE_NAME,
  keywords: [
    "virtual chemistry lab",
    "3D chemistry lab",
    "chemistry beaker simulator",
    "erlenmeyer conical flask 3D",
    "round bottom flask 3D",
    "virtual pH meter simulator",
    "magnetic stirrer simulator",
    "digital balance simulator",
    "borosilicate 3.3 glassware",
    "flame test simulator 118 elements",
    "virtual bunsen burner",
    "ITS-90 laboratory thermometer",
    "webgl chemistry simulation",
    "three.js science lab",
    "interactive STEM lab",
    "chemistry PWA chrome",
  ],
  authors: [{ name: "Abuzer Kakar" }],
  creator: "Abuzer Kakar",
  publisher: SITE_NAME,
  category: "Educational Technology",
  manifest: "/manifest.webmanifest",
  formatDetection: {
    telephone: false,
    email: false,
    address: false,
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: SITE_URL,
    siteName: SITE_NAME,
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    images: [
      {
        url: "/opengraph-image",
        width: 1200,
        height: 630,
        alt: "Chemistry 3D Virtual Lab interactive bench with glassware, flame burner, and thermal telemetry",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    images: ["/opengraph-image"],
  },
  alternates: {
    canonical: "/",
  },
  appleWebApp: {
    capable: true,
    title: SITE_NAME,
    statusBarStyle: "black-translucent",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#090c0d",
  colorScheme: "dark",
};

const structuredData = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebApplication",
      "@id": `${SITE_URL}/#webapp`,
      name: SITE_TITLE,
      applicationCategory: "EducationalApplication",
      operatingSystem: "All (Chrome, Edge, Safari, Firefox, Android, iOS)",
      browserRequirements: "Requires WebGL 1.0/2.0 compatible browser",
      description: SITE_DESCRIPTION,
      url: SITE_URL,
      image: `${SITE_URL}/opengraph-image`,
      offers: {
        "@type": "Offer",
        price: "0",
        priceCurrency: "USD",
        availability: "https://schema.org/InStock",
      },
      featureList: [
        "Procedural Borosilicate 3.3 glassware optics (IOR 1.474) and aqueous concave meniscus (IOR 1.333)",
        "DIN 12331 / ISO 3819 Griffin beakers (0.5 mL to 15 L) and ISO 1773 Erlenmeyer conical flasks (0.5 mL to 15 L)",
        "DIN 12347 / ISO 1773 Borosilicate 3.3 round-bottom boiling flasks (0.5 mL to 15 L) with stabilizing bench collars",
        "Real pH meter display (pH, ATC temperature, mV, STABLE) with a 118-element pH explorer",
        "Magnetic stirrer with vortex, foam spiral and speed-linked sound (200-1200 RPM)",
        "Digital balance with tare, unit conversion and stoichiometry readout",
        "ISO 4142 round-bottom borosilicate test tubes (5 mL to 250 mL) with pedestal collars",
        "Graduated volumetric pipette dropper with exact mL aspirate/dispense and falling droplet physics",
        "118-element flame-test & 16-gas hybrid lab burner (800 W to 2500 W, up to 4525 °C)",
        "ITS-90 4-module thermometer studio (-200 °C to 2315 °C) in °C, °F, and Kelvin",
        "Borosilicate 3.3 thermal shock (ΔT 160 °C) and overheat shatter physics",
        "Real-time bench collision avoidance, 360° orbit camera, and non-destructive Recycle Bin",
      ],
    },
    {
      "@type": "LearningResource",
      "@id": `${SITE_URL}/#learning-resource`,
      name: "Virtual Chemistry Apparatus, Flame Spectroscopy & Thermal Lab",
      description:
        "Interactive STEM simulation for exploring DIN/ISO laboratory glassware, volumetric liquid transfer, 118-element flame emission spectra, and borosilicate thermal limits.",
      educationalLevel: "Secondary Education, Higher Education, Lab Safety Training",
      learningResourceType: "Interactive Simulation",
      inLanguage: "en",
      accessibilityFeature: ["reducedMotion"],
      accessibilityHazard: ["sound", "flashing"],
    },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
        />
      </head>
      <body className="bg-[#090c0d] text-[#edf4f1] antialiased selection:bg-[#9bd8c933] selection:text-[#bde9dd]">
        {children}
      </body>
    </html>
  );
}
