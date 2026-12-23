import coversImg from './assets/covers.jpg'
import moreImg from './assets/more.jpg'
import { cssUrl, isHttpUrl } from './utils/url'

export interface Station {
  id: string
  name: string
  genre: string
  city: string
  freq: string
  url: string
  cover: number
  coverUrl?: string
  active: boolean
}

export const defaultStations: Station[] = [
  { id: 's0', name: 'I-Radio Jakarta', genre: 'Pop', city: 'Jakarta, Indonesia', freq: '101.4 FM', url: 'https://stream.radiojar.com/4ywdgup3bnzuv', cover: 0, active: true },
  { id: 's1', name: 'Hard Rock FM', genre: 'Rock', city: 'Surabaya, Indonesia', freq: '89.7 FM', url: 'https://stream.radiojar.com/yg8ne2v80k8uv', cover: 1, active: true },
  { id: 's2', name: 'Jazz Radio', genre: 'Jazz', city: 'Lyon, Prancis', freq: 'Digital', url: 'https://jazz-wr04.ice.infomaniak.ch/jazz-wr04-128.mp3', cover: 2, active: true },
  { id: 's3', name: 'Synthwave', genre: 'Elektronik', city: 'Jerman', freq: 'Digital', url: 'https://stream.laut.fm/synthwave', cover: 3, active: true },
  { id: 's4', name: 'Chillout Radio', genre: 'Chill', city: 'Jerman', freq: 'Digital', url: 'https://stream.laut.fm/chillout', cover: 4, active: true },
  { id: 's5', name: 'Radio Dangdut', genre: 'Dangdut', city: 'Indonesia', freq: 'Digital', url: 'https://stream.zeno.fm/vwhplynnpfjtv', cover: 5, active: true },
  { id: 's6', name: 'SB FM', genre: 'Pop', city: 'Indonesia', freq: 'Digital', url: 'https://stream.zeno.fm/d16n50mkzhhvv', cover: 6, active: true },
  { id: 's7', name: 'DJ Baru', genre: 'Elektronik', city: 'Indonesia', freq: 'Digital', url: 'https://stream.zeno.fm/iwcyhq56nwiuv', cover: 7, active: true },
  { id: 's8', name: 'RRI Pro 3', genre: 'Berita', city: 'Jakarta, Indonesia', freq: '88.8 FM', url: 'https://stream-node0.rri.co.id/streaming/14/9014/kbrn.mp3', cover: 8, active: true },
  { id: 's9', name: 'Hunter Lo-Fi', genre: 'Chill', city: 'Brasil', freq: 'Digital', url: 'https://live.hunter.fm/lofi_high', cover: 9, active: true },
]

export const presetGenres = ['Pop', 'Rock', 'Jazz', 'Elektronik', 'Chill', 'Dangdut', 'Berita', 'Religi', 'Klasik', 'Talk']

export function coverStyle(station: Pick<Station, 'cover' | 'coverUrl'>) {
  const custom = station.coverUrl?.trim()
  if (custom && isHttpUrl(custom)) {
    return {
      backgroundImage: `url("${cssUrl(custom)}")`,
      backgroundPosition: 'center',
      backgroundSize: 'cover',
    }
  }
  const idx = ((station.cover % 10) + 10) % 10
  const n = idx < 6 ? 3 : 2
  const i = idx < 6 ? idx : idx - 6
  const src = n === 3 ? coversImg : moreImg
  return {
    backgroundImage: `url("${src}")`,
    backgroundPosition: `${((i % n) * 100) / (n - 1)}% ${Math.floor(i / n) * 100}%`,
    backgroundSize: `${n * 100}% 200%`,
  }
}
