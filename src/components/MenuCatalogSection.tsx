import { useState } from 'react';
import { Minus, Plus, ShoppingBag, Sparkles } from 'lucide-react';
import {
  type MenuItem,
  MYUHO_ASSETS,
  formatRupiah,
} from '../data/myuhoData';
import { MenuIllustration } from './MenuIllustration';

type MenuFilter = 'Semua' | 'Coffee Based' | 'Non-Coffee';

interface MenuCatalogSectionProps {
  menuItems: MenuItem[];
  quantities: Record<string, number>;
  onUpdateQuantity: (id: string, delta: number) => void;
  onOpenCart: () => void;
}

export function MenuCatalogSection({
  menuItems,
  quantities,
  onUpdateQuantity,
  onOpenCart,
}: MenuCatalogSectionProps) {
  const [filter, setFilter] = useState<MenuFilter>('Semua');
  const [bannerImgError, setBannerImgError] = useState(false);

  const availableItems = menuItems.filter((item) => item.available !== false);
  const visibleItems = availableItems.filter((item) =>
    filter === 'Semua' ? true : item.category === filter
  );
  const lowestPrice =
    availableItems.length > 0
      ? Math.min(...availableItems.map((item) => item.price))
      : 9000;

  return (
    <section id="katalog-menu" className="py-14 lg:py-20 border-t border-[#E6E0D6]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header + Category Filters */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-8 border-b border-[#E6E0D6]">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold tracking-wide text-[#3E6B48] mb-2">
              01. Katalog Menu Myuho Cafe
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#1C1613] text-balance">
              Pilih Minuman Favorit Anda
            </h2>
            <p className="mt-3 text-base text-[#5C5048] leading-relaxed">
              Klik tambah pada menu untuk memasukkannya ke keranjang belanja. Tersedia {availableItems.length} pilihan minuman kopi dan non-kopi mulai {formatRupiah(lowestPrice)} dengan kualitas racikan terbaik.
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 bg-[#EFECE5] rounded-lg border border-[#E2DDD3] self-start lg:self-auto">
            {(['Semua', 'Coffee Based', 'Non-Coffee'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setFilter(tab)}
                className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  filter === tab
                    ? 'bg-white text-[#1C1613] shadow-xs'
                    : 'text-[#665B53] hover:text-[#1C1613]'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        {/* 3-Column Uniform Product Grid */}
        <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {visibleItems.map((item) => {
            const qty = quantities[item.id] || 0;

            return (
              <article
                key={item.id}
                className="bg-white rounded-2xl border border-[#E2DDD3] overflow-hidden flex flex-col transition-transform duration-200 hover:-translate-y-0.5"
              >
                <div className="relative aspect-[4/3] w-full overflow-hidden border-b border-[#EFECE5]">
                  <MenuIllustration item={item} className="w-full h-full" />
                </div>

                <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2 text-xs text-[#665B53]">
                      <span>{item.category}</span>
                      {item.badge === 'Favorit' && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-semibold text-[#B86B25]">Favorit</span>
                        </>
                      )}
                      {item.badge === 'Spesial' && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1 font-semibold text-[#3E6B48]">
                            <Sparkles className="w-3 h-3" />
                            <span>Spesial</span>
                          </span>
                        </>
                      )}
                    </div>

                    <h3 className="font-display text-lg font-bold text-[#1C1613] mt-1 leading-snug">
                      {item.name}
                    </h3>
                    <p className="text-xs text-[#5C5048] mt-1.5 leading-relaxed line-clamp-2">
                      {item.note}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-[#EFECE5] flex items-center justify-between gap-3">
                    <div>
                      <span className="font-mono text-base font-bold text-[#3E6B48] tabular-nums">
                        {formatRupiah(item.price)}
                      </span>
                    </div>

                    {qty === 0 ? (
                      <button
                        type="button"
                        onClick={() => onUpdateQuantity(item.id, 1)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#3E6B48] hover:bg-[#335A3C] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Tambah</span>
                      </button>
                    ) : (
                      <div className="flex items-center gap-1.5 bg-[#F3F0EA] rounded-lg p-1 border border-[#E2DDD3] shrink-0">
                        <button
                          type="button"
                          onClick={() => onUpdateQuantity(item.id, -1)}
                          aria-label={`Kurangi ${item.name}`}
                          className="w-8 h-8 rounded-md bg-white hover:bg-[#FAF9F6] text-[#1C1613] flex items-center justify-center transition-colors cursor-pointer"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="w-6 text-center font-mono text-xs font-bold text-[#1C1613] tabular-nums">
                          {qty}
                        </span>
                        <button
                          type="button"
                          onClick={() => onUpdateQuantity(item.id, 1)}
                          aria-label={`Tambah ${item.name}`}
                          className="w-8 h-8 rounded-md bg-[#3E6B48] hover:bg-[#335A3C] text-white flex items-center justify-center transition-colors cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>

        {/* Clean Real-Photo Brand Feature Card (replaces old cartoon poster) */}
        <div className="mt-10 bg-white rounded-2xl border border-[#E2DDD3] p-5 sm:p-6 flex flex-col sm:flex-row items-center gap-6">
          <div className="w-28 sm:w-32 aspect-[4/3] rounded-xl overflow-hidden bg-[#F3F0EA] shrink-0 border border-[#E6E0D6]">
            {!bannerImgError ? (
              <img
                src={MYUHO_ASSETS.menuPhotos.gulaAren}
                alt="Es Kopi Susu Gula Aren segar Myuho Cafe"
                referrerPolicy="no-referrer"
                onError={() => setBannerImgError(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center p-2 text-center text-xs font-semibold text-[#4D413A]">
                Menu Myuho Cafe
              </div>
            )}
          </div>
          <div className="flex-1 text-center sm:text-left">
            <p className="text-xs font-semibold text-[#3E6B48]">
              Racikan Segar Harian Myuho Cafe
            </p>
            <h3 className="font-display text-xl font-bold text-[#1C1613] mt-1">
              Good Coffee, Good Mood · Harga Terjangkau Mulai {formatRupiah(lowestPrice)}
            </h3>
            <p className="text-sm text-[#5C5048] mt-1.5 leading-relaxed max-w-2xl">
              Seluruh minuman dibuat fresh dengan Kopi Blend 70:30, Gula Aren pilihan, Creamer lembut, dan Sirup Moka aromatik. Mainkan juga Coffee Maker Simulator untuk bonus diskon 10%!
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenCart}
            className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-[#1C1613] hover:bg-[#322722] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ShoppingBag className="w-4 h-4" />
            <span>Buka Keranjang</span>
          </button>
        </div>
      </div>
    </section>
  );
}
