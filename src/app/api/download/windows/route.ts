import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { hasPurchased } from "@/lib/payments";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const redirectTo = (location: string) => new NextResponse(null, { status: 303, headers: { Location: location, "Cache-Control": "no-store" } });

/** The Windows installer, for signed-in customers who have bought credits. */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return redirectTo("/login?next=/download");
  if (!(await hasPurchased(user.id))) return redirectTo("/buy?download=locked");

  const file = process.env.DESKTOP_INSTALLER_PATH || path.join(process.cwd(), "desktop", "dist", "DragonAI-Setup.exe");
  const info = await stat(file).catch(() => null);
  if (!info?.isFile()) return NextResponse.json({ error: "The Windows app isn't available yet. Please try again later." }, { status: 404 });

  return new NextResponse(Readable.toWeb(createReadStream(file)) as ReadableStream, {
    headers: {
      "Content-Type": "application/octet-stream",
      "Content-Length": String(info.size),
      "Content-Disposition": 'attachment; filename="DragonAI-Setup.exe"',
      "Cache-Control": "private, no-store",
    },
  });
}
