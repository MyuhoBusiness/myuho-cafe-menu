import 'dotenv/config';
import crypto from 'crypto';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'fs';
import nodemailer from 'nodemailer';
import path from 'path';
import QRCode from 'qrcode';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';
const NOTIFY_EMAIL = process.env.ORDER_NOTIFY_EMAIL || 'faruqridwan01@gmail.com';
const WHATSAPP_NUMBER_INTL = '6288230276494';
const MYUHO_MAPS_URL = 'https://maps.google.com/?q=-7.922079,112.621422';
const GAME_ACCESS_PRICE = 5000;
const GAME_REWARD_DISCOUNT_PERCENT = 10;

const DATA_DIR = path.resolve(__dirname, 'data');
const MENU_STORE_PATH = path.join(DATA_DIR, 'menu-store.json');
const OWNER_AUTH_PATH = path.join(DATA_DIR, 'owner-auth.json');
const MENU_IMAGES_DIR = path.resolve(__dirname, 'public', 'images', 'menu');
const PUBLIC_IMAGES_DIR = path.resolve(__dirname, 'public', 'images');

// Decoded EMVCo static QRIS payload from official Myuho Shop QRIS (NMID: ID1026489813190 A01)
const MYUHO_STATIC_QRIS_BASE =
  '00020101021126570011ID.DANA.WWW011893600915300106415702090010641570303UMI51440014ID.CO.QRIS.WWW0215ID10264898131900303UMI5204654053033605802ID5910Myuho Shop6011Kota Malang6105651436304D38F';

type MenuCategory = 'Coffee Based' | 'Non-Coffee';
type MenuBadge = 'Favorit' | 'Spesial';

interface CanonicalMenuItem {
  id: string;
  name: string;
  category: MenuCategory;
  price: number;
  note: string;
  badge?: MenuBadge;
  imageUrl: string;
  available: boolean;
}

const DEFAULT_MENU_ITEMS: CanonicalMenuItem[] = [
  {
    id: 'es-kopi-susu-gula-aren',
    name: 'Es Kopi Susu Gula Aren',
    category: 'Coffee Based',
    price: 13000,
    note: 'Espresso blend 70:30, gula aren legit & creamer lembut',
    badge: 'Favorit',
    imageUrl: '/images/menu/es-kopi-susu-gula-aren.jpg',
    available: true,
  },
  {
    id: 'myuho-creamy-latte',
    name: 'Myuho Creamy Latte',
    category: 'Coffee Based',
    price: 15000,
    note: 'Signature latte ekstra creamer 24g & foam lembut istimewa',
    badge: 'Spesial',
    imageUrl: '/images/menu/myuho-creamy-latte.jpg',
    available: true,
  },
  {
    id: 'matcha-latte-kopi',
    name: 'Matcha Latte (Matcha Kopi)',
    category: 'Coffee Based',
    price: 15500,
    note: 'Perpaduan matcha bubuk pekat, creamer, dan shot espresso aromatik',
    imageUrl: '/images/menu/matcha-latte-kopi.jpg',
    available: true,
  },
  {
    id: 'es-kopi-susu',
    name: 'Es Kopi Susu',
    category: 'Coffee Based',
    price: 11000,
    note: 'Kopi gula aren non-creamer ringan, nikmat sepanjang hari',
    imageUrl: '/images/menu/es-kopi-susu.jpg',
    available: true,
  },
  {
    id: 'americano',
    name: 'Americano',
    category: 'Coffee Based',
    price: 9000,
    note: 'Ekstraksi kopi 70:30 murni dengan es batu menyegarkan',
    imageUrl: '/images/menu/americano.jpg',
    available: true,
  },
  {
    id: 'nescafe',
    name: 'Nescafe',
    category: 'Coffee Based',
    price: 10000,
    note: 'Kopi susu manis klasik favorit semua kalangan',
    imageUrl: '/images/menu/nescafe.jpg',
    available: true,
  },
  {
    id: 'matcha-susu',
    name: 'Matcha Susu',
    category: 'Non-Coffee',
    price: 15000,
    note: 'Matcha creamy tanpa kopi dengan sensasi lembut dan segar',
    imageUrl: '/images/menu/matcha-susu.jpg',
    available: true,
  },
  {
    id: 'moka-creamy',
    name: 'Moka Creamy',
    category: 'Non-Coffee',
    price: 13000,
    note: 'Sirup moka aromatik berpadu ekstra foam creamer lembut',
    imageUrl: '/images/menu/moka-creamy.jpg',
    available: true,
  },
  {
    id: 'moka-susu',
    name: 'Moka Susu',
    category: 'Non-Coffee',
    price: 10000,
    note: 'Minuman sirup moka manis dan ringan untuk teman santai',
    imageUrl: '/images/menu/moka-susu.jpg',
    available: true,
  },
  {
    id: 'milk-tea',
    name: 'Milk Tea',
    category: 'Non-Coffee',
    price: 9500,
    note: 'Teh susu aromatik segar untuk dinikmati kapan saja',
    imageUrl: '/images/menu/milk-tea.jpg',
    available: true,
  },
];

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(MENU_IMAGES_DIR)) {
    fs.mkdirSync(MENU_IMAGES_DIR, { recursive: true });
  }
}

function sanitizeImageUrl(raw: unknown, fallback = '/images/menu/es-kopi-susu-gula-aren.jpg'): string {
  if (typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 500) return fallback;
  if (trimmed.startsWith('/images/') && !trimmed.includes('..')) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    // Reject invalid URLs or dangerous schemes (javascript:, data:text/html, etc.)
  }
  return fallback;
}

function loadLiveMenuItems(): CanonicalMenuItem[] {
  ensureDataDir();
  if (!fs.existsSync(MENU_STORE_PATH)) {
    fs.writeFileSync(MENU_STORE_PATH, JSON.stringify(DEFAULT_MENU_ITEMS, null, 2), 'utf8');
    return DEFAULT_MENU_ITEMS.map((item) => ({ ...item }));
  }

  try {
    const raw = fs.readFileSync(MENU_STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed
        .filter((it): it is Record<string, unknown> => typeof it === 'object' && it !== null)
        .map((it): CanonicalMenuItem => ({
          id: String(it.id || '').trim(),
          name: String(it.name || '').trim(),
          category: it.category === 'Non-Coffee' ? 'Non-Coffee' : 'Coffee Based',
          price: Math.max(500, Math.round(Number(it.price) || 10000)),
          note: String(it.note || '').trim(),
          ...(it.badge === 'Favorit' || it.badge === 'Spesial'
            ? { badge: it.badge as MenuBadge }
            : {}),
          imageUrl: sanitizeImageUrl(it.imageUrl),
          available: it.available !== false,
        }))
        .filter((it) => Boolean(it.id && it.name));
    }
  } catch (err) {
    console.error('Failed reading menu-store.json, resetting defaults:', err);
  }
  return DEFAULT_MENU_ITEMS.map((item) => ({ ...item }));
}

let liveMenuItems: CanonicalMenuItem[] = loadLiveMenuItems();

function saveLiveMenuItems(nextItems: CanonicalMenuItem[]): void {
  ensureDataDir();
  liveMenuItems = nextItems;
  const tmpPath = `${MENU_STORE_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(nextItems, null, 2), 'utf8');
  fs.renameSync(tmpPath, MENU_STORE_PATH);
}

function getLiveMenuMap(): Map<string, CanonicalMenuItem> {
  const map = new Map<string, CanonicalMenuItem>();
  for (const item of liveMenuItems) {
    map.set(item.id, item);
  }
  return map;
}

interface StoredOwnerCredentials {
  salt: string;
  hash: string;
  updatedAt: string;
}

const OWNER_SESSION_TTL_MS = 12 * 60 * 60 * 1000;
const ownerSessions = new Map<string, { expiresAt: number }>();
const ownerLoginFailures = new Map<string, { count: number; lockUntil: number }>();

function getEnvOwnerPasscode(): string {
  return (process.env.OWNER_PASSCODE || '').trim();
}

function readStoredOwnerCredentials(): StoredOwnerCredentials | null {
  try {
    if (!fs.existsSync(OWNER_AUTH_PATH)) return null;
    const data = JSON.parse(fs.readFileSync(OWNER_AUTH_PATH, 'utf8')) as Partial<StoredOwnerCredentials>;
    if (typeof data.salt === 'string' && typeof data.hash === 'string') {
      return {
        salt: data.salt,
        hash: data.hash,
        updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : '',
      };
    }
  } catch {
    return null;
  }
  return null;
}

function isOwnerConfigured(): boolean {
  return Boolean(getEnvOwnerPasscode() || readStoredOwnerCredentials());
}

function hashOwnerPasscode(passcode: string, saltHex?: string): { salt: string; hash: string } {
  const salt = saltHex || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(passcode, salt, 64).toString('hex');
  return { salt, hash: derived };
}

function verifyOwnerPasscode(candidate: string): boolean {
  const envPass = getEnvOwnerPasscode();
  if (envPass) {
    return constantTimeMatch(candidate, envPass);
  }
  const stored = readStoredOwnerCredentials();
  if (!stored) return false;
  const { hash } = hashOwnerPasscode(candidate, stored.salt);
  return constantTimeMatch(hash, stored.hash);
}

function createOwnerSessionToken(): { token: string; expiresAt: number } {
  const token = `owner_${crypto.randomBytes(32).toString('hex')}`;
  const expiresAt = Date.now() + OWNER_SESSION_TTL_MS;
  ownerSessions.set(token, { expiresAt });
  if (ownerSessions.size > 50) {
    const now = Date.now();
    for (const [k, v] of ownerSessions.entries()) {
      if (v.expiresAt <= now) ownerSessions.delete(k);
    }
  }
  return { token, expiresAt };
}

function extractBearerToken(req: Request): string {
  const auth = String(req.header('authorization') || '');
  if (!auth.toLowerCase().startsWith('bearer ')) return '';
  return auth.slice(7).trim();
}

function isValidOwnerToken(token: string): boolean {
  if (!token) return false;
  const session = ownerSessions.get(token);
  if (!session) return false;
  if (Date.now() > session.expiresAt) {
    ownerSessions.delete(token);
    return false;
  }
  return true;
}

function requireOwnerAuth(req: Request, res: Response, next: NextFunction): void {
  const token = extractBearerToken(req);
  if (!isValidOwnerToken(token)) {
    res.status(401).json({ error: 'Akses ditolak. Login sebagai Owner terlebih dahulu.' });
    return;
  }
  next();
}

interface SpotifyTrackItem {
  trackId: string;
  uri: string;
  title: string;
  artist: string;
}

const FALLBACK_VIRAL_SPOTIFY_TRACKS: SpotifyTrackItem[] = [
  { trackId: '2ImWVGyYTRMi64861WCCcq', uri: 'spotify:track:2ImWVGyYTRMi64861WCCcq', title: "iqro'", artist: 'Raim Laode' },
  { trackId: '1sVQuuvFDKu6vklPVeiUXT', uri: 'spotify:track:1sVQuuvFDKu6vklPVeiUXT', title: 'Dunia Yang Nanti', artist: 'Raim Laode' },
  { trackId: '4xoY4lZNoTjEuHsSmhgF1G', uri: 'spotify:track:4xoY4lZNoTjEuHsSmhgF1G', title: 'Sesi Potret', artist: 'eńau, Ari Lesmana' },
  { trackId: '5yUjO084QWrMxM4EqpgWFr', uri: 'spotify:track:5yUjO084QWrMxM4EqpgWFr', title: 'Amnesia', artist: 'Al-Ghazali' },
  { trackId: '4DrJqdZgPBHoMNVG5iOLlG', uri: 'spotify:track:4DrJqdZgPBHoMNVG5iOLlG', title: 'Bersenja Gurau', artist: 'Raim Laode' },
  { trackId: '4R9G7azXaZe93KTX65P9fU', uri: 'spotify:track:4R9G7azXaZe93KTX65P9fU', title: 'Teh Hijau', artist: 'Tulus' },
  { trackId: '6v5RJuJ9yhvaXkMXMeMZBw', uri: 'spotify:track:6v5RJuJ9yhvaXkMXMeMZBw', title: 'Ini Abadi', artist: 'Perunggu' },
  { trackId: '0euhFPZ2tlFElQzppQCzCw', uri: 'spotify:track:0euhFPZ2tlFElQzppQCzCw', title: 'Terbelah Jadi Dua', artist: 'Gloria Jessica, Ade Govinda' },
];

let cachedViralTracks: { fetchedAt: number; tracks: SpotifyTrackItem[] } | null = null;

interface OrderItem {
  id: string;
  name: string;
  price: number;
  quantity: number;
}

interface GameRewardRecord {
  rewardToken: string;
  recipeId: string;
  recipeName: string;
  score: number;
  discountPercent: number;
  used: boolean;
  createdAt: string;
}

type DeliveryMethod = 'pickup' | 'delivery_malang';
type GatewayMode = 'midtrans' | 'qris_dynamic';
type PaymentStatus = 'pending' | 'paid' | 'expired';

interface StoredOrder {
  orderId: string;
  paymentToken: string;
  createdAt: string;
  customerName: string;
  customerWhatsapp?: string;
  customerEmail?: string;
  deliveryMethod: DeliveryMethod;
  deliveryAddress?: string;
  notes?: string;
  items: OrderItem[];
  subtotalAmount: number;
  discountAmount: number;
  gameDiscountApplied?: boolean;
  totalAmount: number;
  gatewayMode: GatewayMode;
  paymentStatus: PaymentStatus;
  paidAt?: string;
  paymentReference?: string;
  qrisPayload: string;
  qrisImageDataUrl: string;
  emailDispatched: boolean;
}

interface GameAccessTicket {
  accessId: string;
  accessToken: string;
  playerName: string;
  createdAt: string;
  totalAmount: number;
  gatewayMode: GatewayMode;
  paymentStatus: PaymentStatus;
  paidAt?: string;
  paymentReference?: string;
  qrisPayload: string;
  qrisImageDataUrl: string;
}

const ordersById = new Map<string, StoredOrder>();
const recentOrderIds: string[] = [];

const gameTicketsById = new Map<string, GameAccessTicket>();
const recentGameTicketIds: string[] = [];

const gameRewardsByToken = new Map<string, GameRewardRecord>();
const recentRewardTokens: string[] = [];

function formatIdr(amount: number): string {
  return `Rp ${amount.toLocaleString('id-ID')}`;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function constantTimeMatch(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function computeCrc16Ccitt(payloadWithoutChecksum: string): string {
  let crc = 0xffff;
  for (let i = 0; i < payloadWithoutChecksum.length; i++) {
    crc ^= payloadWithoutChecksum.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j++) {
      if ((crc & 0x8000) !== 0) {
        crc = ((crc << 1) ^ 0x1021) & 0xffff;
      } else {
        crc = (crc << 1) & 0xffff;
      }
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

function parseEmvTlv(payload: string): Array<{ tag: string; value: string }> {
  const tags: Array<{ tag: string; value: string }> = [];
  let idx = 0;
  while (idx + 4 <= payload.length) {
    const tag = payload.slice(idx, idx + 2);
    const lenStr = payload.slice(idx + 2, idx + 4);
    const len = Number.parseInt(lenStr, 10);
    if (!Number.isFinite(len) || len < 0 || idx + 4 + len > payload.length) {
      break;
    }
    const value = payload.slice(idx + 4, idx + 4 + len);
    tags.push({ tag, value });
    idx += 4 + len;
  }
  return tags;
}

function generateDynamicQrisPayload(basePayload: string, amountIdr: number): string {
  const cleanAmount = Math.max(1, Math.round(amountIdr));
  const amountStr = String(cleanAmount);
  const parsed = parseEmvTlv(basePayload).filter((t) => t.tag !== '63' && t.tag !== '54');

  const rebuiltParts: string[] = [];
  let insertedAmount = false;

  for (const { tag, value } of parsed) {
    const effectiveValue = tag === '01' ? '12' : value;
    const len = String(effectiveValue.length).padStart(2, '0');
    rebuiltParts.push(`${tag}${len}${effectiveValue}`);

    if (tag === '53') {
      const amountLen = String(amountStr.length).padStart(2, '0');
      rebuiltParts.push(`54${amountLen}${amountStr}`);
      insertedAmount = true;
    }
  }

  if (!insertedAmount) {
    const amountLen = String(amountStr.length).padStart(2, '0');
    rebuiltParts.push(`54${amountLen}${amountStr}`);
  }

  const bodyWithCrcTag = `${rebuiltParts.join('')}6304`;
  const crc = computeCrc16Ccitt(bodyWithCrcTag);
  return `${bodyWithCrcTag}${crc}`;
}

function buildWhatsappConfirmUrl(order: StoredOrder): string {
  const methodText =
    order.deliveryMethod === 'delivery_malang'
      ? `Antar Khusus Area Kota Malang (${order.deliveryAddress || '-'})`
      : `Ambil di Lokasi Myuho Cafe (${MYUHO_MAPS_URL})`;

  const itemsSummary = order.items
    .map((it) => `• ${it.name} x${it.quantity} (${formatIdr(it.price * it.quantity)})`)
    .join('\n');

  const message = [
    `Halo kak, pembayaran QRIS pesanan Myuho Cafe saya sudah selesai:`,
    ``,
    `Kode Order: ${order.orderId}`,
    `Status QRIS: SUDAH DIBAYAR (${order.paidAt || 'Terkonfirmasi'})`,
    `Nama Pembeli: ${order.customerName}`,
    order.customerWhatsapp ? `No. Telepon: ${order.customerWhatsapp}` : '',
    `Metode: ${methodText}`,
    order.notes ? `Catatan: ${order.notes}` : '',
    ``,
    `Rincian Minuman:`,
    itemsSummary,
    order.discountAmount > 0
      ? `Diskon Game Barista (10%): -${formatIdr(order.discountAmount)}`
      : '',
    ``,
    `Total Bayar QRIS: ${formatIdr(order.totalAmount)}`,
    `Mohon konfirmasi dan diproses ya kak. Terima kasih!`,
  ]
    .filter(Boolean)
    .join('\n');

  return `https://wa.me/${WHATSAPP_NUMBER_INTL}?text=${encodeURIComponent(message)}`;
}

function buildGameWhatsappConfirmUrl(ticket: GameAccessTicket): string {
  const message = [
    `Halo kak, pembayaran QRIS Tiket Akses Game Coffee Maker Simulator Myuho Cafe sudah selesai:`,
    ``,
    `Kode Akses: ${ticket.accessId}`,
    `Pemain: ${ticket.playerName}`,
    `Nominal QRIS: ${formatIdr(ticket.totalAmount)}`,
    `Status: SUDAH DIBAYAR (${ticket.paidAt || 'Terkonfirmasi'})`,
  ].join('\n');
  return `https://wa.me/${WHATSAPP_NUMBER_INTL}?text=${encodeURIComponent(message)}`;
}

function buildOrderEmailContent(
  order: StoredOrder,
  stage: 'created' | 'paid'
): {
  subject: string;
  text: string;
  html: string;
} {
  const methodLabel =
    order.deliveryMethod === 'delivery_malang'
      ? 'Antar Khusus Area Kota Malang'
      : `Ambil di Lokasi Myuho Cafe (${MYUHO_MAPS_URL})`;

  const itemsText = order.items
    .map(
      (item) =>
        `- ${item.name} x${item.quantity} = ${formatIdr(item.price * item.quantity)}`
    )
    .join('\n');

  const isPaid = stage === 'paid';
  const subject = isPaid
    ? `[Myuho Cafe - SUDAH DIBAYAR] ${order.orderId} — ${order.customerName} (${formatIdr(order.totalAmount)})`
    : `[Myuho Cafe - Pesanan Baru] ${order.orderId} — ${order.customerName} (${formatIdr(order.totalAmount)})`;

  const text = [
    isPaid
      ? `Pembeli telah mencentang konfirmasi pembayaran QRIS pesanan Myuho Cafe.`
      : `Pesanan baru masuk dari Myuho Cafe.`,
    ``,
    `Kode Order  : ${order.orderId}`,
    `Status Bayar: ${isPaid ? 'SUDAH DIBAYAR QRIS' : 'Menunggu Pembayaran QRIS'}`,
    `Waktu       : ${order.paidAt || order.createdAt}`,
    `Nama        : ${order.customerName}`,
    order.customerWhatsapp ? `Telepon/WA  : ${order.customerWhatsapp}` : '',
    order.customerEmail ? `Email       : ${order.customerEmail}` : '',
    `Metode      : ${methodLabel}`,
    order.deliveryAddress ? `Alamat      : ${order.deliveryAddress}` : '',
    order.notes ? `Catatan     : ${order.notes}` : '',
    ``,
    `Rincian Pesanan:`,
    itemsText,
    order.discountAmount > 0
      ? `Diskon Game 10% : -${formatIdr(order.discountAmount)}`
      : '',
    ``,
    `Total Tagihan QRIS: ${formatIdr(order.totalAmount)}`,
    ``,
    `Konfirmasi pembeli diarahkan ke WhatsApp 088230276494.`,
  ]
    .filter(Boolean)
    .join('\n');

  const itemsHtml = order.items
    .map(
      (item) => `
        <tr>
          <td style="padding:8px 0;border-bottom:1px solid #ece6dc;color:#1c1613;">${escapeHtml(item.name)} &times; ${item.quantity}</td>
          <td style="padding:8px 0;border-bottom:1px solid #ece6dc;text-align:right;font-family:monospace;color:#1c1613;">${formatIdr(item.price * item.quantity)}</td>
        </tr>`
    )
    .join('');

  const discountHtml =
    order.discountAmount > 0
      ? `<tr>
          <td style="padding:8px 0;border-bottom:1px solid #ece6dc;color:#3e6b48;font-weight:600;">Diskon Game Simulator (10%)</td>
          <td style="padding:8px 0;border-bottom:1px solid #ece6dc;text-align:right;font-family:monospace;color:#3e6b48;">-${formatIdr(order.discountAmount)}</td>
        </tr>`
      : '';

  const statusBadge = isPaid
    ? '<span style="display:inline-block;padding:4px 10px;border-radius:6px;background:#e4f2e7;color:#275230;font-weight:700;font-size:12px;">SUDAH DIBAYAR QRIS · SIAP DIPROSES</span>'
    : '<span style="display:inline-block;padding:4px 10px;border-radius:6px;background:#fdf3e3;color:#8a5113;font-weight:700;font-size:12px;">MENUNGGU PEMBAYARAN QRIS</span>';

  const html = `
    <div style="font-family:'Plus Jakarta Sans',Arial,sans-serif;background:#faf9f6;padding:24px;color:#1c1613;">
      <div style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #e2ddd3;border-radius:14px;padding:24px;">
        <p style="margin:0 0 8px;font-size:12px;font-weight:700;color:#3e6b48;letter-spacing:0.04em;">NOTIFIKASI PESANAN MYUHO CAFE</p>
        <div style="margin:0 0 12px;">${statusBadge}</div>
        <h2 style="margin:0 0 12px;font-size:20px;color:#1c1613;">Pesanan: ${escapeHtml(order.orderId)}</h2>
        <table style="width:100%;border-collapse:collapse;font-size:14px;margin-bottom:16px;">
          <tr><td style="padding:4px 0;color:#665b53;">Nama Pembeli</td><td style="padding:4px 0;font-weight:600;text-align:right;">${escapeHtml(order.customerName)}</td></tr>
          ${order.customerWhatsapp ? `<tr><td style="padding:4px 0;color:#665b53;">Telepon / WA</td><td style="padding:4px 0;font-weight:600;text-align:right;">${escapeHtml(order.customerWhatsapp)}</td></tr>` : ''}
          <tr><td style="padding:4px 0;color:#665b53;">Metode</td><td style="padding:4px 0;font-weight:600;text-align:right;">${escapeHtml(methodLabel)}</td></tr>
          ${order.deliveryAddress ? `<tr><td style="padding:4px 0;color:#665b53;">Alamat Malang</td><td style="padding:4px 0;font-weight:600;text-align:right;">${escapeHtml(order.deliveryAddress)}</td></tr>` : ''}
          ${order.notes ? `<tr><td style="padding:4px 0;color:#665b53;">Catatan</td><td style="padding:4px 0;text-align:right;">${escapeHtml(order.notes)}</td></tr>` : ''}
        </table>
        <table style="width:100%;border-collapse:collapse;font-size:14px;margin-bottom:16px;">
          ${itemsHtml}
          ${discountHtml}
          <tr>
            <td style="padding:12px 0 0;font-weight:700;font-size:15px;">Total Tagihan QRIS</td>
            <td style="padding:12px 0 0;font-weight:700;font-size:15px;text-align:right;color:#3e6b48;font-family:monospace;">${formatIdr(order.totalAmount)}</td>
          </tr>
        </table>
      </div>
    </div>
  `;

  return { subject, text, html };
}

async function dispatchEmailRaw(
  subject: string,
  text: string,
  html: string
): Promise<{ sent: boolean; provider: string }> {
  const resendKey = process.env.RESEND_API_KEY;
  if (resendKey && resendKey.trim()) {
    try {
      const resp = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendKey.trim()}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: process.env.RESEND_FROM_EMAIL || 'Myuho Cafe <onboarding@resend.dev>',
          to: [NOTIFY_EMAIL],
          subject,
          text,
          html,
        }),
      });
      if (resp.ok) {
        return { sent: true, provider: 'resend' };
      }
    } catch (err) {
      console.error('Resend dispatch failed:', err);
    }
  }

  const smtpUser = process.env.SMTP_USER;
  const smtpPass = process.env.SMTP_PASS;
  if (smtpUser && smtpPass) {
    try {
      const host = process.env.SMTP_HOST || 'smtp.gmail.com';
      const port = Number(process.env.SMTP_PORT) || 465;
      const transporter = nodemailer.createTransport({
        host,
        port,
        secure: port === 465,
        auth: {
          user: smtpUser,
          pass: smtpPass,
        },
      });
      await transporter.sendMail({
        from: `"Myuho Cafe Order" <${smtpUser}>`,
        to: NOTIFY_EMAIL,
        subject,
        text,
        html,
      });
      return { sent: true, provider: 'smtp' };
    } catch (err) {
      console.error('SMTP dispatch failed:', err);
    }
  }

  return { sent: false, provider: 'none' };
}

async function trySendNotificationEmail(order: StoredOrder, stage: 'created' | 'paid') {
  const { subject, text, html } = buildOrderEmailContent(order, stage);
  return dispatchEmailRaw(subject, text, html);
}

function getMidtransBaseUrl(): string {
  return process.env.MIDTRANS_IS_PRODUCTION === 'true'
    ? 'https://api.midtrans.com'
    : 'https://api.sandbox.midtrans.com';
}

function getMidtransAuthHeader(): string | null {
  const serverKey = process.env.MIDTRANS_SERVER_KEY?.trim();
  if (!serverKey) return null;
  return `Basic ${Buffer.from(`${serverKey}:`).toString('base64')}`;
}

async function createMidtransQrisCharge(
  orderId: string,
  totalAmount: number,
  customerName: string,
  customerWhatsapp?: string,
  customerEmail?: string
): Promise<{ qrString: string; qrImageUrl?: string } | null> {
  const authHeader = getMidtransAuthHeader();
  if (!authHeader) return null;

  const resp = await fetch(`${getMidtransBaseUrl()}/v2/charge`, {
    method: 'POST',
    headers: {
      Authorization: authHeader,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({
      payment_type: 'qris',
      transaction_details: {
        order_id: orderId,
        gross_amount: totalAmount,
      },
      customer_details: {
        first_name: customerName,
        ...(customerWhatsapp ? { phone: customerWhatsapp } : {}),
        ...(customerEmail ? { email: customerEmail } : {}),
      },
      qris: {
        acquirer: 'gopay',
      },
    }),
  });

  if (!resp.ok) {
    const errText = await resp.text();
    console.error('Midtrans QRIS charge error:', resp.status, errText);
    return null;
  }

  const data = (await resp.json()) as {
    qr_string?: string;
    actions?: Array<{ name?: string; url?: string }>;
  };

  const qrString = typeof data.qr_string === 'string' ? data.qr_string : '';
  const qrAction = Array.isArray(data.actions)
    ? data.actions.find((a) => a.name === 'generate-qr-code')
    : undefined;

  if (!qrString && !qrAction?.url) {
    return null;
  }

  return {
    qrString,
    qrImageUrl: qrAction?.url,
  };
}

async function checkMidtransOrderStatus(
  orderId: string
): Promise<{ paid: boolean; expired: boolean; transactionId?: string }> {
  const authHeader = getMidtransAuthHeader();
  if (!authHeader) return { paid: false, expired: false };

  const resp = await fetch(`${getMidtransBaseUrl()}/v2/${encodeURIComponent(orderId)}/status`, {
    method: 'GET',
    headers: {
      Authorization: authHeader,
      Accept: 'application/json',
    },
  });

  if (!resp.ok) {
    return { paid: false, expired: false };
  }

  const data = (await resp.json()) as {
    transaction_status?: string;
    fraud_status?: string;
    transaction_id?: string;
  };
  const status = data.transaction_status || '';
  const paid =
    status === 'settlement' ||
    (status === 'capture' && (!data.fraud_status || data.fraud_status === 'accept'));
  const expired = status === 'expire' || status === 'cancel' || status === 'deny';

  return {
    paid,
    expired,
    transactionId: data.transaction_id,
  };
}

function getAuthorizedOrder(req: Request, res: Response): StoredOrder | null {
  const orderId = String(req.params.orderId || '').trim();
  const token = String(req.header('x-order-token') || '').trim();
  const order = ordersById.get(orderId);
  if (!order) {
    res.status(404).json({ error: 'Pesanan tidak ditemukan.' });
    return null;
  }
  if (!token || !constantTimeMatch(token, order.paymentToken)) {
    res.status(403).json({ error: 'Token akses pesanan tidak valid.' });
    return null;
  }
  return order;
}

function getAuthorizedGameTicket(req: Request, res: Response): GameAccessTicket | null {
  const accessId = String(req.params.accessId || '').trim();
  const token = String(req.header('x-game-token') || '').trim();
  const ticket = gameTicketsById.get(accessId);
  if (!ticket) {
    res.status(404).json({ error: 'Tiket akses game tidak ditemukan.' });
    return null;
  }
  if (!token || !constantTimeMatch(token, ticket.accessToken)) {
    res.status(403).json({ error: 'Token akses game tidak valid.' });
    return null;
  }
  return ticket;
}

async function fetchLiveViralSpotifyTracks(): Promise<SpotifyTrackItem[]> {
  if (
    cachedViralTracks &&
    Date.now() - cachedViralTracks.fetchedAt < 60 * 60 * 1000 &&
    cachedViralTracks.tracks.length > 0
  ) {
    return cachedViralTracks.tracks;
  }

  try {
    const resp = await fetch('https://open.spotify.com/embed/playlist/37i9dQZEVXbObFQZ3JLcXt', {
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; MyuhoCafe/1.0)',
      },
    });
    if (!resp.ok) {
      return FALLBACK_VIRAL_SPOTIFY_TRACKS;
    }
    const html = await resp.text();
    const match = html.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
    if (!match) {
      return FALLBACK_VIRAL_SPOTIFY_TRACKS;
    }
    const json = JSON.parse(match[1]) as {
      props?: {
        pageProps?: {
          state?: {
            data?: {
              entity?: {
                trackList?: Array<{
                  title?: string;
                  subtitle?: string;
                  uri?: string;
                }>;
              };
            };
          };
        };
      };
    };

    const rawList = json?.props?.pageProps?.state?.data?.entity?.trackList || [];
    const tracks: SpotifyTrackItem[] = rawList
      .slice(0, 12)
      .map((item) => {
        const uri = typeof item.uri === 'string' ? item.uri : '';
        const idMatch = /^spotify:track:([A-Za-z0-9]+)$/.exec(uri);
        if (!idMatch) return null;
        return {
          trackId: idMatch[1],
          uri,
          title: String(item.title || 'Lagu Viral').trim(),
          artist: String(item.subtitle || 'Artis Viral').replace(/\u00a0/g, ' ').trim(),
        };
      })
      .filter((t): t is SpotifyTrackItem => t !== null);

    if (tracks.length > 0) {
      cachedViralTracks = { fetchedAt: Date.now(), tracks };
      return tracks;
    }
  } catch (err) {
    console.warn('Spotify viral fetch fallback used:', err);
  }

  return FALLBACK_VIRAL_SPOTIFY_TRACKS;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '5mb' }));

  app.use('/images', express.static(PUBLIC_IMAGES_DIR));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      gatewayMode: getMidtransAuthHeader() ? 'midtrans' : 'qris_dynamic',
    });
  });

  // Public Menu Catalog (read-only for customers)
  app.get('/api/menu', (_req: Request, res: Response) => {
    const publicItems = liveMenuItems.filter((item) => item.available !== false);
    const lowestPrice =
      publicItems.length > 0
        ? Math.min(...publicItems.map((item) => item.price))
        : 9000;
    res.json({
      ok: true,
      items: publicItems,
      lowestPrice,
    });
  });

  // Owner Auth Status & First-Run Bootstrap + Login
  app.get('/api/owner/status', (req: Request, res: Response) => {
    const token = extractBearerToken(req);
    res.json({
      ok: true,
      configured: isOwnerConfigured(),
      usesEnvPasscode: Boolean(getEnvOwnerPasscode()),
      authenticated: isValidOwnerToken(token),
    });
  });

  app.post('/api/owner/setup', (req: Request, res: Response) => {
    try {
      if (getEnvOwnerPasscode()) {
        res.status(409).json({
          error: 'Password Owner sudah dikonfigurasi di server. Gunakan halaman Login Owner.',
        });
        return;
      }
      if (readStoredOwnerCredentials()) {
        res.status(409).json({
          error: 'Akun Owner sudah terdaftar. Silakan login menggunakan password Owner Anda.',
        });
        return;
      }

      const body = req.body ?? {};
      const passcode = typeof body.passcode === 'string' ? body.passcode.trim() : '';
      if (passcode.length < 6 || passcode.length > 100) {
        res.status(400).json({
          error: 'Password Owner minimal 6 karakter dan maksimal 100 karakter.',
        });
        return;
      }

      ensureDataDir();
      const { salt, hash } = hashOwnerPasscode(passcode);
      const record: StoredOwnerCredentials = {
        salt,
        hash,
        updatedAt: new Date().toISOString(),
      };
      // Atomic exclusive create prevents concurrent first-run setup races
      fs.writeFileSync(OWNER_AUTH_PATH, JSON.stringify(record, null, 2), {
        encoding: 'utf8',
        flag: 'wx',
      });

      const session = createOwnerSessionToken();
      res.status(201).json({
        ok: true,
        token: session.token,
        expiresAt: session.expiresAt,
      });
    } catch (err) {
      const code = (err as NodeJS.ErrnoException)?.code;
      if (code === 'EEXIST') {
        res.status(409).json({
          error: 'Password Owner sudah dibuat oleh permintaan lain. Silakan login.',
        });
        return;
      }
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Gagal menyiapkan akun Owner.',
      });
    }
  });

  app.post('/api/owner/login', (req: Request, res: Response) => {
    const clientIp = req.ip || 'unknown';
    const failState = ownerLoginFailures.get(clientIp);
    const now = Date.now();
    if (failState && failState.lockUntil > now) {
      const waitSec = Math.ceil((failState.lockUntil - now) / 1000);
      res.status(429).json({
        error: `Terlalu banyak percobaan login gagal. Coba lagi dalam ${waitSec} detik.`,
      });
      return;
    }

    if (!isOwnerConfigured()) {
      res.status(409).json({
        error: 'Password Owner belum dibuat. Buat password Owner terlebih dahulu.',
      });
      return;
    }

    const body = req.body ?? {};
    const passcode = typeof body.passcode === 'string' ? body.passcode.trim() : '';
    if (!passcode || !verifyOwnerPasscode(passcode)) {
      const nextCount = (failState?.count || 0) + 1;
      ownerLoginFailures.set(clientIp, {
        count: nextCount,
        lockUntil: nextCount >= 5 ? now + 60 * 1000 : 0,
      });
      res.status(401).json({ error: 'Password Owner salah.' });
      return;
    }

    ownerLoginFailures.delete(clientIp);
    const session = createOwnerSessionToken();
    res.json({
      ok: true,
      token: session.token,
      expiresAt: session.expiresAt,
    });
  });

  app.post('/api/owner/logout', (req: Request, res: Response) => {
    const token = extractBearerToken(req);
    if (token) {
      ownerSessions.delete(token);
    }
    res.json({ ok: true });
  });

  // Protected Owner Menu Management Routes
  app.get('/api/owner/menu', requireOwnerAuth, (_req: Request, res: Response) => {
    res.json({
      ok: true,
      items: liveMenuItems,
    });
  });

  app.post('/api/owner/upload-photo', requireOwnerAuth, (req: Request, res: Response) => {
    try {
      const body = req.body ?? {};
      const dataUrl = typeof body.dataUrl === 'string' ? body.dataUrl.trim() : '';
      const rawName = typeof body.filename === 'string' ? body.filename : 'product';

      const match = /^data:image\/(png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=]+)$/i.exec(dataUrl);
      if (!match) {
        res.status(400).json({
          error: 'Format foto harus berupa gambar PNG, JPG, atau WEBP.',
        });
        return;
      }

      const declaredType = match[1].toLowerCase();
      const buffer = Buffer.from(match[2], 'base64');
      if (buffer.length < 32 || buffer.length > 3 * 1024 * 1024) {
        res.status(400).json({
          error: 'Ukuran foto tidak valid (maksimal 3 MB).',
        });
        return;
      }

      // Verify genuine raster magic bytes to prevent spoofed MIME uploads
      const isPng =
        buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47;
      const isJpeg = buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
      const isWebp =
        buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
        buffer.subarray(8, 12).toString('ascii') === 'WEBP';

      if (
        (declaredType === 'png' && !isPng) ||
        ((declaredType === 'jpg' || declaredType === 'jpeg') && !isJpeg) ||
        (declaredType === 'webp' && !isWebp)
      ) {
        res.status(400).json({
          error: 'Isi file gambar tidak sesuai dengan format PNG/JPG/WEBP yang valid.',
        });
        return;
      }

      const ext = isPng ? 'png' : isWebp ? 'webp' : 'jpg';
      const safeSlug =
        path
          .basename(rawName, path.extname(rawName))
          .toLowerCase()
          .replace(/[^a-z0-9-]+/g, '-')
          .replace(/^-+|-+$/g, '')
          .slice(0, 32) || 'menu';

      const fileName = `owner-${safeSlug}-${Date.now()}-${crypto.randomBytes(3).toString('hex')}.${ext}`;
      ensureDataDir();
      const targetPath = path.resolve(MENU_IMAGES_DIR, fileName);
      if (!targetPath.startsWith(MENU_IMAGES_DIR + path.sep)) {
        res.status(400).json({ error: 'Jalur penyimpanan foto tidak valid.' });
        return;
      }

      fs.writeFileSync(targetPath, buffer);
      res.status(201).json({
        ok: true,
        imageUrl: `/images/menu/${fileName}`,
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Gagal mengunggah foto produk.',
      });
    }
  });

  app.post('/api/owner/menu', requireOwnerAuth, (req: Request, res: Response) => {
    try {
      const body = req.body ?? {};
      const name = typeof body.name === 'string' ? body.name.trim().slice(0, 80) : '';
      const category: MenuCategory =
        body.category === 'Non-Coffee' ? 'Non-Coffee' : 'Coffee Based';
      const price = Math.round(Number(body.price));
      const note = typeof body.note === 'string' ? body.note.trim().slice(0, 220) : '';
      const badge: MenuBadge | undefined =
        body.badge === 'Favorit' || body.badge === 'Spesial' ? body.badge : undefined;
      const imageUrl = sanitizeImageUrl(body.imageUrl, '/images/menu/es-kopi-susu.jpg');
      const available = body.available !== false;

      if (!name || name.length < 2) {
        res.status(400).json({ error: 'Nama menu wajib diisi (minimal 2 karakter).' });
        return;
      }
      if (!Number.isFinite(price) || price < 500 || price > 1000000) {
        res.status(400).json({ error: 'Harga menu tidak valid (minimal Rp 500).' });
        return;
      }

      const baseSlug =
        name
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-+|-+$/g, '')
          .slice(0, 40) || 'menu-baru';

      let candidateId = baseSlug;
      const existingIds = new Set(liveMenuItems.map((m) => m.id));
      while (existingIds.has(candidateId)) {
        candidateId = `${baseSlug}-${crypto.randomBytes(2).toString('hex')}`;
      }

      const newItem: CanonicalMenuItem = {
        id: candidateId,
        name,
        category,
        price,
        note: note || `Racikan segar ${name} Myuho Cafe`,
        ...(badge ? { badge } : {}),
        imageUrl,
        available,
      };

      saveLiveMenuItems([...liveMenuItems, newItem]);
      res.status(201).json({
        ok: true,
        item: newItem,
        items: liveMenuItems,
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Gagal menambah menu baru.',
      });
    }
  });

  app.put('/api/owner/menu/:id', requireOwnerAuth, (req: Request, res: Response) => {
    try {
      const targetId = String(req.params.id || '').trim();
      const idx = liveMenuItems.findIndex((item) => item.id === targetId);
      if (idx === -1) {
        res.status(404).json({ error: 'Menu tidak ditemukan.' });
        return;
      }

      const current = liveMenuItems[idx];
      const body = req.body ?? {};
      const nextName =
        typeof body.name === 'string' && body.name.trim()
          ? body.name.trim().slice(0, 80)
          : current.name;
      const nextCategory: MenuCategory =
        body.category === 'Non-Coffee'
          ? 'Non-Coffee'
          : body.category === 'Coffee Based'
          ? 'Coffee Based'
          : current.category;
      const rawPrice = body.price !== undefined ? Math.round(Number(body.price)) : current.price;
      if (!Number.isFinite(rawPrice) || rawPrice < 500 || rawPrice > 1000000) {
        res.status(400).json({ error: 'Harga menu harus antara Rp 500 hingga Rp 1.000.000.' });
        return;
      }

      const nextNote =
        typeof body.note === 'string' ? body.note.trim().slice(0, 220) : current.note;
      let nextBadge: MenuBadge | undefined = current.badge;
      if (body.badge === 'Favorit' || body.badge === 'Spesial') {
        nextBadge = body.badge;
      } else if (body.badge === '' || body.badge === null) {
        nextBadge = undefined;
      }

      const nextImageUrl =
        body.imageUrl !== undefined
          ? sanitizeImageUrl(body.imageUrl, current.imageUrl)
          : current.imageUrl;
      const nextAvailable =
        typeof body.available === 'boolean' ? body.available : current.available;

      const updated: CanonicalMenuItem = {
        id: current.id,
        name: nextName,
        category: nextCategory,
        price: rawPrice,
        note: nextNote,
        ...(nextBadge ? { badge: nextBadge } : {}),
        imageUrl: nextImageUrl,
        available: nextAvailable,
      };

      const nextList = [...liveMenuItems];
      nextList[idx] = updated;
      saveLiveMenuItems(nextList);

      res.json({
        ok: true,
        item: updated,
        items: liveMenuItems,
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Gagal memperbarui menu.',
      });
    }
  });

  app.delete('/api/owner/menu/:id', requireOwnerAuth, (req: Request, res: Response) => {
    try {
      const targetId = String(req.params.id || '').trim();
      const idx = liveMenuItems.findIndex((item) => item.id === targetId);
      if (idx === -1) {
        res.status(404).json({ error: 'Menu tidak ditemukan.' });
        return;
      }
      if (liveMenuItems.length <= 1) {
        res.status(400).json({ error: 'Minimal harus tersisa 1 menu di katalog.' });
        return;
      }

      const nextList = liveMenuItems.filter((item) => item.id !== targetId);
      saveLiveMenuItems(nextList);
      res.json({
        ok: true,
        items: liveMenuItems,
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Gagal menghapus menu.',
      });
    }
  });

  // Live Viral Indonesia Spotify Tracks for the Coffee Simulator Jukebox
  app.get('/api/spotify/viral-tracks', async (_req: Request, res: Response) => {
    const tracks = await fetchLiveViralSpotifyTracks();
    res.json({
      ok: true,
      playlistName: 'Top & Viral Hits Indonesia',
      tracks,
    });
  });

  // Issue a 10% Reward Voucher when a player finishes making a menu item in Coffee Simulator
  app.post('/api/game-reward', (req: Request, res: Response) => {
    try {
      const body = req.body ?? {};
      const recipeId = typeof body.recipeId === 'string' ? body.recipeId.trim() : '';
      const score = Number.isFinite(Number(body.score)) ? Math.round(Number(body.score)) : 80;
      const accessId = typeof body.accessId === 'string' ? body.accessId.trim() : '';
      const accessToken = String(req.header('x-game-token') || body.accessToken || '').trim();

      const liveMap = getLiveMenuMap();
      const canonical = liveMap.get(recipeId);
      if (!canonical) {
        res.status(400).json({ error: 'Resep minuman tidak ditemukan.' });
        return;
      }

      if (accessId) {
        const ticket = gameTicketsById.get(accessId);
        if (ticket && (!accessToken || !constantTimeMatch(accessToken, ticket.accessToken))) {
          res.status(403).json({ error: 'Token tiket game tidak valid.' });
          return;
        }
      }

      const rewardToken = `G10-${crypto.randomBytes(12).toString('hex')}`;
      const record: GameRewardRecord = {
        rewardToken,
        recipeId,
        recipeName: canonical.name,
        score: Math.max(0, Math.min(100, score)),
        discountPercent: GAME_REWARD_DISCOUNT_PERCENT,
        used: false,
        createdAt: new Date().toISOString(),
      };

      gameRewardsByToken.set(rewardToken, record);
      recentRewardTokens.unshift(rewardToken);
      if (recentRewardTokens.length > 300) {
        const evicted = recentRewardTokens.pop();
        if (evicted) gameRewardsByToken.delete(evicted);
      }

      res.status(201).json({
        ok: true,
        rewardToken,
        discountPercent: GAME_REWARD_DISCOUNT_PERCENT,
        recipeId,
        recipeName: canonical.name,
        score: record.score,
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Gagal membuat voucher diskon game.',
      });
    }
  });

  // Create Order & Generate Dynamic QRIS (phone is NOT required; pickup needs name, delivery needs address)
  app.post('/api/orders', async (req: Request, res: Response) => {
    try {
      const body = req.body ?? {};
      const customerName = typeof body.customerName === 'string' ? body.customerName.trim() : '';
      const customerWhatsapp =
        typeof body.customerWhatsapp === 'string'
          ? body.customerWhatsapp.trim().slice(0, 25)
          : '';
      const customerEmail =
        typeof body.customerEmail === 'string' ? body.customerEmail.trim().slice(0, 120) : '';
      const deliveryMethod: DeliveryMethod =
        body.deliveryMethod === 'delivery_malang' ? 'delivery_malang' : 'pickup';
      const deliveryAddress =
        typeof body.deliveryAddress === 'string' ? body.deliveryAddress.trim() : '';
      const notes = typeof body.notes === 'string' ? body.notes.trim().slice(0, 200) : '';
      const rawItems = Array.isArray(body.items) ? body.items : [];
      const gameRewardToken =
        typeof body.gameRewardToken === 'string' ? body.gameRewardToken.trim() : '';

      if (!customerName || customerName.length > 100) {
        res.status(400).json({
          error: 'Identitas pembeli (Nama Pemesan) wajib diisi dengan benar.',
        });
        return;
      }

      if (deliveryMethod === 'delivery_malang' && !deliveryAddress) {
        res.status(400).json({
          error: 'Pesanan diantar wajib menyertakan alamat lengkap di Kota Malang.',
        });
        return;
      }

      const liveMap = getLiveMenuMap();
      const items: OrderItem[] = [];
      for (const raw of rawItems) {
        if (typeof raw !== 'object' || raw === null) continue;
        const candidateId = String((raw as { id?: unknown }).id || '').trim();
        const canonical = liveMap.get(candidateId);
        const qtyRaw = Number((raw as { quantity?: unknown }).quantity);
        const quantity = Math.round(qtyRaw);
        if (
          !canonical ||
          canonical.available === false ||
          !Number.isFinite(quantity) ||
          quantity <= 0 ||
          quantity > 100
        ) {
          continue;
        }
        items.push({
          id: candidateId,
          name: canonical.name,
          price: canonical.price,
          quantity,
        });
      }

      if (items.length === 0) {
        res.status(400).json({ error: 'Pilih minimal 1 minuman terlebih dahulu.' });
        return;
      }

      const subtotalAmount = items.reduce((sum, it) => sum + it.price * it.quantity, 0);

      let discountAmount = 0;
      let gameDiscountApplied = false;
      if (gameRewardToken) {
        const reward = gameRewardsByToken.get(gameRewardToken);
        if (reward && !reward.used) {
          discountAmount = Math.round((subtotalAmount * reward.discountPercent) / 100);
          reward.used = true;
          gameDiscountApplied = true;
        }
      }

      const totalAmount = Math.max(500, subtotalAmount - discountAmount);
      const randomHex = crypto.randomBytes(2).toString('hex').toUpperCase();
      const orderId = `MYUHO-${Date.now().toString().slice(-5)}${randomHex}`;
      const paymentToken = crypto.randomBytes(24).toString('hex');
      const createdAt = new Date().toLocaleString('id-ID', {
        timeZone: 'Asia/Jakarta',
        dateStyle: 'medium',
        timeStyle: 'short',
      });

      let gatewayMode: GatewayMode = 'qris_dynamic';
      let qrisPayload = generateDynamicQrisPayload(MYUHO_STATIC_QRIS_BASE, totalAmount);

      const midtransCharge = await createMidtransQrisCharge(
        orderId,
        totalAmount,
        customerName,
        customerWhatsapp || undefined,
        customerEmail || undefined
      );
      if (midtransCharge?.qrString) {
        gatewayMode = 'midtrans';
        qrisPayload = midtransCharge.qrString;
      }

      const qrisImageDataUrl = await QRCode.toDataURL(qrisPayload, {
        width: 640,
        margin: 2,
        errorCorrectionLevel: 'M',
        color: {
          dark: '#1C1613',
          light: '#FFFFFF',
        },
      });

      const order: StoredOrder = {
        orderId,
        paymentToken,
        createdAt,
        customerName,
        ...(customerWhatsapp ? { customerWhatsapp } : {}),
        ...(customerEmail ? { customerEmail } : {}),
        deliveryMethod,
        ...(deliveryAddress ? { deliveryAddress } : {}),
        ...(notes ? { notes } : {}),
        items,
        subtotalAmount,
        discountAmount,
        gameDiscountApplied,
        totalAmount,
        gatewayMode,
        paymentStatus: 'pending',
        qrisPayload,
        qrisImageDataUrl,
        emailDispatched: false,
      };

      const mailResult = await trySendNotificationEmail(order, 'created');
      order.emailDispatched = mailResult.sent;

      ordersById.set(order.orderId, order);
      recentOrderIds.unshift(order.orderId);
      if (recentOrderIds.length > 100) {
        const evicted = recentOrderIds.pop();
        if (evicted) ordersById.delete(evicted);
      }

      const { subject, text } = buildOrderEmailContent(order, 'created');

      res.status(201).json({
        ok: true,
        orderId: order.orderId,
        paymentToken: order.paymentToken,
        subtotalAmount: order.subtotalAmount,
        discountAmount: order.discountAmount,
        gameDiscountApplied: order.gameDiscountApplied,
        totalAmount: order.totalAmount,
        gatewayMode: order.gatewayMode,
        paymentStatus: order.paymentStatus,
        qrisPayload: order.qrisPayload,
        qrisImageDataUrl: order.qrisImageDataUrl,
        notifyEmail: NOTIFY_EMAIL,
        emailSent: mailResult.sent,
        mailtoUrl: `mailto:${NOTIFY_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(text)}`,
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Gagal memproses pesanan.',
      });
    }
  });

  app.get('/api/orders/:orderId/payment-status', async (req: Request, res: Response) => {
    try {
      const order = getAuthorizedOrder(req, res);
      if (!order) return;

      if (order.paymentStatus !== 'paid' && order.gatewayMode === 'midtrans') {
        const statusResult = await checkMidtransOrderStatus(order.orderId);
        if (statusResult.paid) {
          order.paymentStatus = 'paid';
          order.paidAt = new Date().toLocaleString('id-ID', {
            timeZone: 'Asia/Jakarta',
            dateStyle: 'medium',
            timeStyle: 'short',
          });
          if (statusResult.transactionId) {
            order.paymentReference = statusResult.transactionId;
          }
          const mailResult = await trySendNotificationEmail(order, 'paid');
          order.emailDispatched = order.emailDispatched || mailResult.sent;
        } else if (statusResult.expired) {
          order.paymentStatus = 'expired';
        }
      }

      res.json({
        ok: true,
        orderId: order.orderId,
        paymentStatus: order.paymentStatus,
        paid: order.paymentStatus === 'paid',
        paidAt: order.paidAt || null,
        paymentReference: order.paymentReference || null,
        waConfirmUrl: order.paymentStatus === 'paid' ? buildWhatsappConfirmUrl(order) : null,
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Gagal memeriksa status pembayaran.',
      });
    }
  });

  // Checkbox-gated QRIS confirmation (no proof upload required) -> returns WhatsApp link
  app.post('/api/orders/:orderId/verify-payment', async (req: Request, res: Response) => {
    try {
      const order = getAuthorizedOrder(req, res);
      if (!order) return;

      if (order.paymentStatus === 'paid') {
        res.json({
          ok: true,
          paid: true,
          paymentStatus: 'paid',
          paidAt: order.paidAt,
          waConfirmUrl: buildWhatsappConfirmUrl(order),
          emailSent: order.emailDispatched,
        });
        return;
      }

      const body = req.body ?? {};
      if (body.confirmedPaid !== true) {
        res.status(400).json({
          error: 'Centang konfirmasi sudah membayar QRIS terlebih dahulu.',
        });
        return;
      }

      if (order.gatewayMode === 'midtrans') {
        const statusResult = await checkMidtransOrderStatus(order.orderId);
        if (!statusResult.paid) {
          res.status(402).json({
            error:
              'Pembayaran QRIS di gateway belum tercatat selesai. Pastikan transaksi QRIS sudah sukses lalu coba lagi.',
          });
          return;
        }
        if (statusResult.transactionId) {
          order.paymentReference = statusResult.transactionId;
        }
      } else {
        order.paymentReference = `QRIS-CONFIRMED-${order.orderId}`;
      }

      order.paymentStatus = 'paid';
      order.paidAt = new Date().toLocaleString('id-ID', {
        timeZone: 'Asia/Jakarta',
        dateStyle: 'medium',
        timeStyle: 'short',
      });

      const mailResult = await trySendNotificationEmail(order, 'paid');
      order.emailDispatched = order.emailDispatched || mailResult.sent;
      const { subject, text } = buildOrderEmailContent(order, 'paid');

      res.json({
        ok: true,
        paid: true,
        paymentStatus: 'paid',
        paidAt: order.paidAt,
        emailSent: mailResult.sent,
        mailtoUrl: `mailto:${NOTIFY_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(text)}`,
        waConfirmUrl: buildWhatsappConfirmUrl(order),
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Gagal memproses konfirmasi pembayaran QRIS.',
      });
    }
  });

  // Coffee Maker Simulator Paid Access (Rp 5.000 via Dynamic QRIS)
  app.post('/api/game-access', async (req: Request, res: Response) => {
    try {
      const body = req.body ?? {};
      const playerName =
        typeof body.playerName === 'string' ? body.playerName.trim().slice(0, 100) : '';

      if (!playerName || playerName.length < 2) {
        res.status(400).json({
          error: 'Masukkan nama Anda sebelum membuat QRIS akses game Rp 5.000.',
        });
        return;
      }

      const randomHex = crypto.randomBytes(2).toString('hex').toUpperCase();
      const accessId = `MYUHO-GAME-${Date.now().toString().slice(-5)}${randomHex}`;
      const accessToken = crypto.randomBytes(24).toString('hex');
      const createdAt = new Date().toLocaleString('id-ID', {
        timeZone: 'Asia/Jakarta',
        dateStyle: 'medium',
        timeStyle: 'short',
      });

      let gatewayMode: GatewayMode = 'qris_dynamic';
      let qrisPayload = generateDynamicQrisPayload(MYUHO_STATIC_QRIS_BASE, GAME_ACCESS_PRICE);

      const midtransCharge = await createMidtransQrisCharge(
        accessId,
        GAME_ACCESS_PRICE,
        playerName
      );
      if (midtransCharge?.qrString) {
        gatewayMode = 'midtrans';
        qrisPayload = midtransCharge.qrString;
      }

      const qrisImageDataUrl = await QRCode.toDataURL(qrisPayload, {
        width: 540,
        margin: 2,
        errorCorrectionLevel: 'M',
        color: {
          dark: '#1C1613',
          light: '#FFFFFF',
        },
      });

      const ticket: GameAccessTicket = {
        accessId,
        accessToken,
        playerName,
        createdAt,
        totalAmount: GAME_ACCESS_PRICE,
        gatewayMode,
        paymentStatus: 'pending',
        qrisPayload,
        qrisImageDataUrl,
      };

      gameTicketsById.set(accessId, ticket);
      recentGameTicketIds.unshift(accessId);
      if (recentGameTicketIds.length > 200) {
        const evicted = recentGameTicketIds.pop();
        if (evicted) gameTicketsById.delete(evicted);
      }

      res.status(201).json({
        ok: true,
        accessId,
        accessToken,
        playerName,
        totalAmount: GAME_ACCESS_PRICE,
        gatewayMode,
        paymentStatus: ticket.paymentStatus,
        qrisPayload,
        qrisImageDataUrl,
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Gagal membuat QRIS akses simulator.',
      });
    }
  });

  app.get('/api/game-access/:accessId/status', async (req: Request, res: Response) => {
    try {
      const ticket = getAuthorizedGameTicket(req, res);
      if (!ticket) return;

      res.json({
        ok: true,
        accessId: ticket.accessId,
        unlocked: ticket.paymentStatus === 'paid',
        paymentStatus: ticket.paymentStatus,
        paidAt: ticket.paidAt || null,
        waConfirmUrl: ticket.paymentStatus === 'paid' ? buildGameWhatsappConfirmUrl(ticket) : null,
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Gagal memeriksa akses game.',
      });
    }
  });

  app.post('/api/game-access/:accessId/verify', async (req: Request, res: Response) => {
    try {
      const ticket = getAuthorizedGameTicket(req, res);
      if (!ticket) return;

      if (ticket.paymentStatus !== 'paid') {
        const body = req.body ?? {};
        if (body.confirmedPaid !== true) {
          res.status(400).json({
            error: 'Centang konfirmasi pembayaran QRIS Rp 5.000 terlebih dahulu.',
          });
          return;
        }

        if (ticket.gatewayMode === 'midtrans') {
          const statusResult = await checkMidtransOrderStatus(ticket.accessId);
          if (!statusResult.paid) {
            res.status(402).json({
              error: 'Pembayaran QRIS Rp 5.000 belum tercatat selesai di gateway.',
            });
            return;
          }
          ticket.paymentReference = statusResult.transactionId;
        }

        ticket.paymentStatus = 'paid';
        ticket.paidAt = new Date().toLocaleString('id-ID', {
          timeZone: 'Asia/Jakarta',
          dateStyle: 'medium',
          timeStyle: 'short',
        });

        await dispatchEmailRaw(
          `[Myuho Cafe - Akses Simulator Lunas] ${ticket.accessId} — ${ticket.playerName}`,
          `Pembayaran Rp 5.000 akses Coffee Maker Simulator atas nama ${ticket.playerName} telah dibayar.`,
          `<p>Pembayaran QRIS <strong>Rp 5.000</strong> akses Game Coffee Maker Simulator oleh <strong>${escapeHtml(ticket.playerName)}</strong> (${escapeHtml(ticket.accessId)}) telah dikonfirmasi.</p>`
        );
      }

      res.json({
        ok: true,
        unlocked: true,
        paymentStatus: 'paid',
        paidAt: ticket.paidAt,
        waConfirmUrl: buildGameWhatsappConfirmUrl(ticket),
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Gagal membuka akses simulator.',
      });
    }
  });

  // Payment Gateway Webhooks
  app.post('/api/midtrans/webhook', async (req: Request, res: Response) => {
    try {
      const serverKey = process.env.MIDTRANS_SERVER_KEY?.trim();
      if (!serverKey) {
        res.status(404).json({ error: 'Payment webhook tidak aktif.' });
        return;
      }

      const body = req.body ?? {};
      const orderId = String(body.order_id || '');
      const statusCode = String(body.status_code || '');
      const grossAmount = String(body.gross_amount || '');
      const signatureKey = String(body.signature_key || '');

      const expectedSig = crypto
        .createHash('sha512')
        .update(`${orderId}${statusCode}${grossAmount}${serverKey}`)
        .digest('hex');

      if (!signatureKey || !constantTimeMatch(signatureKey, expectedSig)) {
        res.status(403).json({ error: 'Invalid signature' });
        return;
      }

      const txStatus = String(body.transaction_status || '');
      const fraudStatus = String(body.fraud_status || '');
      const isSettled =
        txStatus === 'settlement' ||
        (txStatus === 'capture' && (!fraudStatus || fraudStatus === 'accept'));

      if (isSettled) {
        const order = ordersById.get(orderId);
        if (order) {
          order.paymentStatus = 'paid';
          order.paidAt = new Date().toLocaleString('id-ID', {
            timeZone: 'Asia/Jakarta',
            dateStyle: 'medium',
            timeStyle: 'short',
          });
          if (typeof body.transaction_id === 'string') {
            order.paymentReference = body.transaction_id;
          }
          await trySendNotificationEmail(order, 'paid');
        }

        const ticket = gameTicketsById.get(orderId);
        if (ticket) {
          ticket.paymentStatus = 'paid';
          ticket.paidAt = new Date().toLocaleString('id-ID', {
            timeZone: 'Asia/Jakarta',
            dateStyle: 'medium',
            timeStyle: 'short',
          });
          if (typeof body.transaction_id === 'string') {
            ticket.paymentReference = body.transaction_id;
          }
        }
      }

      res.json({ ok: true });
    } catch {
      res.status(500).json({ error: 'Webhook error' });
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Myuho Cafe PWA & QRIS Gateway Server running at http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
