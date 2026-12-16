import { NextResponse } from "next/server";
import { deleteAuthorizedPhoto, getAuthorizedPhoto } from "@/db/places-repo";
import { readPhotoBuffer, readPhotoVariant } from "@/lib/photos";
import { requireSession } from "@/lib/session";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(request: Request, context: RouteContext) {
  const session = await requireSession();
  if (!session) {
    return NextResponse.json({ error: "No autenticado" }, { status: 401 });
  }

  const { id } = await context.params;
  const found = await getAuthorizedPhoto(id, session.user.id);
  if (found.status === "not_found") {
    return NextResponse.json({ error: "Foto no encontrada" }, { status: 404 });
  }
  if (found.status === "forbidden") {
    return NextResponse.json({ error: "Sin acceso" }, { status: 403 });
  }

  const size = new URL(request.url).searchParams.get("size");
  const variant = size === "thumb" || size === "view";
  const photo = variant
    ? await readPhotoVariant(found.filename, found.mimeType, size).catch(() => null)
    : null;
  const buffer = photo?.buffer ?? (await readPhotoBuffer(found.filename));
  if (!buffer) {
    return NextResponse.json({ error: "Archivo no encontrado" }, { status: 404 });
  }

  const body = buffer.buffer instanceof ArrayBuffer
    ? new Uint8Array(buffer.buffer, buffer.byteOffset, buffer.byteLength)
    : new Uint8Array(buffer);
  return new NextResponse(body, {
    status: 200,
    headers: {
      "Content-Type": photo?.mimeType ?? found.mimeType,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": variant && !photo ? "private, no-store" : "private, max-age=300",
      Vary: "Cookie",
    },
  });
}

export async function DELETE(_request: Request, context: RouteContext) {
  const session = await requireSession();
  if (!session) {
    return NextResponse.json({ error: "No autenticado" }, { status: 401 });
  }

  const { id } = await context.params;
  const result = await deleteAuthorizedPhoto(id, session.user.id);
  if (result.status === "not_found") {
    return NextResponse.json({ error: "Foto no encontrada" }, { status: 404 });
  }
  if (result.status === "forbidden") {
    return NextResponse.json({ error: "Sin acceso" }, { status: 403 });
  }

  return NextResponse.json({ place: result.place });
}
