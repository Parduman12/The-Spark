// Deterministic image-quality check (no AI) using sharp: a 0-100 clarity score.
import sharp from 'sharp';

const ANALYSIS_WIDTH = 640;
const SHARP_REFERENCE = 400; // Laplacian variance treated as "fully sharp"

const clamp01 = (v) => Math.max(0, Math.min(1, v));

/** Variance of the Laplacian: low values mean a blurry image. */
function laplacianVariance(g, w, h) {
  let sum = 0;
  let sumSq = 0;
  let n = 0;
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      const lap = g[i - w] + g[i + w] + g[i - 1] + g[i + 1] - 4 * g[i];
      sum += lap;
      sumSq += lap * lap;
      n++;
    }
  }
  if (!n) return 0;
  const mean = sum / n;
  return sumSq / n - mean * mean;
}

/** Throws if the buffer is not a real image (checks content, not the file extension). */
export async function inspect(buffer) {
  const meta = await sharp(buffer).metadata();
  if (!['jpeg', 'png', 'webp'].includes(meta.format)) throw new Error('unsupported');
  if (!meta.width || !meta.height || meta.width < 200 || meta.height < 120) throw new Error('too_small');
  return meta;
}

/** Re-encode as JPEG: strips EXIF/GPS metadata before storing, and normalises orientation. */
export async function toStorableJpeg(buffer) {
  return sharp(buffer).rotate().resize({ width: 1400, withoutEnlargement: true }).jpeg({ quality: 85 }).toBuffer();
}

export async function analyzeImage(buffer) {
  const meta = await sharp(buffer).rotate().metadata();
  const { data, info } = await sharp(buffer)
    .rotate()
    .resize({ width: ANALYSIS_WIDTH, withoutEnlargement: true })
    .greyscale()
    .raw()
    .toBuffer({ resolveWithObject: true });

  let brightSum = 0;
  let glare = 0;
  for (let i = 0; i < data.length; i++) {
    brightSum += data[i];
    if (data[i] > 245) glare++;
  }

  const sharpness = clamp01(Math.sqrt(laplacianVariance(data, info.width, info.height)) / Math.sqrt(SHARP_REFERENCE));
  const mean = brightSum / data.length;
  const brightness = mean < 70 ? clamp01(mean / 70) : mean > 210 ? clamp01((255 - mean) / 45) : 1;
  const glareScore = clamp01(1 - (glare / data.length) * 4);
  const resolution = clamp01(Math.min(meta.width, meta.height) / 600);

  // Sharpness gates the score; lighting, glare and resolution can only lower it.
  const conditions = 0.7 + 0.2 * brightness + 0.05 * glareScore + 0.05 * resolution;
  const score = Math.round(100 * Math.sqrt(sharpness) * conditions);

  return {
    score,
    parts: {
      sharpness: Math.round(sharpness * 100),
      brightness: Math.round(brightness * 100),
      glare: Math.round(glareScore * 100),
      resolution: Math.round(resolution * 100),
    },
  };
}
