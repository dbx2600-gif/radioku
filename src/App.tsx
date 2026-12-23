import { useEffect, useMemo, useRef, useState } from 'react'
import {
  AudioLines,
  House,
  Heart,
  History,
  Search,
  Timer,
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Shuffle,
  Volume2,
  Volume1,
  VolumeX,
  MapPin,
  Music2,
  Maximize2,
  Minimize2,
  X,
  LoaderCircle,
  Radio,
  Check,
  SlidersHorizontal,
} from 'lucide-react'
import '@fontsource-variable/plus-jakarta-sans'
import { Station, coverStyle, defaultStations } from './stations'
import AdminPanel from './AdminPanel'
import { ADMIN_ENABLED, CATALOG_VERSION } from './config'
import { getItem, getJSON, setItem } from './utils/storage'
import { isHttpUrl, toStreamUrl } from './utils/url'

const pages = ['Beranda', 'Favorit', 'Riwayat', 'Kelola']
const STATIONS_KEY = 'radioku-stations'
// ID saluran bawaan (s0 … s99). ID buatan pengguna berbeda polanya.
const BUILTIN_ID = /^s\d{1,2}$/

function normalizeStation(raw: unknown, idx: number): Station {
  const s: Record<string, unknown> = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {}
  const text = (v: unknown, fallback: string): string => {
    if (typeof v === 'number') return String(v)
    return typeof v === 'string' && v.trim() ? v.trim() : fallback
  }
  return {
    id: text(s.id, `s${idx}`),
    name: text(s.name, 'Radio'),
    genre: text(s.genre, 'Pop'),
    city: text(s.city, 'Indonesia'),
    freq: text(s.freq, 'Digital'),
    url: text(s.url, ''),
    cover: typeof s.cover === 'number' ? s.cover : idx % 10,
    coverUrl: typeof s.coverUrl === 'string' && isHttpUrl(s.coverUrl) ? s.coverUrl.trim() : '',
    active: s.active !== false,
  }
}

function loadStations(): Station[] {
  const raw = getJSON<unknown>(STATIONS_KEY, null)
  // Format lama: langsung array (dianggap versi 1). Format baru: { v, list }.
  let version = 1
  let list: unknown = raw
  if (raw && !Array.isArray(raw) && typeof raw === 'object') {
    const wrapped = raw as { v?: unknown; list?: unknown }
    version = typeof wrapped.v === 'number' ? wrapped.v : 1
    list = wrapped.list
  }
  if (!Array.isArray(list)) return defaultStations
  const saved = list.map(normalizeStation).filter((s) => s.url)
  if (!saved.length) return defaultStations
  if (version >= CATALOG_VERSION) return saved
  // Daftar bawaan sudah diperbarui sejak terakhir disimpan: pakai daftar bawaan
  // terbaru, tetapi pertahankan saluran yang ditambahkan pengguna sendiri.
  const custom = saved.filter((s) => !BUILTIN_ID.test(s.id))
  return [...custom, ...defaultStations]
}

function loadSavedIds(key: string, validIds: Set<string>): string[] {
  const raw = getJSON<unknown>('radioku-' + key, [])
  if (!Array.isArray(raw)) return []
  return raw
    .map((item) => (typeof item === 'number' ? `s${item}` : String(item)))
    .filter((id) => validIds.has(id))
}

function loadVolume(): number {
  const raw = getItem('radioku-volume')
  const v = raw === null ? NaN : Number(raw)
  return Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0.72
}

const bars = Array.from({ length: 110 }, (_, i) => {
  const p = i / 110
  return {
    height:
      4 +
      (Math.sin(i * 309) ** 2 * 40 + 20) *
        Math.sin(Math.PI * p) ** 0.6 *
        (0.3 + 0.7 * Math.cos(p * 14 + 1) ** 2),
    animationDuration: `${0.32 + Math.sin(i * 15) ** 2 * 0.72}s`,
    animationDelay: `-${i * 0.34}s`,
  }
})

export default function App() {
  const [stations, setStations] = useState<Station[]>(loadStations)
  const validIds = useMemo(() => new Set(stations.map((s) => s.id)), [stations])

  const [favorites, fav] = useState<string[]>(() => loadSavedIds('likes', validIds))
  const [history, recent] = useState<string[]>(() => loadSavedIds('history', validIds))
  const [id, select] = useState<string>(() => history[0] ?? stations[0]?.id ?? 's0')

  const [status, setStatus] = useState<'idle' | 'loading' | 'playing' | 'error'>('idle')
  const [genre, setGenre] = useState('Semua')
  const [page, setPage] = useState(0)
  const [query, search] = useState('')
  const [expanded, expand] = useState(false)
  const [random, shuffle] = useState(false)
  const [volume, volumeTo] = useState(loadVolume)
  const [muted, mute] = useState(false)
  const [timer, showTimer] = useState(false)
  const [deadline, sleep] = useState(0)
  const [now, tick] = useState(Date.now())

  const audio = useRef<HTMLAudioElement | null>(null)

  const currentStation = stations.find((s) => s.id === id) ?? stations[0]
  const activeStations = useMemo(() => stations.filter((s) => s.active), [stations])
  const genres = useMemo(
    () => ['Semua', ...Array.from(new Set(activeStations.map((s) => s.genre)))],
    [activeStations]
  )

  const playing = status === 'playing'
  const loading = status === 'loading'
  const busy = loading || playing
  const level = muted ? 0 : volume

  const stationMap = useMemo(() => new Map(stations.map((s) => [s.id, s])), [stations])

  const baseList = useMemo(() => {
    if (page === 0) return activeStations
    const sourceIds = page === 1 ? favorites : history
    return sourceIds
      .map((sid) => stationMap.get(sid))
      .filter((s): s is Station => Boolean(s && s.active))
  }, [page, activeStations, favorites, history, stationMap])

  const list = useMemo(
    () =>
      baseList.filter(
        (s) =>
          (genre === 'Semua' || s.genre === genre) &&
          [s.name, s.genre, s.city, s.freq].join(' ').toLowerCase().includes(query.toLowerCase().trim())
      ),
    [baseList, genre, query]
  )

  const stop = () => {
    const a = audio.current
    audio.current = null
    if (a) {
      a.pause()
      a.removeAttribute('src')
      a.load()
    }
    setStatus('idle')
  }

  function play(targetId: string) {
    const target = stations.find((s) => s.id === targetId)
    if (!target) return
    stop()
    select(targetId)
    setStatus('loading')
    const a = new Audio()
    audio.current = a
    a.volume = level
    a.muted = !level
    a.src = toStreamUrl(target.url)
    const fail = () => {
      if (a === audio.current) {
        stop()
        setStatus('error')
      }
    }
    a.onplaying = () => {
      if (audio.current === a) {
        setStatus('playing')
        recent((h) => [targetId, ...h.filter((x) => x !== targetId)])
      }
    }
    a.onwaiting = () => {
      if (a === audio.current) setStatus('loading')
    }
    a.onended = a.onerror = fail
    a.play().catch(fail)
  }

  function toggle(targetId: string) {
    if (targetId === id && busy) stop()
    else play(targetId)
  }

  function skip(step: number) {
    const pool = list.length > 1 ? list : activeStations.length ? activeStations : stations
    if (!pool.length) return
    const idx = pool.findIndex((s) => s.id === id)
    if (random && pool.length > 1) {
      const others = pool.filter((s) => s.id !== id)
      play(others[Math.floor(Math.random() * others.length)].id)
    } else {
      const nextIdx = idx < 0 ? (step > 0 ? 0 : pool.length - 1) : (idx + step + pool.length) % pool.length
      play(pool[nextIdx].id)
    }
  }

  function like(targetId: string) {
    fav((f) => (f.includes(targetId) ? f.filter((j) => j !== targetId) : [targetId, ...f]))
  }

  function navigate(p: number) {
    setPage(p)
    search('')
    setGenre('Semua')
  }

  function saveStations(next: Station[]) {
    setStations(next)
    setItem(STATIONS_KEY, JSON.stringify({ v: CATALOG_VERSION, list: next }))
    const nextIds = new Set(next.map((s) => s.id))
    fav((f) => f.filter((sid) => nextIds.has(sid)))
    recent((h) => h.filter((sid) => nextIds.has(sid)))
    if (!nextIds.has(id) && next[0]) {
      stop()
      select(next[0].id)
    }
  }

  useEffect(() => {
    setItem('radioku-history', JSON.stringify(history))
    setItem('radioku-likes', JSON.stringify(favorites))
  }, [history, favorites])

  useEffect(() => {
    setItem('radioku-volume', String(volume))
    if (audio.current) {
      audio.current.volume = level
      audio.current.muted = !level
    }
  }, [volume, level])

  useEffect(() => {
    if (!loading) return
    const t = setTimeout(() => {
      stop()
      setStatus('error')
    }, 25000)
    return () => clearTimeout(t)
  }, [loading, id])

  useEffect(() => {
    if (!deadline) return
    const t = setInterval(() => {
      tick(Date.now())
      if (Date.now() >= deadline) {
        sleep(0)
        stop()
      }
    }, 1000)
    return () => clearInterval(t)
  }, [deadline])

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        showTimer(false)
        expand(false)
      }
      if (e.code === 'Space' && e.target === document.body) {
        e.preventDefault()
        toggle(currentStation.id)
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  })

  useEffect(() => () => {
    audio.current?.pause()
  }, [])

  const heart = (targetId: string) => (
    <button
      className={'heart ' + (favorites.includes(targetId) ? 'on' : '')}
      title={favorites.includes(targetId) ? 'Hapus dari favorit' : 'Tambah ke favorit'}
      aria-pressed={favorites.includes(targetId)}
      onClick={() => like(targetId)}
    >
      <Heart fill={favorites.includes(targetId) ? 'currentColor' : 'none'} />
    </button>
  )

  const Icon = loading ? LoaderCircle : playing ? Pause : Play
  const left = Math.ceil((deadline - now) / 1000)
  const navIcons = [House, Heart, History, SlidersHorizontal]

  return (
    <div className="app" onClick={() => showTimer(false)}>
      <header>
        <div className="wrap flex items-center">
          <button className="logo" onClick={() => navigate(0)}>
            <span>
              {[13, 25, 37, 21, 31, 14].map((h) => (
                <i key={h} style={{ height: h }} />
              ))}
            </span>
            Radioku
          </button>
          <nav>
            {navIcons.map((Item, i) =>
              ADMIN_ENABLED || i < 3 ? (
                <button key={i} className={page === i ? 'on' : ''} onClick={() => navigate(i)}>
                  <Item size={18} />
                  {pages[i]}
                </button>
              ) : null
            )}
          </nav>
          <div className="search">
            <Search size={19} />
            <input
              placeholder="Cari stasiun radio..."
              aria-label="Cari stasiun radio"
              value={query}
              onChange={(e) => {
                if (page === 3) setPage(0)
                search(e.target.value)
              }}
            />
            {query && (
              <button title="Hapus pencarian" onClick={() => search('')}>
                <X size={17} />
              </button>
            )}
          </div>
          <div className="relative" onClick={(e) => e.stopPropagation()}>
            <button
              className={'clock ' + (deadline || timer ? 'on' : '')}
              title="Timer tidur"
              onClick={() => showTimer(!timer)}
            >
              <Timer size={21} />
              {!!deadline && (
                <small>
                  {Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}
                </small>
              )}
            </button>
            {timer && (
              <div className="menu">
                <strong>Timer tidur</strong>
                <p>Siaran akan berhenti otomatis.</p>
                {[15, 30, 45, 60, 90, 0].map((t) => (
                  <button
                    key={t}
                    onClick={() => {
                      tick(Date.now())
                      sleep(t ? Date.now() + t * 60000 : 0)
                      showTimer(false)
                    }}
                  >
                    {t ? t + ' menit' : 'Nonaktifkan'}
                    {!deadline && !t && <Check size={16} />}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </header>

      <main className="wrap">
        {currentStation && (
          <section className={'player ' + (expanded ? 'expanded ' : '') + (playing ? 'playing' : '')}>
            {(currentStation.cover !== 0 || currentStation.coverUrl) && (
              <div className="blurart" style={coverStyle(currentStation)} />
            )}
            <button
              className="expand"
              title={expanded ? 'Perkecil' : 'Perbesar pemutar'}
              onClick={() => expand(!expanded)}
            >
              {expanded ? <Minimize2 size={19} /> : <Maximize2 size={19} />}
            </button>
            <div className="info">
              <div className="badges">
                <b>
                  <i />
                  LIVE
                </b>
                <span>{currentStation.freq}</span>
              </div>
              <h1>{currentStation.name}</h1>
              <div className="meta">
                <MapPin />
                {currentStation.city}
                <i />
                <Music2 />
                {currentStation.genre}
              </div>
            </div>
            <div className="bottom">
              <div className="controls">
                <button
                  className={random ? 'on' : ''}
                  aria-pressed={random}
                  title="Acak stasiun"
                  onClick={() => shuffle(!random)}
                >
                  <Shuffle size={21} />
                </button>
                <button title="Stasiun sebelumnya" onClick={() => skip(-1)}>
                  <SkipBack fill="currentColor" />
                </button>
                <button
                  className="play"
                  title={busy ? 'Jeda' : 'Putar'}
                  onClick={() => toggle(currentStation.id)}
                >
                  <Icon
                    size={30}
                    className={loading ? 'animate-spin' : playing ? '' : 'pl'}
                    fill={loading ? 'none' : 'currentColor'}
                  />
                </button>
                <button title="Stasiun berikutnya" onClick={() => skip(1)}>
                  <SkipForward fill="currentColor" />
                </button>
                {heart(currentStation.id)}
                <div className="volume">
                  <button
                    title={level ? 'Bisukan' : 'Aktifkan suara'}
                    onClick={() => {
                      if (!volume) volumeTo(0.65)
                      mute(!!level)
                    }}
                  >
                    {level ? level > 0.4 ? <Volume2 /> : <Volume1 /> : <VolumeX />}
                  </button>
                  <input
                    aria-label="Volume"
                    type="range"
                    min="0"
                    max="1"
                    step="0.01"
                    value={level}
                    onChange={(e) => {
                      volumeTo(+e.target.value)
                      mute(false)
                    }}
                    style={{ background: `linear-gradient(to right,var(--lime) ${level * 100}%,#ffffff50 0)` }}
                  />
                </div>
              </div>
              <div className="wave" aria-hidden>
                {bars.map((s, i) => (
                  <i key={i} style={s} />
                ))}
              </div>
            </div>
            <div role="status" className="status">
              {status === 'error'
                ? 'Siaran tidak tersedia. Coba lagi atau pilih stasiun lain.'
                : loading
                  ? 'Menghubungkan...'
                  : ''}
            </div>
          </section>
        )}

        {page === 3 && ADMIN_ENABLED ? (
          <AdminPanel
            stations={stations}
            currentId={currentStation?.id || ''}
            isPlaying={busy}
            onSaveStations={saveStations}
            onPlayStation={(sid) => toggle(sid)}
          />
        ) : (
          <>
            <div className="sectionTitle">
              <h2>{query ? 'Hasil Pencarian' : ['Jelajahi Stasiun', 'Stasiun Favorit', 'Riwayat Putar'][page]}</h2>
              <div className="flex items-center gap-4">
                {page === 2 && !!history.length && (
                  <button onClick={() => recent([])}>Hapus riwayat</button>
                )}
                {page === 0 && ADMIN_ENABLED && (
                  <button onClick={() => navigate(3)}>+ Kelola Saluran</button>
                )}
              </div>
            </div>
            <div className="genres">
              {genres.map((g) => (
                <button key={g} className={genre === g ? 'chosen' : ''} onClick={() => setGenre(g)}>
                  {g}
                </button>
              ))}
            </div>
            <div className="stations">
              {list.map((st) => {
                const current = st.id === currentStation?.id
                const SmallIcon = current && busy ? Pause : Play
                return (
                  <article key={st.id} className={current ? 'current' : ''}>
                    <button className="station" onClick={() => toggle(st.id)}>
                      <div className="photo">
                        <div className="art" style={coverStyle(st)} />
                        {current && (
                          <span className="indicator">
                            <AudioLines size={19} />
                          </span>
                        )}
                        <span className="mini">
                          <SmallIcon fill="currentColor" size={16} />
                        </span>
                      </div>
                      <h3>{st.name}</h3>
                      <p>
                        {st.genre}
                        <i />
                        {st.freq}
                      </p>
                    </button>
                    {heart(st.id)}
                  </article>
                )
              })}
            </div>
            {!list.length && (
              <div className="empty">
                <Radio />
                {query || genre !== 'Semua'
                  ? 'Stasiun tidak ditemukan.'
                  : page === 1
                    ? 'Ketuk ikon hati untuk menyimpan stasiun favorit.'
                    : page === 2
                      ? 'Belum ada stasiun yang diputar.'
                      : 'Semua saluran sedang dinonaktifkan.'}
                {(activeStations.length > 0 || ADMIN_ENABLED) && (
                  <button onClick={() => (activeStations.length ? navigate(0) : navigate(3))}>
                    {activeStations.length ? 'Jelajahi semua stasiun' : 'Buka panel admin'}
                  </button>
                )}
              </div>
            )}
          </>
        )}
      </main>
    </div>
  )
}
