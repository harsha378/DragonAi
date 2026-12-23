import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { readUpload } from "@/lib/uploads";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!user.resumeKey) return NextResponse.json({ error: "not found" }, { status: 404 });

  const data = await readUpload(user.resumeKey);
  const isPdf = user.resumeKey.endsWith(".pdf");
  const filename = (user.resumeName ?? `resume.${isPdf ? "pdf" : "docx"}`).replace(/[^\w.\- ]/g, "_");

  return new NextResponse(new Uint8Array(data), {
    headers: {
      "Content-Type": isPdf ? "application/pdf" : "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "Content-Disposition": `${isPdf ? "inline" : "attachment"}; filename="${filename}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
