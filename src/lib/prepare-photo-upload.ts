// Downsize large camera JPEGs before transfer. Keep other formats and small files intact.
export async function preparePhotoUpload(file: File): Promise<File> {
  if (file.type !== "image/jpeg" || file.size < 1024 * 1024) return file;

  let bitmap: ImageBitmap | undefined;
  try {
    bitmap = await createImageBitmap(file);
    const scale = 2048 / Math.max(bitmap.width, bitmap.height);
    if (scale >= 1) return file;

    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const context = canvas.getContext("2d");
    if (!context) return file;
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", 0.88),
    );
    return blob && blob.size < file.size
      ? new File([blob], file.name, { type: blob.type })
      : file;
  } catch {
    // Some mobile browsers can't decode every camera format into an ImageBitmap.
    return file;
  } finally {
    bitmap?.close();
  }
}
