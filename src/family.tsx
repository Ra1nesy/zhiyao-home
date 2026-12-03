import { Camera, ChevronRight, Image, Shirt, UserRound } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { PageHeading, SettingsGroup } from './appearance-ui'
import type { Entry } from './data'
import { useImage } from './use-image'

const rooms: { id: 'photo' | 'role' | 'face' | 'wardrobe'; title: string; icon: LucideIcon; summary: (entries: Entry[]) => string }[] = [
  { id: 'photo', title: '写真相册', icon: Camera, summary: () => '每一张值得收藏的照片' },
  { id: 'role', title: '角色档案', icon: UserRound, summary: entries => entries.filter(entry => entry.kind === 'role').length + ' 份档案' },
  { id: 'face', title: '脸部参考', icon: Image, summary: () => '形象资料' },
  { id: 'wardrobe', title: '穿搭衣柜', icon: Shirt, summary: () => '服装与造型' },
]

function RoomMark({ id, entries }: { id: string; entries: Entry[] }) {
  const photos = entries.filter(entry => entry.kind === 'photo' && entry.image)
  const cover = photos.find(entry => entry.favorite) ?? photos[0]
  const url = useImage(id === 'photo' ? cover?.image : undefined)
  const Icon = rooms.find(room => room.id === id)?.icon ?? Camera
  if (url) return <img className="room-thumb" src={url} alt=""/>
  return <span className="quiet-icon" aria-hidden="true"><Icon size={18} strokeWidth={1.75}/></span>
}

export function FamilyHouse({ entries }: { entries: Entry[] }) {
  return <>
    <PageHeading title="知遥的家" description="收藏喜欢的瞬间。"/>
    <div className="family-layout">
      <SettingsGroup>
        {rooms.map(({ id, title, summary }) => <a key={id} className="family-room" href={'#' + id}>
          <RoomMark id={id} entries={entries}/>
          <span className="family-copy"><strong>{title}</strong><small>{summary(entries)}</small></span>
          <ChevronRight size={18}/>
        </a>)}
      </SettingsGroup>
    </div>
  </>
}
