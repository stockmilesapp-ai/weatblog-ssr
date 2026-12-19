// Ported from the old app (shared/lib/resizeImage.ts). Browser only.
/**
 * Resize an uploaded photo into two sizes for the blog:
 *   - full:  longest side ≤ 1600px
 *   - small: longest side ≤ 400px
 *
 * Encodes as WebP, falling back to JPEG where the browser can't encode WebP
 * (some Safari versions). Each output is kept under 700 KB by lowering quality
 * first, then dimensions. EXIF orientation is applied, so iPhone photos come
 * out upright.
 */

export type ResizedImage = {
  full: Blob;
  small: Blob;
  mime: 'image/webp' | 'image/jpeg';
  ext: 'webp' | 'jpg';
  /** Dimensions of the full-size output. */
  width: number;
  height: number;
};

type Source = ImageBitmap | HTMLImageElement;
type OutputMime = ResizedImage['mime'];

const FULL_SIDE = 1600;
const SMALL_SIDE = 400;
const MAX_BYTES = 700 * 1024;
const QUALITY_START = 0.85;
const QUALITY_MIN = 0.5;
const QUALITY_STEP = 0.1;
const SHRINK_FACTOR = 0.85;
const MIN_SIDE = 200;

export async function resizeImage(file: File): Promise<ResizedImage> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Not an image file');
  }

  const src = await decode(file);
  try {
    const mime = await pickMime(drawScaled(src, 16));
    const full = await encodeUnderLimit(src, FULL_SIDE, mime);
    const small = await encodeUnderLimit(src, SMALL_SIDE, mime);

    return {
      full: full.blob,
      small: small.blob,
      mime,
      ext: mime === 'image/webp' ? 'webp' : 'jpg',
      width: full.width,
      height: full.height,
    };
  } finally {
    if (src instanceof ImageBitmap) src.close();
  }
}

/** Decode the file with EXIF orientation applied. */
async function decode(file: File): Promise<Source> {
  if (typeof createImageBitmap === 'function') {
    try {
      return await createImageBitmap(file, { imageOrientation: 'from-image' });
    } catch {
      // Older Safari or unsupported options: fall back to <img>.
    }
  }

  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.decoding = 'async';
    img.src = url;
    await img.decode(); // modern browsers apply EXIF orientation to <img>
    return img;
  } catch {
    throw new Error('Unsupported image format (HEIC is not supported in this browser)');
  } finally {
    URL.revokeObjectURL(url);
  }
}

function sourceSize(src: Source): { w: number; h: number } {
  return src instanceof HTMLImageElement
    ? { w: src.naturalWidth, h: src.naturalHeight }
    : { w: src.width, h: src.height };
}

/** Draw the source onto a canvas whose longest side is ≤ maxSide. Never upscales. */
function drawScaled(src: Source, maxSide: number): HTMLCanvasElement {
  const { w, h } = sourceSize(src);
  const scale = Math.min(1, maxSide / Math.max(w, h));

  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(w * scale));
  canvas.height = Math.max(1, Math.round(h * scale));

  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(src, 0, 0, canvas.width, canvas.height);
  return canvas;
}

function toBlob(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality));
}

/** Browsers that can't encode WebP silently return PNG, so check the blob's actual type. */
async function pickMime(probe: HTMLCanvasElement): Promise<OutputMime> {
  const blob = await toBlob(probe, 'image/webp', 0.8);
  return blob?.type === 'image/webp' ? 'image/webp' : 'image/jpeg';
}

/** Encode under MAX_BYTES: lower quality first, then shrink dimensions. */
async function encodeUnderLimit(
  src: Source,
  maxSide: number,
  mime: OutputMime,
): Promise<{ blob: Blob; width: number; height: number }> {
  let side = maxSide;

  while (side >= MIN_SIDE) {
    const canvas = drawScaled(src, side);

    for (let q = QUALITY_START; q >= QUALITY_MIN - 1e-9; q -= QUALITY_STEP) {
      const blob = await toBlob(canvas, mime, q);
      if (blob && blob.size <= MAX_BYTES) {
        return { blob, width: canvas.width, height: canvas.height };
      }
    }

    // Already smaller than the target and still too big: shrink from actual size.
    const { width, height } = canvas;
    side = Math.round(Math.max(width, height) * SHRINK_FACTOR);
  }

  throw new Error('Could not compress image under 700 KB');
}
