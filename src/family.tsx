import { Camera, ChevronRight } from 'lucide-react'
import { Glass, PageHeading } from './appearance-ui'
import type { Entry } from './data'
import { useImage } from './wallpaper'

const rooms = [
  { id: 'role', title: '角色档案', summary: (entries: Entry[]) => entries.filter(entry => entry.kind === 'role').length + ' 份档案' },
  { id: 'face', title: '脸部参考', summary: () => '形象资料' },
  { id: 'wardrobe', title: '穿搭衣柜', summary: () => '服装与造型' },
]

export function FamilyHouse({ entries }: { entries: Entry[] }) {
  const photos = entries.filter(entry => entry.kind === 'photo')
  const cover = photos.find(entry => entry.favorite && entry.image) ?? photos.find(entry => entry.image)
  const url = useImage(cover?.image)
  return <>
    <PageHeading title="知遥的家" description="收藏喜欢的瞬间。"/>
    <div className="family-layout">
      <Glass as="a" href="#photo" className="family-album" data-has-cover={Boolean(url)}>
        <div className="family-cover">{url ? <img src={url} alt=""/> : <Camera size={34} strokeWidth={1.2}/>}</div>
        <div className="family-caption"><div><h2>写真相册</h2><p>每一张值得收藏的照片</p></div><ChevronRight size={19}/></div>
      </Glass>
      <div className="family-index">
        {rooms.map(({ id, title, summary }) => <Glass as="a" key={id} className="family-room" href={'#' + id}>
          <div><h2>{title}</h2><p>{summary(entries)}</p></div><ChevronRight size={17}/>
        </Glass>)}
      </div>
    </div>
  </>
}
