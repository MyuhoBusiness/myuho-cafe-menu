import { useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  MapPin,
  MessageCircle,
  Navigation,
  QrCode,
  Truck,
} from 'lucide-react';
import {
  MYUHO_ASSETS,
  MYUHO_COORDINATES_LABEL,
  MYUHO_MAPS_URL,
  WHATSAPP_ORDER_DISPLAY,
  WHATSAPP_ORDER_URL,
} from '../data/myuhoData';

export function LocationSection() {
  const [copied, setCopied] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);

  const shareText = `Ngopi enak bikin happy! Pesan Myuho Cafe pakai QRIS nominal otomatis (ambil di lokasi atau antar khusus area Kota Malang). Lokasi Google Maps: ${MYUHO_MAPS_URL} | Order WA: ${WHATSAPP_ORDER_DISPLAY}`;

  const handleCopyInvite = async () => {
    try {
      await navigator.clipboard.writeText(shareText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2400);
    } catch {
      setCopied(false);
    }
  };

  return (
    <section id="pengantaran" className="py-16 lg:py-20 border-t border-[#E6E0D6]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch bg-white rounded-2xl border border-[#E2DDD3] overflow-hidden">
          <div className="lg:col-span-6 p-6 sm:p-10 flex flex-col justify-between gap-6">
            <div>
              <p className="text-xs font-semibold tracking-wide text-[#3E6B48] mb-2">
                02. Lokasi Pengambilan & Info Pengantaran
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#1C1613] text-balance">
                Ambil di Lokasi Myuho Cafe atau Antar Area Kota Malang
              </h2>
              <p className="mt-3 text-base text-[#5C5048] leading-relaxed">
                Ambil langsung pesanan kopi Anda di titik lokasi Google Maps kami, atau pesan antar khusus area Kota Malang tanpa minimal pembelian.
              </p>

              <div className="mt-6 space-y-3 border-t border-[#EFECE5] pt-5 text-sm text-[#3B2F29]">
                <div className="flex items-start gap-3">
                  <MapPin className="w-4 h-4 text-[#3E6B48] shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold text-[#1C1613]">
                      Lokasi Pengambilan Resmi Myuho Cafe
                    </p>
                    <p className="text-xs text-[#665B53] mt-0.5 font-mono">
                      Koordinat Google Maps: {MYUHO_COORDINATES_LABEL}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <Truck className="w-4 h-4 text-[#B86B25] shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold text-[#1C1613]">
                      Pengantaran Khusus Area Kota Malang
                    </p>
                    <p className="text-xs text-[#665B53] mt-0.5">
                      Melayani pengantaran ke seluruh wilayah Kota Malang tanpa minimal pembelian setelah pembayaran QRIS terverifikasi.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <QrCode className="w-4 h-4 text-[#3E6B48] shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold text-[#1C1613]">
                      QRIS dengan Nominal Sesuai Pesanan
                    </p>
                    <p className="text-xs text-[#665B53] mt-0.5">
                      Nominal tagihan terisi otomatis pada QRIS sesuai jumlah minuman yang dipesan.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <MessageCircle className="w-4 h-4 text-[#3E6B48] shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold text-[#1C1613]">
                      Konfirmasi & Order WhatsApp · {WHATSAPP_ORDER_DISPLAY}
                    </p>
                    <p className="text-xs text-[#665B53] mt-0.5">
                      Setelah membayar QRIS, centang konfirmasi pembayaran untuk lanjut ke WhatsApp kami.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <a
                href={MYUHO_MAPS_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-[#3E6B48] hover:bg-[#335A3C] text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
              >
                <Navigation className="w-4 h-4" />
                <span>Lokasi Pengambilan (Google Maps)</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>

              <a
                href={WHATSAPP_ORDER_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-3 rounded-lg bg-[#1C1613] hover:bg-[#322722] text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
              >
                <MessageCircle className="w-4 h-4" />
                <span>Pesan via WhatsApp</span>
              </a>

              <button
                type="button"
                onClick={() => void handleCopyInvite()}
                className="inline-flex items-center gap-2 px-4 py-3 rounded-lg border border-[#D8D1C5] bg-[#FAF9F6] hover:bg-[#EFECE5] text-[#1C1613] text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {copied ? (
                  <>
                    <Check className="w-4 h-4 text-[#3E6B48]" />
                    <span>Teks Promo Tersalin</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" />
                    <span>Salin Caption & Lokasi</span>
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="lg:col-span-6 relative min-h-[300px] bg-[#EFECE5]">
            {!imgFailed ? (
              <img
                src={MYUHO_ASSETS.cafeLocationPhoto}
                alt="Barista Myuho Cafe menyiapkan kopi segar di bar espresso"
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center text-[#3B2F29]">
                <MapPin className="w-8 h-8 text-[#3E6B48] mb-2" />
                <p className="font-display text-lg font-bold">
                  Lokasi Pengambilan Myuho Cafe · Kota Malang
                </p>
              </div>
            )}
            <div className="absolute inset-x-0 bottom-0 p-5 bg-gradient-to-t from-black/80 via-black/40 to-transparent text-white">
              <p className="text-xs font-mono text-[#F4DFC6]">
                TITIK PENGAMBILAN MALANG · {MYUHO_COORDINATES_LABEL}
              </p>
              <p className="font-display text-lg font-bold mt-0.5">
                Myuho Cafe · Good Coffee, Good Mood
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
