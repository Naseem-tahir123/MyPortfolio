/** Mirrors the server rules for POST /admin/uploads (backend/app/api/uploads.py). */
export const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export const MAX_IMAGE_BYTES = 3 * 1024 * 1024;

/** Returns an error message for a file the server would reject, or '' when it looks fine. */
export const validateImageFile = (file) => {
    if (!IMAGE_TYPES.includes(file?.type)) return 'Use a JPEG, PNG or WebP image.';
    if (file.size > MAX_IMAGE_BYTES) return `Use an image of ${MAX_IMAGE_BYTES / (1024 * 1024)} MB or smaller.`;
    return '';
};

/** Largest original accepted for in-browser downscaling (larger files are rejected up front). */
export const MAX_SOURCE_BYTES = 25 * 1024 * 1024;
