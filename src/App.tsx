/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Coffee,
  ExternalLink,
  Gamepad2,
  Lock,
  MapPin,
  MessageCircle,
  Music,
  QrCode,
  ShoppingBag,
  Truck,
} from 'lucide-react';
import { CoffeeSimulatorPage } from './components/CoffeeSimulatorPage';
import { LocationSection } from './components/LocationSection';
import { MenuCatalogSection } from './components/MenuCatalogSection';
import { OwnerPanelModal } from './components/OwnerPanelModal';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallBanner';
import { ScrollReveal } from './components/ScrollReveal';
import { ShopeeCartDrawer } from './components/ShopeeCartDrawer';
import {
  GAME_ACCESS_PRICE,
  GAME_REWARD_DISCOUNT_PERCENT,
  type GameRewardVoucher,
  MENU_ITEMS,
  type MenuItem,
  MYUHO_ASSETS,
  MYUHO_COORDINATES_LABEL,
  MYUHO_MAPS_URL,
  WHATSAPP_ORDER_DISPLAY,
  WHATSAPP_ORDER_URL,
  formatRupiah,
} from './data/myuhoData';

type ActivePage = 'home' | 'simulator';

export default function App() {
  const [activePage, setActivePage] = useState<ActivePage>('home');
  const [pendingScrollId, setPendingScrollId] = useState<string | null>(null);
  const [menuItems, setMenuItems] = useState<MenuItem[]>(MENU_ITEMS);
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [selectedIds, setSelectedIds] = useState<Record<string, boolean>>({});
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [gameReward, setGameReward] = useState<GameRewardVoucher | null>(null);
  const [ownerToken, setOwnerToken] = useState<string | null>(null);
  const [isOwnerModalOpen, setIsOwnerModalOpen] = useState(false);

  // Hydrate latest menu catalog from server on mount
  useEffect(() => {
    let cancelled = false;
    fetch('/api/menu')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && Array.isArray(data?.items) && data.items.length > 0) {
          setMenuItems(data.items);
        }
      })
      .catch(() => {
        // Fallback to initial MENU_ITEMS
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleOwnerLoggedOut = useCallback(() => {
    setOwnerToken(null);
  }, []);

  // Reliably scroll to target section after returning from Simulator page
  useEffect(() => {
    if (activePage !== 'home' || !pendingScrollId) return;
    const frame = window.requestAnimationFrame(() => {
      const target = document.getElementById(pendingScrollId);
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
      setPendingScrollId(null);
    });
    return () => window.cancelAnimationFrame(frame);
  }, [activePage, pendingScrollId]);

  const updateQuantity = (id: string, delta: number) => {
    setQuantities((prev) => {
      const current = prev[id] || 0;
      const next = Math.max(0, current + delta);
      if (next === 0) {
        const rest = { ...prev };
        delete rest[id];
        return rest;
      }
      return { ...prev, [id]: next };
    });

    if (delta > 0) {
      setSelectedIds((prev) => ({ ...prev, [id]: true }));
    }
  };

  const removeItem = (id: string) => {
    setQuantities((prev) => {
      const rest = { ...prev };
      delete rest[id];
      return rest;
    });
  };

  const toggleSelectItem = (id: string) => {
    setSelectedIds((prev) => ({
      ...prev,
      [id]: !(prev[id] ?? true),
    }));
  };

  const toggleSelectAll = (selectAll: boolean) => {
    const next: Record<string, boolean> = {};
    Object.keys(quantities).forEach((id) => {
      next[id] = selectAll;
    });
    setSelectedIds(next);
  };

  const clearCheckedOutItems = (itemIds: string[]) => {
    setQuantities((prev) => {
      const next = { ...prev };
      itemIds.forEach((id) => {
        delete next[id];
      });
      return next;
    });
  };

  const handleOrderCraftedDrink = (recipeId: string, reward: GameRewardVoucher | null) => {
    if ((quantities[recipeId] || 0) === 0) {
      updateQuantity(recipeId, 1);
    } else {
      setSelectedIds((prev) => ({ ...prev, [recipeId]: true }));
    }
    if (reward) {
      setGameReward(reward);
    }
    setActivePage('home');
    setIsCartOpen(true);
  };

  const lowestPrice = useMemo(() => {
    const active = menuItems.filter((item) => item.available !== false);
    return active.length > 0 ? Math.min(...active.map((i) => i.price)) : 9000;
  }, [menuItems]);

  const cartStats = useMemo(() => {
    const entries = menuItems.filter(
      (item) => item.available !== false && (quantities[item.id] || 0) > 0
    );
    const totalCups = entries.reduce((sum, item) => sum + (quantities[item.id] || 0), 0);
    const subtotalAmount = entries.reduce((sum, item) => {
      const qty = quantities[item.id] || 0;
      return sum + item.price * qty;
    }, 0);
    const discountAmount = gameReward
      ? Math.round((subtotalAmount * gameReward.discountPercent) / 100)
      : 0;
    const totalAmount = Math.max(0, subtotalAmount - discountAmount);
    const previewNames = entries
      .slice(0, 2)
      .map((item) => `${item.name} (${quantities[item.id]})`)
      .join(', ');

    return {
      menuCount: entries.length,
      totalCups,
      totalAmount,
      previewNames:
        entries.length > 2
          ? `${previewNames} +${entries.length - 2} lainnya`
          : previewNames,
    };
  }, [menuItems, quantities, gameReward]);

  const navigateHomeSection = (sectionId: string) => {
    if (activePage === 'home') {
      document
        .getElementById(sectionId)
        ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else {
      setActivePage('home');
      setPendingScrollId(sectionId);
    }
  };

  const openSimulatorPage = () => {
    setActivePage('simulator');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-[#FAF9F6] text-[#1C1613] flex flex-col">
      {/* Top Bar Contract: Brand wordmark — nav links — 1 primary CTA */}
      <header className="sticky top-0 z-30 bg-[#FAF9F6]/94 backdrop-blur-md border-b border-[#E6E0D6]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => navigateHomeSection('beranda')}
            className="font-display text-lg font-bold tracking-tight text-[#1C1613] whitespace-nowrap shrink-0 cursor-pointer"
          >
            Myuho Cafe
          </button>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[#5C5048]">
            <button
              type="button"
              onClick={() => navigateHomeSection('beranda')}
              className={`hover:text-[#1C1613] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activePage === 'home' ? 'text-[#1C1613] font-semibold' : ''
              }`}
            >
              Beranda
            </button>
            <button
              type="button"
              onClick={() => navigateHomeSection('katalog-menu')}
              className="hover:text-[#1C1613] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Menu
            </button>
            <button
              type="button"
              onClick={openSimulatorPage}
              className={`hover:text-[#1C1613] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activePage === 'simulator' ? 'text-[#3E6B48] font-semibold underline' : ''
              }`}
            >
              Simulator Kopi
            </button>
            <button
              type="button"
              onClick={() => navigateHomeSection('pengantaran')}
              className="hover:text-[#1C1613] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Lokasi & Antar
            </button>
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => setIsCartOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#3E6B48] hover:bg-[#335A3C] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              <span className="tabular-nums">Keranjang ({cartStats.totalCups})</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 pb-20">
        {activePage === 'simulator' ? (
          <CoffeeSimulatorPage
            menuItems={menuItems}
            onBackToMenu={() => navigateHomeSection('katalog-menu')}
            onOrderCraftedDrink={handleOrderCraftedDrink}
          />
        ) : (
          <>
            {/* Storefront Hero */}
            <section id="beranda" className="py-10 lg:py-16">
              <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
                <ScrollReveal immediate>
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
                    {/* Left Brand Story & Quick Actions */}
                    <div className="lg:col-span-6 bg-white rounded-2xl border border-[#E2DDD3] p-6 sm:p-9 flex flex-col justify-between gap-6">
                      <div className="space-y-5">
                        <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-[#EFECE5] text-xs font-medium text-[#5C5048]">
                          <span>Myuho Cafe · @myuhocafe</span>
                          <span className="font-mono text-[#3E6B48]">Kota Malang</span>
                        </div>

                        <div>
                          <h1 className="font-display text-3xl sm:text-4xl lg:text-[42px] font-bold tracking-tight text-[#1C1613] leading-[1.1] text-balance">
                            Good Coffee, Good Mood — Ngopi Enak Bikin Happy
                          </h1>
                          <p className="mt-4 text-sm sm:text-base text-[#5C5048] leading-relaxed">
                            Nikmati racikan{' '}
                            <strong className="font-semibold text-[#1C1613]">
                              Es Kopi Susu Gula Aren
                            </strong>
                            ,{' '}
                            <strong className="font-semibold text-[#1C1613]">
                              Myuho Creamy Latte
                            </strong>
                            ,{' '}
                            <strong className="font-semibold text-[#1C1613]">
                              Moka Sirup & Matcha
                            </strong>{' '}
                            mulai{' '}
                            <strong className="font-semibold text-[#3E6B48]">
                              {formatRupiah(lowestPrice)}
                            </strong>
                            . Pesan cepat lewat keranjang, bayar QRIS, atau mainkan game simulator meracik kopi untuk dapat diskon {GAME_REWARD_DISCOUNT_PERCENT}%.
                          </p>
                        </div>

                        {/* Primary & Secondary Actions */}
                        <div className="pt-2 flex flex-wrap items-center gap-3">
                          <button
                            type="button"
                            onClick={() => navigateHomeSection('katalog-menu')}
                            className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-[#3E6B48] hover:bg-[#335A3C] text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            <span>Pilih Menu Sekarang</span>
                            <ArrowRight className="w-4 h-4" />
                          </button>

                          <button
                            type="button"
                            onClick={openSimulatorPage}
                            className="inline-flex items-center gap-2 px-4 py-3 rounded-lg border border-[#D8D1C5] bg-white hover:bg-[#EFECE5] text-[#1C1613] text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            <Gamepad2 className="w-4 h-4 text-[#B86B25]" />
                            <span>Game Barista ({formatRupiah(GAME_ACCESS_PRICE)})</span>
                          </button>

                          <PWAInstallButton />
                        </div>
                      </div>

                      {/* Direct Link-in-Bio WhatsApp & Maps Links */}
                      <div className="pt-5 border-t border-[#EFECE5] grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <a
                          href={WHATSAPP_ORDER_URL}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center justify-between gap-2 p-3 rounded-xl bg-[#FAF9F6] hover:bg-[#EFECE5] border border-[#E2DDD3] transition-colors"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <MessageCircle className="w-4 h-4 text-[#3E6B48] shrink-0" />
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-[#1C1613] truncate">
                                WhatsApp ({WHATSAPP_ORDER_DISPLAY})
                              </p>
                              <p className="text-[11px] text-[#665B53] truncate">
                                Tanya stok & order langsung
                              </p>
                            </div>
                          </div>
                          <ExternalLink className="w-3.5 h-3.5 text-[#665B53] shrink-0" />
                        </a>

                        <a
                          href={MYUHO_MAPS_URL}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center justify-between gap-2 p-3 rounded-xl bg-[#FAF9F6] hover:bg-[#EFECE5] border border-[#E2DDD3] transition-colors"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <MapPin className="w-4 h-4 text-[#B86B25] shrink-0" />
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-[#1C1613] truncate">
                                Lokasi Pengambilan
                              </p>
                              <p className="text-[11px] text-[#665B53] truncate font-mono">
                                {MYUHO_COORDINATES_LABEL}
                              </p>
                            </div>
                          </div>
                          <ExternalLink className="w-3.5 h-3.5 text-[#665B53] shrink-0" />
                        </a>
                      </div>
                    </div>

                    {/* Right Clean Visual Feature Showcase */}
                    <div className="lg:col-span-6 relative min-h-[340px] rounded-2xl overflow-hidden border border-[#E2DDD3] bg-[#EAE2D6]">
                      {!heroImgFailed ? (
                        <img
                          src={MYUHO_ASSETS.icedCoffee}
                          alt="Es Kopi Susu Gula Aren dan Matcha Latte segar Myuho Cafe"
                          referrerPolicy="no-referrer"
                          onError={() => setHeroImgFailed(true)}
                          className="w-full h-full lg:h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center bg-gradient-to-br from-[#F3E9DC] to-[#DFD2C0]">
                          <Coffee className="w-10 h-10 text-[#3E6B48] mb-3" />
                          <p className="font-display text-xl font-bold text-[#1C1613]">
                            Myuho Cafe · Good Coffee, Good Mood
                          </p>
                        </div>
                      )}
                      <div className="absolute inset-x-0 bottom-0 p-6 bg-gradient-to-t from-black/80 via-black/35 to-transparent text-white">
                        <p className="font-mono text-xs text-[#F4DFC6]">
                          ES KOPI SUSU GULA AREN & MYUHO CREAMY LATTE
                        </p>
                        <p className="font-display text-xl font-bold mt-1">
                          Harga Spesial Terjangkau Setiap Hari · Mulai {formatRupiah(lowestPrice)}
                        </p>
                      </div>
                    </div>
                  </div>
                </ScrollReveal>

                {/* Full-Width Service Highlight Strip */}
                <ScrollReveal>
                  <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="p-4 rounded-xl bg-white border border-[#E2DDD3] flex items-start gap-3">
                      <QrCode className="w-5 h-5 text-[#3E6B48] shrink-0 mt-0.5" />
                      <div>
                        <p className="text-sm font-bold text-[#1C1613]">
                          Bayar QRIS Praktis
                        </p>
                        <p className="text-xs text-[#5C5048] mt-0.5">
                          Cukup isi nama, scan QRIS, lalu centang sudah bayar untuk konfirmasi ke WA.
                        </p>
                      </div>
                    </div>

                    <div className="p-4 rounded-xl bg-white border border-[#E2DDD3] flex items-start gap-3">
                      <Truck className="w-5 h-5 text-[#B86B25] shrink-0 mt-0.5" />
                      <div>
                        <p className="text-sm font-bold text-[#1C1613]">
                          Antar Khusus Kota Malang
                        </p>
                        <p className="text-xs text-[#5C5048] mt-0.5">
                          Cukup lampirkan alamat lengkap tanpa minimal pembelian.
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={openSimulatorPage}
                      className="p-4 rounded-xl bg-white hover:bg-[#FAF9F6] border border-[#E2DDD3] flex items-start gap-3 text-left transition-colors cursor-pointer"
                    >
                      <Music className="w-5 h-5 text-[#1DB954] shrink-0 mt-0.5" />
                      <div>
                        <p className="text-sm font-bold text-[#1C1613]">
                          Spotify Hits & Diskon 10%
                        </p>
                        <p className="text-xs text-[#5C5048] mt-0.5">
                          Mainkan game diiringi lagu viral Spotify dan klaim diskon 10%!
                        </p>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={openSimulatorPage}
                      className="p-4 rounded-xl bg-white hover:bg-[#FAF9F6] border border-[#E2DDD3] flex items-start gap-3 text-left transition-colors cursor-pointer"
                    >
                      <Gamepad2 className="w-5 h-5 text-[#B86B25] shrink-0 mt-0.5" />
                      <div>
                        <p className="text-sm font-bold text-[#1C1613]">
                          Coffee Maker Simulator
                        </p>
                        <p className="text-xs text-[#5C5048] mt-0.5">
                          Simulasi visual menuang bahan, mesin espresso, frother & sealer.
                        </p>
                      </div>
                    </button>
                  </div>
                </ScrollReveal>
              </div>
            </section>

            {/* Menu Grid with Real Drink Photography */}
            <ScrollReveal>
              <MenuCatalogSection
                menuItems={menuItems}
                quantities={quantities}
                onUpdateQuantity={updateQuantity}
                onOpenCart={() => setIsCartOpen(true)}
              />
            </ScrollReveal>

            {/* Pickup & Malang Delivery Section */}
            <ScrollReveal>
              <LocationSection />
            </ScrollReveal>
          </>
        )}
      </main>

      {/* Compact Shopee-style Bottom Cart Bar */}
      {cartStats.totalCups > 0 && !isCartOpen && (
        <div className="fixed bottom-3 inset-x-0 z-40 px-4 pointer-events-none">
          <div className="max-w-3xl mx-auto pointer-events-auto bg-[#1C1613] text-white rounded-xl px-4 py-2.5 shadow-xl border border-[#362C27] flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <ShoppingBag className="w-4 h-4 text-[#E59A4B] shrink-0" />
              <div className="min-w-0">
                <p className="text-xs font-bold truncate tabular-nums">
                  {cartStats.totalCups} cup di keranjang · {formatRupiah(cartStats.totalAmount)}
                </p>
                <p className="text-[11px] text-white/75 truncate">
                  {cartStats.previewNames}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setIsCartOpen(true)}
              className="px-4 py-2 rounded-lg bg-[#3E6B48] hover:bg-[#497B54] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Buka Keranjang
            </button>
          </div>
        </div>
      )}

      {/* Shopee-Style Cart & Dynamic QRIS Checkout Drawer */}
      <ShopeeCartDrawer
        isOpen={isCartOpen}
        menuItems={menuItems}
        quantities={quantities}
        selectedIds={selectedIds}
        gameReward={gameReward}
        onClose={() => setIsCartOpen(false)}
        onGoToMenu={() => navigateHomeSection('katalog-menu')}
        onUpdateQuantity={updateQuantity}
        onRemoveItem={removeItem}
        onToggleSelectItem={toggleSelectItem}
        onToggleSelectAll={toggleSelectAll}
        onClearCheckedOutItems={clearCheckedOutItems}
        onConsumeGameReward={() => setGameReward(null)}
      />

      {/* Owner-Only Product/Photo/Price Editor Modal */}
      <OwnerPanelModal
        isOpen={isOwnerModalOpen}
        ownerToken={ownerToken}
        menuItems={menuItems}
        onClose={() => setIsOwnerModalOpen(false)}
        onAuthenticated={(token) => setOwnerToken(token)}
        onLoggedOut={handleOwnerLoggedOut}
        onMenuUpdated={(nextItems) =>
          setMenuItems(nextItems.filter((item) => item.available !== false))
        }
      />

      <OfflineIndicator />

      <footer className="border-t border-[#E6E0D6] py-8 bg-[#FAF9F6]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[#665B53]">
          <div>
            <span className="font-display font-bold text-[#1C1613] text-sm">
              Myuho Cafe
            </span>
            <span className="mx-2" aria-hidden="true">·</span>
            <span>Antar Khusus Area Kota Malang & Aplikasi Android, iOS, Mac, Windows</span>
          </div>
          <div className="flex flex-wrap items-center gap-4 shrink-0">
            <PWAInstallButton />
            <button
              type="button"
              onClick={openSimulatorPage}
              className="font-semibold text-[#1C1613] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              Simulator Kopi
            </button>
            <a
              href={MYUHO_MAPS_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-[#3E6B48] hover:underline whitespace-nowrap shrink-0"
            >
              Lokasi Maps
            </a>
            <button
              type="button"
              onClick={() => setIsOwnerModalOpen(true)}
              className="inline-flex items-center gap-1 font-medium text-[#665B53] hover:text-[#1C1613] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Lock className="w-3 h-3" />
              <span>{ownerToken ? 'Panel Owner (Aktif)' : 'Akses Owner'}</span>
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
