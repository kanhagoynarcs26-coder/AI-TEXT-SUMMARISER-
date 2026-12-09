import { ImageOff } from 'lucide-react';
import { useState } from 'react';

interface ResilientPhotoProps {
  src: string;
  alt: string;
  className?: string;
}

export function ResilientPhoto({ src, alt, className = '' }: ResilientPhotoProps) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex flex-col items-center justify-center gap-2 bg-[#E2F0E7] p-6 text-center text-[#486053] dark:bg-[#182A20] dark:text-[#9CB5A6] ${className}`}
      >
        <ImageOff className="h-6 w-6 opacity-70" />
        <span className="max-w-xs text-xs font-medium">{alt}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
