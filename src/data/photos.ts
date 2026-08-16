/*
 * The f4photografer archive: 155 frames organized as 10 shot series
 * (two per genre). Each frame is a deterministic crop + tone pass over
 * its series capture, the way a contact sheet pulls variants from a roll.
 *
 * TO USE YOUR REAL CAPTURES: replace the `src` of each entry in SERIES
 * with your own file (and adjust `year` / `frames` if you like). The
 * ring, filters and detail view rebuild automatically.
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

export interface Crop {
  size: number; // background-size %, 100 = full frame, higher = tighter crop
  x: number; // 0..100
  y: number; // 0..100
}

export interface Photo {
  idx: number; // stable index in PHOTOS
  id: string;
  series: string; // series slug, e.g. 'sky-a'
  genre: Genre;
  year: string; // '2022'..'2025' | 'Undated'
  fmt: Fmt; // derived from the capture's aspect ratio
  light: Light; // derived from average brightness
  gIndex: number; // 1-based index within its genre (catalog number)
  src: string; // the series capture
  crop: Crop; // per-frame crop of the capture
  tone: string; // per-frame CSS filter (subtle develop variance)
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

/* ---------- the ten series captures ---------- */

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

const GROUP_ORDERS: Record<FilterKey, string[]> = {
  genre: ['Sky & Light', 'Macro & Nature', 'Urban & Night', 'Still Life', 'Abstract & Texture'],
  year: ['2022', '2023', '2024', '2025', 'Undated'], // chronological, Undated last
  fmt: ['Landscape', 'Portrait', 'Square'],
  light: ['Day', 'Night'],
};

export const FILTERS: { key: FilterKey; label: string }[] = [
  { key: 'genre', label: 'Genre' },
  { key: 'year', label: 'Year' },
  { key: 'fmt', label: 'Format' },
  { key: 'light', label: 'Light' },
];

/* Deterministic PRNG so the archive is identical on every load. */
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
  const rnd = mulberry32(0xf4_2022);
  const out: Photo[] = [];
  const gCounter: Record<string, number> = {};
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

/** Bucket the archive by a filter field, in the field's canonical order. */
export function makeGroups(filter: FilterKey): GroupDef[] {
  const order = GROUP_ORDERS[filter];
  const map = new Map<string, Photo[]>();
  for (const v of order) map.set(v, []);
  for (const p of PHOTOS) map.get(p[filter])?.push(p);
  return order
    .filter((v) => (map.get(v) ?? []).length > 0)
    .map((v) => ({ key: v, label: v, photos: map.get(v)! }));
}
