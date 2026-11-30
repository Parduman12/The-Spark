// Deterministic image-quality analysis (no AI).
// Runs in the browser for demo mode; the backend will run the same maths with `sharp`.

const GRID = 8;
const ANALYSIS_WIDTH = 640;
const SHARP_REFERENCE = 400; // Laplacian variance treated as "fully sharp"

const clamp01 = (v) => Math.max(0, Math.min(1, v));

export function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not read this image file.'));
    img.src = src;
  });
}

/** Shrink an image to keep storage small (synthetic demo images only). */
export async function downscale(dataUrl, maxWidth = 900, quality = 0.82) {
  const img = await loadImage(dataUrl);
  const scale = Math.min(1, maxWidth / img.width);
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(img.width * scale);
  canvas.height = Math.round(img.height * scale);
  canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', quality);
}

function laplacianVariance(gray, w, x0, y0, x1, y1) {
  let sum = 0;
  let sumSq = 0;
  let n = 0;
  for (let y = Math.max(1, y0); y < Math.min(y1, gray.length / w - 1); y++) {
    for (let x = Math.max(1, x0); x < Math.min(x1, w - 1); x++) {
      const i = y * w + x;
      const lap = gray[i - w] + gray[i + w] + gray[i - 1] + gray[i + 1] - 4 * gray[i];
      sum += lap;
      sumSq += lap * lap;
      n++;
    }
  }
  if (!n) return 0;
  const mean = sum / n;
  return sumSq / n - mean * mean;
}

const sharpnessFromVariance = (v) => clamp01(Math.sqrt(v) / Math.sqrt(SHARP_REFERENCE));

// Plain areas (empty background, solid colour) have no detail to judge blur on.
const FLAT_STD = 12;
function intensityStd(gray, w, x0, y0, x1, y1) {
  let sum = 0;
  let sumSq = 0;
  let n = 0;
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const g = gray[y * w + x];
      sum += g;
      sumSq += g * g;
      n++;
    }
  }
  if (!n) return 0;
  const mean = sum / n;
  return Math.sqrt(Math.max(0, sumSq / n - mean * mean));
}

/**
 * Analyse an image and return a 0-100 quality score, its parts, and an 8x8 blur heatmap.
 * heatmap[row][col] is 0 (sharp) to 1 (blurry), or null for a plain tile with no detail.
 */
export async function analyzeImage(dataUrl) {
  const img = await loadImage(dataUrl);
  const scale = Math.min(1, ANALYSIS_WIDTH / img.width);
  const w = Math.max(16, Math.round(img.width * scale));
  const h = Math.max(16, Math.round(img.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0, w, h);
  const { data } = ctx.getImageData(0, 0, w, h);

  const gray = new Float32Array(w * h);
  let brightSum = 0;
  let glarePixels = 0;
  for (let i = 0, p = 0; i < data.length; i += 4, p++) {
    const g = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
    gray[p] = g;
    brightSum += g;
    if (g > 245) glarePixels++;
  }

  const sharpness = sharpnessFromVariance(laplacianVariance(gray, w, 0, 0, w, h));

  const meanBrightness = brightSum / (w * h);
  const brightness =
    meanBrightness < 70 ? clamp01(meanBrightness / 70) : meanBrightness > 210 ? clamp01((255 - meanBrightness) / 45) : 1;

  const glareShare = glarePixels / (w * h);
  const glare = clamp01(1 - glareShare * 4);

  const resolution = clamp01(Math.min(img.width, img.height) / 600);

  const heatmap = [];
  for (let r = 0; r < GRID; r++) {
    const row = [];
    for (let c = 0; c < GRID; c++) {
      const x0 = Math.floor((c * w) / GRID);
      const x1 = Math.floor(((c + 1) * w) / GRID);
      const y0 = Math.floor((r * h) / GRID);
      const y1 = Math.floor(((r + 1) * h) / GRID);
      if (intensityStd(gray, w, x0, y0, x1, y1) < FLAT_STD) {
        row.push(null); // no detail in this tile
      } else {
        row.push(Number((1 - sharpnessFromVariance(laplacianVariance(gray, w, x0, y0, x1, y1))).toFixed(2)));
      }
    }
    heatmap.push(row);
  }

  // Sharpness gates the score: a blurry image cannot be rescued by good lighting.
  // Lighting, glare and resolution can only pull the score down from there.
  // Calibrated on synthetic IDs: ~0-1px blur -> 70+, ~2-3px -> 40-69, 4px+ -> below 40.
  const conditions = 0.7 + 0.2 * brightness + 0.05 * glare + 0.05 * resolution;
  const score = Math.round(100 * Math.sqrt(sharpness) * conditions);

  return {
    score,
    parts: {
      sharpness: Math.round(sharpness * 100),
      brightness: Math.round(brightness * 100),
      glare: Math.round(glare * 100),
      resolution: Math.round(resolution * 100),
    },
    heatmap,
    width: img.width,
    height: img.height,
  };
}

/** Describe where the blur is, e.g. "top-left area". */
export function blurriestRegion(heatmap) {
  const regions = { 'top-left': 0, 'top-right': 0, 'bottom-left': 0, 'bottom-right': 0 };
  const half = heatmap.length / 2;
  heatmap.forEach((row, r) =>
    row.forEach((v, c) => {
      if (v == null) return;
      const key = `${r < half ? 'top' : 'bottom'}-${c < half ? 'left' : 'right'}`;
      regions[key] += v;
    }),
  );
  return Object.entries(regions).sort((a, b) => b[1] - a[1])[0][0];
}
