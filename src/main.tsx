import { ImagePicker } from './image-picker'
import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import { BookHeart, CalendarDays, Camera, Check, Ellipsis, ChevronLeft, ChevronRight, Download, Eye, Heart, Home, Image, Plus, Search, Shirt, Trash2, Upload, UserRound, X } from 'lucide-react'
import { exportBackup, getStudy, getWallpaper, list, readFullBackup, removeMany, restoreBackup, save, saveStudy, saveWallpaper, supportsImage } from './data'
import type { Entry, Kind } from './data'
import { animateDock, animateRoom, motionEnabled } from './motion'
import { SettingsIndex, settingPages, settingTitle, StorageEstimate } from './settings'
import type { SettingPage } from './settings'
import { glassStyle, useImage, useViewportRatio, useWallpaperInk, WallpaperEditor, WallpaperImage } from './wallpaper'
import { defaultWallpaper } from './wallpaper-model'
import type { Wallpaper } from './wallpaper-model'
import { ActionBar, DetailBody, EmptyState, FormGroup, InputField, SettingsGroup, ConfirmDialog, ChoiceMenu, Glass, JournalAdd, Modal, PageHeading, Segments, SwitchRow, topDialog } from './appearance-ui'
import { addAndroidBackListener, android, minimizeApp, saveLocalFile, setDarkSystemBars, tapHaptic } from './platform'
import { Collections } from './collections'
import { closePicture, PhotoStage } from './photo-stage'
import { dayKey, journalDay } from './journal'
import './tokens.css'
import './style.css'
import './study/study.css'
import './interface.css'
import { FamilyHouse } from './family'
import { useDisplayGeometry } from './use-display-geometry'
import { StudyCenter, studyRoutes } from './study/center'
import type { StudyRoute } from './study/center'
import { HomeWidgets } from './home-widgets'
import dragonUrl from './dragon-mascot.png'
import { Mascot } from './mascot'
import type { MascotState } from './mascot'
import { classClock } from './study/calendar'
import { emptyStudy } from './study/model'
import type { Study } from './study/model'

const sections = {
  photo: { title: '写真相册', description: '收藏每一张心动的瞬间', icon: Camera, color: 'rose', action: '上传写真' },
  role: { title: '角色档案', description: '遇见知遥的不同一面', icon: UserRound, color: 'lavender', action: '' },
  face: { title: '脸部参考', description: '将喜欢的神态和细节留在这里', icon: Image, color: 'peach', action: '上传参考图' },
  wardrobe: { title: '穿搭衣柜', description: '收集衣物与搭配灵感', icon: Shirt, color: 'sage', action: '记录穿搭' },
  memory: { title: '记忆手账', description: '把值得记住的日子写下来', icon: BookHeart, color: 'rose', action: '写一篇手账' },
}
type Page = 'home' | 'me' | 'family' | Kind | SettingPage | StudyRoute
const studyPages = ['study', ...Object.keys(studyRoutes)]
const isStudyPage = (page: Page): page is StudyRoute => studyPages.includes(page)
const keys = Object.keys(sections) as Kind[]
const themeChoices = [
  { value: 'system', label: '跟随系统', note: '随设备的浅色或暗色切换' },
  { value: 'white', label: '浅色', note: '纯白极简' },
  { value: 'black', label: '暗色', note: '曜石黑' },
] as const
type ThemeChoice = typeof themeChoices[number]['value']

function readThemeChoice(): ThemeChoice {
  const saved = preference('zhiyao-theme', 'system')
  if (saved === 'black' || saved === 'dark') return 'black'
  if (saved === 'white' || saved === 'light' || saved === 'mint') return 'white'
  return 'system'
}

const layouts = [{ value: 'compact', label: '紧凑' }, { value: 'standard', label: '标准' }, { value: 'scenic', label: '壁纸优先' }] as const
const placements = [{ value: 'top', label: '上方' }, { value: 'center', label: '中间' }, { value: 'bottom', label: '下方' }] as const

function savedChoice<T extends string>(key: string, options: readonly { value: T }[], fallback: T) {
  return options.find(option => option.value === preference(key, fallback))?.value ?? fallback
}

function useLocalPreference<T extends string>(key: string, initial: () => T) {
  const [value, setValue] = useState(initial)
  useEffect(() => {
    try { localStorage.setItem(key, value) } catch { /* Session-only preference. */ }
  }, [key, value])
  return [value, setValue] as const
}

const defaultNickname = '阿轩'
const isGallery = (kind: Page) => kind === 'photo' || kind === 'face'
const journalPages = [{ value: 'memory', label: '记忆手账' }, { value: 'study-memos', label: '备忘录' }, { value: 'study-todos', label: '待办事项' }] as const
const isJournal = (page: Page): page is typeof journalPages[number]['value'] => journalPages.some(option => option.value === page)
const isRootPage = (page: Page) => page === 'home' || page === 'study' || page === 'family' || isJournal(page) || page === 'me'
const parentPage = (page: Page) => isRootPage(page) ? 'home' : keys.includes(page as Kind) ? 'family' : 'me'
const initialPage = (): Page => {
  const hash = location.hash.slice(1)
  return [...keys, ...settingPages, ...studyPages, 'me', 'family'].includes(hash) ? hash as Page : 'home'
}
function preference(key: string, fallback: string) {
  try { return localStorage.getItem(key) ?? fallback } catch { return fallback }
}
const message = (error: unknown) => error instanceof Error ? error.message : String(error)

function PhotoPreview({ entry, onClose, onStep, onMore, total }: { entry: Entry; onClose: () => void; onMore: () => void; onStep: (delta: number) => void; total: number }) {
  const url = useImage(entry.image)
  const filename = entry.image instanceof File ? entry.image.name : entry.title
  const [original, setOriginal] = useState(false)
  const image = useRef<HTMLImageElement>(null)
  const initial = useRef(true)
  function step(delta: number) {
    if (total < 2) return
    image.current?.getAnimations().forEach(animation => animation.cancel())
    onStep(delta)
  }
  const [saveError, setSaveError] = useState('')
  const [saving, setSaving] = useState(false)

  async function saveOriginal() {
    if (!entry.image || saving) return
    setSaveError('')
    setSaving(true)
    try { await saveLocalFile(filename, entry.image.type, entry.image) }
    catch { setSaveError('保存失败，请重试。') }
    finally { setSaving(false) }
  }
  return <Modal title={entry.title} onClose={() => closePicture(image.current, entry.id, onClose)} wide>
    {url && <PhotoStage id={entry.id} url={url} title={entry.title} original={original} image={image} initial={initial} onStep={step}/>}
    {entry.detail && <p className="entry-text">{entry.detail}</p>}
    <Glass as="div" layer="float" className="preview-tools">
      <button className="icon-button" aria-label="照片更多操作" onClick={onMore}><Ellipsis size={19}/></button>
      {total > 1 && <><button className="icon-button" aria-label="上一张" onClick={() => step(-1)}><ChevronLeft/></button><button className="icon-button" aria-label="下一张" onClick={() => step(1)}><ChevronRight/></button></>}
      {url && (android
        ? <button className="button secondary" aria-pressed={original} onClick={() => setOriginal(value => !value)}>{original ? '适应屏幕' : '打开原图'}</button>
        : <a className="button secondary" href={url} target="_blank" rel="noreferrer">打开原图</a>)}
      {url && (android
        ? <button className="button secondary" onClick={() => void saveOriginal()} disabled={saving}><Download size={16}/> 下载原图</button>
        : <a className="button secondary" href={url} download={filename}><Download size={16}/> 下载原图</a>)}
    </Glass>
    {saveError && <p className="error" role="alert">{saveError}</p>}
  </Modal>
}

function Editor({ kind, entry, categories, onClose, onSave }: { kind: Kind; entry?: Entry; categories: string[]; onClose: () => void; onSave: (entries: Entry[]) => Promise<void> }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const gallery = isGallery(kind)
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const files = form.getAll('image').filter((file): file is File => file instanceof File && file.size > 0)
    const title = String(form.get('title') ?? '').trim()
    if ((!gallery || entry) && !title) { setError('请输入名称或标题。'); return }
    if (gallery && !entry && !files.length) { setError('请选择至少一张图片。'); return }
    if (files.some(file => !supportsImage(file.type))) { setError('请选择 JPG、PNG、WebP、GIF、AVIF 或 BMP 图片。'); return }
    setBusy(true)
    setError('')
    const record = {
      kind, detail: String(form.get('detail') ?? '').trim(), category: String(form.get('category') ?? '').trim(),
      favorite: entry?.favorite ?? false, updated: Date.now(),
      ...(kind === 'memory' ? { day: String(form.get('day') || dayKey(new Date())) } : {}),
    }
    try {
      await onSave(files.length ? files.map((file, index) => ({
        ...record, id: entry?.id ?? crypto.randomUUID(), title: title ? title + (files.length > 1 ? ' ' + (index + 1) : '') : file.name, image: file,
      })) : [{ ...record, id: entry?.id ?? crypto.randomUUID(), title, image: entry?.image }])
    } catch (err) { setError(message(err)); setBusy(false) }
  }
  return <Modal title={entry ? '编辑 · ' + entry.title : sections[kind].action} onClose={() => { if (!busy) onClose() }}>
    <form className="record-editor" onSubmit={submit}>
      <FormGroup title={kind === 'memory' ? '记忆资料' : '基本资料'}>
      <InputField label={kind === 'memory' ? '标题' : gallery && !entry ? '名称（可选）' : '名称'}
        name="title" defaultValue={entry?.title} required={!gallery || Boolean(entry)} maxLength={120} placeholder={gallery && !entry ? '留空时使用文件名' : '给它取个名字'}/>
      {kind === 'memory' && <InputField label="日记日期" className="journal-date-input" type="date" name="day"
        defaultValue={entry ? journalDay(entry) : dayKey(new Date())} required/>}
      {kind !== 'role' && <label>分类<input name="category" list="categories" defaultValue={entry?.category} maxLength={40} placeholder={kind === 'wardrobe' ? '例如：服装、搭配创意' : '输入一个分类（可选）'}/><datalist id="categories">{categories.map(category => <option key={category} value={category}/>)}</datalist></label>}
      </FormGroup>
      <FormGroup title={kind === 'memory' ? '正文' : kind === 'role' ? '角色设定' : kind === 'wardrobe' ? '搭配与灵感' : '备注'}>
        <textarea aria-label={kind==='memory'?'正文':kind==='role'?'角色设定':kind==='wardrobe'?'搭配与灵感':'备注'} rows={kind === 'memory' || kind === 'role' ? 8 : 4} name="detail" defaultValue={entry?.detail} placeholder="写下想留下的细节…"/>
      </FormGroup>
      {(gallery || kind === 'wardrobe') && <FormGroup title="图片"><ImagePicker current={entry?.image} multiple={gallery&&!entry}/></FormGroup>}
      {error && <p className="error" role="alert">{error}</p>}
      <ActionBar><button className="button secondary" type="button" disabled={busy} onClick={onClose}>取消</button><button className="button primary" disabled={busy}>{busy ? '保存中…' : '保存'}</button></ActionBar>
    </form>
  </Modal>
}

function App() {
  const [page, setPage] = useState<Page>(() => initialPage() === 'appearance' ? 'me' : initialPage())
  const currentPage = useRef(page)
  const [haptics, setHaptics] = useState(() => preference('zhiyao-haptics', 'on') !== 'off')
  const main = useRef<HTMLElement>(null)
  const lens = useRef<HTMLSpanElement>(null)
  const pageMotion = useRef<Animation | undefined>(undefined)
  const views = useRef(new Map<Page, { scroll: number; search: string; category: string; favorite: boolean }>())
  const [journalCreate, setJournalCreate] = useState<'study-memos' | 'study-todos'>()
  const [journalTab, setJournalTab] = useState<typeof journalPages[number]['value']>(() => isJournal(page) ? page : 'memory')
  const [advancedMotion, setAdvancedMotion] = useState(() => preference('zhiyao-motion', 'on') !== 'off')
  const [entries, setEntries] = useState<Entry[]>([])
  const [study, setStudy] = useState(emptyStudy)
  const studySaving = useRef(false)
  async function commitStudy(value: Study) {
    if (studySaving.current) throw new Error('学习数据正在保存，请稍后重试')
    studySaving.current = true
    try { await saveStudy(value); setStudy(value) }
    finally { studySaving.current = false }
  }
  const [ready, setReady] = useState(false)
  const [storageError, setStorageError] = useState('')
  const [notice, setNotice] = useState('')
  const [category, setCategory] = useState('')
  const [search, setSearch] = useState('')
  const [journalSearch, setJournalSearch] = useState(false)
  const journalSearchInput = useRef<HTMLInputElement>(null)
  const journalTouch = useRef<{ x: number; y: number } | undefined>(undefined)

  const [favorite, setFavorite] = useState(false)
  const filters = useRef({ search, category, favorite })
  filters.current = { search, category, favorite }
  const [editor, setEditor] = useState<{ kind: Kind; entry?: Entry }>()
  const [record, setRecord] = useState<Entry>()
  const [recordQuick, setRecordQuick] = useState(false)
  const [albumMenu, setAlbumMenu] = useState(false)
  const geometry = useDisplayGeometry()
  const [preview, setPreview] = useState<Entry>()
  const [deleting, setDeleting] = useState<Entry[]>()
  const [selection, setSelection] = useState<Set<string>>()
  const [lite, setLite] = useLocalPreference('zhiyao-lite-glass', () => {
    const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory
    return preference('zhiyao-lite-glass', memory !== undefined && memory <= 2 ? 'on' : 'off')
  })
  const [pendingBackup, setPendingBackup] = useState<ReturnType<typeof readFullBackup>>()
  const [working, setWorking] = useState(false)
  const [themeChoice, setThemeChoice] = useState(readThemeChoice)
  const [systemDark, setSystemDark] = useState(() => matchMedia('(prefers-color-scheme: dark)').matches)
  const [themeSheet, setThemeSheet] = useState(() => location.hash === '#appearance')
  const theme = themeChoice === 'system' ? (systemDark ? 'black' : 'white') : themeChoice
  const [nickname, setNickname] = useState(() => preference('zhiyao-nickname', '').slice(0, 24))
  const [mascotMotion, setMascotMotion] = useLocalPreference('zhiyao-mascot-motion', () => preference('zhiyao-mascot-motion','on'))
  const [dragon, setDragon] = useState(() => preference('zhiyao-dragon', 'show') === 'show')
  const [wallpaper, setWallpaper] = useState(defaultWallpaper)
  const [draft, setDraft] = useState<Wallpaper>()
  const [wallpaperExit, setWallpaperExit] = useState<Page>()
  const allowWallpaperExit = useRef(false)
  const wallpaperDirty = useRef(false)
  wallpaperDirty.current = Boolean(draft && Object.keys({...wallpaper,...draft}).some(key=>
    wallpaper[key as keyof Wallpaper] !== draft[key as keyof Wallpaper]))
  function requestWallpaperExit(target: Page) {
    if (wallpaperDirty.current) setWallpaperExit(target)
    else location.replace('#'+target)
  }
  function discardWallpaper(target: Page) {
    allowWallpaperExit.current = true
    setWallpaperExit(undefined)
    setDraft(undefined)
    location.replace('#'+target)
  }
  useEffect(() => {
    if(page !== 'wallpaper') return
    const warn = (event: BeforeUnloadEvent) => {
      if (wallpaperDirty.current) { event.preventDefault(); event.returnValue = '' }
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [page])
  const wallpaperImage = useRef<HTMLImageElement>(null)
  const [layout, setLayout] = useLocalPreference('zhiyao-home-layout', () => savedChoice('zhiyao-home-layout', layouts, 'standard'))
  const [placement, setPlacement] = useLocalPreference('zhiyao-home-placement', () => savedChoice('zhiyao-home-placement', placements, 'top'))
  const [greeting, setGreeting] = useLocalPreference('zhiyao-greeting', () => preference('zhiyao-greeting', 'show'))
  const [showAppreciation, setShowAppreciation] = useLocalPreference('zhiyao-appreciation-button', () => preference('zhiyao-appreciation-button','show'))
  const [appreciating, setAppreciating] = useState(false)
  const appreciationButton = useRef<HTMLButtonElement>(null)
  const restoreButton = useRef<HTMLButtonElement>(null)
  const editingWallpaper = page === 'wallpaper' && ready
  const renderedWallpaper = editingWallpaper ? draft ?? wallpaper : wallpaper
  const wallpaperUrl = useImage(renderedWallpaper.image)
  const viewportRatio = useViewportRatio()
  const ink = useWallpaperInk(renderedWallpaper, wallpaperUrl, viewportRatio)
  const contentSurface = page === 'home' || editingWallpaper ? undefined : renderedWallpaper.contentSurface
  const independentTone = contentSurface === 'solid' && renderedWallpaper.contentTone !== 'theme' ? renderedWallpaper.contentTone : undefined
  const showWallpaper = Boolean(wallpaperUrl && contentSurface !== 'solid' && (page === 'home' || editingWallpaper ||
    renderedWallpaper.scope === 'global' || contentSurface === 'glass'))

  function endAppreciation() {
    setAppreciating(false)
    requestAnimationFrame(() => appreciationButton.current?.focus())
  }
  useEffect(() => {
    if (!appreciating) return
    restoreButton.current?.focus()
    const exit = (event: KeyboardEvent) => { if (event.key === 'Escape') endAppreciation() }
    window.addEventListener('keydown', exit)
    return () => window.removeEventListener('keydown', exit)
  }, [appreciating])
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), page === 'home' ? 1000 : 15000)
    setNow(new Date())
    return () => clearInterval(timer)
  }, [page])
  const importInput = useRef<HTMLInputElement>(null)
  async function refresh(includeAppearance = false) {
    const [records, appearance, learning] = await Promise.all([list(), includeAppearance ? getWallpaper() : undefined, includeAppearance ? getStudy() : undefined])
    setEntries(records)
    if (includeAppearance) { setWallpaper(appearance ?? defaultWallpaper); setStudy(learning ?? emptyStudy()) }
    setReady(true)
    setStorageError('')
  }
  useEffect(() => { refresh(true).catch(error => setStorageError(message(error))) }, [])
  useEffect(() => {
    history.scrollRestoration = 'manual'
    const change = () => {
      const before = currentPage.current
      const requested = initialPage()
      if (requested === 'appearance') {
        setThemeSheet(true)
        history.replaceState(null, '', '#me')
      } else setThemeSheet(false)
      const after = requested === 'appearance' ? 'me' : requested
      if (before === after || !main.current || !lens.current) return
      if (before === 'wallpaper' && wallpaperDirty.current && !allowWallpaperExit.current) {
        history.pushState(null,'','#wallpaper')
        setWallpaperExit(after)
        return
      }
      allowWallpaperExit.current = false
      const shared = before === 'home' ? after : after === 'home' ? before : undefined
      const selector = shared ? `[data-room="${shared}"]` : ''
      const from = selector ? main.current.querySelector(selector)?.getBoundingClientRect() : undefined
      const dockLeft = lens.current.getBoundingClientRect().left
      pageMotion.current?.cancel()
      views.current.set(before, { scroll: window.scrollY, ...filters.current })
      const restored = views.current.get(after)
      currentPage.current = after
      flushSync(() => {
        setPage(after)
        if (isJournal(after)) setJournalTab(after)
        setSearch(restored?.search ?? '')
        setCategory(restored?.category ?? '')
        setFavorite(restored?.favorite ?? false)
        setRecord(undefined)
        setAlbumMenu(false)
        setNotice('')
        setEditor(undefined)
        setJournalCreate(undefined)
        setPreview(undefined)
        setDeleting(undefined)
        setSelection(undefined)
        setPendingBackup(undefined)
        setWallpaperExit(undefined)
        setAppreciating(false)
        if (after !== 'wallpaper') setDraft(undefined)
      })
      window.scrollTo({ top: restored?.scroll ?? 0, behavior: 'instant' })
      animateDock(lens.current, dockLeft)
      pageMotion.current = isJournal(before) && isJournal(after) ? undefined : animateRoom(main.current, from, selector ? main.current.querySelector(selector) : null)
    }
    window.addEventListener('hashchange', change)
    return () => window.removeEventListener('hashchange', change)
  }, [])
  useEffect(() => {
    if (!android) return
    let disposed = false
    const listener = addAndroidBackListener(() => {
      if (disposed) return
      const dialog = topDialog()
      if (dialog) {
        dialog.dispatchEvent(new Event('cancel', { cancelable: true, bubbles: true }))
        return
      }
      const current = currentPage.current
      const cancelEditing = document.querySelector<HTMLElement>('[data-back-dismiss]')
      if (current === 'wallpaper') {
        if (!document.querySelector('.wallpaper-sheet[aria-busy="true"]')) requestWallpaperExit('me')
      }
      else if (current === 'home' && restoreButton.current) restoreButton.current.click()
      else if (cancelEditing) cancelEditing.click()
      else if (current === 'home') void minimizeApp().catch(() => {})
      else location.replace('#' + parentPage(current))
    })
    return () => {
      disposed = true
      void listener.then(handle => handle.remove()).catch(() => {})
    }
  }, [])
  useEffect(() => {
    if (!android) return
    try { localStorage.setItem('zhiyao-haptics', haptics ? 'on' : 'off') } catch { /* Session-only preference. */ }
    if (!haptics) return
    const feedback = (event: MouseEvent) => {
      const control = (event.target as Element | null)?.closest('a[href],button,input[type="checkbox"],input[type="radio"]')
      if (event.isTrusted && control && !control.matches(':disabled,[aria-label="原生触觉反馈"]')) tapHaptic()
    }
    document.addEventListener('click', feedback)
    return () => document.removeEventListener('click', feedback)
  }, [haptics])
  useEffect(() => {
    const apply = () => {
      document.documentElement.dataset.motion = advancedMotion ? 'on' : 'off'
      if (!motionEnabled()) {
        pageMotion.current?.cancel()
        lens.current?.getAnimations().forEach(animation => animation.cancel())
      }
    }
    apply()
    const system = matchMedia('(prefers-reduced-motion: reduce)')
    system.addEventListener('change', apply)
    try { localStorage.setItem('zhiyao-motion', advancedMotion ? 'on' : 'off') } catch { /* Session-only preference. */ }
    return () => system.removeEventListener('change', apply)
  }, [advancedMotion])
  useEffect(() => {
    if (location.hash !== '#appearance') return
    setThemeSheet(true)
    history.replaceState(null, '', '#me')
  }, [])
  useEffect(() => {
    const media = matchMedia('(prefers-color-scheme: dark)')
    const apply = () => setSystemDark(media.matches)
    media.addEventListener('change', apply)
    return () => media.removeEventListener('change', apply)
  }, [])
  useEffect(() => {
    try { localStorage.setItem('zhiyao-theme', themeChoice) } catch { /* Session-only preference. */ }
  }, [themeChoice])
  useEffect(() => {
    document.documentElement.dataset.theme = theme
    setDarkSystemBars(independentTone ? independentTone === 'dark' : showWallpaper ? ink === 'light' : theme === 'black')
  }, [theme, showWallpaper, ink, independentTone])
  useEffect(() => {
    try { localStorage.setItem('zhiyao-dragon', dragon ? 'show' : 'hide') } catch { /* Session-only preference. */ }
  }, [dragon])
  useEffect(() => {
    try { localStorage.setItem('zhiyao-nickname', nickname.trim()) } catch { /* Session-only preference. */ }
  }, [nickname])
  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(() => setNotice(''), 4400)
    return () => clearTimeout(timer)
  }, [notice])
  const pageEntries = entries.filter(entry => entry.kind === page).sort((a, b) => page === 'role' ? a.id.localeCompare(b.id) : b.updated - a.updated)
  const categories = [...new Set(pageEntries.map(entry => entry.category).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'zh-CN'))
  const visible = pageEntries.filter(entry =>
    (!category || category === entry.category) && (!favorite || entry.favorite) &&
    [entry.title, entry.detail, entry.category].some(value => value.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase())))
  const images = visible.filter(entry => entry.image)
  const section = keys.includes(page as Kind) ? sections[page as Kind] : undefined
  const settingsPage = settingPages.includes(page as SettingPage) ? settingTitle(page as SettingPage) : undefined

  async function perform(action: () => Promise<unknown>, success: string) {
    if (working) return
    setWorking(true)
    try { if (await action() !== false) setNotice(success) }
    catch (error) { setNotice('操作失败：' + message(error)) }
    finally { setWorking(false) }
  }
  const nav = [{ key: 'home', title: '首页', icon: Home }, { key: 'study', title: '学习', icon: CalendarDays }, { key: 'family', title: '知遥的家', icon: Heart }, { key: 'memory', title: '手账', icon: BookHeart }, { key: 'me', title: '我的', icon: UserRound }]
  const active = editingWallpaper ? 'home' : isJournal(page) ? 'memory' : isRootPage(page) ? page : parentPage(page)
  const hour = now.getHours()
  const mascotState: MascotState = hour >= 22 || hour < 6 ? 'sleeping'
    : classClock(study,now).current ? 'studying'
    : study.todos.length && study.todos.every(todo=>todo.done) ? 'happy'
    : !advancedMotion || mascotMotion === 'off' ? 'idle' : now.getMinutes()%2 ? 'blinking' : 'breathing'
  const period = hour < 5 || hour >= 20 ? '夜深了' : hour < 11 ? '早上好' : hour < 16 ? '午安' : '傍晚好'
  const filtered = Boolean(search.trim() || category || favorite)
  const emptyTitle = filtered ? '没有找到匹配的记录' : page === 'photo' ? '相册还是空的' : page === 'memory' ? '写下第一篇手账' : '这里还没有记录'
  const clearFilters = () => { setSearch(''); setCategory(''); setFavorite(false) }

  function openJournalSearch() {
    setJournalSearch(true)
    requestAnimationFrame(() => journalSearchInput.current?.focus())
  }
  const previewHome = page === 'home' || editingWallpaper
  const selectedRecords = selection ? pageEntries.filter(entry => selection.has(entry.id)) : []
  const actions = {
    edit: (entry: Entry) => setEditor({ kind: entry.kind, entry }),
    view: (entry: Entry, quick = false) => {
      setRecordQuick(quick)
      if (entry.image && entry.kind !== 'memory') setPreview(entry)
      else setRecord(entry)
    },
    manage: (entry: Entry) => setSelection(new Set([entry.id])),
    remove: (entry: Entry) => setDeleting([entry]),
    favorite: (entry: Entry) => perform(async () => {
      await save([{ ...entry, favorite: !entry.favorite }])
      await refresh()
    }, entry.favorite ? '已取消收藏' : '已收藏'),
  }
  const toggleSelection = (id: string) => setSelection(previous => {
    if (!previous) return previous
    const next = new Set(previous)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    return next
  })
  const summaries = {
    profile: nickname.trim() || defaultNickname,
    appearance: themeChoices.find(option => option.value === themeChoice)?.label,
    'home-layout': layouts.find(option => option.value === layout)?.label,
    wallpaper: wallpaper.image ? wallpaper.scope === 'global' ? '全局壁纸' : '首页壁纸' : '默认背景',
    interaction: advancedMotion ? '动效开启' : '动效关闭',
    companion: dragon ? '显示' : '隐藏',
  }

  return <div className="shell" data-platform={android ? 'android' : undefined} data-period={period}
    data-wallpaper-ink={showWallpaper ? ink : undefined} data-material={renderedWallpaper.material ?? 'clear'}
    data-appreciating={appreciating} data-editing-wallpaper={editingWallpaper} data-route={page}
    data-keyboard={geometry.keyboard} data-deep={!isRootPage(page) && !editingWallpaper}
    data-lite={lite === 'on'} data-content-surface={contentSurface} data-content-tone={independentTone} style={{...glassStyle(renderedWallpaper),...geometry.styles}}>
    {wallpaperUrl && <WallpaperImage value={renderedWallpaper} url={wallpaperUrl} ink={ink} visible={showWallpaper} imageRef={wallpaperImage} softened={contentSurface === 'glass' && lite !== 'on'}/>}
    <Glass as="nav" className="dock" inert={appreciating || editingWallpaper || !isRootPage(page) || geometry.keyboard} data-active={active} aria-label="小屋导航">
      <span ref={lens} className="dock-lens" aria-hidden="true"/>
      {nav.map(({ key, title, icon: Icon }) => <a key={key} href={'#' + (key === 'memory' ? journalTab : key)} aria-current={active === key ? 'location' : undefined}><Icon size={24} strokeWidth={active === key ? 2.1 : 1.65}/>{title}</a>)}
    </Glass>
    {isJournal(page) && ready && <JournalAdd label={page === 'memory' ? '写一篇手账' : page === 'study-memos' ? '添加备忘' : '添加待办'}
      onClick={() => { if (page === 'memory') setEditor({kind:'memory'}); else setJournalCreate(page) }}/>}
    <div className="workspace" inert={appreciating || editingWallpaper}>
      <main className={isRootPage(page) || editingWallpaper ? 'main' : 'main secondary-page'} id="main" ref={main} onTouchStart={event => {
        const touch = event.touches[0]
        journalTouch.current = isJournal(page) && event.touches.length === 1 &&
          touch.clientX > 22 && touch.clientX < innerWidth - 22 &&
          !(event.target as Element).closest('input:not([type=radio]),textarea,select,dialog,.journal-add')
          ? { x: touch.clientX, y: touch.clientY } : undefined
      }} onTouchCancel={() => { journalTouch.current = undefined }} onTouchEnd={event => {
        const origin = journalTouch.current
        journalTouch.current = undefined
        if (!origin || !isJournal(page) || topDialog()) return
        const touch = event.changedTouches[0]
        const delta = touch.clientX - origin.x
        if (Math.abs(delta) < 55 || Math.abs(delta) < Math.abs(touch.clientY - origin.y) * 1.5) return
        const next = journalPages[journalPages.findIndex(option => option.value === page) + (delta < 0 ? 1 : -1)]
        if (next) location.hash = next.value
      }}>
        {storageError && <div className="error" role="alert">无法打开本地储存：{storageError} <button className="button secondary" onClick={() => refresh(true).catch(error => setStorageError(message(error)))}>重试</button></div>}
        {previewHome && <div className="home-content" data-layout={layout} data-placement={placement}>
          <HomeWidgets study={study} now={now} nickname={nickname.trim() || defaultNickname} mascot={dragon ? <Mascot state={mascotState} animated={advancedMotion && mascotMotion === 'on'} assets={{ idle: { src: dragonUrl } }} /> : undefined}
            showGreeting={greeting === 'show'} readOnly={editingWallpaper}
            tools={showAppreciation === 'show' && <button ref={appreciationButton} className="icon-button" aria-label="纯净欣赏" onClick={() => setAppreciating(true)}><Eye size={20}/></button>}/>
        </div>}
        {isJournal(page) && <>
          <PageHeading title="手账" action={<div className="journal-heading-tools">
            <button className="icon-button" aria-label="搜索手账" aria-expanded={journalSearch || Boolean(search)} onClick={() => {
              if (journalSearch || search) { setJournalSearch(false); setSearch('') }
              else openJournalSearch()
            }}><Search size={21}/></button>
          </div>}/>
          <Segments sliding label="手账分类" value={page} options={journalPages} onChange={value => { location.hash = value }}/>
          {(journalSearch || search) && <label className="search journal-search"><Search size={17}/><input ref={journalSearchInput} type="search"
            aria-label="搜索当前分类" placeholder="搜索当前分类" value={search} onChange={event => setSearch(event.target.value)}/></label>}
          {(journalSearch || search || category) && page === 'memory' && categories.length > 0 && <div className="journal-filters">
            <ChoiceMenu label="分类筛选" value={category} options={[{value:'',label:'全部分类'},...categories.map(value=>({value,label:value}))]} onChange={setCategory}/>
          </div>}
        </>}
        {isStudyPage(page) && (ready ? <StudyCenter key={page} route={page} study={study} now={now} save={commitStudy} journalQuery={isJournal(page) ? search : undefined} creating={journalCreate === page} onCancelCreate={() => setJournalCreate(undefined)}/> : <p role="status">正在读取学习数据…</p>)}
        {page === 'family' && <FamilyHouse entries={entries}/>}
        {page === 'me' && <><PageHeading title="我的"/><SettingsIndex summaries={summaries} study={study} onAppearance={() => setThemeSheet(true)}/></>}
        {settingsPage && page !== 'backup' && page !== 'wallpaper' && page !== 'appearance' && <PageHeading title={settingsPage} back="#me"/>}
        {page === 'home-layout' && <div className="settings-detail settings-form">
          <Segments label="布局" value={layout} options={layouts} onChange={setLayout}/>
          <Segments label="功能区位置" value={placement} options={placements} onChange={setPlacement}/>
          <SettingsGroup title="显示内容"><SwitchRow label="显示问候语" checked={greeting === 'show'} onChange={checked => setGreeting(checked ? 'show' : 'hide')}/>
          <SwitchRow label="显示壁纸欣赏入口" checked={showAppreciation === 'show'} onChange={checked => setShowAppreciation(checked ? 'show' : 'hide')}/></SettingsGroup>
        </div>}
        {page === 'profile' && <SettingsGroup title="个人资料"><label className="setting-row settings-control">昵称<input className="nickname" value={nickname} onChange={event => setNickname(event.target.value)} onBlur={() => setNickname(value => value.trim())} maxLength={24} placeholder={defaultNickname}/></label></SettingsGroup>}
        {page === 'wallpaper' && !ready && <PageHeading title="壁纸与玻璃材质" back="#me" description="正在读取外观设置…"/>}
        {page === 'interaction' && <SettingsGroup title="界面反馈">
          <SwitchRow label="高级动效" checked={advancedMotion} onChange={setAdvancedMotion}/>
          <SwitchRow label="轻量渲染" checked={lite === 'on'} onChange={enabled => setLite(enabled ? 'on' : 'off')}/>
          {android && <SwitchRow label="原生触觉反馈" checked={haptics} onChange={setHaptics}/>}
        </SettingsGroup>}
        {page === 'companion' && <SettingsGroup title="小龙伙伴">
          <SwitchRow label="显示小龙伙伴" checked={dragon} onChange={setDragon}/>
          <SwitchRow label="小龙动画" checked={mascotMotion === 'on'} onChange={enabled=>setMascotMotion(enabled?'on':'off')}/>
        </SettingsGroup>}
        {page === 'storage' && <StorageEstimate/>}
        {page === 'privacy' && <div className="settings-detail">
          <p>照片、壁纸原图和记录存放在当前站点的 IndexedDB。昵称、主题及动效偏好保存在同一浏览器的本地存储。</p>
          <p>应用只从服务器读取网页静态资源。选择或编辑图片不会上传，导出的 JSON 包含可读取的原图和文字，请自行保管。</p>
          <p>同一浏览器配置下可访问本站的人员可打开小屋。清除站点数据或更换浏览器后，需要从备份恢复资料。</p>
        </div>}
        {page === 'version' && <p>知遥的小屋 · V1.6.4.1</p>}
        {page === 'about' && <div className="settings-detail"><p>知遥的小屋</p><p>收藏照片、穿搭与日常记忆的本地空间。</p></div>}
        {section && <>
          <>{page !== 'memory' && <PageHeading title={section.title} back="#family" room={page}
            action={section.action && (!ready || pageEntries.length > 0) && <button className="button primary" disabled={!ready} onClick={() => setEditor({ kind: page as Kind })}><Plus size={19}/>{section.action}</button>}/>}</>
          {page !== 'role' && page !== 'memory' && pageEntries.length > 0 && <Glass as="div" className="toolbar">
            <label className="search"><Search size={18}/><input aria-label="搜索记录" value={search} onChange={event => setSearch(event.target.value)} placeholder="搜索名称、备注或分类"/></label>
            {categories.length > 0 && <ChoiceMenu label="分类筛选" value={category} options={[{ value:'', label:'全部分类' }, ...categories.map(value => ({ value, label: value }))]} onChange={setCategory}/>}
            {page === 'photo' && !selection && <button className="icon-button" aria-label="相册更多操作" aria-haspopup="dialog" onClick={() => setAlbumMenu(true)}><Ellipsis size={19}/></button>}
            {isGallery(page) && <button className={'button secondary ' + (favorite ? 'selected' : '')} aria-pressed={favorite} onClick={() => setFavorite(value => !value)}><Heart size={17} fill={favorite ? 'currentColor' : 'none'}/> 仅看收藏</button>}
          </Glass>}
          {page === 'photo' && selection && <div className="batch-toolbar">
            <span aria-live="polite">已选 {selectedRecords.length} 张</span>
            <button className="button secondary" data-back-dismiss onClick={() => setSelection(undefined)}>完成管理</button>
            <button className="button secondary" disabled={!visible.length} onClick={() => setSelection(new Set(visible.map(entry => entry.id)))}>选中当前</button>
            <button className="button secondary" disabled={!selectedRecords.length || working} onClick={() => perform(async () => {
              await save(selectedRecords.map(entry => ({ ...entry, favorite: true })))
              await refresh()
              setSelection(undefined)
            }, '已收藏所选照片')}>收藏所选</button>
            <button className="button secondary" disabled={!selectedRecords.length || working} onClick={() => setDeleting(selectedRecords)}>删除所选</button>
          </div>}
          {!ready ? <p role="status">正在读取本地数据…</p> : visible.length ? <Collections kind={page as Kind} records={visible}
            actions={actions} selected={page === 'photo' ? selection : undefined} toggle={toggleSelection}/> : <EmptyState title={emptyTitle} icon={<section.icon size={26} strokeWidth={1.5}/>}>
            <p>{filtered ? '试试其他关键词或清除筛选。' : page === 'photo' ? '把喜欢的照片收进这里。' : page === 'memory' ? '今天的一件小事，也值得记下来。' : '添加一份记录，慢慢填满这里。'}</p>
            {filtered ? <button className="button secondary" onClick={clearFilters}>清除筛选</button> : page !== 'memory' && section.action && <button className="button primary" onClick={() => setEditor({ kind: page as Kind })}><Plus size={17}/>{section.action}</button>}
          </EmptyState>}
        </>}
        {page === 'backup' && <>
          <PageHeading title="备份与恢复" back="#me" room="backup" description="备份照片、档案及壁纸"/>
          <div className="backup-grid">
            <article className="feature rose"><span className="feature-icon"><Download size={24}/></span><h3>导出备份</h3><p>下载包含原图、文字和壁纸设置的 JSON 文件。请将文件存放在安全的位置。</p><button className="button primary" disabled={!ready || working} onClick={() => perform(async () => {
              const [records, appearance, learning] = await Promise.all([list(), getWallpaper(), getStudy()])
              const raw = await exportBackup(records, appearance ?? defaultWallpaper, learning ?? emptyStudy())
              return saveLocalFile('知遥的小屋-' + new Date().toISOString().slice(0, 10) + '.json', 'application/json', raw)
            }, '备份文件已生成')}><Download size={17}/> 导出 JSON</button></article>
            <article className="feature lavender"><span className="feature-icon"><Upload size={24}/></span><h3>导入备份</h3><p>将备份合并到当前浏览器。编号相同的记录会更新为备份中的版本。</p><button className="button secondary" disabled={!ready || working} onClick={() => importInput.current?.click()}><Upload size={17}/> 选择备份文件</button>
              <input hidden type="file" accept=".json,application/json" ref={importInput} onChange={event => {
                const file = event.target.files?.[0]; event.target.value = ''
                if (file) void perform(async () => setPendingBackup(readFullBackup(await file.text())), '备份格式验证通过')
              }}/></article>
          </div>
          <p className="backup-note">更换设备、浏览器或网址前，请先导出备份。清理站点数据可能会移除小屋的内容。</p>
        </>}
      </main>
    </div>
    {themeSheet && <Modal title="外观与主题" className="theme-sheet" onClose={() => setThemeSheet(false)}>
      <div className="choice-list" role="listbox" aria-label="外观">
        {themeChoices.map(option => <button type="button" className="menu-choice" role="option" key={option.value} aria-selected={themeChoice === option.value} onClick={() => { setThemeChoice(option.value); setThemeSheet(false) }}>
          <span><b>{option.label}</b><small>{option.note}</small></span>
          {themeChoice === option.value && <Check size={18}/>}
        </button>)}
      </div>
      {wallpaper.image && <p className="choice-note">已设置壁纸的页面，文字和图标仍跟随壁纸的颜色。</p>}
    </Modal>}
    {editingWallpaper && <WallpaperEditor value={renderedWallpaper} onChange={setDraft} imageRef={wallpaperImage}
      onCancel={() => requestWallpaperExit('me')} onSave={async value => {
        await saveWallpaper(value)
        setWallpaper(value)
        discardWallpaper('me')
      }}/>}
    {wallpaperExit && <Modal title="放弃壁纸修改？" onClose={()=>setWallpaperExit(undefined)}>
      <p>未完成的修改将被丢弃。</p>
      <div className="dialog-actions"><button className="button secondary" onClick={()=>setWallpaperExit(undefined)}>继续编辑</button>
        <button className="button danger" onClick={()=>discardWallpaper(wallpaperExit)}>放弃修改</button></div>
    </Modal>}
    {appreciating && <button ref={restoreButton} className="appreciation-exit" aria-label="恢复界面" onClick={endAppreciation}/>}
    {notice && <div className="toast" role="status">{notice}</div>}
    {editor && <Editor kind={editor.kind} entry={editor.entry} categories={categories} onClose={() => setEditor(undefined)} onSave={async records => { await save(records); await refresh(); setEditor(undefined); setNotice('已保存') }}/>}
    {preview && <PhotoPreview entry={preview} onMore={() => { setRecordQuick(false); setRecord(preview); setPreview(undefined) }} onClose={() => setPreview(undefined)} total={images.length} onStep={delta => setPreview(current => images[(images.findIndex(entry => entry.id === current?.id) + delta + images.length) % images.length])}/>}
    {albumMenu && <Modal title="相册操作" onClose={() => setAlbumMenu(false)}>
      <button className="button secondary" onClick={() => { setAlbumMenu(false); setSelection(new Set()) }}>批量管理</button>
    </Modal>}
    {record && <Modal title={recordQuick ? record.title + ' · 快捷操作' : record.title} onClose={() => setRecord(undefined)}>
      {!recordQuick && <DetailBody meta={record.category}><p className="entry-text">{record.detail||'暂无正文。'}</p></DetailBody>}
      <ActionBar>{recordQuick && <button className="button secondary" onClick={() => setRecordQuick(false)}>查看</button>}<button className="button secondary" onClick={() => { actions.edit(record); setRecord(undefined) }}>编辑</button>
        {record.kind !== 'role' && <button className="button secondary" onClick={() => { actions.remove(record); setRecord(undefined) }}>删除</button>}</ActionBar>
    </Modal>}
    {deleting && <ConfirmDialog title="删除记录？" label="删除" busy={working} onClose={() => setDeleting(undefined)}
      onConfirm={() => perform(async () => { await removeMany(deleting.map(entry => entry.id)); await refresh(); setDeleting(undefined); setSelection(undefined) }, '已删除')}>
      <p>{deleting.length === 1 ? `「${deleting[0].title}」将从当前小屋删除。` : `将删除所选的 ${deleting.length} 张照片。`}</p>
    </ConfirmDialog>}
    {pendingBackup && <Modal title="导入备份？" onClose={() => { if (!working) setPendingBackup(undefined) }}>
      <p>备份包含 {pendingBackup.entries.length} 条记录。编号相同的记录将以备份内容为准。{pendingBackup.wallpaper && ' 此备份也会恢复壁纸和玻璃设置。'}{pendingBackup.study && ' 此备份会替换当前学习数据。'}</p>
      <div className="dialog-actions"><button className="button secondary" disabled={working} onClick={() => setPendingBackup(undefined)}>取消</button><button className="button primary" disabled={working} onClick={() => perform(async () => { await restoreBackup(pendingBackup); await refresh(true); setPendingBackup(undefined) }, '备份已导入')}>确认导入</button></div>
    </Modal>}
  </div>
}

createRoot(document.getElementById('root')!).render(<App/>)
