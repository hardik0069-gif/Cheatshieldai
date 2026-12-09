// Shared limits. Safe to import in browser and server code.
export const MAX_BASELINE_UPLOADS = 5      // retakes before a proctor must reset
export const MAX_PHOTO_BYTES = 200_000     // bucket limit is 204,800
export const PHOTO_WIDTH = 640
export const PHOTO_HEIGHT = 480
// Shown to candidates in the consent notice. NOT enforced until the Phase 10 cleanup job exists.
export const RETENTION_DAYS = 30
