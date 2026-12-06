import { useEffect, useState } from 'react';
import { Coffee } from 'lucide-react';
import type { MenuItem } from '../data/myuhoData';

interface MenuIllustrationProps {
  item: MenuItem;
  className?: string;
}

export function MenuIllustration({ item, className = '' }: MenuIllustrationProps) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [item.imageUrl]);

  return (
    <div className={`relative overflow-hidden bg-[#EFECE5] ${className}`}>
      {item.imageUrl && !imgFailed ? (
        <img
          src={item.imageUrl}
          alt={`Foto minuman ${item.name} Myuho Cafe`}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover"
        />
      ) : (
        <div className="w-full h-full flex flex-col items-center justify-center gap-2 p-4 text-center bg-gradient-to-br from-[#EFECE5] to-[#DFD5C6] text-[#5C5048]">
          <Coffee className="w-8 h-8 text-[#3E6B48]" />
          <span className="text-xs font-semibold line-clamp-2">{item.name}</span>
        </div>
      )}
    </div>
  );
}
