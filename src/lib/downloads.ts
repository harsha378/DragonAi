export type PlatformId = "windows" | "macos";

export type Artifact = {
  label: string;
  /** Who this build is for, e.g. "M1 and newer". */
  note: string;
  href: string;
  /** Shell command to install, shown with a copy button. */
  install?: string;
};

export type Platform = {
  id: PlatformId;
  name: string;
  requirements: string[];
  stealth: "full" | "partial";
  stealthNote: string;
  artifacts: Artifact[];
};

export const APP_VERSION = "1.0.0";

// TODO: point hrefs at real release assets (e.g. GitHub Releases or an R2 bucket) once builds exist.
export const PLATFORMS: Platform[] = [
  {
    id: "windows",
    name: "Windows",
    requirements: ["Windows 10 or Windows 11", "x64", "4 GB RAM"],
    stealth: "partial",
    stealthNote: "The answers window is visible if you share your entire screen. Share only a window or tab to keep it out of the share.",
    artifacts: [{ label: "Installer (.exe)", note: "With any credit pack", href: "/api/download/windows" }],
  },
  {
    id: "macos",
    name: "macOS",
    requirements: ["macOS 12 Monterey or later", "Apple Silicon or Intel", "4 GB RAM"],
    stealth: "full",
    stealthNote: "Hidden from all screen capture at the OS level.",
    artifacts: [
      { label: "Apple Silicon (.dmg)", note: "M1 and newer", href: "#" },
      { label: "Intel (.dmg)", note: "Intel Macs", href: "#" },
    ],
  },
];

export const getPlatform = (id: PlatformId) => PLATFORMS.find((p) => p.id === id)!;

/** Best guess at the visitor's desktop OS. Returns null on mobile or when unknown. */
export function detectPlatform(): PlatformId | null {
  if (typeof navigator === "undefined") return null;
  const nav = navigator as Navigator & { userAgentData?: { platform?: string } };
  const ua = `${nav.userAgentData?.platform ?? ""} ${navigator.userAgent}`.toLowerCase();
  if (/android|iphone|ipad|ipod/.test(ua)) return null;
  if (ua.includes("win")) return "windows";
  if (ua.includes("mac")) return "macos";
  return null;
}
