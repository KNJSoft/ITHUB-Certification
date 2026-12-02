import React, { useEffect, useState } from 'react';
import { resolveMediaUrl } from '../api/config';
import { cn } from '../lib/utils';

interface UserAvatarProps {
  profileImageUrl?: string | null;
  profileImage?: string | null;
  name?: string;
  initials: string;
  className?: string;
  fallbackClassName?: string;
}

export const UserAvatar: React.FC<UserAvatarProps> = ({
  profileImageUrl,
  profileImage,
  name = 'Avatar utilisateur',
  initials,
  className = 'w-10 h-10 rounded-xl object-cover',
  fallbackClassName = 'w-10 h-10 rounded-xl bg-[#2563eb] flex items-center justify-center font-bold text-white text-xs shrink-0',
}) => {
  const resolvedSrc = resolveMediaUrl(profileImageUrl, profileImage);
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    setHasError(false);
  }, [resolvedSrc]);

  if (!resolvedSrc || hasError) {
    return (
      <div className={cn(fallbackClassName)} aria-label={name}>
        {initials}
      </div>
    );
  }

  return (
    <img
      src={resolvedSrc}
      alt={name}
      referrerPolicy="no-referrer"
      onError={() => setHasError(true)}
      className={cn(className)}
    />
  );
};
