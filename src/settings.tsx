import { useEffect, useState } from 'react'
import { Glass, SettingsGroup, SettingLink } from './appearance-ui'
import { studyRoutes } from './study/center'
import type { Study } from './study/model'
import { ChevronRight } from 'lucide-react'

const groups = [
  [
    { id: 'appearance', title: '外观与主题' },
    { id: 'home-layout', title: '首页布局' },
    { id: 'wallpaper', title: '壁纸与玻璃材质' },
    { id: 'interaction', title: '动画与交互' },
    { id: 'companion', title: '小龙伙伴' },
  ],
  [
    { id: 'storage', title: '存储空间' },
    { id: 'backup', title: '备份与恢复' },
    { id: 'privacy', title: '隐私与安全' },
  ],
  [{ id: 'version', title: '版本信息' }, { id: 'about', title: '关于小屋' }],
] as const

export type SettingPage = 'profile' | typeof groups[number][number]['id']
export const settingPages: SettingPage[] = ['profile', ...groups.flatMap(group => group.map(item => item.id))]
export const settingTitle = (page: SettingPage) => page === 'profile' ? '个人资料与昵称' : groups.flatMap(group => [...group]).find(item => item.id === page)?.title

const academic = [
  { id: 'study-term' },
  { id: 'study-periods' },
  { id: 'study-calendar' },
  { id: 'study-data' },
] as const

export function SettingsIndex({ summaries, study, onAppearance }: { summaries: Partial<Record<SettingPage, string>>; study: Study; onAppearance: () => void }) {
  const [advanced, setAdvanced] = useState(() => sessionStorage.getItem('zhiyao-learning-advanced') === 'open')
  function group(index: number, heading: string) {
    return <SettingsGroup title={heading}>
      {groups[index].map(({ id, title }) => id === 'appearance'
        ? <button type="button" className="settings-choice" key={id} onClick={onAppearance} aria-haspopup="dialog">
            <span>{title}</span><small>{summaries.appearance}</small><ChevronRight size={16} aria-hidden="true"/>
          </button>
        : <SettingLink key={id} href={'#' + id} label={title} status={summaries[id]}/>)}
    </SettingsGroup>
  }
  const academicSummaries = [study.term.name || '当前学期', study.term.periods.length + ' 节']
  return <div className="settings-index">
    <Glass as="a" className="settings-profile" href="#profile">
      <div><strong>个人资料</strong><small>昵称 · {summaries.profile}</small></div><ChevronRight size={18}/>
    </Glass>
    {group(0, '个性化')}
    <SettingsGroup title="学习设置">
      {academic.map(({ id }, index) => <SettingLink key={id} href={'#' + id} label={studyRoutes[id]} status={academicSummaries[index]}/>)}
      <details className="advanced-settings" open={advanced} onToggle={event => {
        const open = event.currentTarget.open
        setAdvanced(open)
        sessionStorage.setItem('zhiyao-learning-advanced', open ? 'open' : 'closed')
      }}><summary>高级学习工具<ChevronRight size={16}/></summary>
        {(['study-dates', 'study-stats', 'study-sites'] as const).map(id => <SettingLink key={id} href={'#' + id} label={studyRoutes[id]}/>)}
      </details>
    </SettingsGroup>
    {group(1, '数据与安全')}
    {group(2, '关于')}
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
