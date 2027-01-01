import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** The concept video lives outside git and the Docker image (it is large). On the server it is mounted under /data. */
const FILE = process.env.CONCEPT_VIDEO_PATH || path.join(process.cwd(), "media", "concept.mp4");

/** Streams the concept video with byte-range support, so browsers can seek and phones can play it. */
export async function GET(request: Request) {
  const info = await stat(FILE).catch(() => null);
  if (!info?.isFile()) return NextResponse.json({ error: "Video not found." }, { status: 404 });

  const size = info.size;
  const headers: Record<string, string> = {
    "Content-Type": "video/mp4",
    "Accept-Ranges": "bytes",
    "Cache-Control": "public, max-age=86400",
  };

  const range = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get("range") ?? "");
  if (range && (range[1] || range[2])) {
    let start = range[1] ? Number(range[1]) : size - Number(range[2]);
    let end = range[1] && range[2] ? Number(range[2]) : size - 1;
    start = Math.max(0, start);
    end = Math.min(end, size - 1);
    if (start > end || start >= size) return new NextResponse(null, { status: 416, headers: { "Content-Range": `bytes */${size}` } });
    return new NextResponse(Readable.toWeb(createReadStream(FILE, { start, end })) as ReadableStream, {
      status: 206,
      headers: { ...headers, "Content-Range": `bytes ${start}-${end}/${size}`, "Content-Length": String(end - start + 1) },
    });
  }

  return new NextResponse(Readable.toWeb(createReadStream(FILE)) as ReadableStream, { headers: { ...headers, "Content-Length": String(size) } });
}
