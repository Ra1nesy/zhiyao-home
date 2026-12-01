import { Camera, Check, Heart, Shirt, UserRound } from 'lucide-react'
import { Glass } from './appearance-ui'
import type { Entry } from './data'
import { useLongPress } from './long-press'
import { journalDay } from './journal'
import { useImage } from './wallpaper'

type Actions = { favorite: (entry: Entry) => void; view: (entry: Entry, quick?: boolean) => void; manage: (entry: Entry) => void }

function GalleryTile({ entry, actions, selected, onSelect }: { entry: Entry; actions: Actions; selected: boolean; onSelect?: () => void }) {
  const url = useImage(entry.image)
  const hold = useLongPress<HTMLButtonElement>(entry.kind === 'photo' && !onSelect ? () => actions.manage(entry) : undefined)
  return <article className="gallery-tile">
    <div className="gallery-frame">
      <button className="record-image" data-picture={entry.id} {...hold} onClick={onSelect ?? (() => actions.view(entry))}
        aria-label={(onSelect ? '选择 · ' : '查看原图 · ') + entry.title} aria-pressed={onSelect ? selected : undefined}>
        {url ? <img src={url} alt="" loading="lazy"/> : <Camera/>}
      </button>
      {onSelect ? <span className="selection-mark" data-selected={selected} aria-hidden="true">{selected && <Check size={15}/>}</span>
        : <button className="gallery-heart icon-button" aria-label={entry.favorite ? '取消收藏' : '收藏'}
          aria-pressed={entry.favorite} onClick={() => actions.favorite(entry)}><Heart fill={entry.favorite ? 'currentColor' : 'none'}/></button>}
    </div>
    <div className="gallery-caption"><h3>{entry.title}</h3>{entry.category && <small>{entry.category}</small>}</div>
    {entry.detail && <p className="entry-text">{entry.detail}</p>}
  </article>
}

function Outfit({ entry, actions }: { entry: Entry; actions: Actions }) {
  const url = useImage(entry.image)
  return <article className="outfit-card">
    {url ? <button className="record-image" data-picture={entry.id} aria-label={'查看原图 · ' + entry.title} onClick={() => actions.view(entry)}><img src={url} alt="" loading="lazy"/></button>
      : <span className="outfit-swatch"><Shirt size={27}/></span>}
    <div><h3><button className="record-open" onClick={() => actions.view(entry)}>{entry.title}</button></h3>{entry.category && <p className="metadata">{entry.category}</p>}{entry.detail && <p className="entry-text">{entry.detail}</p>}</div>
  </article>
}

function JournalCard({entry, actions}: {entry:Entry;actions:Actions}) {
  const day=journalDay(entry)
  const weekday=new Date(day+'T12:00:00').toLocaleDateString('zh-CN',{weekday:'long'})
  const time=new Date(entry.updated).toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit',hour12:false})
  const hold=useLongPress<HTMLButtonElement>(()=>actions.view(entry,true))
  return <Glass as="article" className="journal-card">
    <time className="journal-date" dateTime={day}><strong>{day.slice(8)}</strong><small>{weekday}</small></time>
    <div className="journal-excerpt">
      <h3><button className="record-open" {...hold} onClick={()=>actions.view(entry)}>{entry.title}</button></h3>
      {entry.detail?<p className="entry-text">{entry.detail}</p>:entry.category&&<p className="metadata">{entry.category}</p>}
      <small className="journal-record-time">{time}</small>
    </div>
  </Glass>
}

export function Collections({ kind, records, actions, selected, toggle }: {
  kind: Entry['kind']; records: Entry[]; actions: Actions; selected?: ReadonlySet<string>; toggle: (id: string) => void
}) {
  if (kind === 'photo' || kind === 'face') return <div className={'gallery-grid ' + (kind === 'face' ? 'reference-grid' : '')}>
    {records.map(entry => <GalleryTile key={entry.id} entry={entry} actions={actions} selected={selected?.has(entry.id) ?? false}
      onSelect={selected ? () => toggle(entry.id) : undefined}/>)}
  </div>
  if (kind === 'memory') {
    const groups = new Map<string, Entry[]>()
    for (const entry of [...records].sort((a,b)=>journalDay(b).localeCompare(journalDay(a)))) {
      const month = journalDay(entry).slice(0,7)
      const group = groups.get(month) ?? []
      group.push(entry)
      groups.set(month, group)
    }
    return <div className="journal-timeline">
      {[...groups].map(([month, entries]) => <section key={month} className="journal-day">
        <h2><time dateTime={month}>{new Date(month + '-01T12:00:00').toLocaleDateString('zh-CN', { year:'numeric', month:'long' })}</time><small>{entries.length} 篇</small></h2>
        {entries.map(entry=><JournalCard key={entry.id} entry={entry} actions={actions}/>)}
      </section>)}
    </div>
  }
  if (kind === 'role') return <div className="roles-grid">
    {records.map(entry => <article className="role-dossier" key={entry.id}>
      <span className="role-emblem"><UserRound size={23}/></span>
      <div><h3><button className="record-open" onClick={() => actions.view(entry)}>{entry.title}</button></h3><p className="entry-text">{entry.detail}</p></div>
    </article>)}
  </div>
  return <div className="wardrobe-grid">{records.map(entry => <Outfit key={entry.id} entry={entry} actions={actions}/>)}</div>
}
