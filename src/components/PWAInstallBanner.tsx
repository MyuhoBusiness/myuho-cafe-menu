import { useState } from 'react';
import { Download, Laptop, Smartphone, WifiOff, X } from 'lucide-react';
import { type ClientPlatform, useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

export function PWAInstallButton({
  variant = 'outline',
}: {
  variant?: 'primary' | 'outline';
}) {
  const { isInstallable, isInstalled, platform, install } = usePWAInstall();
  const [showGuideModal, setShowGuideModal] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      const ok = await install();
      if (ok) return;
    }
    setShowGuideModal(true);
  };

  const buttonClass =
    variant === 'primary'
      ? 'inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#1C1613] hover:bg-[#322722] text-white text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer'
      : 'inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[#D8D1C5] bg-white hover:bg-[#EFECE5] text-[#1C1613] text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer';

  const platformName: Record<ClientPlatform, string> = {
    android: 'Android',
    ios: 'iPhone / iPad (iOS)',
    mac: 'Mac (macOS)',
    windows: 'Microsoft Windows',
    other: 'Perangkat Anda',
  };

  return (
    <>
      <button type="button" onClick={() => void handleClick()} className={buttonClass}>
        <Download className="w-4 h-4 shrink-0" />
        <span>Download Aplikasi</span>
      </button>

      {showGuideModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[1px]">
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Panduan Download Aplikasi Myuho Cafe"
            className="w-full max-w-lg rounded-2xl bg-white border border-[#E2DDD3] p-6 shadow-xl text-left"
          >
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#EFECE5]">
              <div>
                <p className="text-xs font-semibold text-[#3E6B48]">
                  Aplikasi Myuho Cafe (PWA Multi-Platform)
                </p>
                <h3 className="font-display text-xl font-bold text-[#1C1613] mt-0.5">
                  Install di {platformName[platform]}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                aria-label="Tutup panduan instalasi"
                className="w-8 h-8 rounded-lg hover:bg-[#EFECE5] text-[#5C5048] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isInstallable && (
              <div className="mt-4 p-4 rounded-xl bg-[#E4F2E7] border border-[#BBDAC1] flex items-center justify-between gap-3">
                <p className="text-xs font-semibold text-[#1F4A28]">
                  Browser Anda mendukung instalasi otomatis satu klik!
                </p>
                <button
                  type="button"
                  onClick={() => void install()}
                  className="px-4 py-2 rounded-lg bg-[#3E6B48] hover:bg-[#335A3C] text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Install Sekarang
                </button>
              </div>
            )}

            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-[#4D413A]">
              <div
                className={`p-3.5 rounded-xl border ${
                  platform === 'android'
                    ? 'border-[#3E6B48] bg-[#EFF5F0]'
                    : 'border-[#E6E0D6] bg-[#FAF9F6]'
                }`}
              >
                <p className="font-bold text-[#1C1613] flex items-center gap-1.5">
                  <Smartphone className="w-3.5 h-3.5 text-[#3E6B48]" />
                  <span>Android (Chrome / Edge)</span>
                </p>
                <p className="mt-1.5 leading-relaxed">
                  Ketuk menu titik tiga (⋮) di kanan atas browser, lalu pilih{' '}
                  <strong>Tambahkan ke Layar Utama</strong> / <strong>Install App</strong>.
                </p>
              </div>

              <div
                className={`p-3.5 rounded-xl border ${
                  platform === 'ios'
                    ? 'border-[#3E6B48] bg-[#EFF5F0]'
                    : 'border-[#E6E0D6] bg-[#FAF9F6]'
                }`}
              >
                <p className="font-bold text-[#1C1613] flex items-center gap-1.5">
                  <Smartphone className="w-3.5 h-3.5 text-[#B86B25]" />
                  <span>iOS (Safari iPhone / iPad)</span>
                </p>
                <p className="mt-1.5 leading-relaxed">
                  Buka di Safari, ketuk ikon <strong>Bagikan (Share)</strong> di toolbar, lalu pilih{' '}
                  <strong>Tambahkan ke Layar Utama (Add to Home Screen)</strong>.
                </p>
              </div>

              <div
                className={`p-3.5 rounded-xl border ${
                  platform === 'mac'
                    ? 'border-[#3E6B48] bg-[#EFF5F0]'
                    : 'border-[#E6E0D6] bg-[#FAF9F6]'
                }`}
              >
                <p className="font-bold text-[#1C1613] flex items-center gap-1.5">
                  <Laptop className="w-3.5 h-3.5 text-[#3E6B48]" />
                  <span>Mac (Safari / Chrome)</span>
                </p>
                <p className="mt-1.5 leading-relaxed">
                  Di Safari klik <strong>File &rarr; Tambahkan ke Dock (Add to Dock)</strong>, atau di Chrome klik ikon <strong>Install</strong> pada bilah alamat.
                </p>
              </div>

              <div
                className={`p-3.5 rounded-xl border ${
                  platform === 'windows'
                    ? 'border-[#3E6B48] bg-[#EFF5F0]'
                    : 'border-[#E6E0D6] bg-[#FAF9F6]'
                }`}
              >
                <p className="font-bold text-[#1C1613] flex items-center gap-1.5">
                  <Laptop className="w-3.5 h-3.5 text-[#1C1613]" />
                  <span>Microsoft Windows (Edge / Chrome)</span>
                </p>
                <p className="mt-1.5 leading-relaxed">
                  Klik ikon <strong>Install Aplikasi</strong> di sisi kanan kolom URL browser atau menu <strong>Apps &rarr; Install Myuho Cafe</strong>.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowGuideModal(false)}
              className="mt-5 w-full py-2.5 rounded-lg bg-[#EFECE5] hover:bg-[#E4DFD4] text-xs font-semibold text-[#1C1613] transition-colors cursor-pointer"
            >
              Tutup Panduan
            </button>
          </div>
        </div>
      )}
    </>
  );
}

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div className="fixed bottom-16 left-4 z-50 flex items-center gap-2 rounded-lg bg-[#B86B25] px-3 py-1.5 text-xs font-semibold text-white shadow-lg">
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>Mode Offline — Data menu & resep tersimpan tersedia</span>
    </div>
  );
}
