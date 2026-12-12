import path from 'path';
import {
  CLOUDINARY_POSTERS_FOLDER,
  deleteCloudinaryPosterByPublicId,
  uploadPosterBufferToCloudinary,
} from '../config/cloudinary';
import { BadRequestError } from '../errors/AppError';

export const MAX_POSTER_SIZE_BYTES = 5 * 1024 * 1024;
export const POSTER_URL_PREFIX = '/uploads/posters/';

const SAFE_LEGACY_POSTER_URL_PATTERN = /^\/uploads\/posters\/[a-zA-Z0-9-]+\.(jpg|jpeg|png|webp)$/;
const CLOUDINARY_POSTER_PATH_PATTERN = new RegExp(
  `^\\/([a-z0-9_-]+)\\/image\\/upload\\/(?:v\\d+\\/)?(${CLOUDINARY_POSTERS_FOLDER}\\/[a-zA-Z0-9_-]+)\\.(jpg|jpeg|png|webp)$`,
  'i'
);

export interface DetectedImageFormat {
  ext: 'jpg' | 'png' | 'webp';
  mime: 'image/jpeg' | 'image/png' | 'image/webp';
}

export function detectImageFormat(buffer: Buffer): DetectedImageFormat {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    throw new BadRequestError('Poster image file cannot be empty.');
  }

  if (buffer.length > MAX_POSTER_SIZE_BYTES) {
    throw new BadRequestError('Poster file size must not exceed 5 MB.');
  }

  // JPEG / JPG magic signature: FF D8 FF
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { ext: 'jpg', mime: 'image/jpeg' };
  }

  // PNG magic signature: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return { ext: 'png', mime: 'image/png' };
  }

  // WebP magic signature: "RIFF" at 0..3 and "WEBP" at 8..11
  if (
    buffer.length >= 12 &&
    buffer.toString('ascii', 0, 4) === 'RIFF' &&
    buffer.toString('ascii', 8, 12) === 'WEBP'
  ) {
    return { ext: 'webp', mime: 'image/webp' };
  }

  throw new BadRequestError(
    'Unsupported image format. Only valid JPG, JPEG, PNG, and WebP images are allowed.'
  );
}

/**
 * Extracts a validated Cloudinary public_id inside the configured poster folder.
 * Returns null for non-HTTPS URLs, unrelated hosts, path traversal, or paths outside eventease/posters.
 */
export function extractCloudinaryPosterPublicId(value: string): string | null {
  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    return null;
  }

  if (
    parsed.protocol !== 'https:' ||
    parsed.hostname.toLowerCase() !== 'res.cloudinary.com' ||
    parsed.port !== '' ||
    parsed.username !== '' ||
    parsed.password !== '' ||
    parsed.search !== '' ||
    parsed.hash !== ''
  ) {
    return null;
  }

  const match = CLOUDINARY_POSTER_PATH_PATTERN.exec(parsed.pathname);
  if (!match) {
    return null;
  }

  return match[2];
}

export function isValidUploadedPosterUrl(value: string): boolean {
  return (
    extractCloudinaryPosterPublicId(value) !== null ||
    SAFE_LEGACY_POSTER_URL_PATTERN.test(value)
  );
}

export function getPosterUploadDirectory(): string {
  const configuredRoot = process.env.UPLOAD_DIR?.trim();
  const uploadRoot = configuredRoot
    ? path.resolve(configuredRoot)
    : path.resolve(__dirname, '../../uploads');

  return path.join(uploadRoot, 'posters');
}

export async function savePosterBuffer(buffer: Buffer): Promise<string> {
  detectImageFormat(buffer);
  const { secure_url } = await uploadPosterBufferToCloudinary(buffer);
  return secure_url;
}

export async function deletePosterFileByUrl(posterUrl: string | null | undefined): Promise<void> {
  if (!posterUrl) {
    return;
  }

  const publicId = extractCloudinaryPosterPublicId(posterUrl);
  if (!publicId) {
    return;
  }

  await deleteCloudinaryPosterByPublicId(publicId);
}
