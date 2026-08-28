import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { FILTERS, makeGroups, pad3, PHOTOS, recordsToPhotos } from './data/photos';
import type { FilterKey, GroupDef, Photo, UserPhoto } from './data/photos';
import { angleAtArc, arcAtAngle, buildLUT, foreshorten, tangentDeg } from './lib/ring';
import { dbGetAll } from './lib/idb';
import UploadModal from './components/UploadModal';

type View = 'home' | 'detail';

interface HeroState {
  photo: Photo;
  title: string;
  caption: string;
}

interface Ell {
  cx: number;
  cy: number;
  rx: number;
  ry: number;
}

/* ~0.55°/s perpetual clockwise drift */
const DRIFT = (0.55 * Math.PI) / 180;
const CYCLE_MS = 3200;
const MOBILE_W = 721;

/* ---------- ellipse geometry per view ---------- */

const homeEll = (W: number, H: number, mob: boolean): Ell => ({
  cx: W * 0.5,
  cy: H * 0.505,
  rx: W * 0.355,
  ry: H * (mob ? 0.235 : 0.255),
});

const detEll = (W: number, H: number, mob: boolean): Ell => ({
  cx: W * 0.82,
  cy: H * 0.5,
  rx: Math.min(W * 0.16, 190) * (mob ? 0.72 : 1),
  ry: H * 0.34,
});

const labelEll = (W: number, H: number, mob: boolean): Ell => ({
  cx: W * 0.5,
  cy: H * 0.505,
  rx: W * (mob ? 0.4 : 0.44),
  ry: H * (mob ? 0.295 : 0.335),
});

const groupHero = (g: GroupDef): HeroState => ({
  photo: g.photos[0],
  title: g.label,
  caption: `${g.photos.length} photographs`,
});
const photoHero = (p: Photo): HeroState => ({
  photo: p,
  title: p.genre,
  caption: `Untitled, ${pad3(p.gIndex)}`,
});
const DEFAULT_HERO: HeroState = { photo: PHOTOS[0], title: 'f4photografer', caption: 'Selected work' };

const ApertureMark = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <circle cx="12" cy="12" r="9.4" stroke="#121212" strokeWidth="1.6" />
    <g stroke="#121212" strokeWidth="1.25">
      <line x1="13.6" y1="8.4" x2="19" y2="17.7" />
      <line x1="9.3" y1="8.4" x2="20.1" y2="8.4" />
      <line x1="7.1" y1="12" x2="12.5" y2="2.7" />
      <line x1="9.3" y1="15.6" x2="3.9" y2="6.3" />
      <line x1="13.6" y1="15.6" x2="2.8" y2="15.6" />
      <line x1="15.8" y1="12" x2="10.4" y2="21.3" />
    </g>
  </svg>
);

export default function App() {
  const reduced = useMemo(
    () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    []
  );

  /* ---------- state ---------- */
  const [filter, setFilter] = useState<FilterKey>('genre');
  const [view, setView] = useState<View>('home');
  const [groups, setGroups] = useState<GroupDef[]>(() => makeGroups('genre'));
  const [detailPhoto, setDetailPhoto] = useState<Photo | null>(null);
  const [hero, setHero] = useState<HeroState>(DEFAULT_HERO);
  const [hovering, setHovering] = useState(false);
  const [phase, setPhase] = useState<'intro' | 'ready'>(reduced ? 'ready' : 'intro');
  const [titleBye, setTitleBye] = useState(false);
  const [titleGone, setTitleGone] = useState(reduced);
  const [infoOpen, setInfoOpen] = useState(false);
  const [userRecs, setUserRecs] = useState<UserPhoto[] | null>(null);
  const [loadOpen, setLoadOpen] = useState(false);
  const [studio, setStudio] = useState(
    () => typeof window !== 'undefined' && window.location.hash === '#studio'
  );

  /* studio mode is for the photographer only — enter via #studio in the URL
     or by pressing Shift+U. Visitors never see it. */
  useEffect(() => {
    const onHash = () => setStudio(window.location.hash === '#studio');
    const onKey = (e: KeyboardEvent) => {
      if (e.shiftKey && (e.key === 'U' || e.key === 'u')) {
        e.preventDefault();
        setStudio((s) => {
          const next = !s;
          if (next) window.location.hash = '#studio';
          else if (window.location.hash === '#studio') window.history.replaceState(null, '', window.location.pathname + window.location.search);
          return next;
        });
      }
    };
    window.addEventListener('hashchange', onHash);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('hashchange', onHash);
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  /* the live archive — captures loaded through the Load panel override the demo roll */
  const archive = useMemo(() => (userRecs ? recordsToPhotos(userRecs) : PHOTOS), [userRecs]);
  const archiveRef = useRef(archive);
  archiveRef.current = archive;

  /* pick up captures persisted in this browser */
  useEffect(() => {
    dbGetAll()
      .then((recs) => {
        if (recs.length) setUserRecs(recs);
      })
      .catch(() => undefined);
  }, []);

  /* re-seat the whole ring when the archive source changes */
  useEffect(() => {
    sim.prevRot = new Float64Array(archive.length);
    sim.dirty = true;
    setGroups(makeGroups(filterRef.current, archive));
    setHero({ photo: archive[0], title: 'f4photografer', caption: 'Selected work' });
    setHovering(false);
  }, [archive]); // eslint-disable-line react-hooks/exhaustive-deps

  /* ---------- refs ---------- */
  const stageRef = useRef<HTMLDivElement>(null);
  const guideRef = useRef<HTMLDivElement>(null);
  const tickRef = useRef<HTMLDivElement>(null);
  const cardEls = useRef<(HTMLDivElement | null)[]>([]);
  const labelEls = useRef<(HTMLDivElement | null)[]>([]);

  const sim = useRef({
    drift: 0,
    base: null as Float64Array | null,
    prevRot: new Float64Array(PHOTOS.length),
    labelAngles: [] as number[],
    ell: { cx: 0, cy: 0, rx: 1, ry: 1 } as Ell,
    lEll: { cx: 0, cy: 0, rx: 1, ry: 1 } as Ell,
    W: 0,
    mob: false,
    dirty: false,
    paused: true,
    morphing: false,
  }).current;

  const viewRef = useRef(view);
  viewRef.current = view;
  const filterRef = useRef(filter);
  filterRef.current = filter;
  const groupsRef = useRef(groups);
  groupsRef.current = groups;
  const hoverRef = useRef(false);
  const cycleRef = useRef(-1);
  const morphTimer = useRef(0);
  const resizeTimer = useRef(0);
  const didInit = useRef(false);

  /* ---------- per-frame writers (never recreate DOM, only restyle) ---------- */

  const writeCards = useCallback(
    (mode: 'start' | 'bloom' | 'run' = 'run') => {
      const { base, ell, drift } = sim;
      if (!base) return;
      for (let i = 0; i < archiveRef.current.length; i++) {
        const el = cardEls.current[i];
        if (!el) continue;
        const th = base[i] + drift;
        const cs = Math.cos(th);
        const sn = Math.sin(th);
        const x = ell.cx + ell.rx * cs;
        const y = ell.cy + ell.ry * sn;
        let rot = tangentDeg(ell.rx, ell.ry, th);
        /* unwrap rotation so cards never spin 180° through a CSS transition */
        if (mode === 'start') {
          sim.prevRot[i] = rot;
        } else {
          rot += 180 * Math.round((sim.prevRot[i] - rot) / 180);
          sim.prevRot[i] = rot;
        }
        const sx = mode === 'start' ? 0.03 : foreshorten(th);
        el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -50%) rotate(${rot.toFixed(2)}deg) scaleX(${sx.toFixed(4)})`;
        el.style.zIndex = String(10 + Math.round(y * 0.25));
        if (mode === 'start') {
          el.style.opacity = '0';
          el.style.transitionDelay = `${i * 5}ms`;
        } else if (mode === 'bloom') {
          el.style.opacity = '1';
        }
      }
    },
    [sim]
  );

  const writeLabels = useCallback(() => {
    const { labelAngles, lEll, drift, W, mob } = sim;
    const m = mob ? 62 : 150;
    for (let gi = 0; gi < labelAngles.length; gi++) {
      const el = labelEls.current[gi];
      if (!el) continue;
      const a = labelAngles[gi] + drift;
      let x = lEll.cx + lEll.rx * Math.cos(a);
      const y = lEll.cy + lEll.ry * Math.sin(a);
      x = Math.max(m, Math.min(x, W - m));
      el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -50%)`;
      if (!el.classList.contains('live')) {
        requestAnimationFrame(() => el.classList.add('live'));
      }
    }
  }, [sim]);

  /* ---------- layout core: equal arc-length spacing per group ---------- */

  const relayoutCore = useCallback(
    (v: View, f: FilterKey, write: boolean) => {
      const stage = stageRef.current;
      if (!stage) return;
      const W = stage.clientWidth;
      const H = stage.clientHeight;
      const mob = W < MOBILE_W;
      const ell = v === 'detail' ? detEll(W, H, mob) : homeEll(W, H, mob);
      const gs = makeGroups(f, archiveRef.current);

      const lut = buildLUT(ell.rx, ell.ry);
      const start = arcAtAngle(lut, -Math.PI / 2); // start at 12 o'clock, clockwise
      const total = archiveRef.current.length;
      const base = new Float64Array(total);
      const labelAngles: number[] = [];
      let acc = start;
      for (const g of gs) {
        const n = g.photos.length;
        const slice = (lut.total * n) / total; // arc length proportional to count
        for (let k = 0; k < n; k++) {
          base[g.photos[k].idx] = angleAtArc(lut, acc + (slice * (k + 0.5)) / n);
        }
        labelAngles.push(angleAtArc(lut, acc + slice / 2));
        acc += slice;
      }

      sim.base = base;
      sim.labelAngles = labelAngles;
      sim.ell = ell;
      sim.lEll = labelEll(W, H, mob);
      sim.W = W;
      sim.mob = mob;
      setGroups(gs);

      const gd = guideRef.current;
      if (gd) {
        gd.style.left = `${ell.cx - ell.rx}px`;
        gd.style.top = `${ell.cy - ell.ry}px`;
        gd.style.width = `${ell.rx * 2}px`;
        gd.style.height = `${ell.ry * 2}px`;
      }
      const tk = tickRef.current;
      if (tk) {
        tk.style.left = `${ell.cx}px`;
        tk.style.top = `${ell.cy}px`;
      }

      if (write) {
        writeCards('run');
        writeLabels();
      }
    },
    [sim, writeCards, writeLabels]
  );

  /* ---------- big-easing layout transition ---------- */

  const morphTo = useCallback(
    (v: View, f: FilterKey) => {
      if (reduced) {
        relayoutCore(v, f, true);
        return;
      }
      const stage = stageRef.current;
      if (!stage) return;
      window.clearTimeout(morphTimer.current);
      sim.morphing = true;
      sim.paused = true;
      stage.classList.add('morph');
      relayoutCore(v, f, true);
      morphTimer.current = window.setTimeout(() => {
        stage.classList.remove('morph');
        sim.morphing = false;
        sim.paused = hoverRef.current || viewRef.current === 'detail';
      }, 1010);
    },
    [reduced, relayoutCore, sim]
  );

  /* ---------- mount: intro bloom ---------- */

  useLayoutEffect(() => {
    if (didInit.current) return;
    didInit.current = true;
    relayoutCore('home', 'genre', false);
    if (reduced) {
      writeCards('run');
      writeLabels();
      return;
    }
    writeCards('start');
    writeLabels();
    requestAnimationFrame(() => requestAnimationFrame(() => writeCards('bloom')));
    window.setTimeout(() => setTitleBye(true), 1500);
    window.setTimeout(() => {
      setTitleGone(true);
      cardEls.current.forEach((el) => {
        if (el) {
          el.style.transitionDelay = '';
          el.style.opacity = '';
        }
      });
      setPhase('ready');
    }, 2450);
  }, [reduced, relayoutCore, writeCards, writeLabels]);

  /* ---------- pause bookkeeping ---------- */

  useEffect(() => {
    sim.paused = sim.morphing || hovering || view === 'detail' || phase === 'intro' || reduced;
  }, [sim, hovering, view, phase, reduced]);

  /* ---------- view / filter changes ---------- */

  const prev = useRef({ view, filter });
  useEffect(() => {
    if (prev.current.view === view && prev.current.filter === filter) return;
    prev.current = { view, filter };
    morphTo(view, filter);
  }, [view, filter, morphTo]);

  /* ---------- resize ---------- */

  useEffect(() => {
    const onR = () => {
      window.clearTimeout(resizeTimer.current);
      resizeTimer.current = window.setTimeout(
        () => relayoutCore(viewRef.current, filterRef.current, true),
        110
      );
    };
    window.addEventListener('resize', onR);
    return () => {
      window.removeEventListener('resize', onR);
      window.clearTimeout(resizeTimer.current);
    };
  }, [relayoutCore]);

  /* ---------- perpetual animation loop ---------- */

  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const loop = (t: number) => {
      const dt = Math.min(0.05, (t - last) / 1000);
      last = t;
      if (!sim.paused) {
        sim.drift += DRIFT * dt;
        sim.dirty = true;
      }
      if (sim.dirty) {
        writeCards('run');
        writeLabels();
        sim.dirty = false;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [sim, writeCards, writeLabels]);

  /* ---------- hero auto-cycle (idle, home view only) ---------- */

  useEffect(() => {
    if (phase !== 'ready' || view !== 'home' || hovering || reduced) return;
    const id = window.setInterval(() => {
      const gs = groupsRef.current;
      if (!gs.length) return;
      cycleRef.current = (cycleRef.current + 1) % gs.length;
      setHero(groupHero(gs[cycleRef.current]));
    }, CYCLE_MS);
    return () => window.clearInterval(id);
  }, [phase, view, hovering, reduced, groups]);

  /* ---------- interaction handlers ---------- */

  const enterPhoto = (p: Photo) => {
    hoverRef.current = true;
    setHovering(true);
    setHero(photoHero(p));
  };

  const enterGroup = (g: GroupDef) => {
    hoverRef.current = true;
    setHovering(true);
    setHero(groupHero(g));
  };

  const leaveHover = () => {
    hoverRef.current = false;
    setHovering(false);
    const gs = groupsRef.current;
    if (gs.length) setHero(groupHero(gs[Math.max(0, cycleRef.current) % gs.length]));
  };

  const openPhoto = (p: Photo) => {
    setDetailPhoto(p);
    setView('detail');
    hoverRef.current = false;
    setHovering(false);
  };

  const goHome = () => {
    if (viewRef.current === 'detail') setView('home');
  };

  const onFilter = (f: FilterKey) => {
    if (f === filter) return;
    setFilter(f);
    setView('home');
    hoverRef.current = false;
    setHovering(false);
    cycleRef.current = -1;
    setHero(DEFAULT_HERO);
  };

  /* ---------- escape key ---------- */

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (infoOpen) setInfoOpen(false);
      else if (viewRef.current === 'detail') setView('home');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [infoOpen]);

  const ready = phase === 'ready';
  const labelsOn = ready && view === 'home';
  const heroOn = ready && view === 'home';

  /* ---------- render ---------- */

  return (
    <>
      <div className="ambient" />
      <div className="grain" />

      <div className={`stage${phase === 'intro' ? ' intro' : ''}`} ref={stageRef} onMouseLeave={leaveHover}>
        <div className="guide" ref={guideRef} />
        <div className="ctick" ref={tickRef} />

        <span className="vb vb-tl" />
        <span className="vb vb-tr" />
        <span className="vb vb-bl" />
        <span className="vb vb-br" />
        <span className="readout ro-tl">31.5204° N — 74.3587° E</span>
        <span className="readout ro-tr">AF-C · ƒ/4 · 1/250 · ISO 200</span>
        <span className="readout ro-bl">RAW + JPG · sRGB</span>
        <span className="readout ro-br">© 2022–2026 f4photografer</span>

        {/* the fan ring — 155 cards, created once, restyled per frame */}
        {archive.map((p, i) => (
          <div
            key={p.id}
            ref={(el) => {
              cardEls.current[i] = el;
            }}
            className="card"
            style={
              {
                backgroundImage: `url(${p.thumb ?? p.src})`,
                ...(p.crop
                  ? { backgroundSize: `${p.crop.size}%`, backgroundPosition: `${p.crop.x}% ${p.crop.y}%` }
                  : {}),
                ...(p.tone ? { '--tone': p.tone } : {}),
              } as React.CSSProperties
            }
            role="button"
            aria-label={`Untitled, ${pad3(p.gIndex)} — ${p.genre}, ${p.year}`}
            onMouseEnter={() => enterPhoto(p)}
            onMouseLeave={leaveHover}
            onClick={() => openPhoto(p)}
          />
        ))}

        {/* sector labels — rebuilt only on layout change, orbit per frame */}
        <div className={`labels${labelsOn ? '' : ' off'}`}>
          {groups.map((g, gi) => (
            <div
              key={`${filter}:${g.key}`}
              ref={(el) => {
                labelEls.current[gi] = el;
              }}
              className="label"
              role="button"
              tabIndex={-1}
              aria-label={`${g.label} — ${g.photos.length} photographs`}
              onMouseEnter={() => enterGroup(g)}
              onMouseLeave={leaveHover}
              onClick={() => openPhoto(g.photos[0])}
            >
              <span className="label-name">{g.label}</span>
              <span className="label-count">({g.photos.length})</span>
            </div>
          ))}
        </div>

        {/* center hero panel */}
        <div className={`hero${heroOn ? '' : ' off'}`}>
          <div className="hero-k" key={hero.photo.id + hero.title}>
            <div className="hero-title">{hero.title}</div>
            <div
              className="hero-img"
              role="button"
              tabIndex={-1}
              aria-label={`Open ${hero.caption}`}
              onClick={() => openPhoto(hero.photo)}
            >
              <img
                src={hero.photo.src}
                alt={hero.title}
                style={{
                  objectPosition: hero.photo.crop
                    ? `${hero.photo.crop.x}% ${hero.photo.crop.y}%`
                    : undefined,
                  filter: hero.photo.tone || undefined,
                }}
              />
            </div>
            <div className="hero-cap">{hero.caption}</div>
          </div>
        </div>
      </div>

      {/* ---------- detail panel ---------- */}
      <aside className={`detail${view === 'detail' ? ' open' : ''}`} aria-hidden={view !== 'detail'}>
        {detailPhoto && (
          <div className="detail-in">
            <button className="back" onClick={goHome}>
              ← All work
            </button>
            <div className="eyebrow">{detailPhoto.genre}</div>
            <h2 className="dtitle">Untitled, {pad3(detailPhoto.gIndex)}</h2>
            <div className="dimg">
              <img
                src={detailPhoto.src}
                alt={`Untitled, ${pad3(detailPhoto.gIndex)} — ${detailPhoto.genre}`}
                style={{ filter: detailPhoto.tone }}
              />
            </div>
            <a className="flink" href={detailPhoto.src} target="_blank" rel="noreferrer">
              View full frame ↗
            </a>
            <div className="meta">
              <span>Year — {detailPhoto.year}</span>
              <span>Format — {detailPhoto.fmt}</span>
              <span>Light — {detailPhoto.light}</span>
              <span>Genre — {detailPhoto.genre}</span>
            </div>
          </div>
        )}
      </aside>

      {/* ---------- header ---------- */}
      <header className="header">
        <button className="brand" onClick={goHome} aria-label="f4photografer — back to all work">
          <ApertureMark />
          <span className="wordmark">f4photografer</span>
        </button>
        <nav className="nav" aria-label="Primary">
          <button onClick={goHome}>Work</button>
          <button onClick={() => setInfoOpen(true)}>Info</button>
          <a href="https://ig.me/m/f4photografer" target="_blank" rel="noreferrer">
            Contact
          </a>
        </nav>
        <div className="loc">
          <span className="dot" />
          Lahore, PK
        </div>
      </header>

      {/* ---------- footer ---------- */}
      <footer className="footer">
        <div className="filters" role="tablist" aria-label="Re-bucket the ring">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              className={`fbtn${filter === f.key ? ' active' : ''}`}
              onClick={() => onFilter(f.key)}
              aria-pressed={filter === f.key}
            >
              {f.label}
            </button>
          ))}
        </div>
        <div className="frames">
          {archive.length} FRAMES<span className="est"> · EST. 2022</span>
        </div>
      </footer>

      {/* ---------- studio toolbar (owner only, never shown to visitors) ---------- */}
      {studio && (
        <div className="studio" role="toolbar" aria-label="Studio mode">
          <span className="studio-tag">
            <span className="studio-dot" />
            STUDIO
          </span>
          <button className="studio-load" onClick={() => setLoadOpen(true)}>
            <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
              <path d="M8 10.5V2.5M8 2.5 5 5.5M8 2.5l3 3" />
              <path d="M2.5 10.5v2a1 1 0 0 0 1 1h9a1 1 0 0 0 1-1v-2" />
            </svg>
            Upload photos
          </button>
          <span className="studio-count mono">
            {userRecs ? `${userRecs.length} yours` : 'demo roll'}
          </span>
          <button
            className="studio-exit"
            onClick={() => {
              setStudio(false);
              if (window.location.hash === '#studio')
                window.history.replaceState(null, '', window.location.pathname + window.location.search);
            }}
            title="Exit studio mode (Shift+U)"
          >
            Exit
          </button>
        </div>
      )}

      {/* ---------- intro bloom title ---------- */}
      {!titleGone && (
        <div className={`intro-title${titleBye ? ' bye' : ''}`} aria-hidden="true">
          <div>
            <h1>
              We are <span className="chip">f4</span>.
            </h1>
            <div className="sub">Lahore — photographic archive</div>
          </div>
        </div>
      )}

      {/* ---------- load-your-work modal ---------- */}
      <UploadModal
        open={loadOpen}
        records={userRecs ?? []}
        onClose={() => setLoadOpen(false)}
        onChange={(next) => setUserRecs(next.length ? next : null)}
      />

      {/* ---------- info modal ---------- */}
      {infoOpen && (
        <div className="scrim" onClick={() => setInfoOpen(false)}>
          <div className="modal" role="dialog" aria-modal="true" aria-label="About f4photografer" onClick={(e) => e.stopPropagation()}>
            <button className="mx" onClick={() => setInfoOpen(false)} aria-label="Close">
              ×
            </button>
            <div className="eyebrow">Info</div>
            <h3 className="mtitle">Light, archived.</h3>
            <p>
              f4photografer is a Lahore-based practice photographing skies, streets, small creatures and
              quiet objects — one frame at a time, stopped down to f/4 whenever the light allows. The ring
              you are looking at is the working archive itself: every frame since the first roll.
            </p>
            <p className="mono">{archive.length} photographs archived since 2022, across five genres.</p>
            <a
              className="flink"
              href="https://www.instagram.com/f4photografer"
              target="_blank"
              rel="noreferrer"
            >
              @f4photografer on Instagram ↗
            </a>
          </div>
        </div>
      )}
    </>
  );
}
