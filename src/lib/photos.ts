import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

interface DetectedImage {
  mimeType: "image/jpeg" | "image/png" | "image/webp" | "image/avif";
  ext: "jpg" | "png" | "webp" | "avif";
}

/**
 * Inspects binary magic bytes to verify the uploaded file is genuinely an allowed image format.
 */
export function detectImageFormat(buf: Buffer): DetectedImage | null {
  if (buf.length < 12) return null;

  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { mimeType: "image/jpeg", ext: "jpg" };
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return { mimeType: "image/png", ext: "png" };
  }

  // WebP: RIFF....WEBP
  if (
    buf.subarray(0, 4).toString("ascii") === "RIFF" &&
    buf.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return { mimeType: "image/webp", ext: "webp" };
  }

  // AVIF: ....ftypavif / ftypmif1
  if (buf.subarray(4, 8).toString("ascii") === "ftyp") {
    const brand = buf.subarray(8, 12).toString("ascii");
    if (brand === "avif" || brand === "avis" || brand === "mif1") {
      return { mimeType: "image/avif", ext: "avif" };
    }
  }

  return null;
}

export function getUploadsDir(): string {
  return path.resolve(process.cwd(), process.env.UPLOADS_DIR || "data/uploads");
}

export async function savePhotoBuffer(
  buf: Buffer,
  ext: DetectedImage["ext"],
): Promise<string> {
  const dir = getUploadsDir();
  await fs.mkdir(dir, { recursive: true });
  const filename = `${crypto.randomUUID()}.${ext}`;
  const fullPath = path.join(dir, filename);
  await fs.writeFile(fullPath, buf);
  return filename;
}

export async function readPhotoBuffer(filename: string): Promise<Buffer | null> {
  // Reject any path separator to prevent traversal
  if (filename.includes("/") || filename.includes("\\") || filename.includes("..")) {
    return null;
  }
  const fullPath = path.join(getUploadsDir(), filename);
  try {
    return await fs.readFile(fullPath);
  } catch {
    return null;
  }
}

type PhotoSize = "thumb" | "view";
type PhotoData = { buffer: Buffer; mimeType: string };
const pending = new Map<string, Promise<PhotoData | null>>();

function variantName(filename: string, size: PhotoSize) {
  return filename + "." + size + ".webp";
}

// Share work when several group members open the same uncached photo.
export function readPhotoVariant(filename: string, mimeType: string, size: PhotoSize) {
  const name = variantName(filename, size);
  const existing = pending.get(name);
  if (existing) return existing;
  const result = loadVariant(filename, mimeType, size, name).finally(() => pending.delete(name));
  pending.set(name, result);
  return result;
}

async function loadVariant(
  filename: string,
  mimeType: string,
  size: PhotoSize,
  name: string,
): Promise<PhotoData | null> {
  const cached = await readPhotoBuffer(name);
  if (cached) return { buffer: cached, mimeType: "image/webp" };

  const original = await readPhotoBuffer(filename);
  if (!original) return null;
  if (size === "view" && original.length <= 512 * 1024) {
    return { buffer: original, mimeType };
  }

  const image = sharp(original, { limitInputPixels: 64_000_000 }).autoOrient();
  const buffer = await (size === "thumb"
    ? image.resize(360, 360, { withoutEnlargement: true }).webp({ quality: 80 })
    : image.resize(1600, 1600, { fit: "inside", withoutEnlargement: true }).webp({ quality: 85 })
  ).toBuffer();

  const target = path.join(getUploadsDir(), name);
  const temp = target + "." + crypto.randomUUID();
  try {
    await fs.writeFile(temp, buffer);
    await fs.rename(temp, target);
  } catch (error) {
    await fs.rm(temp, { force: true }).catch(() => {});
    console.warn("No se pudo guardar la miniatura", error);
  }
  return { buffer, mimeType: "image/webp" };
}

export async function removePhotoFile(filename: string): Promise<void> {
  if (filename.includes("/") || filename.includes("\\") || filename.includes("..")) {
    return;
  }
  const files = [filename, variantName(filename, "thumb"), variantName(filename, "view")];
  await Promise.all(files.map(async (name) => {
    await pending.get(name)?.catch(() => null);
    try {
      await fs.rm(path.join(getUploadsDir(), name), { force: true });
    } catch (error) {
      console.warn("No se pudo eliminar el archivo de foto", error);
    }
  }));
}
