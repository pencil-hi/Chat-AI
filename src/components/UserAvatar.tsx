import { useEffect, useState } from 'react';
import { getUserInitials, sanitizeProfilePhotoUrl } from '../shared/formatters';

interface UserAvatarProps {
  photoUrl?: string | null;
  displayName?: string | null;
  email: string;
  size?: 'sm' | 'md' | 'lg';
}

const SIZE_CLASSES: Record<'sm' | 'md' | 'lg', string> = {
  sm: 'w-8 h-8 text-xs',
  md: 'w-10 h-10 text-sm',
  lg: 'w-16 h-16 text-lg',
};

export function UserAvatar({ photoUrl, displayName, email, size = 'md' }: UserAvatarProps) {
  const safeUrl = sanitizeProfilePhotoUrl(photoUrl);
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [safeUrl]);

  const initials = getUserInitials(displayName, email);
  const sizeClass = SIZE_CLASSES[size];
  const label = displayName?.trim() || email;

  if (safeUrl && !imgFailed) {
    return (
      <img
        src={safeUrl}
        alt={`${label} profile picture`}
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className={`${sizeClass} rounded-full object-cover border border-[#D5D9E2] bg-[#F5F6F8] shrink-0`}
      />
    );
  }

  return (
    <span
      aria-hidden="true"
      className={`${sizeClass} rounded-full bg-[#1E3A5F] text-white font-semibold inline-flex items-center justify-center shrink-0 select-none`}
    >
      {initials}
    </span>
  );
}
