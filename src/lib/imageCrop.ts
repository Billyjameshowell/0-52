const PHOTO_WIDTH = 1600;
const THUMB_WIDTH = 320; // the largest tile at 2x

// Crops the largest centered 16:9 rectangle and scales it to the given width.
async function landscapeJpeg(source: ImageBitmap, width: number, quality: number): Promise<Blob> {
  const cropW = Math.min(source.width, (source.height * 16) / 9);
  const cropH = (cropW * 9) / 16;

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = (width * 9) / 16;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Missing canvas context");
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(
    source,
    (source.width - cropW) / 2,
    (source.height - cropH) / 2,
    cropW,
    cropH,
    0,
    0,
    canvas.width,
    canvas.height,
  );

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("toBlob failed"))),
      "image/jpeg",
      quality,
    );
  });
}

export async function makeThumb(source: ImageBitmap): Promise<Blob> {
  return landscapeJpeg(source, THUMB_WIDTH, 0.8);
}

export async function makePhoto(source: ImageBitmap): Promise<{ photo: Blob; thumb: Blob }> {
  const [photo, thumb] = await Promise.all([
    landscapeJpeg(source, PHOTO_WIDTH, 0.9),
    makeThumb(source),
  ]);
  return { photo, thumb };
}
