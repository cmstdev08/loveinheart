import { supabase } from '@/integrations/supabase/client';

const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // 10MB
const MAX_VIDEO_BYTES = 50 * 1024 * 1024; // 50MB

export const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export const ALLOWED_VIDEO_TYPES = ['video/mp4', 'video/quicktime', 'video/webm'];

export function validateMediaFile(file: File, kind: 'image' | 'video' | 'any' = 'any'): string | null {
  const isImage = ALLOWED_IMAGE_TYPES.includes(file.type);
  const isVideo = ALLOWED_VIDEO_TYPES.includes(file.type);

  if (kind === 'image' && !isImage) {
    return 'Chỉ hỗ trợ ảnh định dạng JPG, PNG hoặc WebP.';
  }
  if (kind === 'video' && !isVideo) {
    return 'Chỉ hỗ trợ video MP4, MOV hoặc WebM.';
  }
  if (kind === 'any' && !isImage && !isVideo) {
    return 'Định dạng tệp không được hỗ trợ.';
  }
  if (isImage && file.size > MAX_IMAGE_BYTES) {
    return 'Ảnh vượt quá giới hạn 10MB.';
  }
  if (isVideo && file.size > MAX_VIDEO_BYTES) {
    return 'Video vượt quá giới hạn 50MB.';
  }
  return null;
}

export async function compressImage(file: File, maxDimension = 1600, quality = 0.82): Promise<Blob> {
  if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
    return file;
  }

  return new Promise((resolve) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      let { width, height } = img;
      if (width > maxDimension || height > maxDimension) {
        if (width > height) {
          height = Math.round((height * maxDimension) / width);
          width = maxDimension;
        } else {
          width = Math.round((width * maxDimension) / height);
          height = maxDimension;
        }
      }
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(file);
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);
      canvas.toBlob(
        (blob) => {
          resolve(blob || file);
        },
        'image/webp',
        quality
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(file);
    };
    img.src = objectUrl;
  });
}

const signedUrlCache = new Map<string, { url: string; expiresAt: number }>();

export async function createSignedUrl(bucket: string, path: string | null | undefined, expiresIn = 3600): Promise<string | null> {
  if (!path) return null;
  if (path.startsWith('http://') || path.startsWith('https://')) return path;

  const cacheKey = `${bucket}:${path}`;
  const cached = signedUrlCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now() + 60_000) {
    return cached.url;
  }

  const { data, error } = await supabase.storage.from(bucket).createSignedUrl(path, expiresIn);
  if (error || !data?.signedUrl) return null;

  signedUrlCache.set(cacheKey, {
    url: data.signedUrl,
    expiresAt: Date.now() + expiresIn * 1000,
  });
  return data.signedUrl;
}

export async function uploadPrivateFile(params: {
  bucket: string;
  folder: string;
  file: File;
  compress?: boolean;
}): Promise<{ path: string; size: number; mimeType: string }> {
  const { bucket, folder, file, compress = true } = params;
  const isImage = ALLOWED_IMAGE_TYPES.includes(file.type);
  const payload = compress && isImage ? await compressImage(file) : file;
  const ext = compress && isImage ? 'webp' : file.name.split('.').pop() || 'bin';
  const fileName = `${Date.now()}-${crypto.randomUUID().slice(0, 8)}.${ext}`;
  const fullPath = `${folder}/${fileName}`;

  const { error } = await supabase.storage.from(bucket).upload(fullPath, payload, {
    contentType: compress && isImage ? 'image/webp' : file.type,
    upsert: false,
  });

  if (error) {
    throw new Error(error.message);
  }

  return {
    path: fullPath,
    size: payload.size,
    mimeType: compress && isImage ? 'image/webp' : file.type,
  };
}
