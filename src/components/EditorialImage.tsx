import { useEffect, useState } from 'react';

export const DEFAULT_ARTICLE_COVER = '/src/assets/images/dideban_tech_fallback_1797885845340.webp';

interface EditorialImageProps {
  src?: string;
  alt: string;
  className?: string;
  fallbackTitle?: string;
  eager?: boolean;
}

export function EditorialImage({
  src,
  alt,
  className = '',
  eager = false,
}: EditorialImageProps) {
  const initialSrc = src && src.trim().length > 0 ? src : DEFAULT_ARTICLE_COVER;
  const [currentSrc, setCurrentSrc] = useState<string>(initialSrc);

  useEffect(() => {
    setCurrentSrc(src && src.trim().length > 0 ? src : DEFAULT_ARTICLE_COVER);
  }, [src]);

  const handleError = () => {
    if (currentSrc !== DEFAULT_ARTICLE_COVER) {
      setCurrentSrc(DEFAULT_ARTICLE_COVER);
    }
  };

  return (
    <img
      src={currentSrc}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={handleError}
      className={className}
      loading={eager ? 'eager' : 'lazy'}
    />
  );
}
