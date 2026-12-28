import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import type { Surah } from './types';
import { fetchAllSurahs } from './api';
import { Header } from './components/Header';
import { SurahList } from './components/SurahList';
import { SurahDetail } from './components/SurahDetail';
import { Footer } from './components/Footer';
import { InfoButton } from './components/InfoButton';

// Import JSON
import doaData from './doa_harian.json';
import pagiDataRaw from './dzikir_pagi_up.json';
import soreDataRaw from './dzikir_petang_up.json';

// Types Sementara
interface DoaItem { nama: string; arab: string; latin: string; terjemahan: string; sumber: string; kategori: string; }
interface DzikirItemUnified { nomor: number; nama: string; judul?: string; arab: string; arti: string; terjemah?: string; faedah?: string; keterangan?: string; ketentuan_baca?: string; surat?: Array<{ nama: string; arab: string; terjemah: string }>; pahala_berlimpah?: string; }
interface DzikirFullFormat { judul: string; mukaddimah: { teks_arab: string; arti: string }; dzikir: DzikirItemUnified[]; catatan_kaki: string; }
type DzikirRaw = DzikirFullFormat | DzikirItemUnified[];

function normalizeData(raw: DzikirRaw) {
  if (Array.isArray(raw)) return { mukaddimah: null, items: raw.map((item) => ({ ...item, nama: item.nama || item.judul || '', arti: item.arti || item.terjemah || '' })) as DzikirItemUnified[], footer: null };
  return { mukaddimah: raw.mukaddimah, items: raw.dzikir.map((item) => ({ ...item, nama: item.nama || item.judul || '', arti: item.arti || item.terjemah || '' })) as DzikirItemUnified[], footer: raw.catatan_kaki || null };
}

const doaList = doaData as DoaItem[];

// Urutan kelompok doa. Nama harus sama persis dengan isi "kategori" di doa_harian.json
const KATEGORI_DOA = [
  'Sehari-hari',
  'Kebaikan Dunia & Akhirat',
  'Ilmu, Petunjuk & Rezeki',
  'Ampunan & Taubat',
  'Perlindungan',
  'Musibah & Sakit',
  'Keluarga',
];
const pagi = normalizeData(pagiDataRaw as DzikirRaw);
const sore = normalizeData(soreDataRaw as DzikirRaw);

type View = { type: 'quran-list' } | { type: 'quran-detail'; surahNumber: number } | { type: 'doa' } | { type: 'dzikir' };

export default function App() {
  const [view, setView] = useState<View>({ type: 'quran-list' });
  const [surahs, setSurahs] = useState<Surah[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'pagi' | 'sore'>('pagi');
  const [searchDoa, setSearchDoa] = useState('');
  const [kategoriDoa, setKategoriDoa] = useState('Semua');
  const [isLightMode, setIsLightMode] = useState(false);

  // Audio Dzikir
  const dzikirAudioRef = useRef<HTMLAudioElement | null>(null);
  const [playingDzikir, setPlayingDzikir] = useState<'pagi' | 'petang' | null>(null);

  useEffect(() => { loadSurahs(); }, []);

  // Cleanup audio saat pindah halaman
  useEffect(() => {
    return () => {
      if (dzikirAudioRef.current) {
        dzikirAudioRef.current.pause();
      }
    };
  }, []);

  const stopDzikir = useCallback(() => {
    dzikirAudioRef.current?.pause();
    setPlayingDzikir(null);
  }, []);

  const toggleTheme = useCallback(() => { setIsLightMode((prev) => !prev); }, []);

  const toggleDzikir = useCallback((type: 'pagi' | 'petang') => {
    if (!dzikirAudioRef.current) return;
    const url = type === 'pagi' ? '/dzikir-pagi.mp3' : '/dzikir-petang.mp3';

    if (playingDzikir === type) {
      dzikirAudioRef.current.pause();
      setPlayingDzikir(null);
    } else {
      dzikirAudioRef.current.src = url;
      setPlayingDzikir(type);
      dzikirAudioRef.current.play().catch(() => setPlayingDzikir(null));
    }
  }, [playingDzikir]);

  const loadSurahs = async () => {
    try { setLoading(true); setError(null); const data = await fetchAllSurahs(); setSurahs(data); }
    catch (err) { setError(err instanceof Error ? err.message : 'Terjadi kesalahan'); }
    finally { setLoading(false); }
  };

  const handleNavigate = useCallback((page: 'quran' | 'doa' | 'dzikir') => {
    stopDzikir();
    if (page === 'quran') setView({ type: 'quran-list' });
    if (page === 'doa') { setView({ type: 'doa' }); setSearchDoa(''); setKategoriDoa('Semua'); }
    if (page === 'dzikir') setView({ type: 'dzikir' });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [stopDzikir]);

  const openSurah = useCallback((nomor: number) => {
    stopDzikir();
    setView({ type: 'quran-detail', surahNumber: nomor });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [stopDzikir]);

  const goBack = useCallback(() => {
    stopDzikir();
    setView({ type: 'quran-list' });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [stopDzikir]);

  const dzikirData = activeTab === 'pagi' ? pagi : sore;

  const filteredDoa = useMemo(() => {
    const q = searchDoa.trim().toLowerCase();
    return doaList.filter((d) => {
      if (kategoriDoa !== 'Semua' && d.kategori !== kategoriDoa) return false;
      if (!q) return true;
      return d.nama.toLowerCase().includes(q) || d.latin.toLowerCase().includes(q) || d.terjemahan.toLowerCase().includes(q);
    });
  }, [searchDoa, kategoriDoa]);

  // Kelompokkan hasil sesuai urutan KATEGORI_DOA
  const doaPerKategori = useMemo(
    () =>
      KATEGORI_DOA.map((nama) => ({ nama, items: filteredDoa.filter((d) => d.kategori === nama) })).filter(
        (g) => g.items.length > 0
      ),
    [filteredDoa]
  );

  return (
    <div className={`app ${isLightMode ? 'light-mode' : ''}`}>
      <Header onLogoClick={goBack} showBack={view.type !== 'quran-list'} onBack={goBack} isLightMode={isLightMode} onToggleTheme={toggleTheme} />
      <main className="main-content">
        
        {view.type !== 'quran-detail' && (
          <div className="sticky-menu">
            <button className={view.type === 'quran-list' ? 'active' : ''} onClick={() => handleNavigate('quran')}>
              <img src="/icon-quran.png" alt="Qur'an" className="sm-icon-img" />
              <span>Qur'an</span>
            </button>
            <button className={view.type === 'doa' ? 'active' : ''} onClick={() => handleNavigate('doa')}>
              <img src="/icon-doa.png" alt="Doa" className="sm-icon-img" />
              <span>Doa</span>
            </button>
            <button className={view.type === 'dzikir' ? 'active' : ''} onClick={() => handleNavigate('dzikir')}>
              <img src="/icon-dzikir.png" alt="Dzikir" className="sm-icon-img" />
              <span>Dzikir</span>
            </button>
            <button onClick={() => window.open('https://saweria.co/MHDmedia', '_blank')}>
              <img src="/icon-donasi.png" alt="Donasi" className="sm-icon-img" />
              <span>Donasi</span>
            </button>
          </div>
        )}

        {view.type === 'quran-list' && <SurahList surahs={surahs} loading={loading} error={error} onRetry={loadSurahs} onSelectSurah={openSurah} />}
        {view.type === 'quran-detail' && <SurahDetail nomor={view.surahNumber} onSelectSurah={openSurah} />}

        {view.type === 'doa' && (
          <div className="content-list">
            <h2 className="page-title">Doa Harian</h2>
            <div className="search-container" style={{ marginBottom: '16px' }}>
              <input type="text" className="search-input" placeholder="Cari doa..." value={searchDoa} onChange={(e) => setSearchDoa(e.target.value)} />
              <svg className="search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="20" height="20" aria-hidden="true">
                <circle cx="11" cy="11" r="8" /><path d="M21 21l-4.35-4.35" />
              </svg>
            </div>
            <div className="doa-chips" aria-label="Kelompok doa">
              {['Semua', ...KATEGORI_DOA].map((k) => (
                <button
                  key={k}
                  className={`doa-chip ${kategoriDoa === k ? 'active' : ''}`}
                  aria-pressed={kategoriDoa === k}
                  onClick={() => setKategoriDoa(k)}
                >
                  {k}
                </button>
              ))}
            </div>
            {filteredDoa.length === 0 ? (
              <div className="empty-state"><p>Tidak ditemukan doa untuk "{searchDoa}"</p></div>
            ) : (
              doaPerKategori.map((g) => (
                <section key={g.nama} className="doa-group">
                  <h3 className="doa-group-title">
                    {g.nama}
                    <span className="doa-group-count">{g.items.length}</span>
                  </h3>
                  {g.items.map((doa, i) => (
                    <article key={`${g.nama}-${i}`} className="content-card">
                      <h3 className="content-card-title">{doa.nama}</h3>
                      <div className="content-card-arab">{doa.arab}</div>
                      <div className="content-card-latin">{doa.latin}</div>
                      <div className="content-card-translation">{doa.terjemahan}</div>
                      <div className="content-card-source">📚 {doa.sumber}</div>
                    </article>
                  ))}
                </section>
              ))
            )}
          </div>
        )}

        {view.type === 'dzikir' && (
          <div className="content-list">
            <h2 className="page-title">Dzikir Pagi & Sore</h2>
            
            {/* Tombol Audio Dzikir */}
            <div className="dzikir-audio-deck">
              <button
                type="button"
                onClick={() => toggleDzikir('pagi')}
                className={`dzikir-audio-btn ${playingDzikir === 'pagi' ? 'playing' : ''}`}
              >
                <span className="audio-indicator" aria-hidden="true">
                  <span /><span /><span />
                </span>
                <span>Dzikir Pagi (Audio)</span>
                <span className="audio-status">{playingDzikir === 'pagi' ? 'STOP' : 'PLAY'}</span>
              </button>
            
              <button
                type="button"
                onClick={() => toggleDzikir('petang')}
                className={`dzikir-audio-btn ${playingDzikir === 'petang' ? 'playing' : ''}`}
              >
                <span className="audio-indicator" aria-hidden="true">
                  <span /><span /><span />
                </span>
                <span>Dzikir Petang (Audio)</span>
                <span className="audio-status">{playingDzikir === 'petang' ? 'STOP' : 'PLAY'}</span>
              </button>
            </div>

            <div className="tab-container">
              <button className={`tab-btn ${activeTab === 'pagi' ? 'active' : ''}`} onClick={() => setActiveTab('pagi')}>☀️ Pagi</button>
              <button className={`tab-btn ${activeTab === 'sore' ? 'active' : ''}`} onClick={() => setActiveTab('sore')}>🌙 Sore</button>
            </div>
            
            {dzikirData.mukaddimah && (
              <div style={{ textAlign: 'center', marginBottom: '32px' }}>
                <div className="content-card-arab" style={{ display: 'inline-block', border: 'none', padding: 0, marginBottom: '8px' }}>{dzikirData.mukaddimah.teks_arab}</div>
                <div className="content-card-latin" style={{ fontStyle: 'normal', color: 'var(--text-secondary)' }}>{dzikirData.mukaddimah.arti}</div>
              </div>
            )}
            {dzikirData.items.map((item) => (
              <article key={item.nomor} className="content-card">
                <h3 className="content-card-title">{item.nomor}. {item.nama}</h3>
                {item.ketentuan_baca && <div className="content-card-source" style={{ marginBottom: '16px', background: 'var(--accent-glow)' }}>🔄 {item.ketentuan_baca}</div>}
                <div className="content-card-arab">{item.arab}</div>
                <div className="content-card-translation">{item.arti}</div>
                {item.surat && (
                  <div style={{ marginTop: '16px' }}>
                    {item.surat.map((s, i) => (
                      <div key={i} style={{ marginBottom: '16px', paddingBottom: '16px', borderBottom: i < item.surat!.length - 1 ? '1px solid var(--border)' : 'none' }}>
                        <div style={{ fontSize: '14px', color: 'var(--accent)', marginBottom: '8px', fontWeight: 600 }}>{s.nama}</div>
                        <div className="content-card-arab" style={{ border: 'none', padding: 0, marginBottom: '8px', fontSize: '22px' }}>{s.arab}</div>
                        <div className="content-card-translation" style={{ fontSize: '14px' }}>{s.terjemah}</div>
                      </div>
                    ))}
                  </div>
                )}
                {item.faedah && <div className="content-card-source" style={{ marginTop: '12px', background: 'var(--accent-glow)' }}>💡 {item.faedah}</div>}
                {item.keterangan && <div className="content-card-source" style={{ marginTop: '8px', background: 'rgba(100, 160, 255, 0.1)', color: 'var(--text-secondary)' }}>📌 {item.keterangan}</div>}
                {item.pahala_berlimpah && <div className="content-card-source" style={{ marginTop: '8px', background: 'var(--accent-glow)' }}>🌟 {item.pahala_berlimpah}</div>}
              </article>
            ))}
            {dzikirData.footer && <div style={{ textAlign: 'center', marginTop: '24px', fontSize: '13px', color: 'var(--text-muted)' }}>{dzikirData.footer}</div>}
          </div>
        )}

      </main>

      {/* Audio dzikir tersembunyi: selalu ada di DOM agar bisa dihentikan dari halaman mana pun */}
      <audio ref={dzikirAudioRef} preload="none" onEnded={() => setPlayingDzikir(null)} style={{ display: 'none' }} />

      <Footer />
      <InfoButton />
    </div>
  );
}
