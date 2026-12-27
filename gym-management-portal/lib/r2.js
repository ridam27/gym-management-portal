import crypto from 'node:crypto';
import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { MEMBER_PHOTO_KEY_REGEX } from 'gym-portal-db/validation';

const MIME_TO_EXT = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

let r2Client = null;

export function isR2Configured() {
  return Boolean(
    process.env.R2_ACCOUNT_ID &&
      process.env.R2_ACCESS_KEY_ID &&
      process.env.R2_SECRET_ACCESS_KEY
  );
}

function getR2Client() {
  if (!isR2Configured()) {
    throw new Error('Cloudflare R2 credentials are not configured.');
  }
  if (!r2Client) {
    r2Client = new S3Client({
      region: 'auto',
      endpoint: `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
      credentials: {
        accessKeyId: process.env.R2_ACCESS_KEY_ID,
        secretAccessKey: process.env.R2_SECRET_ACCESS_KEY,
      },
    });
  }
  return r2Client;
}

export function getPrivateBucketName() {
  return process.env.R2_PRIVATE_BUCKET || 'gym-private-members';
}

/**
 * Generate a safe random object key and short-lived presigned PUT URL for private member photos.
 */
export async function createMemberPhotoUploadPresign({ contentType, fileSize }) {
  const ext = MIME_TO_EXT[contentType];
  if (!ext) {
    throw new Error('Unsupported image MIME type.');
  }

  const key = `members/${crypto.randomUUID()}.${ext}`;
  const command = new PutObjectCommand({
    Bucket: getPrivateBucketName(),
    Key: key,
    ContentType: contentType,
    ContentLength: fileSize,
  });

  const uploadUrl = await getSignedUrl(getR2Client(), command, { expiresIn: 180 });
  return { key, uploadUrl };
}

/**
 * Validate that an object key matches a safe server-issued member photo key.
 */
export function isValidMemberPhotoKey(objectKey) {
  return typeof objectKey === 'string' && MEMBER_PHOTO_KEY_REGEX.test(objectKey);
}

/**
 * Generate a short-lived signed GET URL for authorized admins to view private member photos.
 */
export async function createPrivateMemberPhotoReadUrl(objectKey, expiresInSeconds = 120) {
  if (!isValidMemberPhotoKey(objectKey)) {
    return null;
  }
  if (!isR2Configured()) {
    return null;
  }

  const command = new GetObjectCommand({
    Bucket: getPrivateBucketName(),
    Key: objectKey,
  });
  return getSignedUrl(getR2Client(), command, { expiresIn: expiresInSeconds });
}

/**
 * Delete an object from Cloudflare R2 safely (throws on transport/permission failure for retry safety).
 */
export async function deleteR2Object({ objectKey }) {
  if (!objectKey) return { deleted: false, skipped: true };
  if (!isValidMemberPhotoKey(objectKey)) {
    throw new Error('Refusing to delete an invalid R2 member photo key.');
  }
  if (!isR2Configured()) {
    throw new Error('Cannot delete R2 object because R2 credentials are not configured.');
  }

  try {
    await getR2Client().send(
      new DeleteObjectCommand({
        Bucket: getPrivateBucketName(),
        Key: objectKey,
      })
    );
    return { deleted: true, skipped: false };
  } catch (error) {
    if (error?.name === 'NoSuchKey' || error?.$metadata?.httpStatusCode === 404) {
      return { deleted: false, skipped: true };
    }
    throw error;
  }
}
