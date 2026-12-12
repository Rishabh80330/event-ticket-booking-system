import crypto from 'crypto';
import { v2 as cloudinary, UploadApiErrorResponse, UploadApiResponse } from 'cloudinary';
import { AppError } from '../errors/AppError';

export const CLOUDINARY_POSTERS_FOLDER = 'eventease/posters';

export interface CloudinaryConfigValues {
  cloudName: string;
  apiKey: string;
  apiSecret: string;
}

export interface CloudinaryUploadResult {
  secure_url: string;
  public_id: string;
}

/**
 * Reads and validates required Cloudinary credentials from environment variables.
 * Never logs or exposes credential values in error messages.
 */
export function getCloudinaryConfig(): CloudinaryConfigValues {
  const cloudName = (process.env.CLOUDINARY_CLOUD_NAME ?? '').trim();
  const apiKey = (process.env.CLOUDINARY_API_KEY ?? '').trim();
  const apiSecret = (process.env.CLOUDINARY_API_SECRET ?? '').trim();

  if (!cloudName || !apiKey || !apiSecret) {
    throw new AppError(
      'Cloudinary poster storage is not configured. Missing required Cloudinary environment variables.',
      500
    );
  }

  return { cloudName, apiKey, apiSecret };
}

/**
 * Configures the Cloudinary SDK instance on demand for upload/delete operations.
 */
export function configureCloudinary(): { cloudName: string; folder: string } {
  const { cloudName, apiKey, apiSecret } = getCloudinaryConfig();
  cloudinary.config({
    cloud_name: cloudName,
    api_key: apiKey,
    api_secret: apiSecret,
    secure: true,
  });

  return {
    cloudName,
    folder: CLOUDINARY_POSTERS_FOLDER,
  };
}

/**
 * Uploads a validated poster image buffer to Cloudinary using upload_stream.
 */
export async function uploadPosterBufferToCloudinary(
  buffer: Buffer,
  options: { publicId?: string } = {}
): Promise<CloudinaryUploadResult> {
  configureCloudinary();

  const publicId = options.publicId ?? crypto.randomUUID();

  return new Promise<CloudinaryUploadResult>((resolve, reject) => {
    const uploadStream = cloudinary.uploader.upload_stream(
      {
        folder: CLOUDINARY_POSTERS_FOLDER,
        public_id: publicId,
        resource_type: 'image',
        overwrite: false,
        unique_filename: false,
      },
      (error: UploadApiErrorResponse | undefined, result: UploadApiResponse | undefined) => {
        if (error || !result?.secure_url || !result?.public_id) {
          reject(new AppError('Failed to upload event poster to Cloudinary.', 502));
          return;
        }

        resolve({
          secure_url: result.secure_url,
          public_id: result.public_id,
        });
      }
    );

    uploadStream.end(buffer);
  });
}

/**
 * Deletes an uploaded poster asset from Cloudinary if its public_id belongs to the app folder.
 */
export async function deleteCloudinaryPosterByPublicId(publicId: string): Promise<void> {
  if (!publicId.startsWith(`${CLOUDINARY_POSTERS_FOLDER}/`)) {
    return;
  }

  configureCloudinary();

  await cloudinary.uploader.destroy(publicId, {
    resource_type: 'image',
    invalidate: true,
  });
}
