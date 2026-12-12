import crypto from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import { BadRequestError } from '../errors/AppError';

export const MAX_POSTER_SIZE_BYTES = 5 * 1024 * 1024;
export const POSTER_URL_PREFIX = '/uploads/posters/';

const SAFE_POSTER_URL_PATTERN = /^\/uploads\/posters\/[a-zA-Z0-9-]+\.(jpg|png|webp)$/;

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

export function isValidUploadedPosterUrl(value: string): boolean {
  return SAFE_POSTER_URL_PATTERN.test(value);
}

export function getPosterUploadDirectory(): string {
  const configuredRoot = process.env.UPLOAD_DIR?.trim();
  const uploadRoot = configuredRoot
    ? path.resolve(configuredRoot)
    : path.resolve(__dirname, '../../uploads');

  return path.join(uploadRoot, 'posters');
}

export async function savePosterBuffer(buffer: Buffer): Promise<string> {
  const { ext } = detectImageFormat(buffer);
  const postersDir = getPosterUploadDirectory();
  await fs.mkdir(postersDir, { recursive: true });

  const filename = `${crypto.randomUUID()}.${ext}`;
  const destinationPath = path.join(postersDir, filename);
  await fs.writeFile(destinationPath, buffer);

  return `${POSTER_URL_PREFIX}${filename}`;
}

export async function deletePosterFileByUrl(posterUrl: string | null | undefined): Promise<void> {
  if (!posterUrl || !isValidUploadedPosterUrl(posterUrl)) {
    return;
  }

  const postersDir = path.resolve(getPosterUploadDirectory());
  const filename = path.basename(posterUrl);
  const targetPath = path.resolve(postersDir, filename);

  // Defense-in-depth check ensuring deletions remain confined to the posters directory.
  if (!targetPath.startsWith(`${postersDir}${path.sep}`)) {
    return;
  }

  try {
    await fs.unlink(targetPath);
  } catch (error: unknown) {
    const code = (error as NodeJS.ErrnoException | null)?.code;
    if (code !== 'ENOENT') {
      throw error;
    }
  }
}
