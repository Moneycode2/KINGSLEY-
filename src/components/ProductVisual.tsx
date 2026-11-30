import { useState } from 'react';
import { ShieldCheck, Layers } from 'lucide-react';
import type { ProductCategory } from '../types/marketplace';

interface ProductVisualProps {
  imageUrl: string;
  title: string;
  category: ProductCategory;
  subcategory: string;
  className?: string;
}

export function ProductVisual({
  imageUrl,
  title,
  category,
  subcategory,
  className = 'aspect-[4/3]',
}: ProductVisualProps) {
  const [imgFailed, setImgFailed] = useState(false);

  if (!imageUrl || imgFailed) {
    return (
      <div
        className={`relative w-full overflow-hidden bg-gradient-to-br from-blue-950 via-blue-900 to-slate-900 flex flex-col justify-between p-6 text-white ${className}`}
      >
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium tracking-wide text-blue-200">
            {category === 'online_service' ? 'Online Advisory' : 'Digital Product'}
          </span>
          {category === 'online_service' ? (
            <ShieldCheck className="w-5 h-5 text-blue-300" />
          ) : (
            <Layers className="w-5 h-5 text-blue-300" />
          )}
        </div>
        <svg
          viewBox="0 0 240 90"
          aria-hidden="true"
          className="w-full h-20 opacity-25 my-auto"
        >
          <rect x="8" y="12" width="68" height="68" rx="6" fill="none" stroke="currentColor" strokeWidth="1.5" />
          <rect x="44" y="24" width="96" height="44" rx="6" fill="none" stroke="currentColor" strokeWidth="1.5" />
          <circle cx="192" cy="45" r="28" fill="none" stroke="currentColor" strokeWidth="1.5" />
          <line x1="0" y1="45" x2="240" y2="45" stroke="currentColor" strokeWidth="1" strokeDasharray="4 4" />
        </svg>
        <div>
          <p className="text-xs text-blue-200 mb-1">{subcategory}</p>
          <p className="font-display text-sm font-semibold leading-snug line-clamp-2">
            {title}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className={`relative w-full overflow-hidden bg-slate-100 ${className}`}>
      <img
        src={imageUrl}
        alt={`${title} — ${subcategory}`}
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
      />
    </div>
  );
}
