/* The f4photografer archive: 155 frames, deterministic across reloads. */

export type Genre =
  | 'Sky & Light'
  | 'Macro & Nature'
  | 'Urban & Night'
  | 'Still Life'
  | 'Abstract & Texture';

export type FilterKey = 'genre' | 'year' | 'fmt' | 'light';
export type Fmt = 'Landscape' | 'Portrait' | 'Square';
export type Light = 'Day' | 'Night';

export interface Photo {
  idx: number; // stable index in PHOTOS
  id: string;
  genre: Genre;
  year: string; // '2022'..'2025' | 'Undated'
  fmt: Fmt; // derived from the frame's aspect ratio
  light: Light; // derived from average brightness
  gIndex: number; // 1-based index within its genre (catalog number)
  thumb: string; // ~360px ring thumbnail
  full: string; // ~1400px full frame
}

export interface GroupDef {
  key: string;
  label: string;
  photos: Photo[];
}

const GENRE_DEFS: { name: Genre; count: number; nightBias: number }[] = [
  { name: 'Sky & Light', count: 44, nightBias: 0.14 },
  { name: 'Macro & Nature', count: 34, nightBias: 0.08 },
  { name: 'Urban & Night', count: 30, nightBias: 0.66 },
  { name: 'Still Life', count: 24, nightBias: 0.24 },
  { name: 'Abstract & Texture', count: 23, nightBias: 0.32 },
];

const YEARS = ['2022', '2023', '2024', '2025'];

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

const SEED_PREFIX = 'f4x';

function buildPhotos(): Photo[] {
  const rnd = mulberry32(0xf4_2022);
  const out: Photo[] = [];
  let idx = 0;
  for (const g of GENRE_DEFS) {
    for (let k = 0; k < g.count; k++) {
      const fr = rnd();
      const fmt: Fmt = fr < 0.58 ? 'Landscape' : fr < 0.84 ? 'Portrait' : 'Square';
      const [thumbDims, fullDims] =
        fmt === 'Landscape'
          ? ['360/252', '1400/980']
          : fmt === 'Portrait'
            ? ['360/480', '1050/1400']
            : ['360/360', '1200/1200'];
      const year = rnd() < 0.12 ? 'Undated' : YEARS[Math.floor(rnd() * YEARS.length)];
      const light: Light = rnd() < g.nightBias ? 'Night' : 'Day';
      out.push({
        idx,
        id: `${SEED_PREFIX}-${idx}`,
        genre: g.name,
        year,
        fmt,
        light,
        gIndex: k + 1,
        thumb: `https://picsum.photos/seed/${SEED_PREFIX}${idx}/${thumbDims}`,
        full: `https://picsum.photos/seed/${SEED_PREFIX}${idx}/${fullDims}`,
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
