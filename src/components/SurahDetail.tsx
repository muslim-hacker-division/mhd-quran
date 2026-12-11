import { useState, useEffect, useRef, useCallback } from 'react';
import type { SurahDetail as SurahDetailType, TafsirAyat } from '../types';
import { fetchSurahDetail, fetchTafsir } from '../api';
import { AyatCard } from './AyatCard';

interface SurahDetailProps {
  nomor: number;
  onSelectSurah: (nomor: number) => void;
}

export function SurahDetail({ nomor, onSelectSurah }: SurahDetailProps) {
  const [detail, setDetail] = useState<SurahDetailType | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tafsirMap, setTafsirMap] = useState>(new Map());
  const [expandedTafsir, setExpandedTafsir] = useState<number | null>(null);

  // Menggunakan elemen HTML audio yang tersembunyi
  const audioEl = useRef<HTMLAudioElement | null>(null);
  const [playingAyah, setPlayingAyah] = useState<number | null>(null);
  const playingAyahRef = useRef<number | null>(null);

  const stopAudio = useCallback(() => {
    if (audioEl.current) {
      audioEl.current.pause();
      audioEl.current.currentTime = 0;
    }
    playingAyahRef.current = null;
    setPlayingAyah(null);
  }, []);

  const scrollToAyah = useCallback((ayahNumber: number) => {
    window.requestAnimationFrame(() => {
      const el = document.getElementById(`ayah-${ayahNumber}`);
      el?.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      });
    });
  }, []);

  const startAyahAtIndex = useCallback(
    (index: number) => {
      const ayahs = detail?.ayat ?? [];
      if (!audioEl.current || index < 0 || index >= ayahs.length) {
        stopAudio();
        return;
      }

      const target = ayahs[index];
      const url = target.audio['01']; // Qari Abdullah Al-Juhany

      if (!url) {
        if (index + 1 < ayahs.length) {
          startAyahAtIndex(index + 1);
        } else {
          stopAudio();
        }
        return;
      }

      audioEl.current.pause();
      audioEl.current.src = url;
      playingAyahRef.current = target.nomorAyat;
      setPlayingAyah(target.nomorAyat);
      scrollToAyah(target.nomorAyat);

      audioEl.current.play().catch(() => {
        stopAudio();
      });
    },
    [detail, stopAudio, scrollToAyah]
  );

  const handleAudioEnded = useCallback(() => {
    const ayahs = detail?.ayat ?? [];
    const currentNomor = playingAyahRef.current;

    if (currentNomor === null || ayahs.length === 0) {
      stopAudio();
      return;
    }

    const currentIndex = ayahs.findIndex((a) => a.nomorAyat === currentNomor);
    const nextIndex = currentIndex + 1;

    if (currentIndex !== -1 && nextIndex < ayahs.length) {
      startAyahAtIndex(nextIndex);
    } else {
      stopAudio();
    }
  }, [detail, startAyahAtIndex, stopAudio]);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      try {
        setLoading(true);
        setError(null);
        stopAudio();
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
      stopAudio();
      if (audioEl.current) {
        audioEl.current.src = '';
      }
    };
  }, [nomor, stopAudio]);

  const playAyah = useCallback(
    (ayahNumber: number, _audioUrl: string) => {
      if (playingAyahRef.current === ayahNumber) {
        stopAudio();
        return;
      }

      const ayahs = detail?.ayat ?? [];
      const startIndex = ayahs.findIndex((a) => a.nomorAyat === ayahNumber);
      if (startIndex !== -1) {
        startAyahAtIndex(startIndex);
      }
    },
    [detail, startAyahAtIndex, stopAudio]
  );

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

  return (
    <>
      {/* Elemen audio tersembunyi untuk stabilitas HP */}
      <audio
        ref={audioEl}
        preload="auto"
        onEnded={handleAudioEnded}
        onError={stopAudio}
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

      {/* Bismillah */}
      {detail.nomor !== 9 && detail.nomor !== 1 && (
        <div className="bismillah">بِسْمِ اللَّهِ الرَّحْمَـٰنِ الرَّحِيمِ</div>
      )}

      {/* Daftar ayat */}
      {(detail.ayat || []).map((ayah) => (
        <div key={ayah.nomorAyat} id={`ayah-${ayah.nomorAyat}`}>
          <AyatCard
            ayah={ayah}
            isPlaying={playingAyah === ayah.nomorAyat}
            onPlay={() => {
              const url = ayah.audio['01']; // Qari Abdullah Al-Juhany
              if (url) playAyah(ayah.nomorAyat, url);
            }}
            tafsirText={tafsirMap.get(ayah.nomorAyat)}
            isTafsirOpen={expandedTafsir === ayah.nomorAyat}
            onToggleTafsir={() => toggleTafsir(ayah.nomorAyat)}
          />
        </div>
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
