import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Award,
  BookOpen,
  CheckCircle2,
  Coffee,
  CupSoda,
  Disc3,
  Download,
  Flame,
  Gamepad2,
  Lock,
  Music,
  Play,
  QrCode,
  RotateCcw,
  Scale,
  ShoppingBag,
  SkipBack,
  SkipForward,
  Sparkles,
  Volume2,
  VolumeX,
  Wind,
  X,
} from 'lucide-react';
import {
  BARISTA_GUIDE_STEPS,
  BARISTA_INGREDIENTS,
  BARISTA_RECIPES,
  type BaristaIngredientSpec,
  type BaristaRecipe,
  DEFAULT_VIRAL_SPOTIFY_TRACKS,
  GAME_ACCESS_PRICE,
  GAME_REWARD_DISCOUNT_PERCENT,
  type GameRewardVoucher,
  MENU_ITEMS,
  type MenuItem,
  QRIS_MERCHANT_NAME,
  QRIS_NMID,
  type SpotifyTrackItem,
  formatRupiah,
} from '../data/myuhoData';

type GameScreen = 'GUIDE' | 'PLAYING';

interface GameTicketState {
  accessId: string;
  accessToken: string;
  playerName: string;
  totalAmount: number;
  qrisImageDataUrl: string;
  unlocked: boolean;
}

interface SpotifyEmbedController {
  loadUri: (uri: string) => void;
  play: () => void;
  pause: () => void;
  togglePlay: () => void;
  destroy?: () => void;
}

interface SpotifyIframeApi {
  createController: (
    element: HTMLElement,
    options: { uri: string; width?: string | number; height?: string | number; theme?: string },
    callback: (controller: SpotifyEmbedController) => void
  ) => void;
}

declare global {
  interface Window {
    onSpotifyIframeApiReady?: (IFrameAPI: SpotifyIframeApi) => void;
    SpotifyIframeApi?: SpotifyIframeApi;
  }
}

interface CoffeeSimulatorPageProps {
  menuItems: MenuItem[];
  onBackToMenu: () => void;
  onOrderCraftedDrink: (recipeId: string, reward: GameRewardVoucher | null) => void;
}

const STORAGE_GAME_KEY = 'myuho_barista_sim_unlocked_v1';
const STORAGE_TICKET_META_KEY = 'myuho_barista_ticket_meta_v1';

function playBaristaTone(
  type: 'beep' | 'pour' | 'froth' | 'brew' | 'ice' | 'seal' | 'success',
  muted: boolean
) {
  if (muted || typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    if (type === 'beep') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(860, now);
      gain.gain.setValueAtTime(0.05, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
      osc.start(now);
      osc.stop(now + 0.09);
    } else if (type === 'pour') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(380, now);
      osc.frequency.linearRampToValueAtTime(520, now + 0.14);
      gain.gain.setValueAtTime(0.05, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      osc.start(now);
      osc.stop(now + 0.17);
    } else if (type === 'ice') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(1040, now);
      osc.frequency.exponentialRampToValueAtTime(620, now + 0.12);
      gain.gain.setValueAtTime(0.07, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      osc.start(now);
      osc.stop(now + 0.15);
    } else if (type === 'froth') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.linearRampToValueAtTime(340, now + 0.18);
      gain.gain.setValueAtTime(0.06, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
      osc.start(now);
      osc.stop(now + 0.22);
    } else if (type === 'brew') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(420, now);
      osc.frequency.linearRampToValueAtTime(580, now + 0.16);
      gain.gain.setValueAtTime(0.06, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      osc.start(now);
      osc.stop(now + 0.2);
    } else if (type === 'seal') {
      osc.type = 'square';
      osc.frequency.setValueAtTime(300, now);
      osc.frequency.setValueAtTime(540, now + 0.07);
      gain.gain.setValueAtTime(0.04, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      osc.start(now);
      osc.stop(now + 0.17);
    } else {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(523.25, now);
      osc.frequency.setValueAtTime(659.25, now + 0.09);
      osc.frequency.setValueAtTime(783.99, now + 0.18);
      osc.frequency.setValueAtTime(1046.5, now + 0.28);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
      osc.start(now);
      osc.stop(now + 0.5);
    }

    window.setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 550);
  } catch {
    // Ignore browser audio restriction
  }
}

function parseSpotifyTrackInput(rawInput: string): SpotifyTrackItem | null {
  const trimmed = rawInput.trim();
  if (!trimmed) return null;

  const urlMatch = /open\.spotify\.com\/track\/([A-Za-z0-9]+)/i.exec(trimmed);
  const uriMatch = /^spotify:track:([A-Za-z0-9]+)$/i.exec(trimmed);
  const rawIdMatch = /^[A-Za-z0-9]{22}$/.exec(trimmed);

  const trackId = urlMatch?.[1] || uriMatch?.[1] || rawIdMatch?.[0];
  if (!trackId) return null;

  return {
    trackId,
    uri: `spotify:track:${trackId}`,
    title: 'Lagu Pilihan Spotify',
    artist: 'Custom Track',
  };
}

export function CoffeeSimulatorPage({
  menuItems,
  onBackToMenu,
  onOrderCraftedDrink,
}: CoffeeSimulatorPageProps) {
  // Payment gate state (Rp 5.000 QRIS ticket)
  const [isUnlocked, setIsUnlocked] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(STORAGE_GAME_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const [playerName, setPlayerName] = useState('');
  const [ticket, setTicket] = useState<GameTicketState | null>(null);
  const [hasCheckedGamePaid, setHasCheckedGamePaid] = useState(false);
  const [isCreatingTicket, setIsCreatingTicket] = useState(false);
  const [isConfirmingTicket, setIsConfirmingTicket] = useState(false);
  const [ticketError, setTicketError] = useState<string | null>(null);

  // Simulator state machine
  const [screen, setScreen] = useState<GameScreen>('GUIDE');
  const [showRecipeBook, setShowRecipeBook] = useState(false);
  const [muted, setMuted] = useState(false);
  const [selectedRecipeId, setSelectedRecipeId] = useState<string>(BARISTA_RECIPES[0].id);

  // Spotify Viral Jukebox state (Simulator-only)
  const [viralTracks, setViralTracks] = useState<SpotifyTrackItem[]>(
    DEFAULT_VIRAL_SPOTIFY_TRACKS
  );
  const [activeTrackIndex, setActiveTrackIndex] = useState(0);
  const [customSpotifyTrack, setCustomSpotifyTrack] = useState<SpotifyTrackItem | null>(null);
  const [customUrlInput, setCustomUrlInput] = useState('');
  const [customUrlError, setCustomUrlError] = useState<string | null>(null);
  const [showTrackSelector, setShowTrackSelector] = useState(false);
  const [spotifyEmbedReady, setSpotifyEmbedReady] = useState(false);

  const spotifyContainerRef = useRef<HTMLDivElement | null>(null);
  const spotifyControllerRef = useRef<SpotifyEmbedController | null>(null);
  const pendingAutoPlayRef = useRef(false);

  // Visual Pour FX triggers
  const [pourFx, setPourFx] = useState<{
    target: 'scale' | 'frother' | 'cup_base' | 'cup_espresso';
    color: string;
    label: string;
    key: number;
  } | null>(null);

  // Station 1: Digital Scale (Alat Timbang Gramasi)
  const [weighedAmounts, setWeighedAmounts] = useState<Record<string, number>>({});
  const [activeScaleIngredient, setActiveScaleIngredient] =
    useState<BaristaIngredientSpec['id']>('kopi');

  // Station 2: Espresso Machine
  const [espressoAddedToMachine, setEspressoAddedToMachine] = useState(false);
  const [isBrewing, setIsBrewing] = useState(false);
  const [brewSeconds, setBrewSeconds] = useState(0);
  const [espressoDone, setEspressoDone] = useState(false);

  // Station 3: Hand Frother (Melarutkan susu, gula, creamer, matcha, sirup moka, dll)
  const [frotherBowlAdded, setFrotherBowlAdded] = useState<string[]>([]);
  const [frothProgress, setFrothProgress] = useState(0);
  const [isFrothing, setIsFrothing] = useState(false);

  // Station 4: Cup Assembly & Sealer
  const [cupHasIce, setCupHasIce] = useState(false);
  const [cupHasFrotherBase, setCupHasFrotherBase] = useState(false);
  const [cupHasEspresso, setCupHasEspresso] = useState(false);
  const [cupSealed, setCupSealed] = useState(false);

  // Completion Victory Pop-up + 10% Discount Voucher
  const [completionResult, setCompletionResult] = useState<{
    score: number;
    feedback: string[];
    title: string;
    reward: GameRewardVoucher | null;
    isGeneratingReward: boolean;
  } | null>(null);

  const brewTimerRef = useRef<number | null>(null);
  const frothTimerRef = useRef<number | null>(null);
  const pourTimeoutRef = useRef<number | null>(null);

  const currentRecipe: BaristaRecipe = useMemo(
    () => BARISTA_RECIPES.find((r) => r.id === selectedRecipeId) || BARISTA_RECIPES[0],
    [selectedRecipeId]
  );

  const activeMenuPricing = useMemo(
    () =>
      menuItems.find((m) => m.id === currentRecipe.id) ||
      menuItems[0] ||
      MENU_ITEMS[0],
    [menuItems, currentRecipe.id]
  );

  const currentSpotifyTrack: SpotifyTrackItem = useMemo(
    () =>
      customSpotifyTrack ||
      viralTracks[activeTrackIndex] ||
      DEFAULT_VIRAL_SPOTIFY_TRACKS[0],
    [customSpotifyTrack, viralTracks, activeTrackIndex]
  );

  const triggerPourVisual = (
    target: 'scale' | 'frother' | 'cup_base' | 'cup_espresso',
    color: string,
    label: string
  ) => {
    if (pourTimeoutRef.current) window.clearTimeout(pourTimeoutRef.current);
    setPourFx({ target, color, label, key: Date.now() });
    pourTimeoutRef.current = window.setTimeout(() => {
      setPourFx(null);
    }, 600);
  };

  // Load live Viral Indonesia Spotify chart tracks when simulator is unlocked
  useEffect(() => {
    if (!isUnlocked) return;
    let cancelled = false;
    fetch('/api/spotify/viral-tracks')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data?.tracks?.length) {
          setViralTracks(data.tracks);
        }
      })
      .catch(() => {
        // Keep curated fallback viral tracks
      });
    return () => {
      cancelled = true;
    };
  }, [isUnlocked]);

  // Initialize official Spotify Embed IFrame API once unlocked
  useEffect(() => {
    if (!isUnlocked) return;
    let disposed = false;

    const mountController = (IFrameAPI: SpotifyIframeApi) => {
      if (disposed || !spotifyContainerRef.current || spotifyControllerRef.current) return;
      spotifyContainerRef.current.innerHTML = '';
      IFrameAPI.createController(
        spotifyContainerRef.current,
        {
          uri: currentSpotifyTrack.uri,
          width: '100%',
          height: 152,
          theme: '0',
        },
        (controller) => {
          if (disposed) {
            controller.destroy?.();
            return;
          }
          spotifyControllerRef.current = controller;
          setSpotifyEmbedReady(true);
          if (pendingAutoPlayRef.current) {
            pendingAutoPlayRef.current = false;
            try {
              controller.play();
            } catch {
              // ignore browser autoplay policy
            }
          }
        }
      );
    };

    if (window.SpotifyIframeApi) {
      mountController(window.SpotifyIframeApi);
    } else {
      window.onSpotifyIframeApiReady = (IFrameAPI) => {
        window.SpotifyIframeApi = IFrameAPI;
        mountController(IFrameAPI);
      };

      if (!document.getElementById('spotify-iframe-api-script')) {
        const script = document.createElement('script');
        script.id = 'spotify-iframe-api-script';
        script.src = 'https://open.spotify.com/embed/iframe-api/v1';
        script.async = true;
        document.body.appendChild(script);
      }
    }

    return () => {
      disposed = true;
    };
  }, [isUnlocked]);

  // Sync active track changes to Spotify Embed Controller
  useEffect(() => {
    if (!spotifyControllerRef.current) return;
    try {
      spotifyControllerRef.current.loadUri(currentSpotifyTrack.uri);
      if (screen === 'PLAYING') {
        spotifyControllerRef.current.play();
      }
    } catch {
      // Ignore controller errors
    }
  }, [currentSpotifyTrack.uri, screen]);

  // Cleanup timers on unmount
  useEffect(() => {
    return () => {
      if (brewTimerRef.current) window.clearInterval(brewTimerRef.current);
      if (frothTimerRef.current) window.clearInterval(frothTimerRef.current);
      if (pourTimeoutRef.current) window.clearTimeout(pourTimeoutRef.current);
    };
  }, []);

  const resetStationsForRecipe = (recipeId?: string) => {
    if (brewTimerRef.current) window.clearInterval(brewTimerRef.current);
    if (frothTimerRef.current) window.clearInterval(frothTimerRef.current);

    if (recipeId) setSelectedRecipeId(recipeId);
    setWeighedAmounts({});
    setEspressoAddedToMachine(false);
    setIsBrewing(false);
    setBrewSeconds(0);
    setEspressoDone(false);
    setFrotherBowlAdded([]);
    setFrothProgress(0);
    setIsFrothing(false);
    setCupHasIce(false);
    setCupHasFrotherBase(false);
    setCupHasEspresso(false);
    setCupSealed(false);
    setCompletionResult(null);
  };

  const handleStartPlaying = (recipeId?: string) => {
    resetStationsForRecipe(recipeId);
    setScreen('PLAYING');
    pendingAutoPlayRef.current = true;
    if (spotifyControllerRef.current) {
      try {
        spotifyControllerRef.current.loadUri(currentSpotifyTrack.uri);
        spotifyControllerRef.current.play();
      } catch {
        // Ignore browser restriction
      }
    }
  };

  const handleSelectViralTrack = (idx: number) => {
    setCustomSpotifyTrack(null);
    setActiveTrackIndex(idx);
    setShowTrackSelector(false);
    const chosen = viralTracks[idx];
    if (chosen && spotifyControllerRef.current) {
      try {
        spotifyControllerRef.current.loadUri(chosen.uri);
        spotifyControllerRef.current.play();
      } catch {
        // ignore
      }
    }
  };

  const handleStepTrack = (delta: number) => {
    setCustomSpotifyTrack(null);
    const nextIdx = (activeTrackIndex + delta + viralTracks.length) % viralTracks.length;
    handleSelectViralTrack(nextIdx);
  };

  const handleApplyCustomSpotifyUrl = (e: FormEvent) => {
    e.preventDefault();
    setCustomUrlError(null);
    const parsed = parseSpotifyTrackInput(customUrlInput);
    if (!parsed) {
      setCustomUrlError('Tempel tautan lagu Spotify yang valid (contoh: https://open.spotify.com/track/...).');
      return;
    }
    setCustomSpotifyTrack(parsed);
    setCustomUrlInput('');
    setShowTrackSelector(false);
    if (spotifyControllerRef.current) {
      try {
        spotifyControllerRef.current.loadUri(parsed.uri);
        spotifyControllerRef.current.play();
      } catch {
        // ignore
      }
    }
  };

  const handleCreateGameTicket = async (e: FormEvent) => {
    e.preventDefault();
    setTicketError(null);
    if (!playerName.trim() || playerName.trim().length < 2) {
      setTicketError('Masukkan nama Anda terlebih dahulu.');
      return;
    }

    setIsCreatingTicket(true);
    try {
      const resp = await fetch('/api/game-access', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ playerName: playerName.trim() }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data?.error || 'Gagal membuat QRIS tiket game.');
      }

      setHasCheckedGamePaid(false);
      setTicket({
        accessId: data.accessId,
        accessToken: data.accessToken,
        playerName: data.playerName,
        totalAmount: data.totalAmount,
        qrisImageDataUrl: String(data.qrisImageDataUrl || ''),
        unlocked: false,
      });
    } catch (err) {
      setTicketError(
        err instanceof Error ? err.message : 'Kendala membuat QRIS akses simulator.'
      );
    } finally {
      setIsCreatingTicket(false);
    }
  };

  const handleVerifyGameTicket = async () => {
    if (!ticket || !hasCheckedGamePaid) return;
    setTicketError(null);
    setIsConfirmingTicket(true);
    try {
      const resp = await fetch(
        `/api/game-access/${encodeURIComponent(ticket.accessId)}/verify`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-game-token': ticket.accessToken,
          },
          body: JSON.stringify({ confirmedPaid: true }),
        }
      );
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data?.error || 'Pembayaran Rp 5.000 belum terkonfirmasi.');
      }

      setTicket((prev) => (prev ? { ...prev, unlocked: true } : null));
      setIsUnlocked(true);
      try {
        window.localStorage.setItem(STORAGE_GAME_KEY, 'true');
        window.localStorage.setItem(
          STORAGE_TICKET_META_KEY,
          JSON.stringify({ accessId: ticket.accessId, accessToken: ticket.accessToken })
        );
      } catch {
        // ignore storage error
      }
      playBaristaTone('success', muted);
    } catch (err) {
      setTicketError(
        err instanceof Error ? err.message : 'Gagal membuka akses simulator.'
      );
    } finally {
      setIsConfirmingTicket(false);
    }
  };

  // Scale actions with live pouring visual
  const addWeight = (ingId: BaristaIngredientSpec['id'], delta: number) => {
    playBaristaTone('pour', muted);
    setActiveScaleIngredient(ingId);
    const spec = BARISTA_INGREDIENTS.find((i) => i.id === ingId);
    if (spec) {
      triggerPourVisual('scale', spec.colorHex, `+${delta}${spec.unitLabel} ${spec.name}`);
    }
    setWeighedAmounts((prev) => ({
      ...prev,
      [ingId]: Math.max(0, (prev[ingId] || 0) + delta),
    }));
  };

  const tareScaleIngredient = (ingId: BaristaIngredientSpec['id']) => {
    playBaristaTone('beep', muted);
    setWeighedAmounts((prev) => ({ ...prev, [ingId]: 0 }));
  };

  // Espresso machine actions
  const handleToggleBrew = () => {
    if (espressoDone) return;
    if (!isBrewing) {
      if (!espressoAddedToMachine) {
        if ((weighedAmounts.kopi || 0) <= 0) return;
        setEspressoAddedToMachine(true);
      }
      setIsBrewing(true);
      playBaristaTone('brew', muted);
      brewTimerRef.current = window.setInterval(() => {
        setBrewSeconds((prev) => {
          const next = prev + 1;
          if (next >= 36) {
            if (brewTimerRef.current) window.clearInterval(brewTimerRef.current);
            setIsBrewing(false);
            setEspressoDone(true);
          }
          return next;
        });
      }, 150);
    } else {
      if (brewTimerRef.current) window.clearInterval(brewTimerRef.current);
      setIsBrewing(false);
      setEspressoDone(true);
      playBaristaTone('beep', muted);
    }
  };

  // Frother actions with pour into pitcher visual
  const handleAddToFrotherBowl = (ingId: BaristaIngredientSpec['id']) => {
    if ((weighedAmounts[ingId] || 0) <= 0) return;
    playBaristaTone('pour', muted);
    const spec = BARISTA_INGREDIENTS.find((i) => i.id === ingId);
    if (spec) {
      triggerPourVisual('frother', spec.colorHex, `Tuang ${spec.name}`);
    }
    setFrotherBowlAdded((prev) => (prev.includes(ingId) ? prev : [...prev, ingId]));
  };

  const handleRunFrother = () => {
    if (frothProgress >= 100 || isFrothing || frotherBowlAdded.length === 0) return;
    setIsFrothing(true);
    playBaristaTone('froth', muted);
    frothTimerRef.current = window.setInterval(() => {
      setFrothProgress((prev) => {
        const next = Math.min(100, prev + 10);
        if (next >= 100) {
          if (frothTimerRef.current) window.clearInterval(frothTimerRef.current);
          setIsFrothing(false);
          playBaristaTone('beep', muted);
        }
        return next;
      });
    }, 140);
  };

  // Finish drink -> open Victory Pop-Up Modal + fetch 10% Reward Voucher
  const handleServeDrink = async () => {
    let score = 0;
    const feedback: string[] = [];

    // 1. Check Ice 250g (20 pts)
    const iceW = weighedAmounts.es_batu || 0;
    if (cupHasIce && iceW === currentRecipe.iceGrams) {
      score += 20;
      feedback.push(`Es Batu tepat ${currentRecipe.iceGrams}g (+20)`);
    } else if (cupHasIce) {
      score += 10;
      feedback.push(`Es Batu ${iceW}g (target ${currentRecipe.iceGrams}g)`);
    } else {
      feedback.push(`Es Batu ${currentRecipe.iceGrams}g belum dimasukkan ke cup`);
    }

    // 2. Check Espresso if required (25 pts)
    if (currentRecipe.needsEspresso) {
      const coffeeW = weighedAmounts.kopi || 0;
      const idealCoffee = coffeeW === currentRecipe.coffeeGrams;
      const idealTime = brewSeconds >= 22 && brewSeconds <= 31;
      if (cupHasEspresso && idealCoffee && idealTime) {
        score += 25;
        feedback.push(`Espresso 12g diekstraksi sempurna ${brewSeconds} detik (+25)`);
      } else if (cupHasEspresso) {
        score += 14;
        feedback.push(
          `Espresso masuk (gramasi ${coffeeW}g, waktu ${brewSeconds}dtk — ideal 12g & 25-30dtk)`
        );
      } else {
        feedback.push('Shot Espresso Kopi 70:30 belum dituangkan');
      }
    } else {
      if (!cupHasEspresso) {
        score += 25;
        feedback.push('Resep non-espresso diikuti dengan benar (+25)');
      } else {
        score += 5;
        feedback.push('Menu ini tidak menggunakan shot mesin espresso');
      }
    }

    // 3. Check Frother & Dissolving Ingredients (35 pts)
    if (currentRecipe.needsFrother) {
      const targetIngs = currentRecipe.frotherIngredients;
      let matchedCount = 0;
      let exactGramCount = 0;

      targetIngs.forEach((req) => {
        const w = weighedAmounts[req.ingredientId] || 0;
        const inBowl = frotherBowlAdded.includes(req.ingredientId);
        if (inBowl && w > 0) matchedCount += 1;
        if (Math.abs(w - req.targetAmount) <= 2) exactGramCount += 1;
      });

      const bowlRatio = targetIngs.length > 0 ? matchedCount / targetIngs.length : 1;
      const gramRatio = targetIngs.length > 0 ? exactGramCount / targetIngs.length : 1;
      const frothRatio = frothProgress >= 90 ? 1 : frothProgress / 100;
      const baseEarned = Math.round(
        bowlRatio * 15 + gramRatio * 10 + (cupHasFrotherBase ? frothRatio * 10 : 0)
      );
      score += baseEarned;
      feedback.push(
        `Pelarutan Frother & gramasi bahan (${exactGramCount}/${targetIngs.length} pas, larut ${frothProgress}%) (+${baseEarned})`
      );
    } else {
      score += 35;
      feedback.push('Americano diracik langsung tanpa frother (+35)');
    }

    // 4. Cup Sealer & Presentation (20 pts)
    if (cupSealed) {
      score += 20;
      feedback.push('Cup ter-seal rapi lengkap dengan sedotan (+20)');
    } else {
      feedback.push('Cup belum di-press pada mesin Sealer');
    }

    const finalScore = Math.min(100, score);
    const title =
      finalScore >= 90
        ? 'Barista Master Myuho!'
        : finalScore >= 70
        ? 'Racikan Enak & Siap Saji!'
        : 'Racikan Selesai — Tetap Semangat!';

    playBaristaTone('success', muted);
    setCompletionResult({
      score: finalScore,
      feedback,
      title,
      reward: null,
      isGeneratingReward: true,
    });

    // Claim verifiable 10% Game Completion Voucher from server
    try {
      let ticketMeta: { accessId?: string; accessToken?: string } = {};
      try {
        ticketMeta = JSON.parse(
          window.localStorage.getItem(STORAGE_TICKET_META_KEY) || '{}'
        );
      } catch {
        // ignore
      }
      const resp = await fetch('/api/game-reward', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(ticketMeta.accessToken ? { 'x-game-token': ticketMeta.accessToken } : {}),
        },
        body: JSON.stringify({
          recipeId: currentRecipe.id,
          score: finalScore,
          accessId: ticket?.accessId || ticketMeta.accessId || '',
          accessToken: ticket?.accessToken || ticketMeta.accessToken || '',
        }),
      });
      if (resp.ok) {
        const rewardData = await resp.json();
        setCompletionResult((prev) =>
          prev
            ? {
                ...prev,
                isGeneratingReward: false,
                reward: {
                  rewardToken: rewardData.rewardToken,
                  discountPercent: rewardData.discountPercent || GAME_REWARD_DISCOUNT_PERCENT,
                  recipeId: rewardData.recipeId,
                  recipeName: rewardData.recipeName,
                  score: rewardData.score,
                },
              }
            : null
        );
        return;
      }
    } catch {
      // ignore transient error
    }

    setCompletionResult((prev) =>
      prev ? { ...prev, isGeneratingReward: false } : null
    );
  };

  const activeSpec =
    BARISTA_INGREDIENTS.find((i) => i.id === activeScaleIngredient) ||
    BARISTA_INGREDIENTS[0];

  const scaleFillPercent = Math.min(
    100,
    Math.round(
      ((weighedAmounts[activeScaleIngredient] || 0) /
        (activeScaleIngredient === 'es_batu'
          ? 250
          : activeScaleIngredient === 'susu'
          ? 100
          : 30)) *
        100
    )
  );

  // Determine blended color of frother bowl
  const frotherLiquidColor = useMemo(() => {
    if (frotherBowlAdded.includes('matcha')) return '#5B9D5A';
    if (frotherBowlAdded.includes('moka')) return '#6E3C24';
    if (frotherBowlAdded.includes('teh')) return '#BD7A3C';
    if (frotherBowlAdded.includes('gula_aren')) return '#B8733A';
    if (frotherBowlAdded.includes('kopi')) return '#6E462C';
    return '#F3E5CE';
  }, [frotherBowlAdded]);

  const discountedPreviewPrice = Math.round(
    (activeMenuPricing.price * (100 - GAME_REWARD_DISCOUNT_PERCENT)) / 100
  );

  return (
    <section className="py-8 lg:py-12">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Top Bar inside Simulator */}
        <div className="pb-6 border-b border-[#E6E0D6] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <button
              type="button"
              onClick={onBackToMenu}
              className="inline-flex items-center gap-2 text-xs font-semibold text-[#5C5048] hover:text-[#1C1613] mb-2 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Kembali ke Katalog Menu</span>
            </button>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#1C1613]">
              Myuho Barista Coffee Maker Simulator
            </h1>
            <p className="text-xs sm:text-sm text-[#5C5048] mt-1">
              Simulasi visual ala video game meracik 10 menu kopi & minuman Myuho Cafe lengkap dengan playlist lagu viral Spotify.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowRecipeBook(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[#D8D1C5] bg-white hover:bg-[#EFECE5] text-[#1C1613] text-xs font-semibold transition-colors cursor-pointer"
            >
              <BookOpen className="w-4 h-4 text-[#B86B25]" />
              <span>Buku Resep ({BARISTA_RECIPES.length})</span>
            </button>

            {isUnlocked && (
              <button
                type="button"
                onClick={() => setMuted((m) => !m)}
                aria-label={muted ? 'Aktifkan efek suara' : 'Bisukan efek suara'}
                className="w-9 h-9 rounded-lg border border-[#D8D1C5] bg-white hover:bg-[#EFECE5] flex items-center justify-center text-[#1C1613] cursor-pointer"
              >
                {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>
            )}
          </div>
        </div>

        {/* PAID ACCESS GATE (Rp 5.000 QRIS + Checkbox Confirmation) */}
        {!isUnlocked ? (
          <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-7 space-y-5">
              <div className="bg-white rounded-2xl border border-[#E2DDD3] p-6">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#3E6B48] mb-2">
                  <Gamepad2 className="w-4 h-4" />
                  <span>Pratinjau Peralatan & Hadiah Bermain</span>
                </div>
                <h2 className="font-display text-xl font-bold text-[#1C1613]">
                  Belajar Meracik Kopi Asli Myuho + Bonus Diskon 10%
                </h2>
                <p className="text-sm text-[#5C5048] mt-2 leading-relaxed">
                  Pelajari panduan lengkap, dengarkan lagu viral Spotify langsung di meja barista, racik minuman secara visual dengan timbangan, mesin espresso, frother, dan cup sealer—lalu klaim <strong>diskon 10%</strong> saat memesan menu buatanmu!
                </p>

                <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {BARISTA_GUIDE_STEPS.map((step) => (
                    <div
                      key={step.title}
                      className="p-4 rounded-xl bg-[#FAF9F6] border border-[#E6E0D6]"
                    >
                      <p className="text-xs font-bold text-[#1C1613]">{step.title}</p>
                      <p className="text-xs text-[#5C5048] mt-1 leading-relaxed">
                        {step.detail}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Right: QRIS Rp 5.000 Paywall */}
            <div className="lg:col-span-5">
              <div className="bg-white rounded-2xl border border-[#E2DDD3] p-6 space-y-5">
                <div className="flex items-start justify-between gap-3 pb-4 border-b border-[#EFECE5]">
                  <div>
                    <p className="text-xs font-semibold text-[#B86B25] flex items-center gap-1.5">
                      <Lock className="w-3.5 h-3.5" />
                      <span>Tiket Akses Simulator</span>
                    </p>
                    <h2 className="font-display text-xl font-bold text-[#1C1613] mt-1">
                      Buka Game dengan QRIS {formatRupiah(GAME_ACCESS_PRICE)}
                    </h2>
                  </div>
                  <span className="font-mono text-lg font-bold text-[#3E6B48] tabular-nums shrink-0">
                    {formatRupiah(GAME_ACCESS_PRICE)}
                  </span>
                </div>

                {!ticket ? (
                  <form onSubmit={(e) => void handleCreateGameTicket(e)} className="space-y-4">
                    <p className="text-xs text-[#5C5048] leading-relaxed">
                      Cukup bayar sekali sebesar <strong>Rp 5.000</strong> via QRIS untuk membuka game visual barista lengkap, Spotify viral jukebox, buku resep, dan bonus diskon order 10%.
                    </p>

                    <label className="flex flex-col gap-1 text-xs font-medium text-[#4D413A]">
                      <span>Nama Pemain</span>
                      <input
                        type="text"
                        required
                        value={playerName}
                        onChange={(e) => setPlayerName(e.target.value)}
                        placeholder="Contoh: Barista Muda"
                        className="px-3 py-2.5 rounded-lg border border-[#D8D1C5] bg-[#FAF9F6] text-sm text-[#1C1613] focus:outline-none focus:border-[#3E6B48]"
                      />
                    </label>

                    {ticketError && (
                      <div className="flex items-start gap-2 p-3 rounded-lg bg-[#FDF2F0] border border-[#F2CCC5] text-xs text-[#8E2E21]">
                        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                        <span>{ticketError}</span>
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={isCreatingTicket}
                      className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-[#3E6B48] hover:bg-[#335A3C] disabled:opacity-50 text-white text-sm font-semibold transition-colors cursor-pointer"
                    >
                      <QrCode className="w-4 h-4" />
                      <span>
                        {isCreatingTicket
                          ? 'Menyiapkan QRIS Rp 5.000...'
                          : `Buat QRIS ${formatRupiah(GAME_ACCESS_PRICE)} untuk Bermain`}
                      </span>
                    </button>
                  </form>
                ) : (
                  <div className="space-y-4 text-center">
                    <div className="p-3 rounded-xl bg-[#FAF9F6] border border-[#E6E0D6]">
                      <p className="font-display text-sm font-bold text-[#1C1613]">
                        {QRIS_MERCHANT_NAME} · NMID {QRIS_NMID}
                      </p>
                      <p className="font-mono text-xs font-bold text-[#3E6B48] mt-0.5">
                        Nominal: {formatRupiah(ticket.totalAmount)}
                      </p>
                      {ticket.qrisImageDataUrl && (
                        <img
                          src={ticket.qrisImageDataUrl}
                          alt="QRIS Tiket Akses Coffee Maker Simulator Rp 5.000"
                          className="w-52 h-52 mx-auto mt-3 rounded-lg border border-[#E2DDD3]"
                        />
                      )}
                      <a
                        href={ticket.qrisImageDataUrl}
                        download={`QRIS-${ticket.accessId}-Rp5000.png`}
                        className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-[#1C1613] hover:underline"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Simpan QRIS Rp 5.000</span>
                      </a>
                    </div>

                    <label className="p-3 rounded-xl bg-[#FAF9F6] border border-[#D8D1C5] hover:border-[#3E6B48] flex items-start gap-2.5 text-xs text-[#1C1613] text-left cursor-pointer">
                      <input
                        type="checkbox"
                        checked={hasCheckedGamePaid}
                        onChange={(e) => {
                          setHasCheckedGamePaid(e.target.checked);
                          setTicketError(null);
                        }}
                        className="w-4 h-4 mt-0.5 accent-[#3E6B48] shrink-0 cursor-pointer"
                      />
                      <span>
                        <strong>Saya sudah membayar QRIS Rp 5.000</strong> sesuai kode QR di atas.
                      </span>
                    </label>

                    {ticketError && (
                      <div className="flex items-start gap-2 p-2.5 rounded-lg bg-[#FDF2F0] border border-[#F2CCC5] text-xs text-[#8E2E21] text-left">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                        <span>{ticketError}</span>
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={() => void handleVerifyGameTicket()}
                      disabled={!hasCheckedGamePaid || isConfirmingTicket}
                      className={`w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg text-sm font-semibold transition-colors ${
                        hasCheckedGamePaid
                          ? 'bg-[#3E6B48] hover:bg-[#335A3C] text-white cursor-pointer'
                          : 'bg-[#E6E0D6] text-[#8D8178] cursor-not-allowed'
                      }`}
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>
                        {isConfirmingTicket
                          ? 'Membuka Game Simulator...'
                          : hasCheckedGamePaid
                          ? 'Masuk & Mulai Game Simulator'
                          : 'Centang Sudah Bayar Dahulu'}
                      </span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        ) : (
          /* UNLOCKED SIMULATOR EXPERIENCE WITH SPOTIFY VIRAL JUKEBOX & VISUAL GAMEPLAY */
          <div className="mt-6 space-y-6">
            {/* Simulator-Only Spotify Viral Music Player Bar */}
            <div className="bg-[#181412] text-white rounded-2xl border border-[#322823] p-4 sm:p-5">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-11 h-11 rounded-xl bg-[#1DB954]/15 border border-[#1DB954]/40 flex items-center justify-center shrink-0">
                    <Disc3 className="w-5 h-5 text-[#1DB954] animate-spin" style={{ animationDuration: '4s' }} />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-[11px] font-semibold text-[#1DB954]">
                      <Music className="w-3.5 h-3.5" />
                      <span>Spotify Barista Jukebox · Lagu Viral Otomatis</span>
                    </div>
                    <p className="font-display text-sm sm:text-base font-bold truncate mt-0.5">
                      {currentSpotifyTrack.title}{' '}
                      <span className="font-normal text-white/65">
                        — {currentSpotifyTrack.artist}
                      </span>
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleStepTrack(-1)}
                    aria-label="Lagu sebelumnya"
                    className="w-9 h-9 rounded-lg bg-[#29221F] hover:bg-[#3A302B] flex items-center justify-center text-white transition-colors cursor-pointer"
                  >
                    <SkipBack className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleStepTrack(1)}
                    aria-label="Lagu berikutnya"
                    className="w-9 h-9 rounded-lg bg-[#29221F] hover:bg-[#3A302B] flex items-center justify-center text-white transition-colors cursor-pointer"
                  >
                    <SkipForward className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowTrackSelector((s) => !s)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#1DB954] hover:bg-[#19A34A] text-[#0D1A11] text-xs font-bold transition-colors cursor-pointer"
                  >
                    <Music className="w-3.5 h-3.5" />
                    <span>Ganti Lagu ({viralTracks.length})</span>
                  </button>
                </div>
              </div>

              {/* Track Switcher Drawer inside Jukebox */}
              {showTrackSelector && (
                <div className="mt-4 pt-4 border-t border-[#2E2622] space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                    {viralTracks.map((tr, idx) => {
                      const active = !customSpotifyTrack && activeTrackIndex === idx;
                      return (
                        <button
                          key={tr.trackId}
                          type="button"
                          onClick={() => handleSelectViralTrack(idx)}
                          className={`p-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                            active
                              ? 'border-[#1DB954] bg-[#1DB954]/15 text-white'
                              : 'border-[#332A25] bg-[#221C19] hover:bg-[#2C2420] text-white/85'
                          }`}
                        >
                          <p className="text-xs font-bold truncate">
                            #{idx + 1} · {tr.title}
                          </p>
                          <p className="text-[11px] text-white/60 truncate">{tr.artist}</p>
                        </button>
                      );
                    })}
                  </div>

                  <form
                    onSubmit={handleApplyCustomSpotifyUrl}
                    className="flex flex-col sm:flex-row gap-2"
                  >
                    <input
                      type="text"
                      value={customUrlInput}
                      onChange={(e) => setCustomUrlInput(e.target.value)}
                      placeholder="Atau tempel link lagu Spotify lain (https://open.spotify.com/track/...)"
                      className="flex-1 px-3 py-2 rounded-lg bg-[#221C19] border border-[#3B312B] text-xs text-white placeholder:text-white/45 focus:outline-none focus:border-[#1DB954]"
                    />
                    <button
                      type="submit"
                      className="px-4 py-2 rounded-lg bg-white text-[#1C1613] hover:bg-[#EAE2D6] text-xs font-bold cursor-pointer shrink-0"
                    >
                      Putar Lagu Ini
                    </button>
                  </form>
                  {customUrlError && (
                    <p className="text-xs text-[#F28B82]">{customUrlError}</p>
                  )}
                </div>
              )}

              {/* Official Spotify Embed Container */}
              <div className="mt-4 rounded-xl overflow-hidden bg-[#121212]">
                <div ref={spotifyContainerRef} className="w-full min-h-[152px]" />
                {!spotifyEmbedReady && (
                  <iframe
                    title={`Spotify Player — ${currentSpotifyTrack.title}`}
                    src={`https://open.spotify.com/embed/track/${currentSpotifyTrack.trackId}?utm_source=generator&theme=0&autoplay=1`}
                    width="100%"
                    height="152"
                    allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
                    loading="lazy"
                    className="border-0 w-full"
                  />
                )}
              </div>
            </div>

            {screen === 'GUIDE' && (
              <div className="bg-white rounded-2xl border border-[#E2DDD3] p-6 sm:p-8">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-[#EFECE5]">
                  <div>
                    <p className="text-xs font-semibold text-[#3E6B48]">
                      Panduan Sebelum Mulai Bermain
                    </p>
                    <h2 className="font-display text-2xl font-bold text-[#1C1613] mt-0.5">
                      Cara Kerja Meja Barista Myuho Cafe
                    </h2>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleStartPlaying()}
                    className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg bg-[#3E6B48] hover:bg-[#335A3C] text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Play className="w-4 h-4" />
                    <span>Mulai Meracik Kopi</span>
                  </button>
                </div>

                <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-4">
                  {BARISTA_GUIDE_STEPS.map((step) => (
                    <div
                      key={step.title}
                      className="p-5 rounded-xl bg-[#FAF9F6] border border-[#E6E0D6]"
                    >
                      <h3 className="font-display text-base font-bold text-[#1C1613]">
                        {step.title}
                      </h3>
                      <p className="text-xs sm:text-sm text-[#5C5048] mt-2 leading-relaxed">
                        {step.detail}
                      </p>
                    </div>
                  ))}
                </div>

                <div className="mt-6 pt-6 border-t border-[#EFECE5]">
                  <p className="text-xs font-bold text-[#1C1613] mb-3">
                    Pilih Menu yang Ingin Kamu Racik ({BARISTA_RECIPES.length} Menu Lengkap):
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
                    {BARISTA_RECIPES.map((recipe) => (
                      <button
                        key={recipe.id}
                        type="button"
                        onClick={() => setSelectedRecipeId(recipe.id)}
                        className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                          selectedRecipeId === recipe.id
                            ? 'border-[#3E6B48] bg-[#EFF5F0]'
                            : 'border-[#E2DDD3] bg-white hover:bg-[#FAF9F6]'
                        }`}
                      >
                        <p className="text-[11px] text-[#665B53]">{recipe.category}</p>
                        <p className="text-xs font-bold text-[#1C1613] mt-0.5 line-clamp-2">
                          {recipe.name}
                        </p>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {screen === 'PLAYING' && (
              <div className="space-y-6">
                {/* Video-Game Active Order HUD */}
                <div className="bg-[#1C1613] text-white rounded-2xl p-5 border border-[#3B302A] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#F4DFC6]">
                      <span className="font-mono font-bold">PESANAN AKTIF</span>
                      <span aria-hidden="true">·</span>
                      <span>{currentRecipe.category}</span>
                      {currentRecipe.badge && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-semibold text-[#E59A4B]">
                            {currentRecipe.badge}
                          </span>
                        </>
                      )}
                    </div>
                    <h2 className="font-display text-2xl font-bold">{currentRecipe.name}</h2>
                    <p className="text-xs text-white/80">{currentRecipe.summary}</p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <select
                      value={selectedRecipeId}
                      onChange={(e) => resetStationsForRecipe(e.target.value)}
                      aria-label="Ganti resep pesanan"
                      className="px-3 py-2 rounded-lg bg-[#2E2520] border border-[#493B33] text-xs font-semibold text-white focus:outline-none cursor-pointer"
                    >
                      {BARISTA_RECIPES.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.name}
                        </option>
                      ))}
                    </select>

                    <button
                      type="button"
                      onClick={() => resetStationsForRecipe()}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#2E2520] hover:bg-[#3B302A] text-xs font-semibold text-white cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Reset Meja</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setScreen('GUIDE')}
                      className="px-3 py-2 rounded-lg border border-white/20 hover:bg-white/10 text-xs font-semibold text-white cursor-pointer"
                    >
                      Panduan
                    </button>
                  </div>
                </div>

                {/* INTERACTIVE VISUAL VIDEO-GAME COUNTERTOP VIEWPORT */}
                <div className="rounded-2xl bg-gradient-to-b from-[#2A201B] via-[#211915] to-[#17110E] border-2 border-[#3C2E26] p-5 sm:p-6 text-white shadow-xl">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-white/10">
                    <div className="flex items-center gap-2">
                      <Gamepad2 className="w-4 h-4 text-[#E59A4B]" />
                      <span className="font-display text-sm font-bold">
                        Visual Meja Barista Live
                      </span>
                    </div>
                    <span className="font-mono text-xs text-[#F4DFC6]">
                      {pourFx ? `AKSI: ${pourFx.label}` : 'SIAP MERACIK'}
                    </span>
                  </div>

                  {/* 4 Live Animated Stations */}
                  <div className="mt-5 grid grid-cols-2 lg:grid-cols-4 gap-4 items-end">
                    {/* VISUAL 1: Digital Scale Pouring Bowl */}
                    <div className="bg-[#140F0D] border border-white/10 rounded-xl p-4 flex flex-col items-center justify-between min-h-[210px] relative overflow-hidden">
                      <span className="font-mono text-[10px] text-[#9BC4A4] self-start">
                        01. TIMBANGAN
                      </span>

                      <div className="relative w-28 h-28 flex items-end justify-center">
                        {/* Pouring stream animation into bowl */}
                        {pourFx?.target === 'scale' && (
                          <div
                            key={pourFx.key}
                            className="animate-myuho-pour absolute top-0 left-1/2 -translate-x-1/2 w-2.5 h-16 rounded-full"
                            style={{ backgroundColor: pourFx.color }}
                          />
                        )}

                        {/* Weighing Bowl SVG */}
                        <svg viewBox="0 0 120 100" className="w-28 h-24">
                          <path
                            d="M22 44 L98 44 L86 72 C84 76 78 78 60 78 C42 78 36 76 34 72 Z"
                            fill="#2C2420"
                            stroke="#8E7E74"
                            strokeWidth="2.5"
                          />
                          {/* Filled ingredient layer inside bowl */}
                          {scaleFillPercent > 0 && (
                            <rect
                              x="33"
                              y={72 - Math.round((scaleFillPercent / 100) * 24)}
                              width="54"
                              height={Math.round((scaleFillPercent / 100) * 24)}
                              rx="4"
                              fill={activeSpec.colorHex}
                              opacity="0.92"
                            />
                          )}
                          {/* Digital Scale Platform Base */}
                          <rect x="14" y="80" width="92" height="16" rx="4" fill="#3B322D" />
                          <rect x="34" y="84" width="52" height="9" rx="2" fill="#182B1D" />
                        </svg>
                      </div>

                      <div className="w-full text-center font-mono text-xs bg-[#182B1D] text-[#7BF1A8] py-1 px-2 rounded border border-[#2C4B34] tabular-nums">
                        {weighedAmounts[activeScaleIngredient] || 0} {activeSpec.unitLabel}
                      </div>
                    </div>

                    {/* VISUAL 2: 9-Bar Espresso Machine */}
                    <div className="bg-[#140F0D] border border-white/10 rounded-xl p-4 flex flex-col items-center justify-between min-h-[210px] relative overflow-hidden">
                      <span className="font-mono text-[10px] text-[#E59A4B] self-start">
                        02. MESIN ESPRESSO
                      </span>

                      <div className="relative w-28 h-28 flex items-center justify-center">
                        {/* Steam wisps when brewing or done */}
                        {(isBrewing || espressoDone) && (
                          <div className="animate-myuho-steam absolute -top-1 left-1/2 -translate-x-1/2 flex gap-2 pointer-events-none">
                            <span className="w-2 h-5 rounded-full bg-white/35 blur-[2px]" />
                            <span className="w-2.5 h-6 rounded-full bg-white/30 blur-[2px]" />
                          </div>
                        )}

                        <svg viewBox="0 0 120 110" className="w-28 h-28">
                          {/* Machine Frame */}
                          <rect x="18" y="14" width="84" height="32" rx="6" fill="#463932" stroke="#9D8B80" strokeWidth="2" />
                          {/* 9-Bar Gauge */}
                          <circle cx="60" cy="30" r="10" fill="#FAF9F6" stroke="#C68B45" strokeWidth="2" />
                          <line
                            x1="60"
                            y1="30"
                            x2={isBrewing ? 66 : espressoDone ? 63 : 54}
                            y2={isBrewing ? 24 : espressoDone ? 25 : 35}
                            stroke="#D14933"
                            strokeWidth="2"
                            strokeLinecap="round"
                          />
                          {/* Portafilter Grouphead */}
                          <rect x="44" y="46" width="32" height="10" rx="2" fill="#2A221E" />
                          <rect x="76" y="49" width="24" height="4" rx="2" fill="#181210" />
                          {/* Twin Espresso Streams while Brewing */}
                          {isBrewing && (
                            <>
                              <rect x="53" y="56" width="3" height="22" fill="#6F3718" />
                              <rect x="64" y="56" width="3" height="22" fill="#6F3718" />
                            </>
                          )}
                          {/* Espresso Shot Pitcher */}
                          <path
                            d="M42 74 L78 74 L73 98 L47 98 Z"
                            fill="rgba(255,255,255,0.12)"
                            stroke="#A89B92"
                            strokeWidth="2"
                          />
                          {/* Shot fill + Crema */}
                          {(isBrewing || espressoDone) && (
                            <>
                              <rect
                                x="46"
                                y={espressoDone ? 79 : 86}
                                width="28"
                                height={espressoDone ? 18 : 11}
                                rx="2"
                                fill="#4E2511"
                              />
                              <rect
                                x="46"
                                y={espressoDone ? 77 : 84}
                                width="28"
                                height="3"
                                rx="1"
                                fill="#D89B56"
                              />
                            </>
                          )}
                        </svg>
                      </div>

                      <div className="w-full text-center font-mono text-xs bg-[#261D18] text-[#F4DFC6] py-1 px-2 rounded border border-white/10 tabular-nums">
                        {espressoDone
                          ? `Siap (${brewSeconds} dtk)`
                          : isBrewing
                          ? `Brewing... ${brewSeconds} dtk`
                          : currentRecipe.needsEspresso
                          ? `Kopi: ${weighedAmounts.kopi || 0}g`
                          : 'Tidak Perlu Espresso'}
                      </div>
                    </div>

                    {/* VISUAL 3: Hand Frother Mixing Pitcher */}
                    <div className="bg-[#140F0D] border border-white/10 rounded-xl p-4 flex flex-col items-center justify-between min-h-[210px] relative overflow-hidden">
                      <span className="font-mono text-[10px] text-[#7BD18B] self-start">
                        03. HAND FROTHER
                      </span>

                      <div className="relative w-28 h-28 flex items-end justify-center">
                        {/* Pouring stream into pitcher */}
                        {pourFx?.target === 'frother' && (
                          <div
                            key={pourFx.key}
                            className="animate-myuho-pour absolute top-0 left-1/2 -translate-x-1/2 w-2.5 h-16 rounded-full z-10"
                            style={{ backgroundColor: pourFx.color }}
                          />
                        )}

                        <svg viewBox="0 0 120 110" className="w-28 h-28">
                          {/* Motorized Frother Wand Handle */}
                          <rect
                            x="55"
                            y={isFrothing ? 14 : 6}
                            width="10"
                            height="22"
                            rx="3"
                            fill="#3E6B48"
                          />
                          <line
                            x1="60"
                            y1={isFrothing ? 36 : 28}
                            x2="60"
                            y2={isFrothing ? 78 : 54}
                            stroke="#CBD5E1"
                            strokeWidth="2.5"
                          />
                          {/* Frother Whisk Coil */}
                          <ellipse
                            cx="60"
                            cy={isFrothing ? 80 : 56}
                            rx="9"
                            ry="3.5"
                            fill="none"
                            stroke="#E2E8F0"
                            strokeWidth="2"
                            className={isFrothing ? 'animate-myuho-vortex origin-center' : ''}
                          />

                          {/* Glass Mixing Pitcher */}
                          <path
                            d="M32 42 L88 42 L82 98 C82 101 78 103 60 103 C42 103 38 101 38 98 Z"
                            fill="rgba(255,255,255,0.08)"
                            stroke="#A89B92"
                            strokeWidth="2"
                          />

                          {/* Dissolved Liquid & Creamy Foam Inside Pitcher */}
                          {frotherBowlAdded.length > 0 && (
                            <>
                              <path
                                d="M36 62 L84 62 L80 99 L40 99 Z"
                                fill={frotherLiquidColor}
                                opacity="0.92"
                              />
                              {frothProgress >= 20 && (
                                <ellipse
                                  cx="60"
                                  cy="62"
                                  rx="24"
                                  ry={frothProgress >= 80 ? 5 : 3}
                                  fill="#FFF6EA"
                                  opacity="0.9"
                                />
                              )}
                            </>
                          )}
                        </svg>
                      </div>

                      <div className="w-full text-center font-mono text-xs bg-[#261D18] text-[#7BF1A8] py-1 px-2 rounded border border-white/10 tabular-nums">
                        Larut: {frothProgress}%
                      </div>
                    </div>

                    {/* VISUAL 4: Central Myuho Cup + Ice Cubes + Espresso Cascade + Sealer */}
                    <div className="bg-[#140F0D] border border-[#E59A4B]/35 rounded-xl p-4 flex flex-col items-center justify-between min-h-[210px] relative overflow-hidden">
                      <span className="font-mono text-[10px] text-[#F4DFC6] self-start">
                        04. HASIL CUP & SEALER
                      </span>

                      <div className="relative w-32 h-32 flex items-end justify-center">
                        {/* Pouring Base or Espresso Cascade */}
                        {(pourFx?.target === 'cup_base' ||
                          pourFx?.target === 'cup_espresso') && (
                          <div
                            key={pourFx.key}
                            className="animate-myuho-pour absolute top-0 left-1/2 -translate-x-1/2 w-3 h-20 rounded-full z-20"
                            style={{ backgroundColor: pourFx.color }}
                          />
                        )}

                        <svg viewBox="0 0 130 125" className="w-32 h-32">
                          {/* Straw after Sealed */}
                          {cupSealed && (
                            <rect
                              x="72"
                              y="4"
                              width="6"
                              height="96"
                              rx="2"
                              fill="#3E6B48"
                              transform="rotate(8 75 50)"
                            />
                          )}

                          {/* Sealer Press Lid Arm */}
                          {cupSealed && (
                            <g className="animate-myuho-sealer">
                              <rect x="30" y="29" width="70" height="6" rx="3" fill="#E59A4B" />
                              <rect x="26" y="24" width="78" height="5" rx="2" fill="#3E6B48" />
                            </g>
                          )}

                          {/* Clear Cup Outline */}
                          <path
                            d="M34 34 L96 34 L86 112 C85 115 80 117 65 117 C50 117 45 115 44 112 Z"
                            fill="rgba(255,255,255,0.08)"
                            stroke="#E5DCD2"
                            strokeWidth="2.5"
                          />

                          {/* Layer 1: Base Frother Liquid */}
                          {cupHasFrotherBase && (
                            <path
                              d="M39 58 L91 58 L84 113 L46 113 Z"
                              fill={currentRecipe.drinkColorHex}
                              opacity="0.9"
                            />
                          )}

                          {/* Layer 2: Shot Espresso Cascade Layer */}
                          {cupHasEspresso && (
                            <path
                              d="M37 42 L93 42 L91 66 L39 66 Z"
                              fill="#4D2612"
                              opacity="0.88"
                            />
                          )}

                          {/* Falling Crystal Ice Cubes */}
                          {cupHasIce && (
                            <g className="animate-myuho-ice">
                              <rect
                                x="44"
                                y="88"
                                width="13"
                                height="13"
                                rx="3"
                                fill="#D8F0FD"
                                stroke="#8ECAE6"
                                strokeWidth="1.5"
                                opacity="0.85"
                              />
                              <rect
                                x="61"
                                y="92"
                                width="14"
                                height="14"
                                rx="3"
                                fill="#E3F4FE"
                                stroke="#8ECAE6"
                                strokeWidth="1.5"
                                opacity="0.88"
                              />
                              <rect
                                x="72"
                                y="76"
                                width="12"
                                height="12"
                                rx="3"
                                fill="#CBE8F8"
                                stroke="#8ECAE6"
                                strokeWidth="1.5"
                                opacity="0.82"
                              />
                              <rect
                                x="48"
                                y="72"
                                width="13"
                                height="13"
                                rx="3"
                                fill="#E3F4FE"
                                stroke="#8ECAE6"
                                strokeWidth="1.5"
                                opacity="0.85"
                              />
                            </g>
                          )}

                          {/* Myuho Cup Emblem */}
                          <circle cx="65" cy="82" r="10" fill="#1C1613" opacity="0.72" />
                          <text
                            x="65"
                            y="85"
                            textAnchor="middle"
                            fontSize="7"
                            fontWeight="bold"
                            fill="#F4DFC6"
                          >
                            MYUHO
                          </text>
                        </svg>
                      </div>

                      <div className="w-full text-center font-mono text-xs bg-[#261D18] text-[#F4DFC6] py-1 px-2 rounded border border-white/10">
                        {cupSealed ? 'Cup Ter-Seal + Sedotan' : 'Merakit Minuman'}
                      </div>
                    </div>
                  </div>
                </div>

                {/* 4 Interactive Control Stations Below Visual Stage */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                  {/* Control 1: Digital Scale */}
                  <div className="lg:col-span-5 bg-white rounded-2xl border border-[#E2DDD3] p-5 space-y-4">
                    <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#EFECE5]">
                      <div className="flex items-center gap-2">
                        <Scale className="w-4 h-4 text-[#3E6B48]" />
                        <h3 className="font-display text-base font-bold text-[#1C1613]">
                          1. Alat Timbang Gramasi
                        </h3>
                      </div>
                      <span className="text-[11px] font-mono text-[#665B53]">DIGITAL 0.1g</span>
                    </div>

                    <div className="p-4 rounded-xl bg-[#18211A] text-[#D7F4DD] flex items-center justify-between gap-3">
                      <div>
                        <p className="text-[11px] text-[#9BC4A4] font-mono">
                          BAHAN AKTIF: {activeSpec.name.toUpperCase()}
                        </p>
                        <p className="font-mono text-3xl font-bold tabular-nums mt-0.5">
                          {weighedAmounts[activeScaleIngredient] || 0}{' '}
                          <span className="text-base font-medium">{activeSpec.unitLabel}</span>
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => tareScaleIngredient(activeScaleIngredient)}
                        className="px-3 py-1.5 rounded-lg bg-[#2D4031] hover:bg-[#3A5340] text-xs font-mono font-bold text-white cursor-pointer"
                      >
                        TARE (0)
                      </button>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {BARISTA_INGREDIENTS.map((ing) => {
                        const qty = weighedAmounts[ing.id] || 0;
                        const isActive = activeScaleIngredient === ing.id;
                        return (
                          <button
                            key={ing.id}
                            type="button"
                            onClick={() => setActiveScaleIngredient(ing.id)}
                            className={`p-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                              isActive
                                ? 'border-[#3E6B48] bg-[#EFF5F0]'
                                : 'border-[#E2DDD3] bg-[#FAF9F6] hover:bg-[#EFECE5]'
                            }`}
                          >
                            <p className="text-[11px] font-bold text-[#1C1613] truncate">
                              {ing.name}
                            </p>
                            <p className="font-mono text-xs font-semibold text-[#3E6B48] tabular-nums mt-0.5">
                              {qty} {ing.unitLabel}
                            </p>
                          </button>
                        );
                      })}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      {(activeSpec.id === 'es_batu'
                        ? [50, 100, 250]
                        : activeSpec.id === 'susu'
                        ? [10, 20, 60]
                        : [1, 5, 6, 12, 20]
                      ).map((amt) => (
                        <button
                          key={amt}
                          type="button"
                          onClick={() => addWeight(activeScaleIngredient, amt)}
                          className="px-3 py-2 rounded-lg bg-[#3E6B48] hover:bg-[#335A3C] text-white font-mono text-xs font-semibold transition-colors cursor-pointer"
                        >
                          +{amt}
                          {activeSpec.unitLabel}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Controls 2, 3, 4 */}
                  <div className="lg:col-span-7 space-y-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      {/* Control 2: Espresso Machine */}
                      <div className="bg-white rounded-2xl border border-[#E2DDD3] p-5 space-y-4">
                        <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#EFECE5]">
                          <div className="flex items-center gap-2">
                            <Flame className="w-4 h-4 text-[#B86B25]" />
                            <h3 className="font-display text-base font-bold text-[#1C1613]">
                              2. Mesin Kopi Espresso
                            </h3>
                          </div>
                          <span className="font-mono text-[11px] text-[#665B53]">9 BAR</span>
                        </div>

                        <div className="p-3.5 rounded-xl bg-[#FAF9F6] border border-[#E6E0D6] space-y-2">
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-[#5C5048]">Kopi 70:30 Terukur:</span>
                            <span className="font-mono font-bold text-[#1C1613] tabular-nums">
                              {weighedAmounts.kopi || 0} g
                            </span>
                          </div>
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-[#5C5048]">Timer Ekstraksi:</span>
                            <span
                              className={`font-mono font-bold tabular-nums ${
                                brewSeconds >= 22 && brewSeconds <= 31
                                  ? 'text-[#3E6B48]'
                                  : 'text-[#B86B25]'
                              }`}
                            >
                              {brewSeconds} dtk (Ideal 25–30 dtk)
                            </span>
                          </div>

                          <div className="h-2.5 rounded-full bg-[#E6E0D6] overflow-hidden">
                            <div
                              className={`h-full transition-all duration-150 ${
                                brewSeconds >= 22 && brewSeconds <= 31
                                  ? 'bg-[#3E6B48]'
                                  : 'bg-[#B86B25]'
                              }`}
                              style={{ width: `${Math.min(100, (brewSeconds / 36) * 100)}%` }}
                            />
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={handleToggleBrew}
                          disabled={espressoDone || (weighedAmounts.kopi || 0) <= 0}
                          className={`w-full py-2.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer disabled:opacity-45 ${
                            isBrewing
                              ? 'bg-[#B86B25] hover:bg-[#9C581B] text-white'
                              : espressoDone
                              ? 'bg-[#E4F2E7] text-[#275230]'
                              : 'bg-[#1C1613] hover:bg-[#322722] text-white'
                          }`}
                        >
                          {espressoDone
                            ? 'Shot Espresso Siap Dituang'
                            : isBrewing
                            ? 'Hentikan Ekstraksi (Stop)'
                            : (weighedAmounts.kopi || 0) <= 0
                            ? 'Timbang Kopi 70:30 Dulu (12g)'
                            : 'Pasang Portafilter & Brew'}
                        </button>
                      </div>

                      {/* Control 3: Hand Frother */}
                      <div className="bg-white rounded-2xl border border-[#E2DDD3] p-5 space-y-4">
                        <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#EFECE5]">
                          <div className="flex items-center gap-2">
                            <Wind className="w-4 h-4 text-[#3E6B48]" />
                            <h3 className="font-display text-base font-bold text-[#1C1613]">
                              3. Hand Frother Mixer
                            </h3>
                          </div>
                          <span className="font-mono text-[11px] text-[#665B53]">
                            {frothProgress}% LARUT
                          </span>
                        </div>

                        <div className="space-y-2">
                          <p className="text-[11px] font-medium text-[#5C5048]">
                            Tuang bahan yang sudah ditimbang ke pitcher mixer:
                          </p>
                          <div className="flex flex-wrap gap-1.5">
                            {(['gula_aren', 'creamer', 'susu', 'matcha', 'syrup', 'moka', 'teh', 'kopi'] as const).map(
                              (ingId) => {
                                const w = weighedAmounts[ingId] || 0;
                                if (w <= 0) return null;
                                const added = frotherBowlAdded.includes(ingId);
                                const label =
                                  BARISTA_INGREDIENTS.find((i) => i.id === ingId)?.name || ingId;
                                return (
                                  <button
                                    key={ingId}
                                    type="button"
                                    onClick={() => handleAddToFrotherBowl(ingId)}
                                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                                      added
                                        ? 'bg-[#E4F2E7] text-[#275230] border border-[#BBDAC1]'
                                        : 'bg-[#FAF9F6] text-[#1C1613] border border-[#D8D1C5] hover:bg-[#EFECE5]'
                                    }`}
                                  >
                                    {added ? '✓ ' : '+ '}
                                    {label} ({w})
                                  </button>
                                );
                              }
                            )}
                            {Object.entries(weighedAmounts).every(
                              ([k, v]) => k === 'es_batu' || v <= 0
                            ) && (
                              <span className="text-[11px] text-[#8D8178]">
                                Belum ada bahan pelarut/sirup/gula yang ditimbang.
                              </span>
                            )}
                          </div>

                          <div className="h-2.5 rounded-full bg-[#E6E0D6] overflow-hidden mt-2">
                            <div
                              className="h-full bg-[#3E6B48] transition-all duration-150"
                              style={{ width: `${frothProgress}%` }}
                            />
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={handleRunFrother}
                          disabled={
                            frotherBowlAdded.length === 0 || isFrothing || frothProgress >= 100
                          }
                          className={`w-full py-2.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer disabled:opacity-45 ${
                            frothProgress >= 100
                              ? 'bg-[#E4F2E7] text-[#275230]'
                              : 'bg-[#3E6B48] hover:bg-[#335A3C] text-white'
                          }`}
                        >
                          {frothProgress >= 100
                            ? 'Larutan Creamy 100% Siap'
                            : isFrothing
                            ? 'Mengaduk dengan Frother...'
                            : 'Nyalakan Frother (Larutkan Bahan)'}
                        </button>
                      </div>
                    </div>

                    {/* Control 4: Cup Assembly, Sealer & Serve */}
                    <div className="bg-white rounded-2xl border border-[#E2DDD3] p-5 space-y-4">
                      <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#EFECE5]">
                        <div className="flex items-center gap-2">
                          <CupSoda className="w-4 h-4 text-[#B86B25]" />
                          <h3 className="font-display text-base font-bold text-[#1C1613]">
                            4. Tuang ke Cup, Es Batu 250g & Mesin Sealer
                          </h3>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                        <button
                          type="button"
                          disabled={(weighedAmounts.es_batu || 0) <= 0 || cupHasIce}
                          onClick={() => {
                            playBaristaTone('ice', muted);
                            setCupHasIce(true);
                          }}
                          className={`p-3 rounded-xl border text-xs font-semibold text-left transition-colors cursor-pointer disabled:opacity-45 ${
                            cupHasIce
                              ? 'border-[#3E6B48] bg-[#EFF5F0] text-[#275230]'
                              : 'border-[#D8D1C5] bg-[#FAF9F6] hover:bg-[#EFECE5] text-[#1C1613]'
                          }`}
                        >
                          <p>1. Tuang Es Batu</p>
                          <p className="text-[11px] font-mono mt-0.5">
                            {cupHasIce
                              ? `✓ ${weighedAmounts.es_batu}g`
                              : `${weighedAmounts.es_batu || 0}g / 250g`}
                          </p>
                        </button>

                        <button
                          type="button"
                          disabled={frothProgress < 50 || cupHasFrotherBase}
                          onClick={() => {
                            playBaristaTone('pour', muted);
                            triggerPourVisual(
                              'cup_base',
                              currentRecipe.drinkColorHex,
                              'Tuang Base Frother'
                            );
                            setCupHasFrotherBase(true);
                          }}
                          className={`p-3 rounded-xl border text-xs font-semibold text-left transition-colors cursor-pointer disabled:opacity-45 ${
                            cupHasFrotherBase
                              ? 'border-[#3E6B48] bg-[#EFF5F0] text-[#275230]'
                              : 'border-[#D8D1C5] bg-[#FAF9F6] hover:bg-[#EFECE5] text-[#1C1613]'
                          }`}
                        >
                          <p>2. Tuang Base Frother</p>
                          <p className="text-[11px] font-mono mt-0.5">
                            {cupHasFrotherBase ? '✓ Dituang' : 'Hasil Frother'}
                          </p>
                        </button>

                        <button
                          type="button"
                          disabled={!espressoDone || cupHasEspresso}
                          onClick={() => {
                            playBaristaTone('pour', muted);
                            triggerPourVisual('cup_espresso', '#4D2612', 'Tuang Shot Espresso');
                            setCupHasEspresso(true);
                          }}
                          className={`p-3 rounded-xl border text-xs font-semibold text-left transition-colors cursor-pointer disabled:opacity-45 ${
                            cupHasEspresso
                              ? 'border-[#3E6B48] bg-[#EFF5F0] text-[#275230]'
                              : 'border-[#D8D1C5] bg-[#FAF9F6] hover:bg-[#EFECE5] text-[#1C1613]'
                          }`}
                        >
                          <p>3. Tuang Espresso</p>
                          <p className="text-[11px] font-mono mt-0.5">
                            {cupHasEspresso
                              ? '✓ Dituang'
                              : espressoDone
                              ? 'Siap Tuang'
                              : 'Belum Brew'}
                          </p>
                        </button>

                        <button
                          type="button"
                          disabled={cupSealed}
                          onClick={() => {
                            playBaristaTone('seal', muted);
                            setCupSealed(true);
                          }}
                          className={`p-3 rounded-xl border text-xs font-semibold text-left transition-colors cursor-pointer disabled:opacity-45 ${
                            cupSealed
                              ? 'border-[#3E6B48] bg-[#EFF5F0] text-[#275230]'
                              : 'border-[#D8D1C5] bg-[#FAF9F6] hover:bg-[#EFECE5] text-[#1C1613]'
                          }`}
                        >
                          <p>4. Press Sealer</p>
                          <p className="text-[11px] font-mono mt-0.5">
                            {cupSealed ? '✓ Sealed + Sedotan' : 'Klik Seal Cup'}
                          </p>
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => void handleServeDrink()}
                        className="w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-lg bg-[#3E6B48] hover:bg-[#335A3C] text-white text-sm font-semibold transition-colors cursor-pointer"
                      >
                        <Coffee className="w-4 h-4" />
                        <span>Sajikan Minuman & Selesaikan Menu</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* VICTORY COMPLETION POP-UP MODAL: Congratulate + Wish Useful Knowledge + 10% Discount Order CTA */}
      {completionResult && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-[2px]">
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Selamat Menu Selesai Diracik"
            className="w-full max-w-lg bg-[#FAF9F6] rounded-2xl border border-[#DFD9CE] shadow-2xl overflow-hidden"
          >
            <div className="px-6 py-5 bg-[#1C1613] text-white flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold text-[#E59A4B] flex items-center gap-1.5">
                  <Award className="w-4 h-4" />
                  <span>Menu Selesai Diracik: {currentRecipe.name}</span>
                </p>
                <h2 className="font-display text-2xl font-bold mt-1">
                  {completionResult.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setCompletionResult(null)}
                aria-label="Tutup pop-up hasil"
                className="w-8 h-8 rounded-lg hover:bg-white/10 text-white/80 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-5 max-h-[75vh] overflow-y-auto">
              {/* Warm Greeting + Useful Knowledge Wish */}
              <div className="p-4 rounded-xl bg-[#E4F2E7] border border-[#BBDAC1] text-[#1F4A28] space-y-1">
                <p className="text-sm font-bold flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 shrink-0" />
                  <span>Selamat! Kamu berhasil meracik {currentRecipe.name}</span>
                </p>
                <p className="text-xs leading-relaxed">
                  Semoga ilmu meracik kopinya bermanfaat dan berkah selalu ya! Skor akurasi racikanmu:{' '}
                  <strong className="font-mono">{completionResult.score}/100</strong>.
                </p>
              </div>

              {/* Breakdown */}
              <ul className="space-y-1.5 text-xs text-[#4D413A]">
                {completionResult.feedback.map((line) => (
                  <li
                    key={line}
                    className="px-3 py-2 rounded-lg bg-white border border-[#E6E0D6]"
                  >
                    {line}
                  </li>
                ))}
              </ul>

              {/* 10% Game Completion Order Offer */}
              <div className="p-4 rounded-xl bg-white border-2 border-[#3E6B48]/40 space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold text-[#3E6B48]">
                      HADIAH BERMAIN SIMULATOR · DISKON {GAME_REWARD_DISCOUNT_PERCENT}%
                    </p>
                    <p className="font-display text-base font-bold text-[#1C1613] mt-0.5">
                      Pesan {activeMenuPricing.name} Buatanmu Sekarang!
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-mono text-xs text-[#8D8178] line-through tabular-nums">
                      {formatRupiah(activeMenuPricing.price)}
                    </p>
                    <p className="font-mono text-lg font-bold text-[#3E6B48] tabular-nums">
                      {formatRupiah(discountedPreviewPrice)}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={completionResult.isGeneratingReward}
                  onClick={() => {
                    onOrderCraftedDrink(currentRecipe.id, completionResult.reward);
                    setCompletionResult(null);
                  }}
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-lg bg-[#3E6B48] hover:bg-[#335A3C] disabled:opacity-50 text-white text-sm font-semibold transition-colors cursor-pointer"
                >
                  <ShoppingBag className="w-4 h-4" />
                  <span>
                    {completionResult.isGeneratingReward
                      ? 'Menyiapkan Voucher Diskon 10%...'
                      : `Pesan ${activeMenuPricing.name} (Diskon 10%)`}
                  </span>
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setCompletionResult(null);
                    resetStationsForRecipe();
                    setScreen('PLAYING');
                  }}
                  className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-[#D8D1C5] bg-white hover:bg-[#EFECE5] text-[#1C1613] text-xs font-semibold transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Racik Lagi</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setCompletionResult(null);
                    setScreen('GUIDE');
                  }}
                  className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-[#D8D1C5] bg-white hover:bg-[#EFECE5] text-[#1C1613] text-xs font-semibold transition-colors cursor-pointer"
                >
                  <span>Ganti Menu / Panduan</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Buku Resep Lengkap Modal */}
      {showRecipeBook && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[1px]">
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Buku Resep Lengkap Myuho Cafe"
            className="w-full max-w-3xl max-h-[85vh] bg-[#FAF9F6] rounded-2xl border border-[#E2DDD3] shadow-2xl flex flex-col overflow-hidden"
          >
            <div className="px-6 py-4 bg-white border-b border-[#E6E0D6] flex items-center justify-between gap-4 shrink-0">
              <div className="flex items-center gap-2.5">
                <BookOpen className="w-5 h-5 text-[#B86B25]" />
                <div>
                  <h2 className="font-display text-lg font-bold text-[#1C1613]">
                    Buku Resep Lengkap Myuho Cafe ({BARISTA_RECIPES.length} Menu)
                  </h2>
                  <p className="text-xs text-[#5C5048]">
                    Takaran gramasi bahan baku dan langkah penggunaan alat barista
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowRecipeBook(false)}
                aria-label="Tutup buku resep"
                className="w-8 h-8 rounded-lg hover:bg-[#EFECE5] flex items-center justify-center text-[#5C5048] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-4">
              {BARISTA_RECIPES.map((recipe) => (
                <div
                  key={recipe.id}
                  className="bg-white rounded-xl border border-[#E2DDD3] p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#EFECE5]">
                    <div>
                      <span className="text-[11px] text-[#665B53]">
                        {recipe.category}
                        {recipe.badge ? ` · ${recipe.badge}` : ''}
                      </span>
                      <h3 className="font-display text-base font-bold text-[#1C1613]">
                        {recipe.name}
                      </h3>
                    </div>

                    {isUnlocked && (
                      <button
                        type="button"
                        onClick={() => {
                          handleStartPlaying(recipe.id);
                          setShowRecipeBook(false);
                        }}
                        className="px-3 py-1.5 rounded-lg bg-[#3E6B48] hover:bg-[#335A3C] text-white text-xs font-semibold cursor-pointer"
                      >
                        Praktikkan Resep Ini
                      </button>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-2 text-xs font-mono">
                    {recipe.needsEspresso && (
                      <span className="px-2.5 py-1 rounded bg-[#FAF9F6] border border-[#E2DDD3] text-[#1C1613]">
                        Kopi 70:30: {recipe.coffeeGrams}g (Mesin Espresso)
                      </span>
                    )}
                    {recipe.frotherIngredients.map((fi) => (
                      <span
                        key={fi.ingredientId}
                        className="px-2.5 py-1 rounded bg-[#FAF9F6] border border-[#E2DDD3] text-[#1C1613]"
                      >
                        {fi.label}: {fi.targetAmount}
                        {fi.unit}
                      </span>
                    ))}
                    <span className="px-2.5 py-1 rounded bg-[#FAF9F6] border border-[#E2DDD3] text-[#1C1613]">
                      Es Batu: {recipe.iceGrams}g
                    </span>
                  </div>

                  <ol className="list-decimal list-inside space-y-1 text-xs text-[#5C5048]">
                    {recipe.stepsGuide.map((stepText) => (
                      <li key={stepText}>{stepText}</li>
                    ))}
                  </ol>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
