/*
 * The f4photografer archive.
 *
 * ── HOW TO PUT YOUR OWN PHOTOS IN ──────────────────────────────────────
 * 1. Get a direct URL for each photo. Two easy ways:
 *
 *    a) Host them (Imgur, ImgBB, Cloudinary, GitHub, your own CDN) and
 *       paste the direct link — it must end in .jpg / .png / .webp
 *       (no Google Drive / WhatsApp share links).
 *
 *    b) If you run a copy of this project yourself, drop the files into
 *       the `public/images/` folder and reference them as
 *       '/images/my-photo.jpg' — Vite serves that folder as-is.
 *
 * 2. Add one line per photo to YOUR_PHOTOS below. Only `src` is required;
 *    genre / year / light / fmt are optional and fall back to sensible
 *    defaults. You can paste URLs to me in chat too and I'll fill this in.
 *
 * 3. Done. The ring, sector labels, hero panel, filters and frame count
 *    all rebuild automatically from this list — no other file needs
 *    touching. The demo series below is used only while YOUR_PHOTOS is
 *    empty.
 * ───────────────────────────────────────────────────────────────────────
 */

export type Genre =
  | 'Sky & Light'
  | 'Macro & Nature'
  | 'Urban & Night'
  | 'Still Life'
  | 'Abstract & Texture';

export type FilterKey = 'genre' | 'year' | 'fmt' | 'light';
export type Fmt = 'Landscape' | 'Portrait' | 'Square';
export type Light = 'Day' | 'Night';

export interface YourPhoto {
  src: string; // direct URL or '/images/file.jpg'
  thumb?: string; // optional small copy (~360px) for the ring; defaults to src
  genre?: Genre; // defaults to 'Sky & Light'
  year?: string; // e.g. '2024' — defaults to 'Undated'
  light?: Light; // defaults to 'Day'
  fmt?: Fmt; // defaults to 'Landscape'
}

/* ── YOUR PHOTOS — one line per capture ─────────────────────────────── */

export const YOUR_PHOTOS: YourPhoto[] = [
  // examples — replace with your own:
  // { src: '/images/misty-morning.jpg',  genre: 'Sky & Light',       year: '2024', light: 'Day',   fmt: 'Landscape' },
  // { src: 'https://i.imgur.com/aBc12.jpg', genre: 'Urban & Night',  year: '2025', light: 'Night', fmt: 'Portrait'  },
  // { src: '/images/dew.jpg',            genre: 'Macro & Nature',    year: '2024' },
];

/* ──────────────────────────────────────────────────────────────────── */

export interface Crop {
  size: number; // background-size %, 100 = full frame, higher = tighter crop
  x: number; // 0..100
  y: number; // 0..100
}

export interface Photo {
  idx: number; // stable index in PHOTOS
  id: string;
  series?: string; // demo archive only
  genre: Genre;
  year: string;
  fmt: Fmt;
  light: Light;
  gIndex: number; // 1-based index within its genre (catalog number)
  src: string;
  thumb?: string; // small copy for the ring; falls back to src
  crop?: Crop; // demo archive only — your photos render full-frame
  tone?: string; // demo archive only — your photos render untouched
}

export interface GroupDef {
  key: string;
  label: string;
  photos: Photo[];
}

interface SeriesDef {
  slug: string;
  genre: Genre;
  fmt: Fmt;
  light: Light;
  year: string;
  frames: number;
  src: string;
}

/* ---------- demo archive: ten generated series captures ---------- */

const SERIES: SeriesDef[] = [
  {
    slug: 'sky-a',
    genre: 'Sky & Light',
    fmt: 'Landscape',
    light: 'Day',
    year: '2023',
    frames: 22,
    src: 'https://image.qwenlm.ai/generated-images/40e52bdb-894c-410b-91eb-4554fe899ebc/_result.png',
  },
  {
    slug: 'sky-b',
    genre: 'Sky & Light',
    fmt: 'Portrait',
    light: 'Day',
    year: '2022',
    frames: 22,
    src: 'https://image.qwenlm.ai/generated-images/120e90cc-2cb3-4a47-ae56-17d1d90e3fea/_result.png',
  },
  {
    slug: 'macro-a',
    genre: 'Macro & Nature',
    fmt: 'Landscape',
    light: 'Day',
    year: '2024',
    frames: 17,
    src: 'https://image.qwenlm.ai/generated-images/68133dd5-8e0f-4f1d-86a3-0ad0c8e11592/_result.png',
  },
  {
    slug: 'macro-b',
    genre: 'Macro & Nature',
    fmt: 'Portrait',
    light: 'Day',
    year: '2023',
    frames: 17,
    src: 'https://image.qwenlm.ai/generated-images/5112c788-5df8-469a-9809-a1b4a084c60f/_result.png',
  },
  {
    slug: 'urban-a',
    genre: 'Urban & Night',
    fmt: 'Portrait',
    light: 'Night',
    year: '2025',
    frames: 15,
    src: 'https://image.qwenlm.ai/generated-images/4d7f4788-1c1d-4b53-b78d-3820eb1b4d89/_result.png',
  },
  {
    slug: 'urban-b',
    genre: 'Urban & Night',
    fmt: 'Landscape',
    light: 'Night',
    year: '2024',
    frames: 15,
    src: 'https://image.qwenlm.ai/generated-images/e91c00e8-d6a3-4cad-b762-01b8a63776b7/_result.png',
  },
  {
    slug: 'still-a',
    genre: 'Still Life',
    fmt: 'Square',
    light: 'Day',
    year: '2022',
    frames: 12,
    src: 'https://image.qwenlm.ai/generated-images/1f60135a-75ee-4c2d-aac1-dadf81b60874/_result.png',
  },
  {
    slug: 'still-b',
    genre: 'Still Life',
    fmt: 'Landscape',
    light: 'Day',
    year: 'Undated',
    frames: 12,
    src: 'https://image.qwenlm.ai/generated-images/0e9df4c0-9a4f-44ec-bfd9-d92a98520f0f/_result.png',
  },
  {
    slug: 'abs-a',
    genre: 'Abstract & Texture',
    fmt: 'Square',
    light: 'Day',
    year: '2025',
    frames: 12,
    src: 'https://image.qwenlm.ai/generated-images/8f3659b0-8ed4-42a6-922a-85bf4c5217ad/_result.png',
  },
  {
    slug: 'abs-b',
    genre: 'Abstract & Texture',
    fmt: 'Portrait',
    light: 'Day',
    year: '2024',
    frames: 11,
    src: 'https://image.qwenlm.ai/generated-images/90e6694f-579e-482b-89cf-d0fadc1eea29/_result.png',
  },
];

const GENRE_ORDER: Genre[] = [
  'Sky & Light',
  'Macro & Nature',
  'Urban & Night',
  'Still Life',
  'Abstract & Texture',
];

const STATIC_ORDERS: Record<Exclude<FilterKey, 'year'>, string[]> = {
  genre: [...GENRE_ORDER],
  fmt: ['Landscape', 'Portrait', 'Square'],
  light: ['Day', 'Night'],
};

export const FILTERS: { key: FilterKey; label: string }[] = [
  { key: 'genre', label: 'Genre' },
  { key: 'year', label: 'Year' },
  { key: 'fmt', label: 'Format' },
  { key: 'light', label: 'Light' },
];

/* Deterministic PRNG so the demo archive is identical on every load. */
function mulberry32(seed: number) {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const r3 = (n: number) => Math.round(n * 1000) / 1000;

function buildPhotos(): Photo[] {
  const gCounter: Record<string, number> = {};
  const out: Photo[] = [];

  /* your photos: one unique frame per line, rendered untouched */
  if (YOUR_PHOTOS.length > 0) {
    YOUR_PHOTOS.forEach((yp, i) => {
      const genre = yp.genre ?? 'Sky & Light';
      gCounter[genre] = (gCounter[genre] ?? 0) + 1;
      out.push({
        idx: i,
        id: `you-${String(i + 1).padStart(3, '0')}`,
        genre,
        year: yp.year ?? 'Undated',
        fmt: yp.fmt ?? 'Landscape',
        light: yp.light ?? 'Day',
        gIndex: gCounter[genre],
        src: yp.src,
        thumb: yp.thumb,
      });
    });
    return out;
  }

  /* demo archive: deterministic crops + tone passes over the series */
  const rnd = mulberry32(0xf4_2022);
  let idx = 0;
  for (const s of SERIES) {
    for (let k = 0; k < s.frames; k++) {
      gCounter[s.genre] = (gCounter[s.genre] ?? 0) + 1;
      const size = 100 + Math.floor(rnd() * 66); // 100..165 %
      const x = Math.floor(rnd() * 101);
      const y = Math.floor(rnd() * 101);
      const tone = `brightness(${r3(0.94 + rnd() * 0.14)}) contrast(${r3(0.96 + rnd() * 0.1)}) saturate(${r3(
        0.88 + rnd() * 0.24
      )})`;
      out.push({
        idx,
        id: `${s.slug}-${String(k + 1).padStart(2, '0')}`,
        series: s.slug,
        genre: s.genre,
        year: s.year,
        fmt: s.fmt,
        light: s.light,
        gIndex: gCounter[s.genre],
        src: s.src,
        crop: { size, x, y },
        tone,
      });
      idx++;
    }
  }
  return out;
}

export const PHOTOS: Photo[] = buildPhotos();

export const pad3 = (n: number) => String(n).padStart(3, '0');

export const GENRES: Genre[] = [...GENRE_ORDER];

/** A capture the photographer loads in through the "Load" panel. */
export interface UserPhoto {
  id: string;
  name: string;
  genre: Genre;
  year: string;
  fmt: Fmt;
  light: Light;
  src: string; // full frame (data URL)
  thumb: string; // ~420px ring copy (data URL)
}

/** Turn loaded records into ring-ready frames (no crop, no tone). */
export function recordsToPhotos(recs: UserPhoto[]): Photo[] {
  const gCounter: Record<string, number> = {};
  return recs.map((r, i) => ({
    idx: i,
    id: r.id,
    series: 'you',
    genre: r.genre,
    year: r.year,
    fmt: r.fmt,
    light: r.light,
    gIndex: (gCounter[r.genre] = (gCounter[r.genre] ?? 0) + 1),
    src: r.src,
    thumb: r.thumb,
  }));
}

/** Bucket the archive by a filter field, in a sensible order for that field. */
export function makeGroups(filter: FilterKey, photos: Photo[] = PHOTOS): GroupDef[] {
  const map = new Map<string, Photo[]>();
  for (const p of photos) {
    const v = p[filter];
    if (!map.has(v)) map.set(v, []);
    map.get(v)!.push(p);
  }

  let order: string[];
  if (filter === 'year') {
    // chronological, whatever years exist; 'Undated' always last
    const years = [...map.keys()].filter((y) => y !== 'Undated').sort();
    order = map.has('Undated') ? [...years, 'Undated'] : years;
  } else {
    order = STATIC_ORDERS[filter].filter((v) => map.has(v));
    for (const v of map.keys()) if (!order.includes(v)) order.push(v);
  }

  return order.map((v) => ({ key: v, label: v, photos: map.get(v)! }));
}
