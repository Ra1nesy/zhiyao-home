import { useEffect, useState } from 'react'
import { Glass, SettingsGroup, SettingLink, SwitchRow } from './appearance-ui'
import { ChevronRight, UserRound } from 'lucide-react'

const groups = [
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

/** Secondary pages that only held a two-state choice. Old hashes open 设置. */
export const retiredSettingRoutes = ['appearance', 'home-layout', 'interaction', 'companion'] as const
export const isRetiredSetting = (hash: string) => (retiredSettingRoutes as readonly string[]).includes(hash)

export type MeSwitch = {
  id: string
  label: string
  checked: boolean
  status?: string
  onChange: (checked: boolean) => void
}

export function SettingsIndex({ profile, switches }: { profile: string; switches: readonly MeSwitch[] }) {
  return <div className="settings-index">
    <Glass as="a" className="settings-profile" href="#profile">
      <span className="quiet-icon" aria-hidden="true"><UserRound size={18} strokeWidth={1.75}/></span>
      <div><strong>个人资料</strong><small>昵称 · {profile}</small></div><ChevronRight size={18}/>
    </Glass>
    <SettingsGroup title="个性化">
      {switches.map(item => <SwitchRow key={item.id} label={item.label} status={item.status} checked={item.checked} onChange={item.onChange}/>)}
    </SettingsGroup>
    <SettingsGroup title="数据与安全">
      {groups[0].map(({ id, title }) => <SettingLink key={id} href={'#' + id} label={title}/>)}
    </SettingsGroup>
    <SettingsGroup title="关于">
      {groups[1].map(({ id, title }) => <SettingLink key={id} href={'#' + id} label={title}/>)}
    </SettingsGroup>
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
