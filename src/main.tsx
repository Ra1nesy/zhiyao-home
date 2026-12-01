import { useEffect, useId, useRef, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { BookHeart, Camera, ChevronLeft, ChevronRight, Download, Flower2, Heart, Home, Image, Menu, Moon, PenLine, Plus, Search, Settings, Shirt, Sparkles, Sun, Trash2, Upload, UserRound, X } from 'lucide-react'
import { exportBackup, list, readBackup, remove, save, supportsImage } from './data'
import type { Entry, Kind } from './data'
import './style.css'

const sections = {
  photo: { title: '写真相册', description: '收藏每一张心动的瞬间', icon: Camera, color: 'rose', action: '上传写真' },
  role: { title: '角色档案', description: '遇见知遥的不同一面', icon: UserRound, color: 'lavender', action: '' },
  face: { title: '脸部参考', description: '将喜欢的神态和细节留在这里', icon: Image, color: 'peach', action: '上传参考图' },
  wardrobe: { title: '穿搭衣柜', description: '收集衣物与搭配灵感', icon: Shirt, color: 'sage', action: '记录穿搭' },
  memory: { title: '记忆手账', description: '把值得记住的日子写下来', icon: BookHeart, color: 'rose', action: '写一篇手账' },
}
type Page = 'home' | 'backup' | Kind
const keys = Object.keys(sections) as Kind[]
const isGallery = (kind: Page) => kind === 'photo' || kind === 'face'
const date = (value: number) => new Date(value).toLocaleDateString('zh-CN')
const initialPage = (): Page => {
  const hash = location.hash.slice(1)
  return [...keys, 'backup'].includes(hash) ? hash as Page : 'home'
}
const message = (error: unknown) => error instanceof Error ? error.message : String(error)

function useImage(image?: Blob) {
  const [url, setUrl] = useState('')
  useEffect(() => {
    if (!image) { setUrl(''); return }
    const local = URL.createObjectURL(image)
    setUrl(local)
    return () => URL.revokeObjectURL(local)
  }, [image])
  return url
}

function Modal({ children, title, onClose, wide = false }: { children: ReactNode; title: string; onClose: () => void; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null)
  const headingId = useId()
  useEffect(() => { ref.current?.showModal() }, [])
  return <dialog ref={ref} aria-labelledby={headingId} className={wide ? 'wide' : ''} onCancel={event => { event.preventDefault(); onClose() }}
    onClick={event => { if (event.target === ref.current) onClose() }}>
    <div className="dialog-body">
      <header className="dialog-head"><h2 id={headingId}>{title}</h2><button type="button" className="icon-button" aria-label="关闭" onClick={onClose}><X size={21}/></button></header>
      {children}
    </div>
  </dialog>
}

function Dragon() {
  const [greeting, setGreeting] = useState(0)
  const greetings = ['今天也要开心呀！', '呼噜～我在这里陪你。', '把今天的好事写下来吧！']
  return <div className="dragon-corner">
    <span className="dragon-message" aria-live="polite">{greetings[greeting]}</span>
    <button className="dragon-button" aria-label="摸摸小龙" onClick={() => setGreeting(value => (value + 1) % greetings.length)}>
      <span className="dragon-sparkle">✧</span>
      <span className="dragon-art" aria-hidden="true"><i className="tail"/><i className="wing left"/><i className="wing right"/><i className="dragon-body"/><i className="foot left"/><i className="foot right"/><i className="horn left"/><i className="horn right"/><i className="dragon-head"><i className="eye left"/><i className="eye right"/><i className="cheek left"/><i className="cheek right"/><i className="mouth"/></i></span>
    </button>
  </div>
}

function PhotoPreview({ entry, onClose, onStep, total }: { entry: Entry; onClose: () => void; onStep: (delta: number) => void; total: number }) {
  const url = useImage(entry.image)
  const filename = entry.image instanceof File ? entry.image.name : entry.title
  return <Modal title={entry.title} onClose={onClose} wide>
    <div className="preview-image">{url && <img src={url} alt={entry.title}/>}</div>
    {entry.detail && <p className="entry-text">{entry.detail}</p>}
    <div className="preview-tools">
      {total > 1 && <><button className="icon-button" aria-label="上一张" onClick={() => onStep(-1)}><ChevronLeft/></button><button className="icon-button" aria-label="下一张" onClick={() => onStep(1)}><ChevronRight/></button></>}
      {url && <a className="button secondary" href={url} target="_blank" rel="noreferrer">打开原图</a>}
      {url && <a className="button secondary" href={url} download={filename}><Download size={16}/> 下载原图</a>}
    </div>
  </Modal>
}

function Editor({ kind, entry, categories, onClose, onSave }: { kind: Kind; entry?: Entry; categories: string[]; onClose: () => void; onSave: (entries: Entry[]) => Promise<void> }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const gallery = isGallery(kind)
  const url = useImage(entry?.image)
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
    }
    try {
      await onSave(files.length ? files.map((file, index) => ({
        ...record, id: entry?.id ?? crypto.randomUUID(), title: title ? title + (files.length > 1 ? ' ' + (index + 1) : '') : file.name, image: file,
      })) : [{ ...record, id: entry?.id ?? crypto.randomUUID(), title, image: entry?.image }])
    } catch (err) { setError(message(err)); setBusy(false) }
  }
  return <Modal title={entry ? '编辑 · ' + entry.title : sections[kind].action} onClose={() => { if (!busy) onClose() }}>
    <form onSubmit={submit}>
      <label>{kind === 'memory' ? '标题' : '名称'}{gallery && !entry && '（可选）'}<input name="title" defaultValue={entry?.title} required={!gallery || Boolean(entry)} maxLength={120} placeholder={gallery && !entry ? '留空时使用文件名' : '给它取个名字'}/></label>
      {kind !== 'role' && <label>分类<input name="category" list="categories" defaultValue={entry?.category} maxLength={40} placeholder={kind === 'wardrobe' ? '例如：服装、搭配创意' : '输入一个分类（可选）'}/><datalist id="categories">{categories.map(category => <option key={category} value={category}/>)}</datalist></label>}
      <label>{kind === 'memory' ? '正文' : kind === 'role' ? '角色设定' : kind === 'wardrobe' ? '搭配与灵感' : '备注'}<textarea rows={kind === 'memory' || kind === 'role' ? 8 : 4} name="detail" defaultValue={entry?.detail} placeholder="写下想留下的细节…"/></label>
      {(gallery || kind === 'wardrobe') && <label>{url ? '更换图片（可选）' : gallery ? '选择图片' : '添一张照片（可选）'}<input type="file" name="image" multiple={gallery && !entry} accept="image/jpeg,image/png,image/webp,image/gif,image/avif,image/bmp" required={gallery && !entry}/>{url && <img className="form-thumbnail" src={url} alt="当前图片"/>}</label>}
      {error && <p className="error" role="alert">{error}</p>}
      <div className="dialog-actions"><button className="button secondary" type="button" disabled={busy} onClick={onClose}>取消</button><button className="button primary" disabled={busy}>{busy ? '保存中…' : '保存'}</button></div>
    </form>
  </Modal>
}

function RecordCard({ entry, onEdit, onRemove, onFavorite, onView }: { entry: Entry; onEdit: () => void; onRemove: () => void; onFavorite: () => void; onView: () => void }) {
  const url = useImage(entry.image)
  const Icon = sections[entry.kind].icon
  return <article className={'record ' + sections[entry.kind].color}>
    {url && <button className="record-image" onClick={onView} aria-label={'查看原图 · ' + entry.title}><img src={url} alt={entry.title} loading="lazy"/></button>}
    <div className="record-content">
      {!url && <span className="feature-icon"><Icon size={23}/></span>}
      <h3>{entry.title}</h3>
      {(entry.category || (entry.updated && entry.kind === 'memory')) ? <p className="metadata">{[entry.category, entry.kind === 'memory' ? date(entry.updated) : ''].filter(Boolean).join(' · ')}</p> : null}
      {entry.detail && <p className="entry-text">{entry.detail}</p>}
      <footer className="record-tools">
        {isGallery(entry.kind) && <button className={'icon-button ' + (entry.favorite ? 'liked' : '')} aria-label={entry.favorite ? '取消收藏' : '收藏'} aria-pressed={entry.favorite} onClick={onFavorite}><Heart size={18} fill={entry.favorite ? 'currentColor' : 'none'}/></button>}
        <button className="icon-button" aria-label={'编辑 ' + entry.title} onClick={onEdit}><PenLine size={17}/></button>
        {entry.kind !== 'role' && <button className="icon-button" aria-label={'删除 ' + entry.title} onClick={onRemove}><Trash2 size={17}/></button>}
      </footer>
    </div>
  </article>
}

function App() {
  const [page, setPage] = useState(initialPage)
  const [entries, setEntries] = useState<Entry[]>([])
  const [ready, setReady] = useState(false)
  const [storageError, setStorageError] = useState('')
  const [notice, setNotice] = useState('')
  const [category, setCategory] = useState('')
  const [search, setSearch] = useState('')
  const [favorite, setFavorite] = useState(false)
  const [menu, setMenu] = useState(false)
  const [editor, setEditor] = useState<{ kind: Kind; entry?: Entry }>()
  const [preview, setPreview] = useState<Entry>()
  const [deleting, setDeleting] = useState<Entry>()
  const [pendingBackup, setPendingBackup] = useState<Entry[]>()
  const [working, setWorking] = useState(false)
  const [dark, setDark] = useState(() => {
    try { return (localStorage.getItem('zhiyao-theme') ?? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')) === 'dark' } catch { return false }
  })
  const importInput = useRef<HTMLInputElement>(null)
  async function refresh() { setEntries(await list()); setReady(true); setStorageError('') }
  useEffect(() => { refresh().catch(error => setStorageError(message(error))) }, [])
  useEffect(() => {
    const change = () => { setPage(initialPage()); setSearch(''); setCategory(''); setFavorite(false); setMenu(false); setNotice(''); window.scrollTo(0, 0) }
    window.addEventListener('hashchange', change)
    return () => window.removeEventListener('hashchange', change)
  }, [])
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light'
    try { localStorage.setItem('zhiyao-theme', dark ? 'dark' : 'light') } catch { /* Theme remains active for this visit. */ }
  }, [dark])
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
  const section = page !== 'home' && page !== 'backup' ? sections[page] : undefined

  async function perform(action: () => Promise<unknown>, success: string) {
    if (working) return
    setWorking(true)
    try { await action(); setNotice(success) }
    catch (error) { setNotice('操作失败：' + message(error)) }
    finally { setWorking(false) }
  }
  const nav = [{ key: 'home', title: '小屋首页', icon: Home }, ...keys.map(key => ({ key, ...sections[key] })), { key: 'backup', title: '数据备份', icon: Settings }]

  return <div className="shell">
    {menu && <button className="nav-overlay" aria-label="关闭导航" onClick={() => setMenu(false)}/>}
    <aside className={'sidebar' + (menu ? ' open' : '')}>
      <a className="brand" href="#home" onClick={() => setMenu(false)}><span className="brand-mark"><Flower2 size={24}/></span><span>知遥的小屋<small>ZHIYAO’S HOME</small></span></a>
      <nav aria-label="小屋导航">{nav.map(({ key, title, icon: Icon }) => <a key={key} className={page === key ? 'active' : ''} aria-current={page === key ? 'page' : undefined} href={'#' + key} onClick={() => setMenu(false)}><Icon size={19}/>{title}</a>)}</nav>
      <button className="theme-toggle" onClick={() => setDark(value => !value)}>{dark ? <Sun size={18}/> : <Moon size={18}/>} {dark ? '切换浅色模式' : '切换深色模式'}</button>
    </aside>
    <div className="workspace">
      <header className="topbar">
        <div><button className="icon-button menu-toggle" aria-label="打开导航" aria-expanded={menu} onClick={() => setMenu(value => !value)}><Menu size={22}/></button><Home size={17} className="crumb-icon"/><span>我的小屋</span>{page !== 'home' && <><ChevronRight size={15}/><strong>{section?.title ?? '数据备份'}</strong></>}</div>
        <span className="private-label"><Heart size={14}/> 私人空间</span>
      </header>
      <main className="main" id="main">
        {storageError && <div className="error" role="alert">无法打开本地储存：{storageError} <button className="button secondary" onClick={() => refresh().catch(error => setStorageError(message(error)))}>重试</button></div>}
        {page === 'home' && <>
          <section className="hero">
            <div className="hero-inner">
              <span className="hero-label"><Sparkles size={14}/> 欢迎回家</span>
              <h1>知遥的小屋</h1>
              <p>把喜欢的模样、柔软的回忆，<br/>都安放在这间小屋里。</p>
              <a href="#photo" className="button primary"><Camera size={17}/> 打开写真相册</a>
            </div>
          </section>
          <div className="section-heading"><h2>探索小屋</h2><span>每一间房，都藏着一点喜欢。</span></div>
          <div className="feature-grid">
            {keys.map(key => { const { title, description, icon: Icon, color } = sections[key]; return <a className={'feature ' + color} key={key} href={'#' + key}><span className="feature-icon"><Icon size={24}/></span><h3>{title}</h3><p>{description}</p><ChevronRight className="feature-chevron" size={17}/></a> })}
            <a className="feature lavender" href="#backup"><span className="feature-icon"><Settings size={24}/></span><h3>数据备份</h3><p>打包收藏，也可以随时带走</p><ChevronRight className="feature-chevron" size={17}/></a>
          </div>
          <p className="home-footer"><Heart size={14}/> 照片和记忆存放在当前浏览器</p>
        </>}
        {section && <>
          <div className="page-heading"><div><h1>{section.title}</h1><p>{section.description}</p></div>{section.action && <button className="button primary" disabled={!ready} onClick={() => setEditor({ kind: page as Kind })}><Plus size={19}/>{section.action}</button>}</div>
          {page !== 'role' && <div className="toolbar">
            <label className="search"><Search size={18}/><input aria-label="搜索记录" value={search} onChange={event => setSearch(event.target.value)} placeholder={page === 'memory' ? '搜索标题、正文或分类' : '搜索名称、备注或分类'}/></label>
            {categories.length > 0 && <select aria-label="分类筛选" value={category} onChange={event => setCategory(event.target.value)}><option value="">全部分类</option>{categories.map(value => <option value={value} key={value}>{value}</option>)}</select>}
            {isGallery(page) && <button className={'button secondary ' + (favorite ? 'selected' : '')} aria-pressed={favorite} onClick={() => setFavorite(value => !value)}><Heart size={17} fill={favorite ? 'currentColor' : 'none'}/> 仅看收藏</button>}
          </div>}
          {!ready ? <p role="status">正在读取本地数据…</p> : visible.length ? <div className="record-grid">
            {visible.map(entry => <RecordCard key={entry.id} entry={entry} onEdit={() => setEditor({ kind: entry.kind, entry })} onView={() => setPreview(entry)} onRemove={() => setDeleting(entry)}
              onFavorite={() => perform(async () => { await save([{ ...entry, favorite: !entry.favorite }]); await refresh() }, entry.favorite ? '已取消收藏' : '已收藏')}/>)}
          </div> : <div className="empty"><span className={'feature-icon ' + section.color}><section.icon size={29}/></span><h2>{pageEntries.length ? '没有找到匹配的记录' : '这里还没有记录'}</h2><p>{pageEntries.length ? '试试其他关键词或调整筛选条件。' : '点击上方按钮，放进第一份收藏。'}</p></div>}
        </>}
        {page === 'backup' && <>
          <div className="page-heading"><div><h1>数据备份</h1><p>把小屋的照片、档案与回忆随身带走</p></div></div>
          <div className="backup-grid">
            <article className="feature rose"><span className="feature-icon"><Download size={24}/></span><h3>导出备份</h3><p>下载包含原图和文字的 JSON 文件。请将文件存放在安全的位置。</p><button className="button primary" disabled={!ready || working} onClick={() => perform(async () => {
              const raw = await exportBackup(await list())
              const url = URL.createObjectURL(new Blob([raw], { type: 'application/json' }))
              const link = document.createElement('a')
              link.href = url
              link.download = '知遥的小屋-' + new Date().toISOString().slice(0, 10) + '.json'
              link.click()
              setTimeout(() => URL.revokeObjectURL(url), 1000)
            }, '备份文件已生成')}><Download size={17}/> 导出 JSON</button></article>
            <article className="feature lavender"><span className="feature-icon"><Upload size={24}/></span><h3>导入备份</h3><p>将备份合并到当前浏览器。编号相同的记录会更新为备份中的版本。</p><button className="button secondary" disabled={!ready || working} onClick={() => importInput.current?.click()}><Upload size={17}/> 选择备份文件</button>
              <input hidden type="file" accept=".json,application/json" ref={importInput} onChange={event => {
                const file = event.target.files?.[0]; event.target.value = ''
                if (file) void perform(async () => setPendingBackup(readBackup(await file.text())), '备份格式验证通过')
              }}/></article>
          </div>
          <p className="backup-note">更换设备、浏览器或网址前，请先导出备份。清理站点数据可能会移除小屋的内容。</p>
        </>}
      </main>
    </div>
    <Dragon/>
    {notice && <div className="toast" role="status">{notice}</div>}
    {editor && <Editor kind={editor.kind} entry={editor.entry} categories={categories} onClose={() => setEditor(undefined)} onSave={async records => { await save(records); await refresh(); setEditor(undefined); setNotice('已保存') }}/>}
    {preview && <PhotoPreview entry={preview} onClose={() => setPreview(undefined)} total={images.length} onStep={delta => setPreview(images[(images.findIndex(entry => entry.id === preview.id) + delta + images.length) % images.length])}/>}
    {deleting && <Modal title="删除记录？" onClose={() => { if (!working) setDeleting(undefined) }}>
      <p>「{deleting.title}」将从当前小屋删除。</p>
      <div className="dialog-actions"><button className="button secondary" disabled={working} onClick={() => setDeleting(undefined)}>取消</button><button className="button danger" disabled={working} onClick={() => perform(async () => { await remove(deleting.id); await refresh(); setDeleting(undefined) }, '已删除')}>删除</button></div>
    </Modal>}
    {pendingBackup && <Modal title="导入备份？" onClose={() => { if (!working) setPendingBackup(undefined) }}>
      <p>备份包含 {pendingBackup.length} 条记录。编号相同的记录将以备份内容为准。</p>
      <div className="dialog-actions"><button className="button secondary" disabled={working} onClick={() => setPendingBackup(undefined)}>取消</button><button className="button primary" disabled={working} onClick={() => perform(async () => { await save(pendingBackup); await refresh(); setPendingBackup(undefined) }, '备份已导入')}>确认导入</button></div>
    </Modal>}
  </div>
}

createRoot(document.getElementById('root')!).render(<App/>)
