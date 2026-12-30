// The browser Pixel uses a public, numeric ID. Never use a Conversions API token.
const id = process.env.NEXT_PUBLIC_META_PIXEL_ID?.trim();

export const metaPixelId = id && /^\d+$/.test(id) ? id : null;
