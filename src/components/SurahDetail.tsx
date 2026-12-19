import { useState, useEffect, useRef, useCallback } from 'react';
import type { SurahDetail as SurahDetailType, TafsirAyat } from '../types';
import { fetchSurahDetail, fetchTafsir } from '../api';
import { AyatCard } from './AyatCard';

/**
 * Pilihan qari: '01' sampai '05' (urutan sesuai data audio dari API equran.id).
 */
const QARI_ID = '02';

interface SurahDetailProps {
  nomor: number;
  onSelectSurah: (nomor: number) => void;
}

export function SurahDetail({ nomor, onSelectSurah }: SurahDetailProps) {
  const [detail, setDetail] = useState<SurahDetailType | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tafsirMap, setTafsirMap] = useState<Map<number, string>>(new Map());
  const [expandedTafsir, setExpandedTafsir] = useState<number | null>(null);

  // Menggunakan elemen HTML audio yang tersembunyi
  const audioEl = useRef<HTMLAudioElement | null>(null);
  const [playingAyah, setPlayingAyah] = useState<number | null>(null);
  const [autoPlay, setAutoPlay] = useState(true); // lanjut otomatis ke ayat berikutnya
  const followRef = useRef(false); // true = layar ikut menggulir ke ayat yang diputar

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      try {
        setLoading(true);
        setError(null);
        setPlayingAyah(null);
        setExpandedTafsir(null);
        setTafsirMap(new Map());

        const [surahData, tafsirData] = await Promise.all([
          fetchSurahDetail(nomor),
          fetchTafsir(nomor).catch(() => [] as TafsirAyat[]),
        ]);

        if (cancelled) return;

        setDetail(surahData);

        const map = new Map<number, string>();
        for (const t of tafsirData) {
          if (t?.tafsir?.kemenag?.short) {
            map.set(t.nomorAyat, t.tafsir.kemenag.short);
          }
        }
        setTafsirMap(map);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Terjadi kesalahan');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    load();

    return () => {
      cancelled = true;
      if (audioEl.current) {
        audioEl.current.pause();
        audioEl.current.src = '';
      }
    };
  }, [nomor]);

  const playAyah = useCallback(
    (ayahNumber: number, audioUrl: string, follow = false) => {
      if (!audioEl.current) return;

      if (playingAyah === ayahNumber) {
        audioEl.current.pause();
        setPlayingAyah(null);
        return;
      }

      followRef.current = follow;
      audioEl.current.src = audioUrl;
      setPlayingAyah(ayahNumber);

      audioEl.current.play().catch((err: unknown) => {
        // AbortError = diganti ke ayat lain saat masih memuat; itu bukan kegagalan
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setPlayingAyah(null);
      });
    },
    [playingAyah]
  );

  // Gulir otomatis ke ayat yang sedang dibacakan
  useEffect(() => {
    if (playingAyah === null || !followRef.current) return;
    document
      .getElementById(`ayah-${playingAyah}`)
      ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [playingAyah]);

  const toggleTafsir = useCallback((ayahNumber: number) => {
    setExpandedTafsir((prev) => (prev === ayahNumber ? null : ayahNumber));
  }, []);

  /* --- Loading --- */
  if (loading) {
    return (
      <div className="loading-container">
        <div className="spinner" />
        <p className="loading-text">Memuat surah…</p>
      </div>
    );
  }

  /* --- Error --- */
  if (error || !detail) {
    return (
      <div className="error-container">
        <div className="error-icon">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="28" height="28">
            <circle cx="12" cy="12" r="10" />
            <path d="M12 8v4" />
            <path d="M12 16h.01" />
          </svg>
        </div>
        <p className="error-message">{error || 'Surah tidak ditemukan'}</p>
        <button
          className="btn-retry"
          onClick={() => window.location.reload()}
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M1 4v6h6" />
            <path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10" />
          </svg>
          Coba Lagi
        </button>
      </div>
    );
  }

  const isMakkiyah = detail.tempatTurun === 'Mekah';
  const ayatList = detail.ayat || [];

  // Saat satu ayat selesai: lanjut ke ayat berikutnya (jika dinyalakan)
  const handleEnded = () => {
    if (playingAyah === null || !autoPlay) {
      setPlayingAyah(null);
      return;
    }
    const idx = ayatList.findIndex((a) => a.nomorAyat === playingAyah);
    const next = idx >= 0 ? ayatList[idx + 1] : undefined;
    const url = next?.audio[QARI_ID];
    if (next && url) {
      playAyah(next.nomorAyat, url, true);
    } else {
      setPlayingAyah(null); // sudah ayat terakhir
    }
  };

  // Tombol "Putar Surah" / "Hentikan"
  const handlePlayAll = () => {
    if (playingAyah !== null) {
      audioEl.current?.pause();
      setPlayingAyah(null);
      return;
    }
    const first = ayatList[0];
    const url = first?.audio[QARI_ID];
    if (first && url) {
      setAutoPlay(true);
      playAyah(first.nomorAyat, url, true);
    }
  };

  return (
    <>
      {/* Elemen audio tersembunyi untuk stabilitas HP */}
      <audio
        ref={audioEl}
        preload="auto"
        onEnded={handleEnded}
        onError={() => setPlayingAyah(null)}
        style={{ display: 'none' }}
      />

      {/* Header surah */}
      <div className="surah-detail-header">
        <div className="surah-detail-arabic">{detail.nama}</div>
        <h2 className="surah-detail-latin">{detail.namaLatin}</h2>
        <p className="surah-detail-meaning">{detail.arti}</p>
        <div className="surah-detail-meta">
          <span className={`badge ${isMakkiyah ? 'badge-makkiyah' : 'badge-madaniyah'}`}>
            {isMakkiyah ? 'Makkiyah' : 'Madaniyah'}
          </span>
          <span className="surah-detail-info">{detail.jumlahAyat} Ayat</span>
        </div>
      </div>

      {/* Pemutar surah */}
      <div className="surah-player">
        <button
          className={`player-btn ${playingAyah !== null ? 'active' : ''}`}
          onClick={handlePlayAll}
          aria-label={playingAyah !== null ? 'Hentikan audio' : 'Putar seluruh surah'}
        >
          {playingAyah !== null ? (
            <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <rect x="6" y="4" width="4" height="16" rx="1" />
              <rect x="14" y="4" width="4" height="16" rx="1" />
            </svg>
          ) : (
            <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M8 5v14l11-7z" />
            </svg>
          )}
          {playingAyah !== null ? 'Hentikan' : 'Putar Surah'}
        </button>
        <label className="player-toggle">
          <input
            type="checkbox"
            checked={autoPlay}
            onChange={(e) => setAutoPlay(e.target.checked)}
          />
          <span>Lanjut otomatis</span>
        </label>
      </div>

      {/* Bismillah */}
      {detail.nomor !== 9 && detail.nomor !== 1 && (
        <div className="bismillah">بِسْمِ اللَّهِ الرَّحْمَـٰنِ الرَّحِيمِ</div>
      )}

      {/* Daftar ayat */}
      {ayatList.map((ayah) => (
        <AyatCard
          key={ayah.nomorAyat}
          ayah={ayah}
          isPlaying={playingAyah === ayah.nomorAyat}
          onPlay={() => {
            const url = ayah.audio[QARI_ID];
            if (url) playAyah(ayah.nomorAyat, url);
          }}
          tafsirText={tafsirMap.get(ayah.nomorAyat)}
          isTafsirOpen={expandedTafsir === ayah.nomorAyat}
          onToggleTafsir={() => toggleTafsir(ayah.nomorAyat)}
        />
      ))}

      {/* Navigasi */}
      <nav className="surah-nav" aria-label="Navigasi surah">
        {detail.prev ? (
          <button className="surah-nav-btn" onClick={() => onSelectSurah(detail.prev!.nomor)}>
            <div className="surah-nav-label">Sebelumnya</div>
            <div className="surah-nav-name">{detail.prev.namaLatin} — {detail.prev.nama}</div>
          </button>
        ) : (
          <div />
        )}
        {detail.next ? (
          <button className="surah-nav-btn" onClick={() => onSelectSurah(detail.next!.nomor)}>
            <div className="surah-nav-label">Selanjutnya</div>
            <div className="surah-nav-name">{detail.next.namaLatin} — {detail.next.nama}</div>
          </button>
        ) : (
          <div />
        )}
      </nav>
    </>
  );
}
