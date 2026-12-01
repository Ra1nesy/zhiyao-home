import { Camera, Check, Heart, PenLine, Shirt, Trash2, UserRound } from 'lucide-react'
import type { Entry } from './data'
import { journalDay } from './journal'
import { useImage } from './wallpaper'

type Actions = { edit: (entry: Entry) => void; remove: (entry: Entry) => void; favorite: (entry: Entry) => void; view: (entry: Entry) => void }

function EditActions({ entry, actions }: { entry: Entry; actions: Actions }) {
  return <footer className="record-tools">
    <button className="icon-button" aria-label={'编辑 ' + entry.title} onClick={() => actions.edit(entry)}><PenLine/></button>
    {entry.kind !== 'role' && <button className="icon-button" aria-label={'删除 ' + entry.title} onClick={() => actions.remove(entry)}><Trash2/></button>}
  </footer>
}

function GalleryTile({ entry, actions, selected, onSelect }: { entry: Entry; actions: Actions; selected: boolean; onSelect?: () => void }) {
  const url = useImage(entry.image)
  return <article className="gallery-tile">
    <div className="gallery-frame">
      <button className="record-image" data-picture={entry.id} onClick={onSelect ?? (() => actions.view(entry))}
        aria-label={(onSelect ? '选择 · ' : '查看原图 · ') + entry.title} aria-pressed={onSelect ? selected : undefined}>
        {url ? <img src={url} alt="" loading="lazy"/> : <Camera/>}
      </button>
      {onSelect ? <span className="selection-mark" data-selected={selected} aria-hidden="true">{selected && <Check size={15}/>}</span>
        : <button className="gallery-heart icon-button" aria-label={entry.favorite ? '取消收藏' : '收藏'}
          aria-pressed={entry.favorite} onClick={() => actions.favorite(entry)}><Heart fill={entry.favorite ? 'currentColor' : 'none'}/></button>}
    </div>
    <div className="gallery-caption"><h3>{entry.title}</h3>{entry.category && <small>{entry.category}</small>}</div>
    {entry.detail && <p className="entry-text">{entry.detail}</p>}
    {!onSelect && <EditActions entry={entry} actions={actions}/>}
  </article>
}

function Outfit({ entry, actions }: { entry: Entry; actions: Actions }) {
  const url = useImage(entry.image)
  return <article className="outfit-card">
    {url ? <button className="record-image" data-picture={entry.id} aria-label={'查看原图 · ' + entry.title} onClick={() => actions.view(entry)}><img src={url} alt="" loading="lazy"/></button>
      : <span className="outfit-swatch"><Shirt size={27}/></span>}
    <div><h3>{entry.title}</h3>{entry.category && <p className="metadata">{entry.category}</p>}{entry.detail && <p className="entry-text">{entry.detail}</p>}<EditActions entry={entry} actions={actions}/></div>
  </article>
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
    for (const entry of records) {
      const day = journalDay(entry)
      const group = groups.get(day) ?? []
      group.push(entry)
      groups.set(day, group)
    }
    return <div className="journal-timeline">
      {[...groups].sort(([a], [b]) => b.localeCompare(a)).map(([day, entries]) => <section key={day} className="journal-day">
        <h2><time dateTime={day}>{new Date(day + 'T12:00:00').toLocaleDateString('zh-CN', { year:'numeric', month:'long', day:'numeric', weekday:'long' })}</time></h2>
        {entries.map(entry => <article className="journal-card" key={entry.id}>
          <h3>{entry.title}</h3>{entry.category && <p className="metadata">{entry.category}</p>}
          {entry.detail && <p className="entry-text">{entry.detail}</p>}<EditActions entry={entry} actions={actions}/>
        </article>)}
      </section>)}
    </div>
  }
  if (kind === 'role') return <div className="roles-grid">
    {records.map(entry => <article className="role-dossier" key={entry.id}>
      <span className="role-emblem"><UserRound size={23}/></span>
      <div><h3>{entry.title}</h3><p className="entry-text">{entry.detail}</p></div><EditActions entry={entry} actions={actions}/>
    </article>)}
  </div>
  return <div className="wardrobe-grid">{records.map(entry => <Outfit key={entry.id} entry={entry} actions={actions}/>)}</div>
}
