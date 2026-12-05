/*
 * Shrinks an image file to a small WebP in the browser, before it is uploaded.
 * Used for the "preview for the client" image: it only needs to be good enough
 * to recognise the work, so it is kept light (about 30-80 KB).
 */

const MAX_INPUT_BYTES = 25 * 1024 * 1024;

const loadBitmap = async (file) => {
  if (typeof createImageBitmap === "function") {
    try {
      return await createImageBitmap(file);
    } catch {
      /* fall through to <img> */
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const image = await new Promise((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Could not read that image"));
      el.src = url;
    });
    return image;
  } finally {
    URL.revokeObjectURL(url);
  }
};

const toBlob = (canvas, type, quality) =>
  new Promise((resolve) => canvas.toBlob(resolve, type, quality));

/**
 * @returns {Promise<{ file: File, width: number, height: number }>}
 * Throws a readable Error for files that are not images.
 */
export const imageToWebp = async (file, { maxSize = 720, quality = 0.8 } = {}) => {
  if (!file || !String(file.type).startsWith("image/")) {
    throw new Error("Please choose an image (PNG, JPG, WebP...)");
  }
  if (file.size > MAX_INPUT_BYTES) {
    throw new Error("That image is too large (25 MB max)");
  }

  const bitmap = await loadBitmap(file);
  const sourceWidth = bitmap.width || bitmap.naturalWidth;
  const sourceHeight = bitmap.height || bitmap.naturalHeight;
  if (!sourceWidth || !sourceHeight) throw new Error("Could not read that image");

  // Longest side becomes `maxSize`; never scale up.
  const scale = Math.min(1, maxSize / Math.max(sourceWidth, sourceHeight));
  const width = Math.max(1, Math.round(sourceWidth * scale));
  const height = Math.max(1, Math.round(sourceHeight * scale));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  // Transparent PNGs would turn black as JPEG-like output; keep them on white.
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, width, height);
  context.drawImage(bitmap, 0, 0, width, height);
  if (typeof bitmap.close === "function") bitmap.close();

  let blob = await toBlob(canvas, "image/webp", quality);
  // Browsers without WebP encoding hand back a PNG; use JPEG then (still small).
  const isWebp = blob?.type === "image/webp";
  if (!blob || !isWebp) blob = await toBlob(canvas, "image/jpeg", quality);
  if (!blob) throw new Error("Could not process that image");

  const extension = blob.type === "image/webp" ? "webp" : "jpg";
  const baseName = (file.name || "preview").replace(/\.[^.]+$/, "") || "preview";
  return {
    file: new File([blob], `${baseName}-preview.${extension}`, { type: blob.type }),
    width,
    height,
  };
};

export const formatBytes = (bytes) => {
  if (!bytes) return "0 KB";
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};
