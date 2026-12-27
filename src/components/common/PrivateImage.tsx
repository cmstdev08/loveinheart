import React, { useEffect, useState } from 'react';
import { createSignedUrl } from '@/utils/media';
import { Skeleton } from '@/components/ui/Skeleton';

interface PrivateImageProps extends React.ImgHTMLAttributes<HTMLImageElement> {
  bucket: 'avatars' | 'couple-media' | 'journal-media' | 'chat-media' | 'memory-media';
  path: string | null | undefined;
}

export const PrivateImage: React.FC<PrivateImageProps> = ({
  bucket,
  path,
  className = '',
  alt = '',
  ...props
}) => {
  const [url, setUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    if (!path) {
      setUrl(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    createSignedUrl(bucket, path).then((signed) => {
      if (active) {
        setUrl(signed);
        setLoading(false);
      }
    });
    return () => {
      active = false;
    };
  }, [bucket, path]);

  if (loading) return <Skeleton className={`w-full h-40 ${className}`} />;
  if (!url) return null;

  return <img src={url} alt={alt} loading="lazy" className={className} {...props} />;
};
