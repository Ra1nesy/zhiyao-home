import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { SlidersHorizontal, RotateCcw } from 'lucide-react'
import { Glass } from './appearance-ui'
import { dayKey } from './journal'
import { useLongPress } from './long-press'

const names = { greeting:'日期与问候', overview:'首页卡片', mascot:'小龙伙伴' } as const
type WidgetId = keyof typeof names
type Widget = { id:WidgetId; wide:boolean }
const available = Object.entries(names).map(([id,label])=>({id:id as WidgetId,label}))
const layout = (ids:WidgetId[]): Widget[] => ids.map(id=>({id,wide:id!=='mascot'}))
const presets = {
  life: {label:'日常布局',widgets:layout(['greeting','mascot','overview'])},
}

function read(): Widget[] {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem('zhiyao-home-widgets') ?? 'null')
    if(Array.isArray(raw)) {
      const widgets: Widget[] = []
      for(const item of raw) {
        if(!item || typeof item.wide !== 'boolean') continue
        const id = ['classes','today','clock','todos','overview'].includes(item.id) ? 'overview' : item.id
        if(available.some(option=>option.id===id)&&!widgets.some(widget=>widget.id===id)) widgets.push({id,wide:item.wide})
      }
      if(!widgets.some(widget=>widget.id==='overview')) widgets.push({id:'overview',wide:true})
      return widgets
    }
  } catch { /* The preset provides a fallback. */ }
  return presets.life.widgets
}

function readPreset() {
  try {
    const saved = localStorage.getItem('zhiyao-home-widget-preset')
    if (saved && saved in presets) return saved
  } catch { /* The daily preset is the fallback. */ }
  return 'life'
}

export function HomeWidgets({now, nickname, mascot, showGreeting}: {
  now:Date;nickname:string;mascot?:ReactNode;showGreeting:boolean
}) {
  const [saved,setSaved]=useState(read)
  const [preset,setPreset]=useState(readPreset)
  const [pendingPreset,setPendingPreset]=useState(preset)
  const [draft,setDraft]=useState<Widget[]>()
  const [notice,setNotice]=useState('')
  const [undo,setUndo]=useState<{widgets:Widget[];preset:string}>()
  const day=dayKey(now)
  const hour=now.getHours()
  const greeting=hour<5||hour>=20?'夜深了':hour<11?'早上好':hour<16?'午安':'傍晚好'
  function startEdit() {setDraft(saved);setPendingPreset(preset);setNotice('');setUndo(undefined)}
  const hold=useLongPress<HTMLDivElement>(!draft?startEdit:undefined)
  function remember() {
    if(draft) setUndo({widgets:draft,preset:pendingPreset})
  }
  function revise(widgets:Widget[]) {remember();setDraft(widgets)}
  function finish() {
    if(!draft)return
    try{localStorage.setItem('zhiyao-home-widgets',JSON.stringify(draft));localStorage.setItem('zhiyao-home-widget-preset',pendingPreset);setPreset(pendingPreset);setSaved(draft);setDraft(undefined);setNotice('首页已保存')}
    catch{setNotice('无法保存首页，请检查设备存储空间')}
  }
  const displayed=draft??saved
  const hasGreeting=showGreeting&&displayed.some(widget=>widget.id==='greeting')
  const hasMascot=Boolean(mascot)&&displayed.some(widget=>widget.id==='mascot')
  const wide=displayed.find(widget=>widget.id==='overview')?.wide??true
  const dateLabel=now.toLocaleDateString('zh-CN',{month:'long',day:'numeric'})+' · '+now.toLocaleDateString('zh-CN',{weekday:'long'})
  const hello=<div className="widget-greeting"><h1>{greeting}，{nickname}。</h1><p>{hour<11?'新的一天开始啦。':'今天也辛苦啦。'}</p></div>
  return <div className="home-widgets" data-preset={draft?pendingPreset:preset}>
    <div className="home-topline">
      <time dateTime={day}>{dateLabel}</time>
      <div className="mast-actions">
        {!draft&&<button className="icon-button" aria-label="自定义首页" onClick={startEdit}><SlidersHorizontal size={20}/></button>}
      </div>
    </div>
    <div className="widget-grid" data-editing={Boolean(draft)} {...hold}>
      <Glass as="section" className="home-widget widget-overview" data-wide={wide} data-widget-id="overview">
        <div className="widget-body" inert={Boolean(draft)}>
          <div className="learning-overview">
            {(hasGreeting||hasMascot)&&<div className="overview-welcome">
              {hasGreeting?hello:<span/>}{hasMascot&&mascot}
            </div>}
          </div>
        </div>
      </Glass>
    </div>
    {draft&&<Glass as="section" layer="sheet" className="home-edit-panel" aria-label="编辑首页">
      <div className="home-edit-head">
        <button className="button secondary" data-back-dismiss onClick={()=>setDraft(undefined)}>取消</button>
        <strong>编辑首页</strong><button className="button primary" onClick={finish}>完成</button>
      </div>
      <div className="widget-presets">{Object.entries(presets).map(([id,option])=><button className="button secondary" key={id} aria-pressed={pendingPreset===id}
        onClick={()=>{revise(option.widgets);setPendingPreset(id)}}>{option.label}</button>)}</div>
      <div className="home-edit-tools">
        <button className="button secondary" onClick={()=>revise(draft.map(widget=>widget.id==='overview'?{...widget,wide:!wide}:widget))}>{wide?'改为窄卡':'改为宽卡'}</button>
        {available.filter(option=>option.id!=='overview').map(({id,label})=>{
          const shown=draft.some(widget=>widget.id===id)
          return <button className="button secondary" key={id} aria-pressed={shown} onClick={()=>revise(shown?draft.filter(widget=>widget.id!==id):[...draft,{id,wide:false}])}>
            {shown?'隐藏':'显示'}{label==='日期与问候'?'问候':label}
          </button>
        })}
        <button className="icon-button" aria-label="撤销布局修改" disabled={!undo} onClick={()=>{if(undo){setDraft(undo.widgets);setPendingPreset(undo.preset);setUndo(undefined)}}}><RotateCcw size={17}/></button>
      </div>
    </Glass>}
    {notice&&<p role="status" className="home-notice">{notice}</p>}
  </div>
}
