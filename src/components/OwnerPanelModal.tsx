import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  AlertCircle,
  Check,
  ImagePlus,
  KeyRound,
  Lock,
  LogOut,
  Pencil,
  Plus,
  Save,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import {
  type MenuBadge,
  type MenuItem,
  formatRupiah,
} from '../data/myuhoData';

interface OwnerPanelModalProps {
  isOpen: boolean;
  ownerToken: string | null;
  menuItems: MenuItem[];
  onClose: () => void;
  onAuthenticated: (token: string) => void;
  onLoggedOut: () => void;
  onMenuUpdated: (items: MenuItem[]) => void;
}

interface EditDraft {
  name: string;
  category: 'Coffee Based' | 'Non-Coffee';
  price: string;
  note: string;
  badge: '' | MenuBadge;
  imageUrl: string;
  available: boolean;
}

export function OwnerPanelModal({
  isOpen,
  ownerToken,
  menuItems,
  onClose,
  onAuthenticated,
  onLoggedOut,
  onMenuUpdated,
}: OwnerPanelModalProps) {
  const [statusLoading, setStatusLoading] = useState(false);
  const [ownerConfigured, setOwnerConfigured] = useState(true);
  const [passcodeInput, setPasscodeInput] = useState('');
  const [confirmPasscodeInput, setConfirmPasscodeInput] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authSubmitting, setAuthSubmitting] = useState(false);

  const [ownerItems, setOwnerItems] = useState<MenuItem[]>(menuItems);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<EditDraft | null>(null);
  const [isSavingItem, setIsSavingItem] = useState(false);
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const [showAddForm, setShowAddForm] = useState(false);
  const [newDraft, setNewDraft] = useState<EditDraft>({
    name: '',
    category: 'Coffee Based',
    price: '12000',
    note: '',
    badge: '',
    imageUrl: '/images/menu/es-kopi-susu.jpg',
    available: true,
  });

  const [panelFeedback, setPanelFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setAuthError(null);
    setPanelFeedback(null);
    setStatusLoading(true);

    const headers: Record<string, string> = {};
    if (ownerToken) {
      headers.Authorization = `Bearer ${ownerToken}`;
    }

    fetch('/api/owner/status', { headers })
      .then((res) => res.json())
      .then((data) => {
        setOwnerConfigured(Boolean(data?.configured));
        if (ownerToken && !data?.authenticated) {
          onLoggedOut();
        }
      })
      .catch(() => {
        setOwnerConfigured(true);
      })
      .finally(() => {
        setStatusLoading(false);
      });
  }, [isOpen, ownerToken, onLoggedOut]);

  useEffect(() => {
    if (!isOpen || !ownerToken) {
      setOwnerItems(menuItems);
      return;
    }

    fetch('/api/owner/menu', {
      headers: { Authorization: `Bearer ${ownerToken}` },
    })
      .then((res) => {
        if (res.status === 401) {
          onLoggedOut();
          return null;
        }
        return res.json();
      })
      .then((data) => {
        if (data?.items && Array.isArray(data.items)) {
          setOwnerItems(data.items);
        }
      })
      .catch(() => {
        setOwnerItems(menuItems);
      });
  }, [isOpen, ownerToken, menuItems, onLoggedOut]);

  if (!isOpen) return null;

  const handleFirstRunSetup = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    if (passcodeInput.trim().length < 6) {
      setAuthError('Password Owner minimal 6 karakter.');
      return;
    }
    if (passcodeInput !== confirmPasscodeInput) {
      setAuthError('Konfirmasi password tidak cocok.');
      return;
    }

    setAuthSubmitting(true);
    try {
      const resp = await fetch('/api/owner/setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode: passcodeInput.trim() }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data?.error || 'Gagal menyimpan password Owner.');
      }
      setPasscodeInput('');
      setConfirmPasscodeInput('');
      onAuthenticated(data.token);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Gagal membuat akun Owner.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    if (!passcodeInput.trim()) {
      setAuthError('Masukkan password Owner terlebih dahulu.');
      return;
    }

    setAuthSubmitting(true);
    try {
      const resp = await fetch('/api/owner/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode: passcodeInput.trim() }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data?.error || 'Password Owner salah.');
      }
      setPasscodeInput('');
      onAuthenticated(data.token);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Login Owner gagal.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleLogout = async () => {
    if (ownerToken) {
      await fetch('/api/owner/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${ownerToken}` },
      }).catch(() => {});
    }
    setEditingId(null);
    setEditDraft(null);
    setShowAddForm(false);
    onLoggedOut();
  };

  const startEditItem = (item: MenuItem) => {
    setShowAddForm(false);
    setConfirmDeleteId(null);
    setPanelFeedback(null);
    setEditingId(item.id);
    setEditDraft({
      name: item.name,
      category: item.category,
      price: String(item.price),
      note: item.note,
      badge: item.badge || '',
      imageUrl: item.imageUrl || '/images/menu/es-kopi-susu.jpg',
      available: item.available !== false,
    });
  };

  const uploadPhotoFile = async (
    file: File,
    onSuccessUrl: (imageUrl: string) => void
  ) => {
    if (!ownerToken) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setPanelFeedback({
        type: 'error',
        message: 'Pilih file foto format PNG, JPG, atau WEBP.',
      });
      return;
    }
    if (file.size > 3 * 1024 * 1024) {
      setPanelFeedback({
        type: 'error',
        message: 'Ukuran file foto maksimal 3 MB.',
      });
      return;
    }

    setIsUploadingPhoto(true);
    setPanelFeedback(null);

    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
        reader.readAsDataURL(file);
      });

      const resp = await fetch('/api/owner/upload-photo', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${ownerToken}`,
        },
        body: JSON.stringify({
          filename: file.name,
          dataUrl,
        }),
      });
      const data = await resp.json();
      if (resp.status === 401) {
        onLoggedOut();
        return;
      }
      if (!resp.ok) {
        throw new Error(data?.error || 'Gagal mengunggah foto.');
      }
      onSuccessUrl(String(data.imageUrl));
      setPanelFeedback({
        type: 'success',
        message: 'Foto produk berhasil diunggah. Klik Simpan Perubahan untuk menerapkan.',
      });
    } catch (err) {
      setPanelFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'Gagal mengunggah foto produk.',
      });
    } finally {
      setIsUploadingPhoto(false);
    }
  };

  const handleSaveEdit = async (e: FormEvent) => {
    e.preventDefault();
    if (!ownerToken || !editingId || !editDraft) return;
    setPanelFeedback(null);
    const numericPrice = Math.round(Number(editDraft.price));
    if (!editDraft.name.trim() || !Number.isFinite(numericPrice) || numericPrice < 500) {
      setPanelFeedback({
        type: 'error',
        message: 'Nama menu dan harga (minimal Rp 500) harus valid.',
      });
      return;
    }

    setIsSavingItem(true);
    try {
      const resp = await fetch(`/api/owner/menu/${encodeURIComponent(editingId)}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${ownerToken}`,
        },
        body: JSON.stringify({
          name: editDraft.name.trim(),
          category: editDraft.category,
          price: numericPrice,
          note: editDraft.note.trim(),
          badge: editDraft.badge,
          imageUrl: editDraft.imageUrl.trim(),
          available: editDraft.available,
        }),
      });
      const data = await resp.json();
      if (resp.status === 401) {
        onLoggedOut();
        return;
      }
      if (!resp.ok) {
        throw new Error(data?.error || 'Gagal menyimpan perubahan menu.');
      }

      const nextList: MenuItem[] = data.items || [];
      setOwnerItems(nextList);
      onMenuUpdated(nextList);
      setEditingId(null);
      setEditDraft(null);
      setPanelFeedback({
        type: 'success',
        message: 'Perubahan produk, harga, dan foto langsung aktif di katalog.',
      });
    } catch (err) {
      setPanelFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'Gagal menyimpan menu.',
      });
    } finally {
      setIsSavingItem(false);
    }
  };

  const handleCreateMenu = async (e: FormEvent) => {
    e.preventDefault();
    if (!ownerToken) return;
    setPanelFeedback(null);
    const numericPrice = Math.round(Number(newDraft.price));
    if (!newDraft.name.trim() || !Number.isFinite(numericPrice) || numericPrice < 500) {
      setPanelFeedback({
        type: 'error',
        message: 'Nama menu baru dan harga (minimal Rp 500) wajib valid.',
      });
      return;
    }

    setIsSavingItem(true);
    try {
      const resp = await fetch('/api/owner/menu', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${ownerToken}`,
        },
        body: JSON.stringify({
          name: newDraft.name.trim(),
          category: newDraft.category,
          price: numericPrice,
          note: newDraft.note.trim(),
          badge: newDraft.badge,
          imageUrl: newDraft.imageUrl.trim(),
          available: newDraft.available,
        }),
      });
      const data = await resp.json();
      if (resp.status === 401) {
        onLoggedOut();
        return;
      }
      if (!resp.ok) {
        throw new Error(data?.error || 'Gagal menambahkan menu.');
      }

      const nextList: MenuItem[] = data.items || [];
      setOwnerItems(nextList);
      onMenuUpdated(nextList);
      setShowAddForm(false);
      setNewDraft({
        name: '',
        category: 'Coffee Based',
        price: '12000',
        note: '',
        badge: '',
        imageUrl: '/images/menu/es-kopi-susu.jpg',
        available: true,
      });
      setPanelFeedback({
        type: 'success',
        message: 'Menu baru berhasil ditambahkan ke katalog.',
      });
    } catch (err) {
      setPanelFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'Gagal menambah menu baru.',
      });
    } finally {
      setIsSavingItem(false);
    }
  };

  const handleDeleteMenu = async (id: string) => {
    if (!ownerToken) return;
    setPanelFeedback(null);
    try {
      const resp = await fetch(`/api/owner/menu/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${ownerToken}` },
      });
      const data = await resp.json();
      if (resp.status === 401) {
        onLoggedOut();
        return;
      }
      if (!resp.ok) {
        throw new Error(data?.error || 'Gagal menghapus menu.');
      }

      const nextList: MenuItem[] = data.items || [];
      setOwnerItems(nextList);
      onMenuUpdated(nextList);
      setConfirmDeleteId(null);
      if (editingId === id) {
        setEditingId(null);
        setEditDraft(null);
      }
      setPanelFeedback({
        type: 'success',
        message: 'Menu berhasil dihapus dari daftar.',
      });
    } catch (err) {
      setPanelFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'Gagal menghapus menu.',
      });
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-[2px]">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Panel Owner Myuho Cafe"
        className="w-full max-w-4xl max-h-[90vh] bg-[#FAF9F6] rounded-2xl border border-[#DFD9CE] shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="px-6 py-4 bg-[#1C1613] text-white flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <ShieldCheck className="w-5 h-5 text-[#E59A4B] shrink-0" />
            <div className="min-w-0">
              <h2 className="font-display text-lg font-bold truncate">
                {ownerToken
                  ? 'Kelola Menu, Foto & Harga (Owner)'
                  : ownerConfigured
                  ? 'Login Akses Owner Myuho Cafe'
                  : 'Pengaturan Password Owner Pertama Kali'}
              </h2>
              <p className="text-[11px] text-white/70 truncate">
                Khusus pemilik toko. Pengunjung umum hanya dapat melihat & memesan menu.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {ownerToken && (
              <button
                type="button"
                onClick={() => void handleLogout()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold text-white transition-colors cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Keluar</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup panel owner"
              className="w-8 h-8 rounded-lg hover:bg-white/10 text-white/80 flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6">
          {statusLoading ? (
            <div className="py-12 text-center text-sm text-[#5C5048]">
              Memeriksa status otentikasi Owner...
            </div>
          ) : !ownerToken ? (
            <div className="max-w-md mx-auto bg-white rounded-2xl border border-[#E2DDD3] p-6 space-y-5">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#EFF5F0] border border-[#BBDAC1] flex items-center justify-center shrink-0">
                  {ownerConfigured ? (
                    <Lock className="w-5 h-5 text-[#3E6B48]" />
                  ) : (
                    <KeyRound className="w-5 h-5 text-[#B86B25]" />
                  )}
                </div>
                <div>
                  <h3 className="font-display text-base font-bold text-[#1C1613]">
                    {ownerConfigured
                      ? 'Masukkan Password Owner'
                      : 'Buat Password Owner Anda'}
                  </h3>
                  <p className="text-xs text-[#5C5048] mt-1 leading-relaxed">
                    {ownerConfigured
                      ? 'Login diperlukan untuk mengubah foto tampilan minuman, harga, atau menambah/menghapus menu.'
                      : 'Belum ada password Owner yang tersimpan. Buat password minimal 6 karakter sekarang agar hanya Anda yang dapat mengedit menu.'}
                  </p>
                </div>
              </div>

              {!ownerConfigured ? (
                <form onSubmit={(e) => void handleFirstRunSetup(e)} className="space-y-3.5">
                  <label className="flex flex-col gap-1 text-xs font-medium text-[#4D413A]">
                    <span>Password Baru Owner (min. 6 karakter)</span>
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={passcodeInput}
                      onChange={(e) => setPasscodeInput(e.target.value)}
                      placeholder="Buat password rahasia Owner"
                      className="px-3 py-2.5 rounded-lg border border-[#D8D1C5] bg-[#FAF9F6] text-sm text-[#1C1613] focus:outline-none focus:border-[#3E6B48]"
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-xs font-medium text-[#4D413A]">
                    <span>Ulangi Password Owner</span>
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={confirmPasscodeInput}
                      onChange={(e) => setConfirmPasscodeInput(e.target.value)}
                      placeholder="Ketik ulang password"
                      className="px-3 py-2.5 rounded-lg border border-[#D8D1C5] bg-[#FAF9F6] text-sm text-[#1C1613] focus:outline-none focus:border-[#3E6B48]"
                    />
                  </label>

                  {authError && (
                    <div className="flex items-start gap-2 p-2.5 rounded-lg bg-[#FDF2F0] border border-[#F2CCC5] text-xs text-[#8E2E21]">
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{authError}</span>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={authSubmitting}
                    className="w-full py-3 rounded-lg bg-[#3E6B48] hover:bg-[#335A3C] disabled:opacity-50 text-white text-sm font-semibold transition-colors cursor-pointer"
                  >
                    {authSubmitting ? 'Menyimpan...' : 'Simpan Password & Masuk Panel Owner'}
                  </button>
                </form>
              ) : (
                <form onSubmit={(e) => void handleLogin(e)} className="space-y-3.5">
                  <label className="flex flex-col gap-1 text-xs font-medium text-[#4D413A]">
                    <span>Password Owner</span>
                    <input
                      type="password"
                      required
                      value={passcodeInput}
                      onChange={(e) => setPasscodeInput(e.target.value)}
                      placeholder="Masukkan password Owner"
                      className="px-3 py-2.5 rounded-lg border border-[#D8D1C5] bg-[#FAF9F6] text-sm text-[#1C1613] focus:outline-none focus:border-[#3E6B48]"
                    />
                  </label>

                  {authError && (
                    <div className="flex items-start gap-2 p-2.5 rounded-lg bg-[#FDF2F0] border border-[#F2CCC5] text-xs text-[#8E2E21]">
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{authError}</span>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={authSubmitting}
                    className="w-full py-3 rounded-lg bg-[#3E6B48] hover:bg-[#335A3C] disabled:opacity-50 text-white text-sm font-semibold transition-colors cursor-pointer"
                  >
                    {authSubmitting ? 'Memverifikasi...' : 'Masuk Sebagai Owner'}
                  </button>
                </form>
              )}
            </div>
          ) : (
            <div className="space-y-5">
              {/* Top Action Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#E6E0D6]">
                <p className="text-xs sm:text-sm text-[#5C5048]">
                  Total <strong className="text-[#1C1613]">{ownerItems.length} menu</strong> terdaftar. Klik <strong>Edit Produk</strong> untuk mengganti foto, harga, nama, atau detail menu.
                </p>

                <button
                  type="button"
                  onClick={() => {
                    setEditingId(null);
                    setEditDraft(null);
                    setShowAddForm((prev) => !prev);
                    setPanelFeedback(null);
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#3E6B48] hover:bg-[#335A3C] text-white text-xs font-semibold transition-colors cursor-pointer shrink-0"
                >
                  <Plus className="w-4 h-4" />
                  <span>{showAddForm ? 'Tutup Form Tambah' : 'Tambah Menu Baru'}</span>
                </button>
              </div>

              {panelFeedback && (
                <div
                  className={`flex items-start gap-2 p-3 rounded-xl border text-xs ${
                    panelFeedback.type === 'success'
                      ? 'bg-[#E4F2E7] border-[#BBDAC1] text-[#1F4A28]'
                      : 'bg-[#FDF2F0] border-[#F2CCC5] text-[#8E2E21]'
                  }`}
                >
                  {panelFeedback.type === 'success' ? (
                    <Check className="w-4 h-4 shrink-0 mt-0.5" />
                  ) : (
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  )}
                  <span>{panelFeedback.message}</span>
                </div>
              )}

              {/* Add New Menu Form */}
              {showAddForm && (
                <form
                  onSubmit={(e) => void handleCreateMenu(e)}
                  className="bg-white rounded-2xl border-2 border-[#3E6B48]/40 p-5 space-y-4"
                >
                  <h3 className="font-display text-base font-bold text-[#1C1613]">
                    Tambah Menu Minuman Baru
                  </h3>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <label className="flex flex-col gap-1 text-xs font-medium text-[#4D413A]">
                      <span>Nama Menu</span>
                      <input
                        type="text"
                        required
                        value={newDraft.name}
                        onChange={(e) =>
                          setNewDraft((d) => ({ ...d, name: e.target.value }))
                        }
                        placeholder="Contoh: Caramel Macchiato"
                        className="px-3 py-2 rounded-lg border border-[#D8D1C5] bg-[#FAF9F6] text-sm text-[#1C1613]"
                      />
                    </label>

                    <div className="grid grid-cols-2 gap-3">
                      <label className="flex flex-col gap-1 text-xs font-medium text-[#4D413A]">
                        <span>Harga (Rp)</span>
                        <input
                          type="number"
                          required
                          min={500}
                          step={500}
                          value={newDraft.price}
                          onChange={(e) =>
                            setNewDraft((d) => ({ ...d, price: e.target.value }))
                          }
                          className="px-3 py-2 rounded-lg border border-[#D8D1C5] bg-[#FAF9F6] text-sm font-mono text-[#1C1613]"
                        />
                      </label>

                      <label className="flex flex-col gap-1 text-xs font-medium text-[#4D413A]">
                        <span>Kategori</span>
                        <select
                          value={newDraft.category}
                          onChange={(e) =>
                            setNewDraft((d) => ({
                              ...d,
                              category:
                                e.target.value === 'Non-Coffee'
                                  ? 'Non-Coffee'
                                  : 'Coffee Based',
                            }))
                          }
                          className="px-3 py-2 rounded-lg border border-[#D8D1C5] bg-[#FAF9F6] text-sm text-[#1C1613]"
                        >
                          <option value="Coffee Based">Coffee Based</option>
                          <option value="Non-Coffee">Non-Coffee</option>
                        </select>
                      </label>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <label className="flex flex-col gap-1 text-xs font-medium text-[#4D413A]">
                      <span>Deskripsi Singkat</span>
                      <input
                        type="text"
                        value={newDraft.note}
                        onChange={(e) =>
                          setNewDraft((d) => ({ ...d, note: e.target.value }))
                        }
                        placeholder="Komposisi atau cita rasa minuman"
                        className="px-3 py-2 rounded-lg border border-[#D8D1C5] bg-[#FAF9F6] text-sm text-[#1C1613]"
                      />
                    </label>

                    <label className="flex flex-col gap-1 text-xs font-medium text-[#4D413A]">
                      <span>Label Menu</span>
                      <select
                        value={newDraft.badge}
                        onChange={(e) =>
                          setNewDraft((d) => ({
                            ...d,
                            badge:
                              e.target.value === 'Favorit' || e.target.value === 'Spesial'
                                ? e.target.value
                                : '',
                          }))
                        }
                        className="px-3 py-2 rounded-lg border border-[#D8D1C5] bg-[#FAF9F6] text-sm text-[#1C1613]"
                      >
                        <option value="">Tanpa Label</option>
                        <option value="Favorit">Favorit</option>
                        <option value="Spesial">Spesial</option>
                      </select>
                    </label>
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center gap-4 pt-1">
                    <img
                      src={newDraft.imageUrl}
                      alt="Pratinjau foto menu baru"
                      className="w-20 h-16 rounded-lg object-cover border border-[#E2DDD3] bg-[#EFECE5] shrink-0"
                    />
                    <div className="flex-1 space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#EFECE5] hover:bg-[#E2DDD3] text-xs font-semibold text-[#1C1613] cursor-pointer">
                          <ImagePlus className="w-3.5 h-3.5" />
                          <span>
                            {isUploadingPhoto ? 'Mengunggah...' : 'Upload Foto Produk'}
                          </span>
                          <input
                            type="file"
                            accept="image/png,image/jpeg,image/webp"
                            className="hidden"
                            onChange={(e: ChangeEvent<HTMLInputElement>) => {
                              const file = e.target.files?.[0];
                              if (file) {
                                void uploadPhotoFile(file, (url) =>
                                  setNewDraft((d) => ({ ...d, imageUrl: url }))
                                );
                              }
                            }}
                          />
                        </label>
                        <input
                          type="text"
                          value={newDraft.imageUrl}
                          onChange={(e) =>
                            setNewDraft((d) => ({ ...d, imageUrl: e.target.value }))
                          }
                          placeholder="/images/menu/... atau https://..."
                          className="flex-1 min-w-[200px] px-3 py-2 rounded-lg border border-[#D8D1C5] bg-[#FAF9F6] text-xs font-mono text-[#1C1613]"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setShowAddForm(false)}
                      className="px-4 py-2 rounded-lg border border-[#D8D1C5] text-xs font-semibold text-[#5C5048] hover:bg-[#EFECE5] cursor-pointer"
                    >
                      Batal
                    </button>
                    <button
                      type="submit"
                      disabled={isSavingItem || isUploadingPhoto}
                      className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg bg-[#3E6B48] hover:bg-[#335A3C] disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>{isSavingItem ? 'Menyimpan...' : 'Simpan Menu Baru'}</span>
                    </button>
                  </div>
                </form>
              )}

              {/* Product List */}
              <div className="space-y-3">
                {ownerItems.map((item) => {
                  const isEditing = editingId === item.id && editDraft !== null;

                  return (
                    <div
                      key={item.id}
                      className="bg-white rounded-2xl border border-[#E2DDD3] p-4"
                    >
                      {!isEditing ? (
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                          <div className="flex items-center gap-3.5 min-w-0">
                            <img
                              src={item.imageUrl || '/images/menu/es-kopi-susu.jpg'}
                              alt={item.name}
                              className="w-20 h-16 rounded-xl object-cover border border-[#E6E0D6] shrink-0"
                            />
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#665B53]">
                                <span>{item.category}</span>
                                {item.badge && (
                                  <span className="font-semibold text-[#3E6B48]">
                                    · {item.badge}
                                  </span>
                                )}
                                {item.available === false && (
                                  <span className="px-1.5 py-0.5 rounded bg-[#FDF2F0] text-[#8E2E21] font-semibold">
                                    Disembunyikan
                                  </span>
                                )}
                              </div>
                              <h4 className="font-display text-base font-bold text-[#1C1613] truncate">
                                {item.name}
                              </h4>
                              <p className="font-mono text-sm font-bold text-[#3E6B48] tabular-nums">
                                {formatRupiah(item.price)}
                              </p>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => startEditItem(item)}
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#1C1613] hover:bg-[#322722] text-white text-xs font-semibold transition-colors cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                              <span>Edit Foto / Harga / Menu</span>
                            </button>

                            {confirmDeleteId === item.id ? (
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => void handleDeleteMenu(item.id)}
                                  className="px-3 py-2 rounded-lg bg-[#A63A2B] text-white text-xs font-semibold cursor-pointer"
                                >
                                  Ya, Hapus
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="px-2.5 py-2 rounded-lg border border-[#D8D1C5] text-xs font-semibold text-[#5C5048] cursor-pointer"
                                >
                                  Batal
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(item.id)}
                                aria-label={`Hapus ${item.name}`}
                                className="p-2 rounded-lg border border-[#E2DDD3] text-[#8D8178] hover:text-[#A63A2B] hover:border-[#F2CCC5] cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </div>
                      ) : (
                        <form onSubmit={(e) => void handleSaveEdit(e)} className="space-y-4">
                          <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#EFECE5]">
                            <p className="text-xs font-bold text-[#3E6B48]">
                              Mengedit Produk: {item.name}
                            </p>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingId(null);
                                setEditDraft(null);
                              }}
                              className="text-xs font-semibold text-[#665B53] hover:text-[#1C1613] cursor-pointer"
                            >
                              Batal
                            </button>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                            <label className="flex flex-col gap-1 text-xs font-medium text-[#4D413A]">
                              <span>Nama Produk</span>
                              <input
                                type="text"
                                required
                                value={editDraft.name}
                                onChange={(e) =>
                                  setEditDraft((d) =>
                                    d ? { ...d, name: e.target.value } : null
                                  )
                                }
                                className="px-3 py-2 rounded-lg border border-[#D8D1C5] bg-[#FAF9F6] text-sm text-[#1C1613]"
                              />
                            </label>

                            <div className="grid grid-cols-2 gap-3">
                              <label className="flex flex-col gap-1 text-xs font-medium text-[#4D413A]">
                                <span>Harga (Rp)</span>
                                <input
                                  type="number"
                                  required
                                  min={500}
                                  step={500}
                                  value={editDraft.price}
                                  onChange={(e) =>
                                    setEditDraft((d) =>
                                      d ? { ...d, price: e.target.value } : null
                                    )
                                  }
                                  className="px-3 py-2 rounded-lg border border-[#D8D1C5] bg-[#FAF9F6] text-sm font-mono text-[#1C1613]"
                                />
                              </label>

                              <label className="flex flex-col gap-1 text-xs font-medium text-[#4D413A]">
                                <span>Kategori</span>
                                <select
                                  value={editDraft.category}
                                  onChange={(e) =>
                                    setEditDraft((d) =>
                                      d
                                        ? {
                                            ...d,
                                            category:
                                              e.target.value === 'Non-Coffee'
                                                ? 'Non-Coffee'
                                                : 'Coffee Based',
                                          }
                                        : null
                                    )
                                  }
                                  className="px-3 py-2 rounded-lg border border-[#D8D1C5] bg-[#FAF9F6] text-sm text-[#1C1613]"
                                >
                                  <option value="Coffee Based">Coffee Based</option>
                                  <option value="Non-Coffee">Non-Coffee</option>
                                </select>
                              </label>
                            </div>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                            <label className="sm:col-span-2 flex flex-col gap-1 text-xs font-medium text-[#4D413A]">
                              <span>Deskripsi / Komposisi Menu</span>
                              <input
                                type="text"
                                value={editDraft.note}
                                onChange={(e) =>
                                  setEditDraft((d) =>
                                    d ? { ...d, note: e.target.value } : null
                                  )
                                }
                                className="px-3 py-2 rounded-lg border border-[#D8D1C5] bg-[#FAF9F6] text-sm text-[#1C1613]"
                              />
                            </label>

                            <label className="flex flex-col gap-1 text-xs font-medium text-[#4D413A]">
                              <span>Label Menu</span>
                              <select
                                value={editDraft.badge}
                                onChange={(e) =>
                                  setEditDraft((d) =>
                                    d
                                      ? {
                                          ...d,
                                          badge:
                                            e.target.value === 'Favorit' ||
                                            e.target.value === 'Spesial'
                                              ? e.target.value
                                              : '',
                                        }
                                      : null
                                  )
                                }
                                className="px-3 py-2 rounded-lg border border-[#D8D1C5] bg-[#FAF9F6] text-sm text-[#1C1613]"
                              >
                                <option value="">Tanpa Label</option>
                                <option value="Favorit">Favorit</option>
                                <option value="Spesial">Spesial</option>
                              </select>
                            </label>
                          </div>

                          {/* Photo Replacement */}
                          <div className="p-3 rounded-xl bg-[#FAF9F6] border border-[#E6E0D6] flex flex-col sm:flex-row sm:items-center gap-3.5">
                            <img
                              src={editDraft.imageUrl}
                              alt="Pratinjau foto"
                              className="w-24 h-18 rounded-lg object-cover border border-[#D8D1C5] shrink-0"
                            />
                            <div className="flex-1 space-y-2">
                              <p className="text-[11px] font-semibold text-[#4D413A]">
                                Ganti Foto Tampilan Produk
                              </p>
                              <div className="flex flex-wrap items-center gap-2">
                                <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white hover:bg-[#EFECE5] border border-[#D8D1C5] text-xs font-semibold text-[#1C1613] cursor-pointer">
                                  <ImagePlus className="w-3.5 h-3.5 text-[#3E6B48]" />
                                  <span>
                                    {isUploadingPhoto ? 'Mengunggah...' : 'Pilih Foto Baru'}
                                  </span>
                                  <input
                                    type="file"
                                    accept="image/png,image/jpeg,image/webp"
                                    className="hidden"
                                    onChange={(e: ChangeEvent<HTMLInputElement>) => {
                                      const file = e.target.files?.[0];
                                      if (file) {
                                        void uploadPhotoFile(file, (url) =>
                                          setEditDraft((d) =>
                                            d ? { ...d, imageUrl: url } : null
                                          )
                                        );
                                      }
                                    }}
                                  />
                                </label>
                                <input
                                  type="text"
                                  value={editDraft.imageUrl}
                                  onChange={(e) =>
                                    setEditDraft((d) =>
                                      d ? { ...d, imageUrl: e.target.value } : null
                                    )
                                  }
                                  placeholder="/images/menu/... atau https://..."
                                  className="flex-1 min-w-[180px] px-3 py-2 rounded-lg border border-[#D8D1C5] bg-white text-xs font-mono text-[#1C1613]"
                                />
                              </div>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                            <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#1C1613] cursor-pointer">
                              <input
                                type="checkbox"
                                checked={editDraft.available}
                                onChange={(e) =>
                                  setEditDraft((d) =>
                                    d ? { ...d, available: e.target.checked } : null
                                  )
                                }
                                className="w-4 h-4 accent-[#3E6B48] rounded cursor-pointer"
                              />
                              <span>Tampilkan di Menu Order Pengunjung</span>
                            </label>

                            <button
                              type="submit"
                              disabled={isSavingItem || isUploadingPhoto}
                              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-[#3E6B48] hover:bg-[#335A3C] disabled:opacity-50 text-white text-xs font-semibold transition-colors cursor-pointer"
                            >
                              <Save className="w-3.5 h-3.5" />
                              <span>{isSavingItem ? 'Menyimpan...' : 'Simpan Perubahan'}</span>
                            </button>
                          </div>
                        </form>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
