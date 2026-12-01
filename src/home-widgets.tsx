import { useEffect, useRef, useState } from 'react'
import type { PointerEvent, ReactNode } from 'react'
import { ArrowDown, ArrowUp, BookHeart, CalendarClock, Camera, Clock3, Download, GraduationCap, GripVertical, Image, ListTodo, PenLine, Plus, Shirt, UserRound, X } from 'lucide-react'
import { Glass } from './appearance-ui'
import type { Entry } from './data'
import { dayKey } from './journal'
import { classClock, compareTodos, daysBetween, localDay } from './study/calendar'
import { remaining } from './study/center'
import type { Study } from './study/model'
import { useImage } from './wallpaper'

const shortcuts = [
  { id:'study', title:'学习中心', icon:GraduationCap }, { id:'photo', title:'写真相册', icon:Camera },
  { id:'memory', title:'记忆手账', icon:BookHeart }, { id:'role', title:'角色档案', icon:UserRound },
  { id:'face', title:'脸部参考', icon:Image }, { id:'wardrobe', title:'穿搭衣柜', icon:Shirt },
  { id:'backup', title:'数据备份', icon:Download },
] as const
const names = {
  greeting:'日期与问候', mascot:'小龙伙伴', classes:'当前与下一节', today:'今日课程', clock:'上下课倒计时',
  todos:'今日待办', dates:'考试与重要日期', photo:'每日写真', journal:'写一笔', quick:'功能快捷入口',
} as const
type WidgetId = keyof typeof names | `link-${typeof shortcuts[number]['id']}`
type Widget = { id:WidgetId; wide:boolean }
const available: {id:WidgetId;label:string}[] = [
  ...Object.entries(names).map(([id,label])=>({id:id as WidgetId,label})),
  ...shortcuts.map(item=>({id:`link-${item.id}` as WidgetId,label:item.title})),
]
const layout = (ids:WidgetId[]): Widget[] => ids.map(id=>({id,wide:['greeting','today','quick','classes'].includes(id)}))
const presets = {
  study: {label:'学习布局', widgets:layout(['greeting','classes','clock','mascot','today','todos','dates','journal','quick'])},
  life: {label:'日常布局',widgets:layout(['greeting','mascot','photo','journal','todos','dates','quick'])},
  scenic: {label:'壁纸优先布局',widgets:layout(['greeting','journal','link-study','link-photo'])},
} as const

function read(): Widget[] {
  try {
    const raw=localStorage.getItem('zhiyao-home-widgets')
    if(raw) {
      const widgets:unknown=JSON.parse(raw)
      if(Array.isArray(widgets)) {
        const seen=new Set<string>()
        return widgets.filter((item):item is Widget=>{
          if(!item||typeof item.wide!=='boolean'||!available.some(option=>option.id===item.id)||seen.has(item.id))return false
          seen.add(item.id);return true
        })
      }
    }
    const old=localStorage.getItem('zhiyao-home-layout')
    if(old==='scenic')return presets.scenic.widgets
    if(old==='compact')return presets.life.widgets
  }catch{/* Defaults remain available. */}
  return presets.study.widgets
}

function DailyPhoto({entry,open}: {entry?:Entry;open:(entry:Entry)=>void}) {
  const url=useImage(entry?.image)
  return entry&&url?<button className="home-daily-photo" onClick={()=>open(entry)} aria-label={'欣赏 '+entry.title}>
    <img alt={entry.title} src={url}/><span>{entry.title}</span>
  </button>:<a className="widget-link" href="#photo">相册里还没有写真</a>
}

export function HomeWidgets({study, entries, nickname, mascot, showGreeting, readOnly, onJournal, onPhoto}: {
  study:Study;entries:Entry[];nickname:string;mascot?:ReactNode;showGreeting:boolean;readOnly:boolean
  onJournal:()=>void;onPhoto:(entry:Entry)=>void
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
  const [now,setNow]=useState(()=>new Date())
  const hold=useRef<number|undefined>(undefined)
  const press=useRef({x:0,y:0})
  const suppress=useRef(false)
  useEffect(()=>{
    const timer=setInterval(()=>setNow(new Date()),1000)
    return ()=>clearInterval(timer)
  },[])
  useEffect(()=>()=>clearTimeout(hold.current),[])
  useEffect(()=>{
    if(!readOnly)return
    setDraft(undefined);setAdding(false);setDragging(undefined)
  },[readOnly])
  const day=dayKey(now)
  const clock=classClock(study,now)
  const todayTodos=study.todos.filter(todo=>!todo.done&&todo.due===day).sort(compareTodos)
  const dates=study.countdowns.filter(date=>date.date>=day).sort((a,b)=>a.date.localeCompare(b.date)).slice(0,3)
  const photos=entries.filter(entry=>entry.kind==='photo'&&entry.image).sort((a,b)=>a.id.localeCompare(b.id))
  const daily=photos[Math.floor(Date.UTC(now.getFullYear(),now.getMonth(),now.getDate())/86400000)%photos.length]
  const hour=now.getHours()
  const greeting=hour<5||hour>=20?'夜深了':hour<11?'早上好':hour<16?'午安':'傍晚好'
  const title=(id:WidgetId)=>available.find(option=>option.id===id)?.label??id
  function startEdit() {if(!readOnly){setDraft(saved);setPendingPreset(preset);setNotice('')}}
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
    if(id==='greeting')return <div className="widget-greeting"><p>{now.toLocaleDateString('zh-CN',{month:'long',day:'numeric'})} · {now.toLocaleDateString('zh-CN',{weekday:'long'})}</p><h1>{greeting}，{nickname}。</h1></div>
    if(id==='mascot')return mascot??<p className="study-sub">小龙已隐藏</p>
    if(id==='classes')return <a className="widget-link" href="#study"><span className="widget-label"><GraduationCap/> 当前与下一节</span>
      <strong>{clock.current?.name??'当前没有上课'}</strong><small>{clock.next?'下一节 · '+clock.next.name+' '+study.term.periods[clock.next.start].start:'暂无下一节'}</small></a>
    if(id==='clock')return <a className="widget-link" href="#study"><span className="widget-label"><Clock3/> {clock.current?'距下课':'距上课'}</span>
      <strong className="widget-clock">{clock.seconds===undefined?'—':remaining(clock.seconds)}</strong></a>
    if(id==='today')return <a className="widget-link" href="#study"><strong>今日课程</strong>
      {clock.courses.length?clock.courses.slice(0,4).map(course=><small key={course.id}>{study.term.periods[course.start].start} · {course.name}{course.location?' · '+course.location:''}</small>)
        :<small>{clock.status.label||'今天没有课程'}</small>}</a>
    if(id==='todos')return <a className="widget-link" href="#study-todos"><span className="widget-label"><ListTodo/> 今日待办</span>
      {todayTodos.length?todayTodos.slice(0,3).map(todo=><small key={todo.id}>{todo.text}</small>):<small>没有今天到期的待办</small>}</a>
    if(id==='dates')return <a className="widget-link" href="#study-dates"><span className="widget-label"><CalendarClock/> 重要日期</span>
      {dates.length?dates.map(date=><small key={date.id}>{date.name} · {date.date===day?'今天':daysBetween(now,localDay(date.date))+' 天'}</small>):<small>暂无即将到来的日期</small>}</a>
    if(id==='photo')return <DailyPhoto entry={daily} open={onPhoto}/>
    if(id==='journal')return <button className="widget-link widget-button" onClick={onJournal}><PenLine size={19}/> 写一笔</button>
    if(id==='quick')return <div className="widget-shortcuts" aria-label="功能快捷入口">{shortcuts.map(({id,title,icon:Icon})=><a href={'#'+id} data-room={id} key={id}><Icon size={17}/>{title}</a>)}</div>
    const shortcut=shortcuts.find(item=>'link-'+item.id===id)
    if(!shortcut)return null
    const Icon=shortcut.icon
    return <a className="widget-link" href={'#'+shortcut.id} data-room={shortcut.id}><Icon size={19}/>{shortcut.title}</a>
  }
  const displayed=draft??saved.filter(widget=>(widget.id!=='greeting'||showGreeting)&&(widget.id!=='mascot'||mascot))
  return <div className="home-widgets" data-preset={draft?pendingPreset:preset}>
    {draft&&<div className="widget-edit-bar">
      <strong>编辑首页</strong>
      <button className="button secondary" onClick={()=>{setDraft(undefined);setAdding(false)}}>取消</button>
      <button className="button primary" onClick={finish}>完成</button>
    </div>}
    {draft&&<div className="widget-presets">{Object.entries(presets).map(([id,preset])=><button className="button secondary" key={id}
      onClick={()=>{setDraft(preset.widgets);setPendingPreset(id);setAdding(false)}}>{preset.label}</button>)}</div>}
    <div className="widget-grid" data-editing={Boolean(draft)} onPointerDown={event=>{
      if(readOnly||draft||event.button!==0)return
      suppress.current=false
      press.current={x:event.clientX,y:event.clientY}
      hold.current=window.setTimeout(()=>{suppress.current=true;startEdit()},520)
    }} onPointerMove={event=>{if(Math.hypot(event.clientX-press.current.x,event.clientY-press.current.y)>9)clearTimeout(hold.current)}}
    onPointerUp={()=>{clearTimeout(hold.current);setTimeout(()=>{suppress.current=false},0)}} onPointerCancel={()=>clearTimeout(hold.current)} onPointerLeave={()=>clearTimeout(hold.current)}
    onContextMenu={event=>{if(!readOnly)event.preventDefault()}}
    onClickCapture={event=>{if(suppress.current){event.preventDefault();event.stopPropagation();suppress.current=false}}}>
      {displayed.map((widget,index)=><Glass as="section" className={'home-widget widget-'+widget.id} data-wide={widget.wide}
        data-widget-id={widget.id} data-dragging={dragging===widget.id} key={widget.id}>
        {draft&&<div className="widget-controls">
          <span>{title(widget.id)}</span>
          <button className="icon-button widget-handle" aria-label={'拖动 '+title(widget.id)} onPointerDown={event=>{
            if(event.button!==0)return
            setDragging(widget.id);event.currentTarget.setPointerCapture(event.pointerId)
          }} onPointerMove={event=>drag(event,widget.id)} onLostPointerCapture={()=>setDragging(undefined)}><GripVertical size={17}/></button>
          <button className="icon-button" aria-label={'上移 '+title(widget.id)} disabled={!index} onClick={()=>move(widget.id,-1)}><ArrowUp size={15}/></button>
          <button className="icon-button" aria-label={'下移 '+title(widget.id)} disabled={index===displayed.length-1} onClick={()=>move(widget.id,1)}><ArrowDown size={15}/></button>
          <button className="button secondary" aria-label={'调整尺寸 '+title(widget.id)} onClick={()=>setDraft(draft.map(item=>item.id===widget.id?{...item,wide:!item.wide}:item))}>{widget.wide?'双列':'单列'}</button>
          <button className="icon-button" aria-label={'移除 '+title(widget.id)} onClick={()=>setDraft(draft.filter(item=>item.id!==widget.id))}><X size={16}/></button>
        </div>}
        <div className="widget-body" inert={Boolean(draft)}>{render(widget.id)}</div>
      </Glass>)}
    </div>
    {!readOnly&&(draft?<div className="widget-add"><button className="button secondary" onClick={()=>{suppress.current=false;setAdding(!adding)}}><Plus size={17}/> 添加组件</button>
      {adding&&<div className="widget-presets">{available.filter(option=>!draft.some(widget=>widget.id===option.id)).map(option=><button className="button secondary"
        key={option.id} onClick={()=>{setDraft([...draft,{id:option.id,wide:false}]);setAdding(false)}}>{option.label}</button>)}</div>}</div>
      :<button className="button secondary home-customize" onClick={startEdit}>自定义首页</button>)}
    {notice&&<p role="status" className="study-sub">{notice}</p>}
  </div>
}
