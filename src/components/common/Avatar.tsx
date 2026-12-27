import React, { useEffect, useState } from 'react';
import { createSignedUrl } from '@/utils/media';

interface AvatarProps {
  src?: string | null;
  name?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
  ring?: boolean;
}

export const Avatar: React.FC<AvatarProps> = ({
  src,
  name = 'U',
  size = 'md',
  className = '',
  ring = false,
}) => {
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    if (!src) {
      setUrl(null);
      return;
    }
    createSignedUrl('avatars', src).then((signed) => {
      if (active) setUrl(signed);
    });
    return () => {
      active = false;
    };
  }, [src]);

  const sizeMap = {
    sm: 'h-9 w-9 text-xs',
    md: 'h-11 w-11 text-sm',
    lg: 'h-16 w-16 text-lg',
    xl: 'h-20 w-20 text-xl',
  };

  const initials = name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('') || 'L';

  return (
    <div
      className={`relative inline-flex items-center justify-center rounded-full overflow-hidden bg-gradient-to-br from-rose-200 to-lavender-200 dark:from-rose-900 dark:to-lavender-500/40 text-rose-700 dark:text-rose-100 font-semibold shrink-0 ${sizeMap[size]} ${
        ring ? 'ring-2 ring-rose-400 ring-offset-2 ring-offset-white dark:ring-offset-slate-900' : ''
      } ${className}`}
    >
      {url ? (
        <img src={url} alt={name} className="h-full w-full object-cover" />
      ) : (
        <span>{initials}</span>
      )}
    </div>
  );
};
