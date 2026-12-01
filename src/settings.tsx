import { useEffect, useState } from 'react'
import { Archive, ChevronRight, Database, Dog, House, Image, Info, Palette, Shield, Sparkles, UserRound } from 'lucide-react'

const groups = [
  [
    { id: 'profile', title: '个人资料与昵称', icon: UserRound },
    { id: 'appearance', title: '外观与主题', icon: Palette },
    { id: 'home-layout', title: '首页布局', icon: House },
    { id: 'wallpaper', title: '壁纸与玻璃材质', icon: Image },
    { id: 'interaction', title: '动画与交互', icon: Sparkles },
    { id: 'companion', title: '小龙伙伴', icon: Dog },
  ],
  [
    { id: 'storage', title: '存储空间', icon: Database },
    { id: 'backup', title: '备份与恢复', icon: Archive },
    { id: 'privacy', title: '隐私与安全', icon: Shield },
  ],
  [{ id: 'about', title: '关于小屋', icon: Info }],
] as const

export type SettingPage = typeof groups[number][number]['id']
export const settingPages = groups.flatMap(group => group.map(item => item.id))
export const settingTitle = (page: SettingPage) => groups.flatMap(group => [...group]).find(item => item.id === page)?.title

export function SettingsIndex({ summaries }: { summaries: Partial<Record<SettingPage, string>> }) {
  return <div className="settings-index">
    {groups.map((group, index) => <div className="settings-group" key={index}>
      {group.map(({ id, title, icon: Icon }) => <a href={'#' + id} key={id}><Icon size={19}/><span>{title}</span>{summaries[id] && <small>{summaries[id]}</small>}<ChevronRight size={16}/></a>)}
    </div>)}
  </div>
}

const size = (bytes?: number) => bytes === undefined ? '浏览器未提供' : new Intl.NumberFormat('zh-CN', {
  style: 'unit', unit: bytes >= 1024 ** 3 ? 'gigabyte' : 'megabyte', maximumFractionDigits: 2,
}).format(bytes / (bytes >= 1024 ** 3 ? 1024 ** 3 : 1024 ** 2))

export function StorageEstimate() {
  const [estimate, setEstimate] = useState<StorageEstimate>()
  const [finished, setFinished] = useState(false)
  useEffect(() => {
    let active = true
    async function load() {
      try {
        const value = await navigator.storage?.estimate?.()
        if (active) setEstimate(value)
      } catch { /* Storage estimates are optional browser information. */ }
      finally { if (active) setFinished(true) }
    }
    void load()
    return () => { active = false }
  }, [])
  return <div className="settings-detail">
    <dl className="storage-metrics">
      <div><dt>本站点已使用</dt><dd>{finished ? size(estimate?.usage) : '估算中…'}</dd></div>
      <div><dt>本站点存储配额</dt><dd>{finished ? size(estimate?.quota) : '估算中…'}</dd></div>
    </dl>
    <p>数据来自浏览器对当前站点的估算，数值会随浏览器策略和设备可用空间变化。</p>
    <a className="button secondary" href="#backup">备份与恢复</a>
  </div>
}
