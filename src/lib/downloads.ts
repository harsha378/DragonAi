export type PlatformId = "windows" | "macos" | "linux";

export type Artifact = {
  label: string;
  /** Who this build is for, e.g. "Ubuntu, Debian, Mint". */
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
  {
    id: "linux",
    name: "Linux",
    requirements: [
      "Ubuntu 22.04+, Debian 12+, Fedora 38+ or similar",
      "x64 or ARM64",
      "PipeWire or PulseAudio for audio capture",
      "Wayland recommended (GNOME 42+ or KDE Plasma 5.27+)",
    ],
    stealth: "partial",
    stealthNote:
      "Linux has no OS-level way to hide a window from screen capture. On Wayland the overlay stays out of window and tab shares; full-screen shares and X11 can capture it. Share a single window, or use phone companion mode.",
    artifacts: [
      {
        label: "AppImage",
        note: "Any distro, no install",
        href: "#",
        install: `chmod +x DragonAI-${APP_VERSION}-x86_64.AppImage && ./DragonAI-${APP_VERSION}-x86_64.AppImage`,
      },
      {
        label: ".deb",
        note: "Ubuntu, Debian, Mint, Pop!_OS",
        href: "#",
        install: `sudo apt install ./dragon-ai_${APP_VERSION}_amd64.deb`,
      },
      {
        label: ".rpm",
        note: "Fedora, RHEL, openSUSE",
        href: "#",
        install: `sudo dnf install ./dragon-ai-${APP_VERSION}.x86_64.rpm`,
      },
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
  if (ua.includes("linux") || ua.includes("x11") || ua.includes("cros")) return "linux";
  return null;
}
