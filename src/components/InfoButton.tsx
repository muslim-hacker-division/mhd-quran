import { useState, useEffect, useRef, useCallback } from 'react';

/* ============================================================
   FITUR BARU INFO / PENGUMUMAN
   ============================================================ */

const CONTACT_EMAIL = 'muslim_hacker_division@keemail.me';

const INFO_VERSION = '2026-12-20';

// Isi pengumuman
const ANNOUNCEMENT = {
  badge: 'Fitur Baru',
  title: 'Putar Otomatis Sampai Akhir Surah',
  body: 'Ayat kini diputar berurutan secara otomatis dari awal hingga akhir surah. Ayat yang sedang dibacakan disorot dan layar ikut bergulir, jadi kamu bisa menyimak dengan tenang tanpa menekan tombol putar di setiap ayat.',
  tipTitle: 'Ingin memutar satu ayat saja?',
  tip: 'Klik kotak centang "Lanjut otomatis" di bagian atas halaman surah hingga kosong. Audio akan berhenti setiap kali satu ayat selesai.',
};

/* ============================================================ */

const STORAGE_KEY = 'mhd-info-seen';

function readSeen(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) === INFO_VERSION;
  } catch {
    return false;
  }
}

function writeSeen() {
  try {
    localStorage.setItem(STORAGE_KEY, INFO_VERSION);
  } catch {
    /* penyimpanan tidak tersedia: abaikan */
  }
}

export function InfoButton() {
  const [open, setOpen] = useState(false);
  const [seen, setSeen] = useState<boolean>(readSeen);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  const openPanel = useCallback(() => {
    setOpen(true);
    setSeen(true);
    writeSeen();
  }, []);

  const closePanel = useCallback(() => {
    setOpen(false);
    triggerRef.current?.focus();
  }, []);

  // Tutup dengan tombol Escape + fokus ke tombol tutup saat panel terbuka
  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closePanel();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, closePanel]);

  return (
    <>
      <button
        ref={triggerRef}
        className="info-fab"
        onClick={open ? closePanel : openPanel}
        aria-label="Info dan pembaruan"
        aria-expanded={open}
        aria-controls="info-panel"
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="12" cy="12" r="10" />
          <line x1="12" y1="16" x2="12" y2="12" />
          <line x1="12" y1="8" x2="12.01" y2="8" />
        </svg>
        {!seen && <span className="info-fab-dot" aria-hidden="true" />}
      </button>

      {open && (
        <div className="info-overlay" onClick={closePanel}>
          <section
            id="info-panel"
            className="info-panel"
            role="dialog"
            aria-modal="true"
            aria-labelledby="info-title"
            onClick={(e) => e.stopPropagation()}
          >
            <button ref={closeRef} className="info-close" onClick={closePanel} aria-label="Tutup">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
                <line x1="6" y1="6" x2="18" y2="18" />
                <line x1="18" y1="6" x2="6" y2="18" />
              </svg>
            </button>

            <span className="info-badge">{ANNOUNCEMENT.badge}</span>
            <h2 id="info-title" className="info-title">{ANNOUNCEMENT.title}</h2>
            <p className="info-body">{ANNOUNCEMENT.body}</p>

            <div className="info-tip">
              <strong>{ANNOUNCEMENT.tipTitle}</strong>
              <p>{ANNOUNCEMENT.tip}</p>
            </div>

            <div className="info-contact">
              <span>Punya saran atau menemukan kendala?</span>
              <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
            </div>
          </section>
        </div>
      )}
    </>
  );
}
