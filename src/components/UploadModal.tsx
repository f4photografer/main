import { useCallback, useEffect, useRef, useState } from 'react';
import type { Genre, UserPhoto } from '../data/photos';
import { GENRES } from '../data/photos';
import { dbClear, dbDelete, dbPut } from '../lib/idb';

interface Props {
  open: boolean;
  records: UserPhoto[];
  onClose: () => void;
  onChange: (next: UserPhoto[]) => void;
}

const YEARS = ['2026', '2025', '2024', '2023', '2022', 'Undated'];

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => res(img);
    img.onerror = rej;
    img.src = url;
  });
}

/** Average luminance of the frame — used to call Day vs Night for real. */
function avgLuma(img: HTMLImageElement): number {
  const c = document.createElement('canvas');
  c.width = 24;
  c.height = 24;
  const ctx = c.getContext('2d')!;
  ctx.drawImage(img, 0, 0, 24, 24);
  const d = ctx.getImageData(0, 0, 24, 24).data;
  let sum = 0;
  for (let i = 0; i < d.length; i += 4) {
    sum += 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
  }
  return sum / (d.length / 4);
}

function toJpeg(img: HTMLImageElement, longSide: number, q: number): string {
  const w = img.naturalWidth;
  const h = img.naturalHeight;
  const s = Math.min(1, longSide / Math.max(w, h));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w * s));
  c.height = Math.max(1, Math.round(h * s));
  c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', q);
}

async function processFile(file: File, genre: Genre, year: string): Promise<UserPhoto> {
  const url = URL.createObjectURL(file);
  try {
    const img = await loadImage(url);
    const ratio = img.naturalWidth / img.naturalHeight;
    return {
      id:
        typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(36).slice(2)}`,
      name: file.name.replace(/\.[^.]+$/, ''),
      genre,
      year,
      fmt: ratio > 1.12 ? 'Landscape' : ratio < 0.89 ? 'Portrait' : 'Square',
      light: avgLuma(img) < 100 ? 'Night' : 'Day',
      src: toJpeg(img, 1400, 0.82),
      thumb: toJpeg(img, 420, 0.72),
    };
  } finally {
    URL.revokeObjectURL(url);
  }
}

export default function UploadModal({ open, records, onClose, onChange }: Props) {
  const [genre, setGenre] = useState<Genre>('Sky & Light');
  const [year, setYear] = useState('2026');
  const [busy, setBusy] = useState(false);
  const [over, setOver] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    const h = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [open, onClose]);

  const addFiles = useCallback(
    async (files: FileList | File[]) => {
      const imgs = Array.from(files).filter((f) => f.type.startsWith('image/'));
      if (!imgs.length) return;
      setBusy(true);
      try {
        const recs: UserPhoto[] = [];
        for (const f of imgs) recs.push(await processFile(f, genre, year));
        await dbPut(recs);
        onChange([...records, ...recs]);
      } finally {
        setBusy(false);
      }
    },
    [genre, year, records, onChange]
  );

  const remove = useCallback(
    async (id: string) => {
      await dbDelete(id);
      onChange(records.filter((r) => r.id !== id));
    },
    [records, onChange]
  );

  const restoreDemo = useCallback(async () => {
    await dbClear();
    onChange([]);
  }, [onChange]);

  if (!open) return null;

  return (
    <div className="scrim" onClick={onClose}>
      <div
        className={`modal tall${busy ? ' busy' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label="Load your photos"
        onClick={(e) => e.stopPropagation()}
      >
        <button className="mx" onClick={onClose} aria-label="Close">
          ×
        </button>
        <div className="eyebrow">Your work</div>
        <h2 className="mtitle">Load your captures</h2>
        <p>
          Drop photos below — every file becomes a frame in the ring. Format and Day/Night are read
          from the pixels themselves; genre and year apply to the batch.
        </p>

        <div className="gchips" role="group" aria-label="Assign genre">
          {GENRES.map((g) => (
            <button key={g} className={`gchip${genre === g ? ' on' : ''}`} onClick={() => setGenre(g)}>
              {g}
            </button>
          ))}
        </div>
        <div className="mrow">
          <label className="mono" htmlFor="up-year">
            Year
          </label>
          <select id="up-year" className="ysel" value={year} onChange={(e) => setYear(e.target.value)}>
            {YEARS.map((y) => (
              <option key={y}>{y}</option>
            ))}
          </select>
        </div>

        <div
          className={`dropzone${over ? ' over' : ''}`}
          onClick={() => inputRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setOver(true);
          }}
          onDragLeave={() => setOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setOver(false);
            void addFiles(e.dataTransfer.files);
          }}
        >
          <div className="big">{busy ? 'Developing…' : 'Drop photos here'}</div>
          <div className="sml">or click to browse · JPG / PNG / WEBP</div>
        </div>
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          multiple
          hidden
          onChange={(e) => {
            if (e.target.files) void addFiles(e.target.files);
            e.target.value = '';
          }}
        />

        {records.length > 0 && (
          <>
            <div className="upgrid">
              {records.map((r) => (
                <div className="upthumb" key={r.id} title={`${r.name} — ${r.genre}, ${r.year}`}>
                  <img src={r.thumb} alt={r.name} />
                  <span className="gtag">{r.genre.split(' ')[0]}</span>
                  <button className="rm" onClick={() => void remove(r.id)} aria-label={`Remove ${r.name}`}>
                    ×
                  </button>
                </div>
              ))}
            </div>
            <div className="mrow">
              <span className="mono">{records.length} loaded · saved in this browser</span>
              <button className="ghostbtn" onClick={() => void restoreDemo()}>
                Restore demo archive
              </button>
            </div>
          </>
        )}
        <div className="upnote">
          Files are re-compressed on the way in (~1400px full frame, ~420px ring thumbnail) and kept in
          this browser's storage — the ring rebuilds the moment you close this panel.
        </div>
      </div>
    </div>
  );
}
