import { useEffect, useRef, useState } from 'react'
import type { PointerEvent, ReactNode } from 'react'
import { ArrowDown, ArrowUp, Ellipsis, GripVertical, RotateCcw, X } from 'lucide-react'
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

export function HomeWidgets({study, now, nickname, mascot, showGreeting, readOnly}: {
  study:Study;now:Date;nickname:string;mascot?:ReactNode;showGreeting:boolean;readOnly:boolean
}) {
  const [saved,setSaved]=useState(read)
  const [preset,setPreset]=useState(()=>{
    try {return localStorage.getItem('zhiyao-home-widget-preset') ||
      (localStorage.getItem('zhiyao-home-layout')==='scenic'?'scenic':'study')}
    catch{return 'study'}
  })
  const [pendingPreset,setPendingPreset]=useState(preset)
  const [draft,setDraft]=useState<Widget[]>()
  const [adding,setAdding]=useState(false)
  const [dragging,setDragging]=useState<WidgetId>()
  const [notice,setNotice]=useState('')
  const [selected,setSelected]=useState<WidgetId>('overview')
  const [undo,setUndo]=useState<{widgets:Widget[];preset:string}>()
  useEffect(()=>{
    if(readOnly){setDraft(undefined);setAdding(false);setDragging(undefined)}
  },[readOnly])
  const day=dayKey(now)
  const clock=classClock(study,now)
  const todayTodos=study.todos.filter(todo=>todo.due===day)
  const minute=now.getHours()*60+now.getMinutes()+now.getSeconds()/60
  const finished=clock.courses.filter(course=>timeMinutes(study.term.periods[course.end].end)<=minute).length
  const week=study.term.start?teachingWeek(study.term.start,now):undefined
  const hour=now.getHours()
  const greeting=hour<5||hour>=20?'夜深了':hour<11?'早上好':hour<16?'午安':'傍晚好'
  const title=(id:WidgetId)=>available.find(option=>option.id===id)?.label??id
  function startEdit() {if(!readOnly){setDraft(saved);setPendingPreset(preset);setNotice('');setSelected('overview');setUndo(undefined)}}
  const hold=useLongPress<HTMLDivElement>(!draft&&!readOnly?startEdit:undefined)
  function remember() {
    if(draft) setUndo({widgets:draft,preset:pendingPreset})
  }
  function revise(widgets:Widget[]) {remember();setDraft(widgets)}
  function finish() {
    if(!draft)return
    try{localStorage.setItem('zhiyao-home-widgets',JSON.stringify(draft));localStorage.setItem('zhiyao-home-widget-preset',pendingPreset);setPreset(pendingPreset);setSaved(draft);setDraft(undefined);setAdding(false);setNotice('首页已保存')}
    catch{setNotice('无法保存首页，请检查设备存储空间')}
  }
  function move(id:WidgetId,target:number|WidgetId) {
    setDraft(old=>{
      if(!old)return old
      const from=old.findIndex(widget=>widget.id===id)
      const to=typeof target==='number'?Math.max(0,Math.min(old.length-1,from+target)):old.findIndex(widget=>widget.id===target)
      if(from<0||to<0||from===to)return old
      const next=[...old];const [widget]=next.splice(from,1);next.splice(to,0,widget);return next
    })
  }
  function drag(event:PointerEvent<HTMLButtonElement>,id:WidgetId) {
    if(dragging!==id)return
    const target=document.elementFromPoint(event.clientX,event.clientY)?.closest<HTMLElement>('[data-widget-id]')?.dataset.widgetId
    if(target&&target!==id)move(id,target as WidgetId)
    if(event.clientY>innerHeight-90)window.scrollBy(0,12)
    else if(event.clientY<75)window.scrollBy(0,-12)
  }
  function render(id:WidgetId): ReactNode {
    if(id==='greeting')return <div className="widget-greeting"><p>{now.toLocaleDateString('zh-CN',{month:'long',day:'numeric'})} · {now.toLocaleDateString('zh-CN',{weekday:'long'})}</p><h1>{greeting}，{nickname}。</h1><p>{hour<11?'新的一天开始啦。':'今天也辛苦啦。'}</p></div>
    if(id==='mascot')return mascot??<p className="study-sub">小龙已隐藏</p>
    const status=clock.current?'上课中':clock.next?'即将上课':clock.courses.length?'今日课程结束':'今日无课'
    const course=clock.current??clock.next
    const start=course?study.term.periods[course.start].start:''
    const end=course?study.term.periods[course.end].end:''
    const elapsed=clock.current?Math.max(0,minute-timeMinutes(start)):Math.max(0,60-(clock.seconds??0)/60)
    const duration=clock.current?Math.max(1,timeMinutes(end)-timeMinutes(start)):60
    return <div className="learning-overview">
      <div className="overview-heading"><span>今日学习</span>{week!==undefined&&week>0&&<span>第{week}周</span>}</div>
      <a className="overview-course" href="#study" data-room="study">
        <span className="overview-label">{status}</span>
        <strong>{course?.name??(clock.status.label||'今日课表')}</strong>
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
  const displayed=draft??saved.filter(widget=>(widget.id!=='greeting'||showGreeting)&&(widget.id!=='mascot'||mascot))
  return <div className="home-widgets" data-preset={draft?pendingPreset:preset}>
    <div className="widget-grid" data-editing={Boolean(draft)}
      data-paired={!draft && displayed[0]?.id==='greeting' && displayed[0].wide && displayed[1]?.id==='mascot' && !displayed[1].wide} {...hold}>
      {displayed.map(widget=>{
        const marker={
          className:'home-widget widget-'+widget.id,
          'data-wide':widget.wide, 'data-widget-id':widget.id, 'data-dragging':dragging===widget.id,
        }
        const body=<>
          {draft&&<button className="widget-select" aria-pressed={selected===widget.id} onClick={()=>setSelected(widget.id)}>{title(widget.id)}</button>}
          <div className="widget-body" inert={Boolean(draft)}>{render(widget.id)}</div>
        </>
        return widget.id==='overview'?<Glass as="section" key={widget.id} {...marker}>{body}</Glass>:<section key={widget.id} {...marker}>{body}</section>
      })}
    </div>
    {!readOnly&&!draft&&<button className="icon-button home-more" aria-label="自定义首页" onClick={startEdit}><Ellipsis size={20}/></button>}
    {!readOnly&&draft&&<Glass as="section" layer="sheet" className="home-edit-panel" aria-label="编辑首页">
      <div className="home-edit-head">
        <button className="button secondary" data-back-dismiss onClick={()=>{setDraft(undefined);setAdding(false)}}>取消</button>
        <strong>编辑首页</strong><button className="button primary" onClick={finish}>完成</button>
      </div>
      <div className="widget-presets">{Object.entries(presets).map(([id,preset])=><button className="button secondary" key={id} aria-pressed={pendingPreset===id}
        onClick={()=>{revise(preset.widgets);setPendingPreset(id);setSelected('overview');setAdding(false)}}>{preset.label}</button>)}</div>
      <div className="home-edit-tools">
        {draft.some(item=>item.id===selected)&&<>
          <button className="icon-button widget-handle" aria-label={'拖动 '+title(selected)} onPointerDown={event=>{
            if(event.button!==0)return
            remember();setDragging(selected);event.currentTarget.setPointerCapture(event.pointerId)
          }} onPointerMove={event=>drag(event,selected)} onLostPointerCapture={()=>setDragging(undefined)}><GripVertical size={17}/></button>
          <button className="icon-button" aria-label="上移组件" onClick={()=>{remember();move(selected,-1)}}><ArrowUp size={15}/></button>
          <button className="icon-button" aria-label="下移组件" onClick={()=>{remember();move(selected,1)}}><ArrowDown size={15}/></button>
          <button className="button secondary" onClick={()=>revise(draft.map(item=>item.id===selected?{...item,wide:!item.wide}:item))}>调整尺寸</button>
          {selected!=='overview'&&<button className="icon-button" aria-label="移除组件" onClick={()=>{revise(draft.filter(item=>item.id!==selected));setSelected('overview')}}><X size={17}/></button>}
        </>}
        <button className="icon-button" aria-label="撤销布局修改" disabled={!undo} onClick={()=>{if(undo){setDraft(undo.widgets);setPendingPreset(undo.preset);setSelected('overview');setUndo(undefined)}}}><RotateCcw size={17}/></button>
        {draft.length<available.length&&<button className="button secondary" onClick={()=>setAdding(!adding)}>添加组件</button>}
      </div>
      {adding&&<div className="widget-presets">{available.filter(option=>!draft.some(widget=>widget.id===option.id)).map(option=><button className="button secondary"
        key={option.id} onClick={()=>{revise([...draft,{id:option.id,wide:false}]);setSelected(option.id);setAdding(false)}}>{option.label}</button>)}</div>}
    </Glass>}
    {notice&&<p role="status" className="study-sub">{notice}</p>}
  </div>
}
