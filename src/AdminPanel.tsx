import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import {
  Plus,
  Pencil,
  Trash2,
  ArrowUp,
  ArrowDown,
  Download,
  Upload,
  RotateCcw,
  Globe,
  Play,
  Square,
  Check,
  X,
  LoaderCircle,
  Eye,
  EyeOff,
  Radio,
  Search,
  Sparkles,
} from 'lucide-react'
import { Station, coverStyle, defaultStations, presetGenres } from './stations'
import { isHttpUrl, toStreamUrl } from './utils/url'

interface AdminPanelProps {
  stations: Station[]
  currentId: string
  isPlaying: boolean
  onSaveStations: (next: Station[]) => void
  onPlayStation: (id: string) => void
}

interface DirectoryItem {
  stationuuid: string
  name: string
  url_resolved: string
  url: string
  country: string
  state: string
  tags: string
  favicon: string
  bitrate: number
}

const emptyDraft = (): Station => ({
  id: 's' + Date.now(),
  name: '',
  genre: 'Pop',
  city: 'Indonesia',
  freq: 'Digital',
  url: '',
  cover: Math.floor(Math.random() * 10),
  coverUrl: '',
  active: true,
})

// Server Radio Browser: "all" memilih server secara otomatis, de1 sebagai cadangan.
const RADIO_BROWSER_HOSTS = ['https://all.api.radio-browser.info', 'https://de1.api.radio-browser.info']

async function fetchDirectory(params: URLSearchParams): Promise<DirectoryItem[]> {
  let lastError: unknown = new Error('Tidak ada server yang merespons')
  for (const host of RADIO_BROWSER_HOSTS) {
    try {
      const res = await fetch(`${host}/json/stations/search?${params}`)
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const data: unknown = await res.json()
      if (!Array.isArray(data)) throw new Error('Format tidak valid')
      return data as DirectoryItem[]
    } catch (err) {
      lastError = err
    }
  }
  throw lastError
}

export default function AdminPanel({
  stations,
  currentId,
  isPlaying,
  onSaveStations,
  onPlayStation,
}: AdminPanelProps) {
  const [filter, setFilter] = useState('')
  const [draft, setDraft] = useState<Station | null>(null)
  const [isNew, setIsNew] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState<Station | null>(null)
  const [confirmReset, setConfirmReset] = useState(false)
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null)

  // Live stream tester inside modal
  const testAudio = useRef<HTMLAudioElement | null>(null)
  const [testState, setTestState] = useState<'idle' | 'loading' | 'ok' | 'err'>('idle')

  // Directory browser modal
  const [dirOpen, setDirOpen] = useState(false)
  const [dirQuery, setDirQuery] = useState('')
  const [dirCountry, setDirCountry] = useState('ID')
  const [dirLoading, setDirLoading] = useState(false)
  const [dirError, setDirError] = useState('')
  const [dirResults, setDirResults] = useState<DirectoryItem[]>([])
  const [testingDirUrl, setTestingDirUrl] = useState('')

  const fileInput = useRef<HTMLInputElement | null>(null)

  const stopTest = () => {
    if (testAudio.current) {
      testAudio.current.pause()
      testAudio.current.removeAttribute('src')
      testAudio.current.load()
      testAudio.current = null
    }
    setTestState('idle')
    setTestingDirUrl('')
  }

  useEffect(() => () => stopTest(), [])

  useEffect(() => {
    if (!notice) return
    const t = setTimeout(() => setNotice(null), 4000)
    return () => clearTimeout(t)
  }, [notice])

  function runStreamTest(url: string, dirTag?: string) {
    const clean = toStreamUrl(url)
    if (!url.trim() || !isHttpUrl(clean)) {
      setTestState('err')
      return
    }
    if (dirTag && testingDirUrl === dirTag && testState !== 'idle') {
      stopTest()
      return
    }
    stopTest()
    setTestState('loading')
    if (dirTag) setTestingDirUrl(dirTag)

    const a = new Audio()
    testAudio.current = a
    a.volume = 0.7
    a.src = clean

    const fail = () => {
      if (testAudio.current === a) {
        a.pause()
        testAudio.current = null
        setTestState('err')
        setTestingDirUrl('')
      }
    }
    a.onplaying = () => {
      if (testAudio.current === a) setTestState('ok')
    }
    a.onerror = a.onended = fail
    a.play().catch(fail)
  }

  function openNew() {
    stopTest()
    setIsNew(true)
    setDraft(emptyDraft())
  }

  function openEdit(st: Station) {
    stopTest()
    setIsNew(false)
    setDraft({ ...st })
  }

  function closeModal() {
    stopTest()
    setDraft(null)
  }

  function saveDraft(e: FormEvent) {
    e.preventDefault()
    if (!draft) return
    const name = draft.name.trim()
    const url = draft.url.trim()
    if (!name || !url) return
    if (!/^https?:\/\/.+/i.test(url)) {
      setNotice({ type: 'err', text: 'URL streaming harus diawali http:// atau https://' })
      return
    }

    if (draft.coverUrl?.trim() && !isHttpUrl(draft.coverUrl)) {
      setNotice({ type: 'err', text: 'URL gambar sampul harus diawali http:// atau https://' })
      return
    }

    const cleaned: Station = {
      ...draft,
      name,
      url,
      genre: draft.genre.trim() || 'Pop',
      city: draft.city.trim() || 'Indonesia',
      freq: draft.freq.trim() || 'Digital',
      coverUrl: draft.coverUrl?.trim() || '',
    }

    if (isNew) {
      onSaveStations([cleaned, ...stations])
      setNotice({ type: 'ok', text: `Saluran "${cleaned.name}" berhasil ditambahkan.` })
    } else {
      onSaveStations(stations.map((s) => (s.id === cleaned.id ? cleaned : s)))
      setNotice({ type: 'ok', text: `Perubahan pada "${cleaned.name}" disimpan.` })
    }
    closeModal()
  }

  function toggleActive(id: string) {
    onSaveStations(stations.map((s) => (s.id === id ? { ...s, active: !s.active } : s)))
  }

  function moveStation(index: number, dir: -1 | 1) {
    const target = index + dir
    if (target < 0 || target >= stations.length) return
    const next = [...stations]
    ;[next[index], next[target]] = [next[target], next[index]]
    onSaveStations(next)
  }

  function handleDelete(st: Station) {
    if (stations.length <= 1) {
      setNotice({ type: 'err', text: 'Minimal harus ada 1 saluran tersisa.' })
      setConfirmDelete(null)
      return
    }
    onSaveStations(stations.filter((s) => s.id !== st.id))
    setNotice({ type: 'ok', text: `Saluran "${st.name}" telah dihapus.` })
    setConfirmDelete(null)
  }

  function exportJson() {
    const blob = new Blob([JSON.stringify(stations, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'radioku-stations.json'
    a.click()
    URL.revokeObjectURL(url)
    setNotice({ type: 'ok', text: 'Daftar saluran diekspor ke radioku-stations.json.' })
  }

  function importJson(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      try {
        const parsed: any[] = JSON.parse(String(reader.result))
        if (!Array.isArray(parsed) || !parsed.length) throw new Error('Format tidak valid')
        const existingUrls = new Set(stations.map((st) => st.url))
        const incoming: Station[] = parsed
          .filter((x) => x && typeof x.name === 'string' && typeof x.url === 'string')
          .map((x, idx) => ({
            id: `imp_${Date.now()}_${idx}`,
            name: x.name.trim().slice(0, 50),
            genre: String(x.genre || 'Pop'),
            city: String(x.city || 'Indonesia'),
            freq: String(x.freq || 'Digital'),
            url: toStreamUrl(x.url),
            cover: typeof x.cover === 'number' ? x.cover : idx % 10,
            coverUrl: typeof x.coverUrl === 'string' && isHttpUrl(x.coverUrl) ? x.coverUrl.trim() : '',
            active: x.active !== false,
          }))
          .filter((st) => st.name && isHttpUrl(st.url) && !existingUrls.has(st.url))
          .filter((st, i, arr) => arr.findIndex((o) => o.url === st.url) === i)
        if (!incoming.length) throw new Error('Tidak ada saluran baru yang valid')
        onSaveStations([...incoming, ...stations])
        setNotice({ type: 'ok', text: `${incoming.length} saluran baru ditambahkan dari berkas.` })
      } catch {
        setNotice({ type: 'err', text: 'File JSON tidak valid atau format salah.' })
      }
    }
    reader.readAsText(file)
  }

  async function searchDirectory(e?: FormEvent) {
    if (e) e.preventDefault()
    setDirLoading(true)
    setDirError('')
    try {
      const params = new URLSearchParams({
        hidebroken: 'true',
        order: 'votes',
        reverse: 'true',
        limit: '30',
      })
      if (dirCountry) params.set('countrycode', dirCountry)
      if (dirQuery.trim()) params.set('name', dirQuery.trim())

      const data = await fetchDirectory(params)
      const httpsOnly = data.filter((item) => {
        const u = (item.url_resolved || item.url || '').trim()
        return u.startsWith('https://')
      })
      setDirResults(httpsOnly)
      if (!httpsOnly.length) {
        setDirError('Tidak ditemukan stasiun HTTPS yang cocok. Coba kata kunci lain.')
      }
    } catch {
      setDirError('Tidak dapat terhubung ke direktori Radio Browser. Periksa koneksi internet.')
    } finally {
      setDirLoading(false)
    }
  }

  function addFromDirectory(item: DirectoryItem) {
    const streamUrl = (item.url_resolved || item.url).trim()
    if (stations.some((s) => s.url === streamUrl)) {
      setNotice({ type: 'err', text: `"${item.name}" sudah ada di daftar.` })
      return
    }
    const rawTag = item.tags?.split(',')[0]?.trim()
    const genre = rawTag
      ? rawTag.charAt(0).toUpperCase() + rawTag.slice(1, 18)
      : 'Pop'
    const nextStation: Station = {
      id: 'rb_' + item.stationuuid.slice(0, 8),
      name: item.name.trim().slice(0, 42),
      genre,
      city: [item.state, item.country].filter(Boolean).join(', ') || 'Online',
      freq: item.bitrate ? `${item.bitrate} kbps` : 'Digital',
      url: streamUrl,
      cover: stations.length % 10,
      coverUrl: item.favicon?.startsWith('https://') ? item.favicon : '',
      active: true,
    }
    onSaveStations([nextStation, ...stations])
    setNotice({ type: 'ok', text: `Saluran "${nextStation.name}" ditambahkan dari direktori!` })
  }

  const filtered = stations.filter((s) =>
    [s.name, s.genre, s.city, s.freq, s.url].join(' ').toLowerCase().includes(filter.toLowerCase().trim())
  )
  const activeCount = stations.filter((s) => s.active).length

  return (
    <section className="adminWrap">
      <div className="adminHeader">
        <div>
          <h2>Kelola Saluran Radio</h2>
          <p className="adminSub">
            Tambah, ubah, uji tautan streaming, atau atur urutan saluran. Perubahan hanya tersimpan di browser ini dan tidak memengaruhi pengunjung lain.
          </p>
        </div>
        <div className="adminActions">
          <button className="btnLime" onClick={openNew}>
            <Plus size={18} /> Tambah Saluran
          </button>
          <button
            className="btnGhost"
            onClick={() => {
              setDirOpen(true)
              if (!dirResults.length) searchDirectory()
            }}
          >
            <Globe size={17} /> Cari Direktori Radio
          </button>
        </div>
      </div>

      {notice && (
        <div className={'adminNotice ' + (notice.type === 'err' ? 'err' : 'ok')}>
          <span>{notice.text}</span>
          <button onClick={() => setNotice(null)} aria-label="Tutup pesan">
            <X size={16} />
          </button>
        </div>
      )}

      <div className="adminToolbar">
        <div className="adminStats">
          <span>
            Total: <strong>{stations.length}</strong>
          </span>
          <span>
            Aktif: <strong className="limeText">{activeCount}</strong>
          </span>
          <span>
            Nonaktif: <strong>{stations.length - activeCount}</strong>
          </span>
        </div>

        <div className="adminToolsRight">
          <div className="adminSearch">
            <Search size={16} />
            <input
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              placeholder="Filter daftar saluran..."
            />
            {filter && (
              <button onClick={() => setFilter('')} aria-label="Hapus filter">
                <X size={15} />
              </button>
            )}
          </div>
          <button className="btnSmall" onClick={exportJson} title="Ekspor JSON">
            <Download size={15} /> <span>Ekspor</span>
          </button>
          <button className="btnSmall" onClick={() => fileInput.current?.click()} title="Impor JSON">
            <Upload size={15} /> <span>Impor</span>
          </button>
          <input ref={fileInput} type="file" accept="application/json" hidden onChange={importJson} />
          <button className="btnSmall dangerText" onClick={() => setConfirmReset(true)} title="Reset ke default">
            <RotateCcw size={15} /> <span>Reset</span>
          </button>
        </div>
      </div>

      <div className="adminList">
        {filtered.map((st) => {
          const realIndex = stations.findIndex((x) => x.id === st.id)
          const playingThis = currentId === st.id && isPlaying
          return (
            <div key={st.id} className={'adminRow ' + (!st.active ? 'inactive' : '')}>
              <button
                className="adminThumb"
                onClick={() => onPlayStation(st.id)}
                title={playingThis ? 'Sedang diputar' : 'Putar saluran ini'}
              >
                <div className="art" style={coverStyle(st)} />
                <span className="thumbPlay">
                  {playingThis ? <Square size={14} fill="currentColor" /> : <Play size={15} fill="currentColor" />}
                </span>
              </button>

              <div className="adminRowInfo">
                <div className="adminRowTitle">
                  <strong>{st.name}</strong>
                  <span className="pill">{st.genre}</span>
                  <span className="pill muted">{st.freq}</span>
                  {!st.active && <span className="pill off">Nonaktif</span>}
                </div>
                <div className="adminRowMeta">
                  <span>{st.city}</span>
                  <i />
                  <code title={st.url}>{st.url}</code>
                </div>
              </div>

              <div className="adminRowBtns">
                <button
                  className={'iconBtn ' + (st.active ? 'on' : '')}
                  title={st.active ? 'Nonaktifkan dari beranda' : 'Tampilkan di beranda'}
                  onClick={() => toggleActive(st.id)}
                >
                  {st.active ? <Eye size={17} /> : <EyeOff size={17} />}
                </button>
                <button
                  className="iconBtn"
                  title="Naikkan urutan"
                  disabled={realIndex === 0}
                  onClick={() => moveStation(realIndex, -1)}
                >
                  <ArrowUp size={17} />
                </button>
                <button
                  className="iconBtn"
                  title="Turunkan urutan"
                  disabled={realIndex === stations.length - 1}
                  onClick={() => moveStation(realIndex, 1)}
                >
                  <ArrowDown size={17} />
                </button>
                <button className="iconBtn" title="Edit saluran" onClick={() => openEdit(st)}>
                  <Pencil size={17} />
                </button>
                <button
                  className="iconBtn dangerText"
                  title="Hapus saluran"
                  onClick={() => setConfirmDelete(st)}
                >
                  <Trash2 size={17} />
                </button>
              </div>
            </div>
          )
        })}

        {!filtered.length && (
          <div className="empty">
            <Radio />
            Tidak ada saluran yang cocok dengan pencarian "{filter}".
          </div>
        )}
      </div>

      {/* Add / Edit Station Modal */}
      {draft && (
        <div
          className="modalBackdrop"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) closeModal()
          }}
        >
          <form className="modalBox" onSubmit={saveDraft}>
            <div className="modalHead">
              <h3>{isNew ? 'Tambah Saluran Radio' : 'Edit Saluran Radio'}</h3>
              <button type="button" className="iconBtn" onClick={closeModal} aria-label="Tutup">
                <X size={20} />
              </button>
            </div>

            <div className="formGrid">
              <label className="full">
                Nama Saluran *
                <input
                  required
                  autoFocus
                  maxLength={50}
                  placeholder="Contoh: Prambors FM Jakarta"
                  value={draft.name}
                  onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                />
              </label>

              <label className="full">
                URL Streaming Audio (HTTPS disarankan) *
                <div className="urlRow">
                  <input
                    required
                    type="url"
                    placeholder="https://stream.example.com/radio.mp3"
                    value={draft.url}
                    onChange={(e) => {
                      stopTest()
                      setDraft({ ...draft, url: e.target.value })
                    }}
                  />
                  <button
                    type="button"
                    className="btnSmall"
                    onClick={() => (testState === 'idle' || testState === 'err' ? runStreamTest(draft.url) : stopTest())}
                  >
                    {testState === 'loading' ? (
                      <>
                        <LoaderCircle size={15} className="animate-spin" /> Menguji...
                      </>
                    ) : testState === 'ok' ? (
                      <>
                        <Square size={14} fill="currentColor" /> Berhenti
                      </>
                    ) : (
                      <>
                        <Play size={14} fill="currentColor" /> Uji URL
                      </>
                    )}
                  </button>
                </div>
                {testState === 'ok' && <small className="testOk">Siaran terhubung dan audio berhasil diputar!</small>}
                {testState === 'err' && (
                  <small className="testErr">
                    Gagal memutar URL ini di browser (server offline, bukan audio langsung, atau terblokir CORS/HTTP).
                  </small>
                )}
              </label>

              <label>
                Genre
                <input
                  list="radioku-genres"
                  maxLength={24}
                  placeholder="Pop, Rock, Jazz..."
                  value={draft.genre}
                  onChange={(e) => setDraft({ ...draft, genre: e.target.value })}
                />
                <datalist id="radioku-genres">
                  {presetGenres.map((g) => (
                    <option key={g} value={g} />
                  ))}
                </datalist>
              </label>

              <label>
                Frekuensi / Format
                <input
                  maxLength={20}
                  placeholder="102.2 FM / Digital"
                  value={draft.freq}
                  onChange={(e) => setDraft({ ...draft, freq: e.target.value })}
                />
              </label>

              <label className="full">
                Kota / Lokasi
                <input
                  maxLength={40}
                  placeholder="Jakarta, Indonesia"
                  value={draft.city}
                  onChange={(e) => setDraft({ ...draft, city: e.target.value })}
                />
              </label>

              <div className="full">
                <span className="fieldLabel">Pilih Sampul Artwork</span>
                <div className="coverPicker">
                  {Array.from({ length: 10 }, (_, idx) => (
                    <button
                      type="button"
                      key={idx}
                      className={'coverOpt ' + (!draft.coverUrl && draft.cover === idx ? 'picked' : '')}
                      onClick={() => setDraft({ ...draft, cover: idx, coverUrl: '' })}
                      title={`Artwork ${idx + 1}`}
                    >
                      <div className="art" style={coverStyle({ cover: idx })} />
                      {!draft.coverUrl && draft.cover === idx && (
                        <span>
                          <Check size={14} strokeWidth={3} />
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              </div>

              <label className="full">
                Atau URL Gambar Sampul Kustom (opsional)
                <input
                  type="url"
                  placeholder="https://example.com/cover.jpg"
                  value={draft.coverUrl || ''}
                  onChange={(e) => setDraft({ ...draft, coverUrl: e.target.value })}
                />
              </label>

              <label className="toggleRow full">
                <input
                  type="checkbox"
                  checked={draft.active}
                  onChange={(e) => setDraft({ ...draft, active: e.target.checked })}
                />
                <span>Tampilkan saluran ini di halaman utama pendengar</span>
              </label>
            </div>

            <div className="modalFoot">
              <button type="button" className="btnGhost" onClick={closeModal}>
                Batal
              </button>
              <button type="submit" className="btnLime">
                <Check size={17} /> {isNew ? 'Simpan Saluran' : 'Perbarui Saluran'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Radio Browser Directory Modal */}
      {dirOpen && (
        <div
          className="modalBackdrop"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) {
              stopTest()
              setDirOpen(false)
            }
          }}
        >
          <div className="modalBox wide">
            <div className="modalHead">
              <div>
                <h3>
                  <Sparkles size={18} className="inline mr-2 text-[#bcfa49]" />
                  Direktori Radio Publik
                </h3>
                <p className="adminSub">Cari ribuan stasiun radio online aktif lalu tambahkan dengan 1 klik.</p>
              </div>
              <button
                type="button"
                className="iconBtn"
                onClick={() => {
                  stopTest()
                  setDirOpen(false)
                }}
                aria-label="Tutup"
              >
                <X size={20} />
              </button>
            </div>

            <form className="dirSearchBar" onSubmit={searchDirectory}>
              <input
                value={dirQuery}
                onChange={(e) => setDirQuery(e.target.value)}
                placeholder="Cari nama stasiun (misal: RRI, Jazz, Jakarta, Rock)..."
              />
              <select value={dirCountry} onChange={(e) => setDirCountry(e.target.value)}>
                <option value="ID">Indonesia (ID)</option>
                <option value="">Semua Negara</option>
                <option value="US">Amerika Serikat</option>
                <option value="GB">Inggris</option>
                <option value="JP">Jepang</option>
              </select>
              <button type="submit" className="btnLime" disabled={dirLoading}>
                {dirLoading ? <LoaderCircle size={16} className="animate-spin" /> : <Search size={16} />} Cari
              </button>
            </form>

            {dirError && <div className="adminNotice err">{dirError}</div>}

            <div className="dirList">
              {dirResults.map((item) => {
                const streamUrl = (item.url_resolved || item.url).trim()
                const already = stations.some((s) => s.url === streamUrl)
                const isTestingThis = testingDirUrl === item.stationuuid
                return (
                  <div key={item.stationuuid} className="dirItem">
                    <div className="dirItemInfo">
                      <strong>{item.name}</strong>
                      <small>
                        {[item.state, item.country, item.bitrate ? `${item.bitrate} kbps` : ''].filter(Boolean).join(' • ')}
                      </small>
                      <code>{streamUrl}</code>
                    </div>
                    <div className="dirItemBtns">
                      <button
                        type="button"
                        className="btnSmall"
                        onClick={() => runStreamTest(streamUrl, item.stationuuid)}
                      >
                        {isTestingThis && testState === 'loading' ? (
                          <LoaderCircle size={14} className="animate-spin" />
                        ) : isTestingThis && testState === 'ok' ? (
                          <>
                            <Square size={13} fill="currentColor" /> Stop
                          </>
                        ) : (
                          <>
                            <Play size={13} fill="currentColor" /> Uji
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        className={already ? 'btnSmall' : 'btnLime small'}
                        disabled={already}
                        onClick={() => addFromDirectory(item)}
                      >
                        {already ? (
                          <>
                            <Check size={14} /> Ada
                          </>
                        ) : (
                          <>
                            <Plus size={14} /> Tambah
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      )}

      {/* Confirm Delete */}
      {confirmDelete && (
        <div className="modalBackdrop" onMouseDown={(e) => e.target === e.currentTarget && setConfirmDelete(null)}>
          <div className="modalBox small">
            <div className="modalHead">
              <h3>Hapus Saluran?</h3>
              <button className="iconBtn" onClick={() => setConfirmDelete(null)}>
                <X size={20} />
              </button>
            </div>
            <p className="adminSub">
              Saluran <strong>{confirmDelete.name}</strong> akan dihapus dari daftar pemutar Anda.
            </p>
            <div className="modalFoot">
              <button className="btnGhost" onClick={() => setConfirmDelete(null)}>
                Batal
              </button>
              <button className="btnDanger" onClick={() => handleDelete(confirmDelete)}>
                <Trash2 size={16} /> Hapus
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Reset */}
      {confirmReset && (
        <div className="modalBackdrop" onMouseDown={(e) => e.target === e.currentTarget && setConfirmReset(false)}>
          <div className="modalBox small">
            <div className="modalHead">
              <h3>Reset ke Daftar Awal?</h3>
              <button className="iconBtn" onClick={() => setConfirmReset(false)}>
                <X size={20} />
              </button>
            </div>
            <p className="adminSub">
              Semua saluran kustom yang Anda tambahkan akan diganti dengan 10 saluran bawaan Radioku.
            </p>
            <div className="modalFoot">
              <button className="btnGhost" onClick={() => setConfirmReset(false)}>
                Batal
              </button>
              <button
                className="btnDanger"
                onClick={() => {
                  onSaveStations(defaultStations)
                  setConfirmReset(false)
                  setNotice({ type: 'ok', text: 'Daftar saluran dikembalikan ke pengaturan awal.' })
                }}
              >
                <RotateCcw size={16} /> Ya, Reset
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}
