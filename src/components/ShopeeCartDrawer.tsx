import { useMemo, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Download,
  ExternalLink,
  Gamepad2,
  Lock,
  Mail,
  MapPin,
  MessageCircle,
  Minus,
  Plus,
  QrCode,
  ShoppingBag,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import {
  type GameRewardVoucher,
  type MenuItem,
  MYUHO_MAPS_URL,
  ORDER_NOTIFY_EMAIL,
  QRIS_MERCHANT_NAME,
  QRIS_NMID,
  WHATSAPP_ORDER_DISPLAY,
  formatRupiah,
} from '../data/myuhoData';
import { MenuIllustration } from './MenuIllustration';

type DrawerStage = 'cart' | 'checkout' | 'qris';
type DeliveryMethod = 'pickup' | 'delivery_malang';
type GatewayMode = 'midtrans' | 'qris_dynamic';
type PaymentStatus = 'pending' | 'paid' | 'expired';

interface SubmittedOrderState {
  orderId: string;
  paymentToken: string;
  subtotalAmount: number;
  discountAmount: number;
  totalAmount: number;
  gatewayMode: GatewayMode;
  paymentStatus: PaymentStatus;
  paidAt: string | null;
  qrisPayload: string;
  qrisImageDataUrl: string;
  emailSent: boolean;
  mailtoUrl: string;
  waConfirmUrl: string | null;
}

interface ShopeeCartDrawerProps {
  isOpen: boolean;
  menuItems: MenuItem[];
  quantities: Record<string, number>;
  selectedIds: Record<string, boolean>;
  gameReward: GameRewardVoucher | null;
  onClose: () => void;
  onGoToMenu: () => void;
  onUpdateQuantity: (id: string, delta: number) => void;
  onRemoveItem: (id: string) => void;
  onToggleSelectItem: (id: string) => void;
  onToggleSelectAll: (selectAll: boolean) => void;
  onClearCheckedOutItems: (itemIds: string[]) => void;
  onConsumeGameReward: () => void;
}

export function ShopeeCartDrawer({
  isOpen,
  menuItems,
  quantities,
  selectedIds,
  gameReward,
  onClose,
  onGoToMenu,
  onUpdateQuantity,
  onRemoveItem,
  onToggleSelectItem,
  onToggleSelectAll,
  onClearCheckedOutItems,
  onConsumeGameReward,
}: ShopeeCartDrawerProps) {
  const [stage, setStage] = useState<DrawerStage>('cart');
  const [deliveryMethod, setDeliveryMethod] = useState<DeliveryMethod>('pickup');
  const [customerName, setCustomerName] = useState('');
  const [customerWhatsapp, setCustomerWhatsapp] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [notes, setNotes] = useState('');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [submittedOrder, setSubmittedOrder] = useState<SubmittedOrderState | null>(null);

  const [hasCheckedPaid, setHasCheckedPaid] = useState(false);
  const [isVerifyingPayment, setIsVerifyingPayment] = useState(false);
  const [verifyError, setVerifyError] = useState<string | null>(null);

  const cartEntries = useMemo(
    () =>
      menuItems
        .filter((item) => item.available !== false && (quantities[item.id] || 0) > 0)
        .map((item) => {
          const qty = quantities[item.id] || 0;
          const unitPrice = item.price;
          const isChecked = selectedIds[item.id] ?? true;
          return {
            item,
            qty,
            unitPrice,
            isChecked,
            lineTotal: unitPrice * qty,
          };
        }),
    [menuItems, quantities, selectedIds]
  );

  const checkedEntries = useMemo(
    () => cartEntries.filter((entry) => entry.isChecked),
    [cartEntries]
  );

  const allChecked =
    cartEntries.length > 0 && cartEntries.every((entry) => entry.isChecked);

  const totalCheckedCups = useMemo(
    () => checkedEntries.reduce((sum, entry) => sum + entry.qty, 0),
    [checkedEntries]
  );

  const subtotalCheckedAmount = useMemo(
    () => checkedEntries.reduce((sum, entry) => sum + entry.lineTotal, 0),
    [checkedEntries]
  );

  const gameDiscountAmount = useMemo(() => {
    if (!gameReward || subtotalCheckedAmount <= 0) return 0;
    return Math.round((subtotalCheckedAmount * gameReward.discountPercent) / 100);
  }, [gameReward, subtotalCheckedAmount]);

  const finalCheckedAmount = Math.max(0, subtotalCheckedAmount - gameDiscountAmount);

  const handleSubmitOrder = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (checkedEntries.length === 0) {
      setFormError('Centang minimal 1 minuman di keranjang untuk checkout.');
      return;
    }
    if (!customerName.trim()) {
      setFormError('Identitas pembeli (Nama Pemesan) wajib diisi.');
      return;
    }
    if (deliveryMethod === 'delivery_malang' && !deliveryAddress.trim()) {
      setFormError('Pesanan yang diantar wajib mengisi alamat lengkap di Kota Malang.');
      return;
    }

    setIsSubmitting(true);
    try {
      const resp = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerName: customerName.trim(),
          customerWhatsapp: customerWhatsapp.trim(),
          customerEmail: customerEmail.trim(),
          deliveryMethod,
          deliveryAddress: deliveryAddress.trim(),
          notes: notes.trim(),
          gameRewardToken: gameReward?.rewardToken || '',
          items: checkedEntries.map((entry) => ({
            id: entry.item.id,
            quantity: entry.qty,
          })),
        }),
      });

      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data?.error || 'Gagal membuat pesanan.');
      }

      setVerifyError(null);
      setHasCheckedPaid(false);

      setSubmittedOrder({
        orderId: data.orderId,
        paymentToken: data.paymentToken,
        subtotalAmount: data.subtotalAmount ?? data.totalAmount,
        discountAmount: data.discountAmount ?? 0,
        totalAmount: data.totalAmount,
        gatewayMode: data.gatewayMode === 'midtrans' ? 'midtrans' : 'qris_dynamic',
        paymentStatus: data.paymentStatus || 'pending',
        paidAt: null,
        qrisPayload: String(data.qrisPayload || ''),
        qrisImageDataUrl: String(data.qrisImageDataUrl || ''),
        emailSent: Boolean(data.emailSent),
        mailtoUrl: String(data.mailtoUrl || `mailto:${ORDER_NOTIFY_EMAIL}`),
        waConfirmUrl: data.waConfirmUrl ? String(data.waConfirmUrl) : null,
      });

      onClearCheckedOutItems(checkedEntries.map((entry) => entry.item.id));
      if (data.discountAmount > 0) {
        onConsumeGameReward();
      }
      setStage('qris');
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Terjadi kendala saat membuat pesanan.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  // Checkbox-gated payment confirmation -> enables WhatsApp button
  const handleConfirmPaidToWhatsapp = async () => {
    if (!submittedOrder || !hasCheckedPaid) return;
    setVerifyError(null);
    setIsVerifyingPayment(true);

    try {
      const resp = await fetch(
        `/api/orders/${encodeURIComponent(submittedOrder.orderId)}/verify-payment`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-order-token': submittedOrder.paymentToken,
          },
          body: JSON.stringify({ confirmedPaid: true }),
        }
      );

      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data?.error || 'Gagal memproses konfirmasi pembayaran.');
      }

      const waUrl = String(data.waConfirmUrl || '');
      setSubmittedOrder((prev) =>
        prev
          ? {
              ...prev,
              paymentStatus: 'paid',
              paidAt: data.paidAt || null,
              emailSent: Boolean(data.emailSent) || prev.emailSent,
              mailtoUrl: String(data.mailtoUrl || prev.mailtoUrl),
              waConfirmUrl: waUrl,
            }
          : null
      );
    } catch (err) {
      setVerifyError(
        err instanceof Error ? err.message : 'Gagal mengirim konfirmasi pembayaran.'
      );
    } finally {
      setIsVerifyingPayment(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      {/* Backdrop */}
      <div
        onClick={onClose}
        className="fixed inset-0 bg-black/45 backdrop-blur-[1px]"
        aria-hidden="true"
      />

      {/* Slide-over Panel */}
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Keranjang Belanja & Checkout QRIS Myuho Cafe"
        className="relative z-10 w-full max-w-lg bg-[#FAF9F6] h-full flex flex-col border-l border-[#DFD9CE] shadow-2xl"
      >
        {/* Drawer Header */}
        <div className="px-5 py-4 bg-white border-b border-[#E6E0D6] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            {stage !== 'cart' && (
              <button
                type="button"
                onClick={() => setStage('cart')}
                aria-label="Kembali ke Keranjang"
                className="w-8 h-8 rounded-lg border border-[#E2DDD3] flex items-center justify-center text-[#1C1613] hover:bg-[#FAF9F6] cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            )}
            <ShoppingBag className="w-4 h-4 text-[#3E6B48] shrink-0" />
            <div className="min-w-0">
              <h2 className="font-display text-base font-bold text-[#1C1613] truncate">
                {stage === 'cart'
                  ? `Keranjang Saya (${cartEntries.length} menu)`
                  : stage === 'checkout'
                  ? 'Identitas & Pengantaran'
                  : `Pembayaran QRIS · ${submittedOrder?.orderId || ''}`}
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup keranjang"
            className="w-8 h-8 rounded-lg hover:bg-[#EFECE5] text-[#5C5048] flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Drawer Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {stage === 'cart' && (
            <>
              {gameReward && (
                <div className="p-3.5 rounded-xl bg-[#E4F2E7] border border-[#BBDAC1] flex items-center justify-between gap-3 text-xs text-[#1F4A28]">
                  <div className="flex items-center gap-2 min-w-0">
                    <Gamepad2 className="w-4 h-4 shrink-0" />
                    <span className="font-semibold truncate">
                      Diskon {gameReward.discountPercent}% Hadiah Game Simulator Aktif!
                    </span>
                  </div>
                  {gameDiscountAmount > 0 && (
                    <span className="font-mono font-bold shrink-0">
                      -{formatRupiah(gameDiscountAmount)}
                    </span>
                  )}
                </div>
              )}

              {cartEntries.length === 0 ? (
                <div className="py-16 text-center flex flex-col items-center gap-3">
                  <ShoppingBag className="w-10 h-10 text-[#BFB6A8]" />
                  <div>
                    <p className="font-display text-lg font-bold text-[#1C1613]">
                      Keranjang Masih Kosong
                    </p>
                    <p className="text-xs text-[#5C5048] mt-1 max-w-xs mx-auto leading-relaxed">
                      Pilih minuman dari katalog menu untuk melihat rincian pesanan Anda di sini.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onGoToMenu();
                    }}
                    className="mt-2 px-4 py-2.5 rounded-lg bg-[#3E6B48] hover:bg-[#335A3C] text-white text-xs font-semibold transition-colors cursor-pointer"
                  >
                    Pilih Menu Sekarang
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="px-4 py-3 bg-white rounded-xl border border-[#E2DDD3] flex items-center justify-between gap-3">
                    <label className="flex items-center gap-2.5 text-xs font-semibold text-[#1C1613] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={allChecked}
                        onChange={(e) => onToggleSelectAll(e.target.checked)}
                        className="w-4 h-4 accent-[#3E6B48] rounded cursor-pointer"
                      />
                      <span>Pilih Semua ({cartEntries.length} menu)</span>
                    </label>
                    <span className="font-mono text-xs text-[#665B53] tabular-nums">
                      {totalCheckedCups} cup dipilih
                    </span>
                  </div>

                  {cartEntries.map(({ item, qty, unitPrice, isChecked, lineTotal }) => (
                    <div
                      key={item.id}
                      className={`p-3.5 bg-white rounded-xl border transition-colors flex items-center gap-3 ${
                        isChecked ? 'border-[#3E6B48]/50' : 'border-[#E2DDD3] opacity-75'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => onToggleSelectItem(item.id)}
                        aria-label={`Pilih ${item.name} untuk checkout`}
                        className="w-4 h-4 accent-[#3E6B48] shrink-0 cursor-pointer"
                      />

                      <div className="w-16 h-16 rounded-lg overflow-hidden border border-[#E6E0D6] shrink-0">
                        <MenuIllustration item={item} className="w-full h-full" />
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-sm font-bold text-[#1C1613] truncate">
                              {item.name}
                            </p>
                            <span className="font-mono text-xs font-semibold text-[#3E6B48] tabular-nums block mt-0.5">
                              {formatRupiah(unitPrice)}
                            </span>
                          </div>

                          <button
                            type="button"
                            onClick={() => onRemoveItem(item.id)}
                            aria-label={`Hapus ${item.name} dari keranjang`}
                            className="text-[#8D8178] hover:text-[#A63A2B] p-1 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <div className="mt-2.5 flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1 bg-[#F3F0EA] rounded-md p-0.5 border border-[#E2DDD3]">
                            <button
                              type="button"
                              onClick={() => onUpdateQuantity(item.id, -1)}
                              aria-label={`Kurangi ${item.name}`}
                              className="w-6 h-6 rounded bg-white hover:bg-[#FAF9F6] text-[#1C1613] flex items-center justify-center cursor-pointer"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <span className="w-6 text-center font-mono text-xs font-bold text-[#1C1613] tabular-nums">
                              {qty}
                            </span>
                            <button
                              type="button"
                              onClick={() => onUpdateQuantity(item.id, 1)}
                              aria-label={`Tambah ${item.name}`}
                              className="w-6 h-6 rounded bg-[#3E6B48] hover:bg-[#335A3C] text-white flex items-center justify-center cursor-pointer"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>

                          <span className="font-mono text-xs font-bold text-[#1C1613] tabular-nums">
                            {formatRupiah(lineTotal)}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}

          {stage === 'checkout' && (
            <form
              id="drawer-checkout-form"
              onSubmit={(e) => void handleSubmitOrder(e)}
              className="space-y-4"
            >
              {/* Summary of Checked Items */}
              <div className="bg-white rounded-xl border border-[#E2DDD3] p-4 space-y-2 text-xs">
                <p className="font-bold text-[#1C1613] pb-2 border-b border-[#EFECE5]">
                  Item Checkout ({totalCheckedCups} cup)
                </p>
                {checkedEntries.map(({ item, qty, lineTotal }) => (
                  <div key={item.id} className="flex items-center justify-between gap-2">
                    <span className="text-[#4D413A] truncate">
                      {item.name} &times;{qty}
                    </span>
                    <span className="font-mono font-semibold text-[#1C1613] tabular-nums shrink-0">
                      {formatRupiah(lineTotal)}
                    </span>
                  </div>
                ))}

                {gameDiscountAmount > 0 && (
                  <div className="flex items-center justify-between gap-2 text-[#3E6B48] font-semibold">
                    <span>Diskon 10% (Reward Game Barista)</span>
                    <span className="font-mono tabular-nums shrink-0">
                      -{formatRupiah(gameDiscountAmount)}
                    </span>
                  </div>
                )}

                <div className="pt-2 border-t border-[#EFECE5] flex items-center justify-between text-sm font-bold">
                  <span>Total Tagihan QRIS</span>
                  <span className="font-mono text-[#3E6B48] tabular-nums">
                    {formatRupiah(finalCheckedAmount)}
                  </span>
                </div>
              </div>

              {/* Delivery Method */}
              <div className="bg-white rounded-xl border border-[#E2DDD3] p-4 space-y-3">
                <span className="text-xs font-bold text-[#1C1613] block">
                  Metode Pengambilan / Pengantaran
                </span>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setDeliveryMethod('pickup');
                      setFormError(null);
                    }}
                    className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                      deliveryMethod === 'pickup'
                        ? 'border-[#3E6B48] bg-[#EFF5F0]'
                        : 'border-[#E2DDD3] bg-[#FAF9F6]'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-[#1C1613]">
                      <MapPin className="w-3.5 h-3.5 text-[#3E6B48]" />
                      <span>Ambil di Lokasi</span>
                    </div>
                    <p className="text-[11px] text-[#5C5048] mt-1">
                      Cukup isi nama pembeli
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setDeliveryMethod('delivery_malang');
                      setFormError(null);
                    }}
                    className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                      deliveryMethod === 'delivery_malang'
                        ? 'border-[#3E6B48] bg-[#EFF5F0]'
                        : 'border-[#E2DDD3] bg-[#FAF9F6]'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-[#1C1613]">
                      <Truck className="w-3.5 h-3.5 text-[#B86B25]" />
                      <span>Antar Kota Malang</span>
                    </div>
                    <p className="text-[11px] text-[#5C5048] mt-1">
                      Wajib isi alamat antar
                    </p>
                  </button>
                </div>

                {deliveryMethod === 'pickup' && (
                  <div className="p-2.5 rounded-lg bg-[#FAF9F6] border border-[#E6E0D6] flex items-center justify-between gap-2 text-xs">
                    <span className="text-[#5C5048]">Titik pengambilan: Myuho Cafe</span>
                    <a
                      href={MYUHO_MAPS_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-semibold text-[#3E6B48] hover:underline shrink-0"
                    >
                      <span>Buka Maps</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                )}
              </div>

              {/* Customer Form: Phone is completely optional */}
              <div className="bg-white rounded-xl border border-[#E2DDD3] p-4 space-y-3">
                <label className="flex flex-col gap-1 text-xs font-medium text-[#4D413A]">
                  <span>Identitas Pembeli / Nama Pemesan (Wajib)</span>
                  <input
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Contoh: Raka Pratama"
                    className="px-3 py-2 rounded-lg border border-[#D8D1C5] bg-[#FAF9F6] text-sm text-[#1C1613] focus:outline-none focus:border-[#3E6B48]"
                  />
                </label>

                {deliveryMethod === 'delivery_malang' && (
                  <label className="flex flex-col gap-1 text-xs font-medium text-[#4D413A]">
                    <span>Alamat Pengantaran Kota Malang (Wajib)</span>
                    <textarea
                      rows={2}
                      required
                      value={deliveryAddress}
                      onChange={(e) => setDeliveryAddress(e.target.value)}
                      placeholder="Jalan, nomor rumah/kost, patokan di Kota Malang..."
                      className="px-3 py-2 rounded-lg border border-[#D8D1C5] bg-[#FAF9F6] text-sm text-[#1C1613] focus:outline-none focus:border-[#3E6B48]"
                    />
                  </label>
                )}

                <label className="flex flex-col gap-1 text-xs font-medium text-[#4D413A]">
                  <span>Nomor Telepon / WhatsApp (Opsional)</span>
                  <input
                    type="tel"
                    value={customerWhatsapp}
                    onChange={(e) => setCustomerWhatsapp(e.target.value)}
                    placeholder="Tidak wajib diisi"
                    className="px-3 py-2 rounded-lg border border-[#D8D1C5] bg-[#FAF9F6] text-sm text-[#1C1613] focus:outline-none focus:border-[#3E6B48]"
                  />
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="flex flex-col gap-1 text-xs font-medium text-[#4D413A]">
                    <span>Email (Opsional)</span>
                    <input
                      type="email"
                      value={customerEmail}
                      onChange={(e) => setCustomerEmail(e.target.value)}
                      placeholder="nama@email.com"
                      className="px-3 py-2 rounded-lg border border-[#D8D1C5] bg-[#FAF9F6] text-sm text-[#1C1613] focus:outline-none focus:border-[#3E6B48]"
                    />
                  </label>

                  <label className="flex flex-col gap-1 text-xs font-medium text-[#4D413A]">
                    <span>Catatan (Opsional)</span>
                    <input
                      type="text"
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Es sedang / kurang manis"
                      className="px-3 py-2 rounded-lg border border-[#D8D1C5] bg-[#FAF9F6] text-sm text-[#1C1613] focus:outline-none focus:border-[#3E6B48]"
                    />
                  </label>
                </div>
              </div>

              {formError && (
                <div className="flex items-start gap-2 p-3 rounded-xl bg-[#FDF2F0] border border-[#F2CCC5] text-xs text-[#8E2E21]">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{formError}</span>
                </div>
              )}
            </form>
          )}

          {stage === 'qris' && submittedOrder && (
            <div className="space-y-4">
              {/* Amount Banner */}
              <div className="bg-white rounded-xl border border-[#E2DDD3] p-4 flex items-center justify-between gap-3">
                <div>
                  <span
                    className={`inline-block px-2 py-0.5 rounded text-[11px] font-bold ${
                      submittedOrder.paymentStatus === 'paid'
                        ? 'bg-[#E4F2E7] text-[#275230]'
                        : 'bg-[#FDF3E3] text-[#8A5113]'
                    }`}
                  >
                    {submittedOrder.paymentStatus === 'paid'
                      ? 'SUDAH DIBAYAR'
                      : 'MENUNGGU PEMBAYARAN'}
                  </span>
                  {submittedOrder.discountAmount > 0 && (
                    <p className="text-[11px] text-[#3E6B48] font-semibold mt-1">
                      Termasuk Diskon Game 10% (-{formatRupiah(submittedOrder.discountAmount)})
                    </p>
                  )}
                </div>
                <div className="text-right">
                  <p className="text-[11px] text-[#665B53]">Nominal QRIS</p>
                  <p className="font-mono text-xl font-bold text-[#3E6B48] tabular-nums">
                    {formatRupiah(submittedOrder.totalAmount)}
                  </p>
                </div>
              </div>

              {/* Dynamic QRIS Code */}
              <div className="bg-white rounded-xl border border-[#E2DDD3] p-4 flex flex-col items-center gap-3 text-center">
                <div>
                  <p className="font-display text-sm font-bold text-[#1C1613]">
                    {QRIS_MERCHANT_NAME}
                  </p>
                  <p className="font-mono text-[10px] text-[#665B53]">
                    NMID: {QRIS_NMID}
                  </p>
                </div>

                {submittedOrder.qrisImageDataUrl && (
                  <img
                    src={submittedOrder.qrisImageDataUrl}
                    alt={`QRIS ${QRIS_MERCHANT_NAME} nominal ${formatRupiah(
                      submittedOrder.totalAmount
                    )}`}
                    className="w-56 h-56 object-contain rounded-lg border border-[#EFECE5]"
                  />
                )}

                {submittedOrder.qrisImageDataUrl && (
                  <a
                    href={submittedOrder.qrisImageDataUrl}
                    download={`QRIS-${submittedOrder.orderId}-Rp${submittedOrder.totalAmount}.png`}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1C1613] hover:underline"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Simpan Gambar QRIS ({formatRupiah(submittedOrder.totalAmount)})</span>
                  </a>
                )}
              </div>

              {/* Checkbox Confirmation Gate -> Enables WhatsApp Button */}
              {submittedOrder.paymentStatus !== 'paid' ? (
                <div className="space-y-3">
                  <label className="p-3.5 rounded-xl bg-white border border-[#D8D1C5] hover:border-[#3E6B48] flex items-start gap-3 text-xs text-[#1C1613] cursor-pointer transition-colors">
                    <input
                      type="checkbox"
                      checked={hasCheckedPaid}
                      onChange={(e) => {
                        setHasCheckedPaid(e.target.checked);
                        setVerifyError(null);
                      }}
                      className="w-4 h-4 mt-0.5 accent-[#3E6B48] shrink-0 cursor-pointer"
                    />
                    <span className="leading-relaxed">
                      <strong>Saya sudah membayar QRIS</strong> sebesar{' '}
                      <strong className="font-mono text-[#3E6B48]">
                        {formatRupiah(submittedOrder.totalAmount)}
                      </strong>
                      . Centang kotak ini terlebih dahulu sebelum menekan tombol konfirmasi ke WhatsApp.
                    </span>
                  </label>

                  {verifyError && (
                    <div className="flex items-start gap-2 p-2.5 rounded-lg bg-[#FDF2F0] border border-[#F2CCC5] text-xs text-[#8E2E21]">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                      <span>{verifyError}</span>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => void handleConfirmPaidToWhatsapp()}
                    disabled={!hasCheckedPaid || isVerifyingPayment}
                    className={`w-full inline-flex items-center justify-center gap-2 px-4 py-3.5 rounded-lg text-xs sm:text-sm font-semibold transition-colors ${
                      hasCheckedPaid
                        ? 'bg-[#3E6B48] hover:bg-[#335A3C] text-white cursor-pointer'
                        : 'bg-[#E6E0D6] text-[#8D8178] cursor-not-allowed'
                    }`}
                  >
                    {hasCheckedPaid ? (
                      <MessageCircle className="w-4 h-4 shrink-0" />
                    ) : (
                      <Lock className="w-4 h-4 shrink-0" />
                    )}
                    <span>
                      {isVerifyingPayment
                        ? 'Menyiapkan Pesan WhatsApp...'
                        : hasCheckedPaid
                        ? `Konfirmasi ke WhatsApp (${WHATSAPP_ORDER_DISPLAY})`
                        : 'Centang "Sudah Bayar" untuk Konfirmasi ke WhatsApp'}
                    </span>
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="p-3.5 rounded-xl bg-[#E4F2E7] border border-[#BBDAC1] flex items-start gap-2 text-xs text-[#1F4A28]">
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-bold">Konfirmasi Pembayaran Siap Dikirim!</p>
                      <p className="mt-0.5">
                        Klik tombol di bawah untuk mengirim rincian pesanan Anda langsung ke WhatsApp{' '}
                        <strong>{WHATSAPP_ORDER_DISPLAY}</strong>.
                      </p>
                    </div>
                  </div>

                  <a
                    href={submittedOrder.waConfirmUrl || '#'}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-lg bg-[#3E6B48] hover:bg-[#335A3C] text-white text-sm font-semibold transition-colors"
                  >
                    <MessageCircle className="w-4 h-4 shrink-0" />
                    <span>Kirim Konfirmasi ke WhatsApp ({WHATSAPP_ORDER_DISPLAY})</span>
                    <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                  </a>
                </div>
              )}

              <div className="p-3 rounded-xl bg-white border border-[#E2DDD3] text-xs text-[#5C5048] flex items-start gap-2">
                <Mail className="w-4 h-4 text-[#3E6B48] shrink-0 mt-0.5" />
                <div>
                  {submittedOrder.emailSent ? (
                    <span>
                      Notifikasi pesanan <strong>{submittedOrder.orderId}</strong> terkirim ke{' '}
                      <strong>{ORDER_NOTIFY_EMAIL}</strong>.
                    </span>
                  ) : (
                    <span>
                      Pesanan tercatat untuk <strong>{ORDER_NOTIFY_EMAIL}</strong>.{' '}
                      <a
                        href={submittedOrder.mailtoUrl}
                        className="font-semibold text-[#3E6B48] underline"
                      >
                        Kirim salinan email
                      </a>
                      .
                    </span>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Sticky Drawer Footer */}
        {stage === 'cart' && cartEntries.length > 0 && (
          <div className="p-5 bg-white border-t border-[#E6E0D6] space-y-3 shrink-0">
            <div className="flex items-center justify-between text-sm">
              <div>
                <p className="text-xs text-[#665B53]">
                  Total ({totalCheckedCups} cup dipilih)
                </p>
                {gameDiscountAmount > 0 && (
                  <p className="text-[11px] font-semibold text-[#3E6B48] tabular-nums">
                    Diskon Game 10%: -{formatRupiah(gameDiscountAmount)}
                  </p>
                )}
              </div>
              <p className="font-mono text-xl font-bold text-[#1C1613] tabular-nums">
                {formatRupiah(finalCheckedAmount)}
              </p>
            </div>

            <button
              type="button"
              disabled={checkedEntries.length === 0}
              onClick={() => {
                setFormError(null);
                setStage('checkout');
              }}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-lg bg-[#3E6B48] hover:bg-[#335A3C] disabled:opacity-45 text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              <QrCode className="w-4 h-4" />
              <span>Checkout QRIS ({checkedEntries.length} Menu)</span>
            </button>
          </div>
        )}

        {stage === 'checkout' && (
          <div className="p-5 bg-white border-t border-[#E6E0D6] shrink-0">
            <button
              type="submit"
              form="drawer-checkout-form"
              disabled={isSubmitting || checkedEntries.length === 0}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-lg bg-[#3E6B48] hover:bg-[#335A3C] disabled:opacity-50 text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              <QrCode className="w-4 h-4" />
              <span>
                {isSubmitting
                  ? 'Membuat QRIS Pembayaran...'
                  : `Buat QRIS Pembayaran (${formatRupiah(finalCheckedAmount)})`}
              </span>
            </button>
          </div>
        )}
      </aside>
    </div>
  );
}
