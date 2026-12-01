import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { SlidersHorizontal, RotateCcw } from 'lucide-react'
import { Glass } from './appearance-ui'
import { dayKey } from './journal'
import { classClock, teachingWeek, timeMinutes } from './study/calendar'
import { remaining } from './study/center'
import type { Study } from './study/model'
import type { CSSProperties } from 'react'
import { useLongPress } from './long-press'

const names = { greeting:'日期与问候', overview:'学习概览', mascot:'小龙伙伴' } as const
type WidgetId = keyof typeof names
type Widget = { id:WidgetId; wide:boolean }
const available = Object.entries(names).map(([id,label])=>({id:id as WidgetId,label}))
const layout = (ids:WidgetId[]): Widget[] => ids.map(id=>({id,wide:id!=='mascot'}))
const presets = {
  study: {label:'学习布局',widgets:layout(['greeting','mascot','overview'])},
  life: {label:'日常布局',widgets:layout(['greeting','mascot','overview'])},
  scenic: {label:'壁纸优先布局',widgets:layout(['greeting','mascot','overview'])},
}

function read(): Widget[] {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem('zhiyao-home-widgets') ?? 'null')
    if(Array.isArray(raw)) {
      const widgets: Widget[] = []
      for(const item of raw) {
        if(!item || typeof item.wide !== 'boolean') continue
        const id = ['classes','today','clock','todos'].includes(item.id) ? 'overview' : item.id
        if(available.some(option=>option.id===id)&&!widgets.some(widget=>widget.id===id)) widgets.push({id,wide:item.wide})
      }
      if(!widgets.some(widget=>widget.id==='overview')) widgets.push({id:'overview',wide:true})
      return widgets
    }
  } catch { /* The preset provides a fallback. */ }
  return presets.study.widgets
}

export function HomeWidgets({study, now, nickname, mascot, showGreeting, readOnly, tools}: {
  study:Study;now:Date;nickname:string;mascot?:ReactNode;showGreeting:boolean;readOnly:boolean;tools?:ReactNode
}) {
  const [saved,setSaved]=useState(read)
  const [preset,setPreset]=useState(()=>{
    try {return localStorage.getItem('zhiyao-home-widget-preset') ||
      (localStorage.getItem('zhiyao-home-layout')==='scenic'?'scenic':'study')}
    catch{return 'study'}
  })
  const [pendingPreset,setPendingPreset]=useState(preset)
  const [draft,setDraft]=useState<Widget[]>()
  const [notice,setNotice]=useState('')
  const [undo,setUndo]=useState<{widgets:Widget[];preset:string}>()
  useEffect(()=>{
    if(readOnly)setDraft(undefined)
  },[readOnly])
  const day=dayKey(now)
  const clock=classClock(study,now)
  const todayTodos=study.todos.filter(todo=>todo.due===day)
  const minute=now.getHours()*60+now.getMinutes()+now.getSeconds()/60
  const finished=clock.courses.filter(course=>timeMinutes(study.term.periods[course.end].end)<=minute).length
  const week=study.term.start?teachingWeek(study.term.start,now):undefined
  const hour=now.getHours()
  const greeting=hour<5||hour>=20?'夜深了':hour<11?'早上好':hour<16?'午安':'傍晚好'
  function startEdit() {if(!readOnly){setDraft(saved);setPendingPreset(preset);setNotice('');setUndo(undefined)}}
  const hold=useLongPress<HTMLDivElement>(!draft&&!readOnly?startEdit:undefined)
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
  function renderOverview(): ReactNode {
    const status=clock.current?'上课中':clock.next?'即将上课':clock.courses.length?'今日课程结束':'今日无课'
    const course=clock.current??clock.next
    const start=course?study.term.periods[course.start].start:''
    const end=course?study.term.periods[course.end].end:''
    const elapsed=clock.current?Math.max(0,minute-timeMinutes(start)):Math.max(0,60-(clock.seconds??0)/60)
    const duration=clock.current?Math.max(1,timeMinutes(end)-timeMinutes(start)):60
    return <div className="learning-overview">
      {(hasGreeting||hasMascot)&&<div className="overview-welcome">
        {hasGreeting?hello:<span/>}{hasMascot&&mascot}
      </div>}
      <a className="overview-course" href="#study" data-room="study">
        {course?<><span className="overview-label">{status}</span><strong>{course.name}</strong></>:
          <span className="overview-idle">{clock.status.label||status}</span>}
        {course&&<span className="overview-meta">{start} — {end}{course.location?' · '+course.location:''}</span>}
        {clock.current&&clock.next&&<span className="overview-meta">下一节 · {clock.next.name}</span>}
        {clock.seconds!==undefined&&<div className="overview-clock">
          <span>{clock.current?'距离下课':'距离上课'}</span><b>{clock.seconds>=60&&clock.seconds%60===0?clock.seconds/60+' 分钟':remaining(clock.seconds)}</b>
          <span className="overview-track" aria-hidden="true" style={{'--clock-progress':Math.min(100,elapsed/duration*100)+'%'} as CSSProperties}/>
        </div>}
      </a>
      <div className="overview-stats">
        <a href="#study"><span>今日课程</span><b>{finished} / {clock.courses.length}</b></a>
        <a className="overview-todos" href="#study-todos"><span>今日待办</span><b>{todayTodos.filter(todo=>todo.done).length} / {todayTodos.length}</b></a>
      </div>
    </div>
  }
  return <div className="home-widgets" data-preset={draft?pendingPreset:preset}>
    <div className="home-topline">
      <time dateTime={day}>{dateLabel}{week!==undefined&&week>0&&<small> · 第{week}周</small>}</time>
      {!readOnly&&<div className="mast-actions">
        {!draft&&<button className="icon-button" aria-label="自定义首页" onClick={startEdit}><SlidersHorizontal size={20}/></button>}
        {tools}
      </div>}
    </div>
    <div className="widget-grid" data-editing={Boolean(draft)} {...hold}>
      <Glass as="section" className="home-widget widget-overview" data-wide={wide} data-widget-id="overview">
        <div className="widget-body" inert={Boolean(draft)}>{renderOverview()}</div>
      </Glass>
    </div>
    {!readOnly&&draft&&<Glass as="section" layer="sheet" className="home-edit-panel" aria-label="编辑首页">
      <div className="home-edit-head">
        <button className="button secondary" data-back-dismiss onClick={()=>setDraft(undefined)}>取消</button>
        <strong>编辑首页</strong><button className="button primary" onClick={finish}>完成</button>
      </div>
      <div className="widget-presets">{Object.entries(presets).map(([id,preset])=><button className="button secondary" key={id} aria-pressed={pendingPreset===id}
        onClick={()=>{revise(preset.widgets);setPendingPreset(id)}}>{preset.label}</button>)}</div>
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
    {notice&&<p role="status" className="study-sub">{notice}</p>}
  </div>
}
