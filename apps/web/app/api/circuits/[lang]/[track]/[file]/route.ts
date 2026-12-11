// GET /api/circuits/<lang>/<track>/<file>: the exact diagram.json a lesson links to, as a download.
import { readFileSync } from "node:fs";
import { basename } from "node:path";
import { errorResponse } from "@/lib/bff";
import { circuitFile } from "@/lib/curriculum";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ lang: string; track: string; file: string }> },
) {
  const { lang, track, file } = await params;
  try {
    const path = circuitFile(lang, track, file);
    return new Response(readFileSync(path), {
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="${basename(path)}"`,
      },
    });
  } catch (error) {
    return errorResponse(error);
  }
}
