import { Camera, ChevronRight, Image, Shirt, UserRound } from 'lucide-react'
import { Glass, PageHeading } from './appearance-ui'
import type { Entry } from './data'
import { useImage } from './wallpaper'

const rooms = [
  { id: 'role', title: '角色档案', icon: UserRound },
  { id: 'face', title: '脸部参考', icon: Image },
  { id: 'wardrobe', title: '穿搭衣柜', icon: Shirt },
]

export function FamilyHouse({ entries }: { entries: Entry[] }) {
  const photos = entries.filter(entry => entry.kind === 'photo')
  const cover = photos.find(entry => entry.favorite && entry.image) ?? photos.find(entry => entry.image)
  const url = useImage(cover?.image)
  return <>
    <PageHeading title="知遥的家"/>
    <div className="family-layout">
      <Glass as="a" href="#photo" className="family-album" data-has-cover={Boolean(url)}>
        <div className="family-cover">{url ? <img src={url} alt=""/> : <Camera size={34} strokeWidth={1.2}/>}</div>
        <div className="family-caption"><div><h2>写真相册</h2><p>{photos.length} 张写真</p></div><ChevronRight size={19}/></div>
      </Glass>
      <Glass as="div" className="settings-group family-index">
        {rooms.map(({ id, title, icon: Icon }) => <a key={id} href={'#' + id}><Icon size={19}/><span>{title}</span><ChevronRight size={16}/></a>)}
      </Glass>
    </div>
  </>
}
