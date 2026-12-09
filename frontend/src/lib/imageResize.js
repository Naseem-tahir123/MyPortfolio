/** Images wider or taller than this are scaled down before upload. */
export const MAX_DIMENSION = 1600;
/** Files at or under this size are uploaded as they are. */
export const SKIP_UNDER_BYTES = 300 * 1024;
const QUALITY = 0.85;

/** Size that fits inside `max` on the longer side, keeping the aspect ratio. Never upscales. */
export const fitWithin = (width, height, max = MAX_DIMENSION) => {
    const scale = Math.min(1, max / Math.max(width, height));
    return { width: Math.round(width * scale), height: Math.round(height * scale) };
};

/**
 * Downscale and re-encode a large image as WebP so a 3 MB cover does not reach every
 * visitor. Returns the original file when it is already small, when the browser cannot
 * decode or encode it, or when the result is not smaller.
 */
export const prepareImage = async (file) => {
    if (file.size <= SKIP_UNDER_BYTES || typeof createImageBitmap !== 'function') return file;
    try {
        const bitmap = await createImageBitmap(file);
        const { width, height } = fitWithin(bitmap.width, bitmap.height);
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        canvas.getContext('2d').drawImage(bitmap, 0, 0, width, height);
        bitmap.close?.();
        const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/webp', QUALITY));
        if (!blob || blob.type !== 'image/webp' || blob.size >= file.size) return file;
        return new File([blob], `${file.name.replace(/\.[^.]+$/, '') || 'image'}.webp`, { type: 'image/webp' });
    } catch {
        return file;
    }
};
