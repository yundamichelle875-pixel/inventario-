import { useState } from 'react';
import { ImageOff, Package } from 'lucide-react';
import { getProductImageUrl } from '@/services/storage';

interface ProductImageProps {
  path: string | null | undefined;
  alt: string;
  size?: 'sm' | 'md' | 'lg';
}

export function ProductImage({ path, alt, size = 'sm' }: ProductImageProps) {
  const [failed, setFailed] = useState(false);
  const url = getProductImageUrl(path);

  return (
    <span className={`product-image product-image--${size}`}>
      {url && !failed ? (
        <img src={url} alt={alt} loading="lazy" onError={() => setFailed(true)} />
      ) : failed ? (
        <ImageOff size={size === 'lg' ? 32 : 16} aria-label="Imagen no disponible" />
      ) : (
        <Package size={size === 'lg' ? 32 : 16} aria-hidden />
      )}
    </span>
  );
}
