import { mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import sharp from "sharp";
import { expect, it, vi } from "vitest";
import { readPhotoBuffer, readPhotoVariant, removePhotoFile, savePhotoBuffer } from "./photos";

it("keeps the full photo intact and removes its cached preview on deletion", async () => {
  const dir = await mkdtemp(path.join(tmpdir(), "place-photos-"));
  vi.stubEnv("UPLOADS_DIR", dir);
  try {
    const original = await sharp({
      create: { width: 1200, height: 800, channels: 3, background: "orange" },
    }).jpeg().toBuffer();
    const name = await savePhotoBuffer(original, "jpg");
    const pending = readPhotoVariant(name, "image/jpeg", "thumb");
    expect(readPhotoVariant(name, "image/jpeg", "thumb")).toBe(pending);
    const preview = await pending;
    if (!preview) throw new Error("Missing preview");
    expect(await sharp(preview.buffer).metadata()).toMatchObject({
      format: "webp",
      width: 360,
      height: 360,
    });
    expect(await readPhotoBuffer(name)).toEqual(original);
    expect(await readdir(dir)).toHaveLength(2);

    await removePhotoFile(name);
    expect(await readdir(dir)).toEqual([]);
  } finally {
    vi.unstubAllEnvs();
    await rm(dir, { recursive: true, force: true });
  }
});
