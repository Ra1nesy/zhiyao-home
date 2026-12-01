import { useRef, useState } from 'react'
import type { CSSProperties, FormEvent } from 'react'
import { ChevronLeft, ChevronRight, Ellipsis, Info, Plus, Search } from 'lucide-react'
import { ActionBar, ConfirmDialog, DetailBody, EmptyState, FormGroup, Glass, InputField, Modal, PageHeading, SelectControl } from '../appearance-ui'
import { useLongPress } from '../long-press'
import { dayKey, validDay } from '../journal'
import { saveLocalFile } from '../platform'
import { autoCourseColor, displayedCourseColors, sameCourseName } from './course-color'
import { timetableBlocks } from './timetable-layout'
import { compareTodos, conflicts, coursesFor, courseWeeks, dayStatus, daysBetween, localDay, plusDays, statistics, teachingWeek, weekSpec, weekStart } from './calendar'
import { exportStudy, importStudy, parseStudy, siteUrl } from './import'
import { defaultColor, weekdays } from './model'
import type { Course, Period, Study, Term } from './model'

export const studyRoutes = {
  'study-todos':'待办事项', 'study-memos':'备忘录', 'study-dates':'重要日期', 'study-calendar':'节假日及调休管理',
  'study-term':'学期与教学周次', 'study-periods':'节次与上下课时间', 'study-data':'课表导入与导出', 'study-stats':'课时与学分', 'study-sites':'常用网站',
} as const
export type StudyRoute = 'study' | keyof typeof studyRoutes
const uid = () => crypto.randomUUID()
const shortDay = (date: Date) => `${date.getMonth()+1}/${date.getDate()}`
const priority = ['普通','重要','紧急']
const dateKinds = {exam:'考试',hw:'作业',other:'其他'}
export function remaining(seconds: number) {
  const pad = (value: number) => String(value).padStart(2,'0')
  return `${pad(Math.floor(seconds/3600))}:${pad(Math.floor(seconds/60)%60)}:${pad(seconds%60)}`
}

type Change = (data:Study)=>Promise<void>
function CourseForm({course,study,save,close}: {course:Course;study:Study;save:Change;close:()=>void}) {
  const [name,setName]=useState(course.name)
  const [manualColor,setManualColor]=useState<string>()
  const adding=!study.courses.some(item=>item.id===course.id)
  const color=manualColor??(adding?autoCourseColor(name,study.courses):displayedCourseColors(study.courses).get(course.id)??course.color)
  const [mode,setMode]=useState(course.weeks.length?'specific':'range')
  const [error,setError]=useState('')
  const [pending,setPending]=useState(false)
  const [review,setReview]=useState<Course>()
  const matches=review?conflicts(review,study.courses):[]
  const [editorDay,setEditorDay]=useState(course.day)
  const [editorStart,setEditorStart]=useState(course.start)
  const [editorEnd,setEditorEnd]=useState(course.end)
  const mates=study.courses.filter(other=>other.id!==course.id && other.day===editorDay &&
    other.start<=Math.max(editorStart,editorEnd) && other.end>=Math.min(editorStart,editorEnd))
  async function submit(next: Course) {
    if(pending) return
    setPending(true)
    try {
      const courses=study.courses.filter(item=>item.id!==next.id).map(item=>
        manualColor && sameCourseName(item.name,next.name) ? {...item,color:next.color} : item)
      await save({...study,courses:[...courses,next]})
      close()
    }
    catch(e) {setError(String(e))}
    finally {setPending(false)}
  }
  function collect(e:FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form=new FormData(e.currentTarget)
    const val=(key:string)=>String(form.get(key)??'').trim()
    const min=Math.min(editorStart,editorEnd),max=Math.max(editorStart,editorEnd)
    const weeks=mode==='specific'?weekSpec(val('weeks')):[]
    if (mode==='specific'&&!weeks.length) {setError('请填写至少一个有效周次');return}
    if (!val('name')) {setError('请输入课程名称');return}
    const startWeek=weeks[0]??Math.min(+val('first'),+val('last'))
    const endWeek=weeks.at(-1)??Math.max(+val('first'),+val('last'))
    const next:Course={...course,name:val('name'),teacher:val('teacher'),location:val('location'),credit:+val('credit'),
      start:min,end:max,day:editorDay,color:manualColor??(adding?color:course.color),startWeek,endWeek,weeks,oe:mode==='range'?val('parity') as Course['oe']:'all'}
    if (conflicts(next,study.courses).length) setReview(next)
    else void submit(next)
  }
  return <form onSubmit={collect} className="study-form course-editor">
    <FormGroup title="课程资料">
    <InputField label="课程名称" name="name" required maxLength={100} value={name} onChange={event=>setName(event.target.value)}/>
    <div className="study-form-pair"><InputField label="教师" name="teacher" defaultValue={course.teacher}/><InputField label="教室" name="location" defaultValue={course.location}/></div>
    <div className="study-form-pair"><InputField label="学分" name="credit" type="number" min="0" step=".1" required defaultValue={course.credit}/><InputField label="课程颜色" name="color" type="color" value={color} onChange={event=>setManualColor(event.target.value)}/></div>
    </FormGroup>
    <FormGroup title="上课时间">
    <label>星期<SelectControl value={editorDay} onChange={e=>setEditorDay(+e.target.value)}>{weekdays.map((day,i)=><option key={day} value={i+1}>{day}</option>)}</SelectControl></label>
    <div className="study-form-pair">{[['开始节次',editorStart,setEditorStart],['结束节次',editorEnd,setEditorEnd]].map(([label,value,change])=><label key={String(label)}>{String(label)}
      <SelectControl value={Number(value)} onChange={e=>(change as (value:number)=>void)(+e.target.value)}>{study.term.periods.map((period,i)=><option key={i} value={i}>{period.name} · {period.start}</option>)}</SelectControl>
    </label>)}</div>
    </FormGroup>
    <FormGroup title="教学周">
    <label>周次模式<SelectControl value={mode} onChange={e=>setMode(e.target.value)}><option value="range">连续范围或单双周</option><option value="specific">指定周次</option></SelectControl></label>
    {mode==='range'?<><div className="study-form-pair"><InputField label="起始周" type="number" name="first" min="1" max="40" required defaultValue={course.startWeek}/><InputField label="结束周" type="number" name="last" min="1" max="40" required defaultValue={course.endWeek}/></div>
      <label>单双周<SelectControl name="parity" defaultValue={course.oe}><option value="all">每周</option><option value="odd">单周</option><option value="even">双周</option></SelectControl></label></>
      :<InputField label="指定周次" name="weeks" placeholder="1–4、7、9（用 1-4 表示区间）" defaultValue={course.weeks.join('、')}/>}
    </FormGroup>
    {mates.length>0&&<p className="study-sub">同节次：{mates.map(item=>item.name).join('、')}</p>}
    {error&&<p role="alert">{error}</p>}
    {review&&<div className="study-warning" role="alert">与 {matches.map(item=>item.name).join('、')} 冲突。
      <button type="button" className="button secondary" disabled={pending} onClick={()=>setReview(undefined)}>继续编辑</button>
      <button type="button" className="button primary" disabled={pending} onClick={()=>void submit(review)}>仍然保存</button></div>}
    {!review&&<ActionBar><button className="button primary" disabled={pending}>保存课程</button></ActionBar>}
  </form>
}

function CourseButton({course, color, clash, open, edit, style}: {course:Course;color:string;clash:boolean;open:()=>void;edit:()=>void;style:CSSProperties}) {
  const hold=useLongPress<HTMLButtonElement>(edit)
  return <button type="button" className="study-course" data-clash={clash} aria-label={course.name+(clash?'，课程冲突':'')}
    style={{...style,'--course-color':color} as CSSProperties} {...hold} onClick={open}>
    <strong title={course.name}>{course.name}</strong>
    {!clash&&<small className="course-week-note">{course.weeks.length?'指定周':course.oe==='odd'?'单周':course.oe==='even'?'双周':''}</small>}{clash&&<small className="study-clash">冲突</small>}
  </button>
}

function emptyCourse(day: number, period: number): Course {
  return {id:uid(),name:'',teacher:'',location:'',credit:0,color:defaultColor,day,start:period,end:period,startWeek:1,endWeek:16,oe:'all',weeks:[]}
}

const weekKey='zhiyao-study-selected-week'

function Timetable({study, now, save}: {study:Study;now:Date;save:Change}) {
  const currentWeek=teachingWeek(study.term.start,now)
  const [selected,setSelected]=useState<number|undefined>(()=>Number(sessionStorage.getItem(weekKey))||undefined)
  const week=selected??Math.min(40,Math.max(1,currentWeek))
  const [help,setHelp]=useState(false)
  const [detail,setDetail]=useState<Course>()
  const [edit,setEdit]=useState<Course>()
  const [date,setDate]=useState<Date>()
  const [deleteCourse,setDeleteCourse]=useState<Course>()
  const [deleteError,setDeleteError]=useState('')
  const [savingDelete,setSavingDelete]=useState(false)
  const swipe=useRef<{x:number;y:number}|null>(null)
  const start=weekStart(study.term.start||dayKey(now),week)
  const colors=displayedCourseColors(study.courses)
  const rows=study.term.periods.map((period,i)=>({period,i})).filter(({period})=>!period.hidden)
  const columns=weekdays.map((label,i)=>{
    const date=start?plusDays(start,i):undefined
    const status=date?dayStatus(study,date):{day:i+1,type:'normal',label:''}
    return {label,date,status,list:coursesFor(study,status.day,week)}
  })
  const updateWeek=(value:number)=>{
    const target=Math.max(1,Math.min(40,value))
    sessionStorage.setItem(weekKey,String(target))
    setSelected(target)
  }
  return <>
    <PageHeading title="学习" action={<button className="icon-button" aria-label="课表帮助" aria-haspopup="dialog" onClick={()=>setHelp(true)}><Info size={21}/></button>}/>
    <div className="study-week timetable-week">
      <button className="icon-button" aria-label="上一教学周" disabled={week<=1} onClick={()=>updateWeek(week-1)}><ChevronLeft/></button>
      <div className="timetable-week-center">
        <label className="week-select"><span>第{week}教学周</span><select aria-label="教学周" value={week} onChange={e=>updateWeek(+e.target.value)}>
          {Array.from({length:40},(_,i)=><option key={i} value={i+1}>第 {i+1} 教学周</option>)}</select></label>
        {start&&<small>{start.toLocaleDateString('zh-CN',{month:'long',day:'numeric'})} — {plusDays(start,6).toLocaleDateString('zh-CN',{month:'long',day:'numeric'})}</small>}
        {week!==Math.max(1,Math.min(40,currentWeek))&&<button className="current-week" onClick={()=>updateWeek(currentWeek)}>当前周</button>}
      </div>
      <button className="icon-button" aria-label="下一教学周" disabled={week>=40} onClick={()=>updateWeek(week+1)}><ChevronRight/></button>
    </div>
    <Glass as="div" className="study-grid" style={{'--period-count':Math.max(1,rows.length)} as CSSProperties} onTouchStart={e=>{const point=e.touches[0];swipe.current=e.touches.length===1?{x:point.clientX,y:point.clientY}:null}}
      onTouchCancel={()=>{swipe.current=null}}
      onTouchEnd={e=>{
        const first=swipe.current,point=e.changedTouches[0];swipe.current=null
        if(first&&point&&Math.abs(point.clientX-first.x)>=42&&Math.abs(point.clientX-first.x)>Math.abs(point.clientY-first.y)*1.3) updateWeek(week+(point.clientX<first.x?1:-1))
      }}>
      <span className="study-grid-corner visually-hidden">节次</span>
      <div className="study-period-axis"><span aria-hidden="true"/>{rows.map(({period,i},row)=><div key={i} className="study-period-label" title={period.name+' '+period.start+'–'+period.end}>
        <b>{/^第\s*\d+\s*节$/.test(period.name)?<>第<span>{row+1}</span>节</>:<><span>{row+1}</span> {period.name}</>}</b><small>{period.start}–{period.end}</small>
      </div>)}</div>
      {columns.map(({label,date:day,status,list},column)=>{
        const blocks=timetableBlocks(list,rows.map(({i})=>i))
        return <div className="study-day-column" key={label}>
          <button className="study-day" aria-current={day&&dayKey(day)===dayKey(now)?'date':undefined} aria-label={label+(day?' '+shortDay(day):'')} disabled={!day} onClick={()=>setDate(day)}>
            <b>{label}</b>{day&&<small>{shortDay(day)}</small>}{status.type!=='normal'&&<small>{status.type==='off'?'休':'补'}</small>}
          </button>
          <div className="study-day-slots" data-off={status.type==='off'}>
            {rows.map(({period,i},row)=><div key={i} className="study-slot" style={{gridRow:row+1}}>
              {status.day!==0&&!list.some(course=>course.start<=i&&course.end>=i)&&
                <button className="study-slot-add" aria-label={`添加${label}${period.name}课程`} title={period.name+' · '+period.start}
                  onClick={()=>setEdit(emptyCourse(status.day||column+1,i))}>+</button>}
            </div>)}
            {blocks.map(({course, first,last,lane,lanes})=><CourseButton key={course.id} course={course} color={colors.get(course.id)??course.color}
              clash={list.some(other=>other.id!==course.id&&other.start<=course.end&&other.end>=course.start)}
              style={{gridRow:`${first+1} / ${last+2}`,width:`calc(${100/lanes}% - 2px)`,marginInlineStart:`calc(${lane*100/lanes}% + 1px)`}}
              open={()=>setDetail(course)} edit={()=>{setDetail(undefined);setEdit(course)}}/>)}
          </div>
        </div>
      })}
    </Glass>
    {help&&<Modal title="课表帮助" onClose={()=>setHelp(false)}>
      <p>点按空白节次添加课程，点按已有课程查看详情，长按可编辑。左右滑动课表切换教学周。</p>
      <p>点按周次可以跳转到指定教学周。隐藏节次会跳过显示，已有课程仍对应原节次和上下课时间。</p>
      {!study.term.start&&<a className="button secondary" href="#study-term">设置学期开始日期</a>}
    </Modal>}
    {detail&&<Modal className="study-panel" title={detail.name} onClose={()=>setDetail(undefined)}>
      <DetailBody><dl className="study-details"><dt>教师</dt><dd>{detail.teacher||'未填写'}</dd><dt>教室</dt><dd>{detail.location||'未填写'}</dd>
        <dt>学分</dt><dd>{detail.credit}</dd><dt>时间</dt><dd>{weekdays[detail.day-1]} {study.term.periods[detail.start].start}–{study.term.periods[detail.end].end}</dd>
        <dt>周次</dt><dd>{courseWeeks(detail).join('、')||'无适用周次'}</dd></dl></DetailBody>
      {!!conflicts(detail,study.courses).length&&<p className="study-warning">课程冲突：{conflicts(detail,study.courses).map(course=>course.name).join('、')}</p>}
      <ActionBar><button className="button primary" onClick={()=>{setEdit(detail);setDetail(undefined)}}>编辑课程</button>
        <button className="button secondary" onClick={()=>{setEdit(emptyCourse(detail.day,detail.start));setDetail(undefined)}}>添加同节次课程</button>
        <button className="button secondary" onClick={()=>{setDeleteCourse(detail);setDetail(undefined)}}>删除课程</button></ActionBar>
    </Modal>}
    {edit&&<Modal className="study-panel" title={study.courses.some(course=>course.id===edit.id)?'编辑课程':'添加课程'} onClose={()=>setEdit(undefined)}><CourseForm course={edit} study={study} save={save} close={()=>setEdit(undefined)}/></Modal>}
    {deleteCourse&&<ConfirmDialog title="删除课程？" label="确认删除" busy={savingDelete} onClose={()=>setDeleteCourse(undefined)} onConfirm={async()=>{
      setSavingDelete(true)
      try {await save({...study,courses:study.courses.filter(course=>course.id!==deleteCourse.id)});setDeleteCourse(undefined)}
      catch(e){setDeleteError(String(e))}
      finally{setSavingDelete(false)}
    }}><p>{deleteCourse.name}</p>{deleteError&&<p role="alert">{deleteError}</p>}</ConfirmDialog>}
    {date&&<Modal className="study-panel" title={dayKey(date)} onClose={()=>setDate(undefined)}><DayList study={study} date={date}/><a className="button secondary" href={'#study-calendar'} onClick={()=>sessionStorage.setItem('zhiyao-study-day',dayKey(date))}>管理节假日与调休</a></Modal>}
  </>
}

function DayList({study,date}: {study:Study;date:Date}) {
  const status=dayStatus(study,date)
  const classes=coursesFor(study,status.day,teachingWeek(study.term.start,date))
  return <div className="study-list">
    {status.label&&<p className="study-sub">{status.label}</p>}
    {classes.length?classes.map(course=><div className="study-row" key={course.id}><span>{course.name}</span><small>{study.term.periods[course.start].start} · {course.location}</small></div>):<p className="study-sub">当天没有课程</p>}
  </div>
}

function TermForm({study,save,periods,now}: {study:Study;save:Change;periods:boolean;now:Date}) {
  const [term,setTerm]=useState<Term>(study.term)
  const [notice,setNotice]=useState('')
  const [busy,setBusy]=useState(false)
  const change=(index:number,patch:Partial<Period>)=>setTerm({...term,periods:term.periods.map((p,i)=>i===index?{...p,...patch}:p)})
  return <form className="study-form term-editor" onSubmit={async e=>{
    e.preventDefault();setBusy(true)
    try {await save(parseStudy({...study,term}));setNotice(periods?'节次已保存':'学期已保存')}
    catch(e){setNotice(e instanceof Error?e.message:String(e))}
    finally {setBusy(false)}
  }}>
    {!periods&&<FormGroup title="学期信息"><InputField label="学期名称" value={term.name} onChange={e=>setTerm({...term,name:e.target.value})}/>
    <InputField label="学校名称" value={term.school} onChange={e=>setTerm({...term,school:e.target.value})}/>
    <InputField label="学期开始日期" type="date" value={term.start} onChange={e=>setTerm({...term,start:e.target.value})}/>
    <p className="study-sub">以开始日期所在周的周一为第 1 周。</p>
    {validDay(term.start)&&<p>今天为教学周第 {teachingWeek(term.start,now)} 周</p>}</FormGroup>}
    {periods&&<><p className="study-sub">隐藏节次仅影响周表显示。</p>
    {term.periods.map((period,index)=><FormGroup key={index} title={'第 '+(index+1)+' 行'}>
      <InputField label="名称" required value={period.name} onChange={e=>change(index,{name:e.target.value})}/>
      <div className="study-form-pair"><label>上课<input required aria-label={`第 ${index+1} 行上课`} type="time" value={period.start} onChange={e=>change(index,{start:e.target.value})}/></label>
        <label>下课<input required aria-label={`第 ${index+1} 行下课`} type="time" value={period.end} onChange={e=>change(index,{end:e.target.value})}/></label></div>
      <label className="study-check"><input type="checkbox" checked={!period.hidden} onChange={e=>change(index,{hidden:!e.target.checked})}/>显示在周表</label>
    </FormGroup>)}
    <div className="study-actions">
      <button type="button" className="button secondary" disabled={term.periods.length>=24||term.periods.at(-1)!.end>='23:59'} onClick={()=>{
        const last=term.periods.at(-1)!.end
        setTerm({...term,periods:[...term.periods,{name:`第 ${term.periods.length+1} 节`,start:last,end:'23:59'}]})
      }}>添加节次</button>
      <button type="button" className="button secondary" disabled={term.periods.length<=1||study.courses.some(course=>course.end>=term.periods.length-1)}
        onClick={()=>setTerm({...term,periods:term.periods.slice(0,-1)})}>移除末节</button>
    </div></>}
    <ActionBar><button className="button primary" disabled={busy}>{periods?'保存节次':'保存学期'}</button></ActionBar>
    {notice&&<p role="status">{notice}</p>}
  </form>
}

type ListKey='todos'|'memos'|'countdowns'|'sites'
type ListItem=Study[ListKey][number]
function StudyItemTitle({name, open, edit}: {name:string;open:()=>void;edit?:()=>void}) {
  const hold=useLongPress<HTMLButtonElement>(edit)
  return <button type="button" className="study-item-title" {...hold} onClick={open}>{name}</button>
}
function StudyList({study, type, now, save, journalQuery, creating, onCancelCreate}: {study:Study;type:ListKey;now:Date;save:Change;journalQuery?:string;creating?:boolean;onCancelCreate:()=>void}) {
  const [detail,setDetail]=useState<ListItem>()
  const [quick,setQuick]=useState(false)
  const [query,setQuery]=useState(()=>sessionStorage.getItem('zhiyao-journal-'+type)??'')
  const [editing,setFormItem]=useState<ListItem|'new'>()
  const formItem=editing??(creating?'new':undefined)
  const closeForm=()=>{setFormItem(undefined);onCancelCreate();setNotice('')}
  const [deleting,setDeleting]=useState<ListItem>()
  const [notice,setNotice]=useState('')
  const [busy,setBusy]=useState(false)
  const titles={todos:'待办',memos:'备忘',countdowns:'重要日期',sites:'网站'}
  const title=titles[type]
  const items:ListItem[]=type==='todos'?[...study.todos].sort(compareTodos):type==='memos'?[...study.memos].sort((a,b)=>b.t-a.t):
    type==='countdowns'?[...study.countdowns].sort((a,b)=>a.date.localeCompare(b.date)):study.sites
  const nameOf=(entry:ListItem)=>'text'in entry?entry.text:'title'in entry?entry.title:entry.name
  const matches=items.filter(entry=>[nameOf(entry),'body'in entry?entry.body:'','due'in entry?entry.due:''].join(' ').toLocaleLowerCase().includes((journalQuery??query).trim().toLocaleLowerCase()))
  const item=formItem&&formItem!=='new'?formItem:undefined
  async function update(items:ListItem[]) {
    setBusy(true)
    setNotice('')
    try {await save({...study,[type]:items});return true}
    catch(e){setNotice(String(e));return false}
    finally {setBusy(false)}
  }
  function write(e:FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form=new FormData(e.currentTarget)
    const text=(key:string)=>String(form.get(key)??'').trim()
    const id=item?.id??uid()
    let record:ListItem
    if(type==='todos') {
      if(!text('title')) {setNotice('请输入待办事项');return}
      record={id,text:text('title'),done:item&&'done'in item?item.done:false,t:item&&'t'in item?item.t:Date.now(),pri:+text('pri'),due:text('date'),top:form.has('top')}
    } else if(type==='memos') {
      if(!text('title')&&!text('body')) {setNotice('请输入备忘标题或正文');return}
      record={id,title:text('title')||'无标题',body:text('body'),t:Date.now()}
    } else if(type==='countdowns') {
      if(!text('title')||!validDay(text('date'))) {setNotice('请填写名称和有效日期');return}
      record={id,name:text('title'),date:text('date'),kind:text('kind') as 'exam'|'hw'|'other'}
    } else {
      const url=siteUrl(text('url'))
      if(!url) {setNotice('请输入有效的 HTTP 或 HTTPS 网址');return}
      record={id,name:text('title')||url,url}
    }
    void update([...items.filter(entry=>entry.id!==id),record]).then(ok=>{if(ok)closeForm()})
  }
  const show=(entry:ListItem|'new')=>{setNotice('');setDetail(undefined);setFormItem(entry)}
  function view(entry:ListItem, menu=false) {setQuick(menu);setDetail(entry)}
  const today=dayKey(now)
  const dueToday=study.todos.filter(todo=>todo.due===today)
  const complete=dueToday.filter(todo=>todo.done).length
  const todoGroups=[
    {name:'今日待办',entries:matches.filter(entry=>'done'in entry&&!entry.done&&entry.due===today)},
    {name:'其他待办',entries:matches.filter(entry=>'done'in entry&&!entry.done&&entry.due!==today)},
    {name:'已完成',entries:matches.filter(entry=>'done'in entry&&entry.done)},
  ]
  const empty=<EmptyState title={(journalQuery??query).trim()?'没有找到匹配的'+title:'还没有'+title}>
    {journalQuery!==undefined&&<p>{(journalQuery??query).trim()?'试试其他关键词。':type==='todos'?'点「＋」添加一件待办。':'点「＋」保存一条备忘。'}</p>}</EmptyState>
  return <>
    {journalQuery===undefined&&<div className="toolbar journal-tools">
      <label className="search"><Search size={18}/><input aria-label={'搜索'+title} placeholder={'搜索'+title} value={query} onChange={event=>{
        const value=event.target.value;setQuery(value);sessionStorage.setItem('zhiyao-journal-'+type,value)
      }}/></label>
      <button className="button primary" onClick={()=>show('new')}><Plus size={17}/> 添加{title}</button>
    </div>}
    {type==='todos'?<div className="journal-study-list todo-list">
      <Glass as="div" className="todo-progress">
        <div><strong>今日进度</strong><small>已完成 {complete} / {dueToday.length} 项</small></div>
        <span className="todo-ring" aria-hidden="true" style={{'--todo-progress':(dueToday.length?complete/dueToday.length*100:0)+'%'} as CSSProperties}/>
      </Glass>
      {!matches.length&&empty}
      {todoGroups.filter(group=>group.entries.length).map(group=><section key={group.name} className="todo-group">
        <h2>{group.name}</h2>
        <Glass as="div" layer="group" className="todo-group-items">
          {group.entries.map(entry=>'done'in entry&&<article className="todo-row" key={entry.id} data-done={entry.done}>
            <label className="todo-check"><input aria-label={(entry.done ? '恢复 ' : '完成 ') + entry.text} type="checkbox" checked={entry.done} disabled={busy}
              onChange={()=>void update(items.map(other=>other.id===entry.id?{...entry,done:!entry.done}:other))}/></label>
            <div><StudyItemTitle name={entry.text} open={()=>view(entry)} edit={()=>view(entry,true)}/>
              {(entry.top||entry.pri>0||entry.due)&&<small>{[entry.top?'置顶':'', entry.pri>0?priority[entry.pri]:'',entry.due].filter(Boolean).join(' · ')}</small>}
            </div>
          </article>)}
        </Glass>
      </section>)}
    </div>:<div className={type==='memos'?'journal-study-list memo-grid':'study-list'}>
      {matches.length?matches.map(entry=><Glass as="article" key={entry.id} className={type==='memos'?'memo-note':'study-surface study-item'}>
        <div>
          <h3><StudyItemTitle name={nameOf(entry)} open={()=>view(entry)} edit={()=>view(entry,true)}/></h3>
          {'body'in entry&&<><p className="entry-text">{entry.body}</p><small>{new Date(entry.t).toLocaleString('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false})}</small></>}
          {'kind'in entry&&<small>{dateKinds[entry.kind]} · {entry.date} · {daysBetween(now,localDay(entry.date))} 天</small>}
          {'url'in entry&&<a href={entry.url} target="_blank" rel="noopener noreferrer" className="study-start-link">{entry.url}</a>}
        </div>
        {journalQuery===undefined&&<button className="icon-button" aria-label={nameOf(entry)+'的更多操作'} onClick={()=>view(entry,true)}><Ellipsis size={18}/></button>}
      </Glass>):empty}
    </div>}
    {detail&&<Modal className="study-panel" title={quick?nameOf(detail)+' · 快捷操作':nameOf(detail)} onClose={()=>setDetail(undefined)}>
      {!quick&&'body'in detail&&<DetailBody meta={new Date(detail.t).toLocaleString('zh-CN')}><p className="entry-text">{detail.body}</p></DetailBody>}
      {!quick&&'due'in detail&&<p>{[priority[detail.pri],detail.due].filter(Boolean).join(' · ')}</p>}
      {!quick&&'date'in detail&&<p>{detail.date}</p>}
      {!quick&&'url'in detail&&<a href={detail.url} target="_blank" rel="noopener noreferrer">{detail.url}</a>}
      <ActionBar>{quick&&<button className="button secondary" onClick={()=>setQuick(false)}>查看</button>}
        <button className="button secondary" onClick={()=>show(detail)}>编辑</button>
        <button className="button secondary" onClick={()=>{setNotice('');setDeleting(detail);setDetail(undefined)}}>删除</button></ActionBar>
    </Modal>}
    {notice&&!formItem&&!deleting&&<p role="alert">{notice}</p>}
    {formItem&&<Modal className="study-panel" title={(item?'编辑':'添加')+title} onClose={()=>{if(!busy)closeForm()}}>
      <form className="study-form record-editor" onSubmit={write}>
        <FormGroup title={type==='todos'?'任务内容':'记录内容'}>
        <label>{type==='todos'?'事项':'标题'}<input name="title" required={type==='todos'||type==='countdowns'} defaultValue={item?('text'in item?item.text:'title'in item?item.title:item.name):''}/></label>
        {type==='todos'&&<>
          <label>优先级<SelectControl name="pri" defaultValue={item&&'pri'in item?item.pri:0}>{priority.map((label,i)=><option key={label} value={i}>{label}</option>)}</SelectControl></label>
          <label>截止日期<input name="date" type="date" defaultValue={item&&'due'in item?item.due:''}/></label>
          <label className="study-check"><input type="checkbox" name="top" defaultChecked={item&&'top'in item?item.top:false}/>置顶待办</label>
        </>}
        {type==='memos'&&<label>正文<textarea name="body" rows={5} defaultValue={item&&'body'in item?item.body:''}/></label>}
        {type==='countdowns'&&<><label>日期<input name="date" type="date" required defaultValue={item&&'date'in item?item.date:dayKey(now)}/></label>
          <label>类型<select name="kind" defaultValue={item&&'kind'in item?item.kind:'exam'}>{Object.entries(dateKinds).map(([value,label])=><option value={value} key={value}>{label}</option>)}</select></label></>}
        {type==='sites'&&<label>网址<input name="url" inputMode="url" required defaultValue={item&&'url'in item?item.url:''}/></label>}
        {notice&&<p role="alert">{notice}</p>}
        </FormGroup>
        <ActionBar><button className="button primary" disabled={busy}>保存</button></ActionBar>
      </form>
    </Modal>}
    {deleting&&<ConfirmDialog title={`删除${title}？`} label="确认删除" busy={busy} onClose={()=>setDeleting(undefined)}
      onConfirm={()=>void update(items.filter(entry=>entry.id!==deleting.id)).then(ok=>{if(ok)setDeleting(undefined)})}>
      <p>{nameOf(deleting)}</p>{notice&&<p role="alert">{notice}</p>}
    </ConfirmDialog>}
  </>
}

function Calendar({study,now,save}: {study:Study;now:Date;save:Change}) {
  const [active,setActive]=useState(()=>{
    try {const stored=sessionStorage.getItem('zhiyao-study-day');sessionStorage.removeItem('zhiyao-study-day');return stored&&validDay(stored)?stored:dayKey(now)}
    catch{return dayKey(now)}
  })
  const [month,setMonth]=useState(()=>{const d=localDay(active);return new Date(d.getFullYear(),d.getMonth(),1)})
  const [notice,setNotice]=useState('')
  const [busy,setBusy]=useState(false)
  const [holiday,setHoliday]=useState<Study['holidays'][number]|'new'>()
  const [type,setType]=useState<'off'|'work'>('off')
  const start=plusDays(month,-((month.getDay()+6)%7))
  const count=(month.getDay()+6)%7+new Date(month.getFullYear(),month.getMonth()+1,0).getDate()
  const calendar=Array.from({length:count>35?42:35},(_,i)=>plusDays(start,i))
  const work=study.workdays.find(entry=>entry.date===active)
  const event=holiday&&holiday!=='new'?holiday:undefined
  async function apply(next:Study, success:string) {
    setNotice('');setBusy(true)
    try{await save(next);setNotice(success);return true}
    catch(e){setNotice(String(e));return false}
    finally{setBusy(false)}
  }
  return <>
    <div className="study-surface study-month">
      <div className="study-week"><button className="icon-button" aria-label="上一月" onClick={()=>setMonth(new Date(month.getFullYear(),month.getMonth()-1,1))}><ChevronLeft/></button>
        <strong>{month.getFullYear()} 年 {month.getMonth()+1} 月</strong><button className="icon-button" aria-label="下一月" onClick={()=>setMonth(new Date(month.getFullYear(),month.getMonth()+1,1))}><ChevronRight/></button>
        <button className="button secondary" onClick={()=>{setActive(dayKey(now));setMonth(new Date(now.getFullYear(),now.getMonth(),1))}}>今天</button></div>
      <div className="study-calendar">{weekdays.map(name=><small key={name}>{name}</small>)}{calendar.map(date=>{
        const key=dayKey(date),status=dayStatus(study,date)
        return <button className="calendar-day" key={key} aria-pressed={active===key} aria-label={key+(status.label?' '+status.label:'')}
          data-outside={date.getMonth()!==month.getMonth()} onClick={()=>setActive(key)}>
          {date.getDate()}{status.type!=='normal'&&<small>{status.type==='off'?'休':'补'}</small>}
        </button>
      })}</div>
    </div>
    <section className="study-surface study-date-info"><h2>{active}</h2><DayList study={study} date={localDay(active)}/>
      <form className="study-form" key={active} onSubmit={e=>{
        e.preventDefault()
        const form=new FormData(e.currentTarget)
        const asDay=Number(form.get('asDay'))||null
        void apply({...study,workdays:[...study.workdays.filter(item=>item.date!==active),{date:active,asDay,note:String(form.get('note')||'调休补课')}]},'调休已保存')
      }}>
        <div className="study-form-pair"><label>补哪一天<select name="asDay" defaultValue={work?.asDay??0}><option value={0}>当天照常</option>{weekdays.map((day,i)=><option value={i+1} key={day}>{day}</option>)}</select></label>
          <label>调休备注<input name="note" defaultValue={work?.note??''}/></label></div>
        <div className="study-actions"><button className="button secondary" disabled={busy}>保存调休</button>
          {work&&<button type="button" className="button secondary" disabled={busy} onClick={()=>void apply({...study,workdays:study.workdays.filter(entry=>entry.date!==active)},'调休已移除')}>移除调休</button>}</div>
      </form>
    </section>
    <div className="study-week"><button className="button secondary" onClick={()=>setType('off')} aria-pressed={type==='off'}>假期记录</button>
      <button className="button secondary" onClick={()=>setType('work')} aria-pressed={type==='work'}>调休记录</button>
      <button className="button primary" onClick={()=>{setNotice('');setHoliday('new')}}>添加假期</button></div>
    <div className="study-list">{type==='off'?study.holidays.map(entry=><div className="study-row study-surface" key={entry.id}>
      <div><b>{entry.name}</b><small>{entry.start} 至 {entry.end}</small></div><button className="button secondary" onClick={()=>{setNotice('');setHoliday(entry)}}>编辑</button></div>)
      :study.workdays.map(entry=><div className="study-row study-surface" key={entry.date}><div><b>{entry.date}</b><small>{entry.note} · {entry.asDay?weekdays[entry.asDay-1]:'照常'}</small></div>
        <button className="button secondary" onClick={()=>{setActive(entry.date);const d=localDay(entry.date);setMonth(new Date(d.getFullYear(),d.getMonth(),1))}}>定位</button></div>)}</div>
    {notice&&!holiday&&<p role="status">{notice}</p>}
    {holiday&&<Modal className="study-panel" title={event?'编辑假期':'添加假期'} onClose={()=>{if(!busy)setHoliday(undefined)}}>
      <form className="study-form" onSubmit={async e=>{
        e.preventDefault()
        const data=new FormData(e.currentTarget)
        const name=String(data.get('name')).trim(),start=String(data.get('start')),end=String(data.get('end')||start)
        if(!name||!validDay(start)||!validDay(end)) {setNotice('请输入名称和有效日期');return}
        const value={id:event?.id??uid(),name,start:start<=end?start:end,end:start<=end?end:start}
        if(await apply({...study,holidays:[...study.holidays.filter(item=>item.id!==value.id),value]},'假期已保存')) setHoliday(undefined)
      }}>
        <label>假期名称<input name="name" required defaultValue={event?.name}/></label>
        <label>开始<input type="date" name="start" required defaultValue={event?.start??active}/></label>
        <label>结束<input type="date" name="end" defaultValue={event?.end??active}/></label>
        {notice&&<p role="status">{notice}</p>}
        <div className="study-actions"><button className="button primary" disabled={busy}>保存假期</button>
          {event&&<button type="button" className="button secondary" disabled={busy} onClick={async()=>{
            if(await apply({...study,holidays:study.holidays.filter(item=>item.id!==event.id)},'假期已移除'))setHoliday(undefined)
          }}>删除假期</button>}</div>
      </form>
    </Modal>}
  </>
}

function DataTools({study,save}: {study:Study;save:Change}) {
  const [raw,setRaw]=useState('')
  const [notice,setNotice]=useState('')
  const [candidate,setCandidate]=useState<ReturnType<typeof importStudy>>()
  const [clear,setClear]=useState(false)
  const [busy,setBusy]=useState(false)
  const picker=useRef<HTMLInputElement>(null)
  async function commit(next:Study) {
    setBusy(true)
    try{await save(next);setCandidate(undefined);setClear(false);setRaw('');setNotice('学习数据已保存')}
    catch(e){setNotice(String(e))}
    finally{setBusy(false)}
  }
  return <div className="study-surface study-form">
    <p className="study-sub">读取旧课表导出的 JSON、课程数组或课程文本。JSON 替换学习数据，文本追加课程。</p>
    <div className="study-actions">
      <button className="button secondary" onClick={()=>picker.current?.click()}>选择课表文件</button>
      <button className="button secondary" onClick={async()=>{
        try{if(await saveLocalFile('知遥-课表.json','application/json',exportStudy(study)))setNotice('已导出课表')}
        catch(e){setNotice(String(e))}
      }}>导出课表 JSON</button>
      <input hidden ref={picker} type="file" accept=".json,.txt,application/json,text/plain" onChange={async e=>{
        const input=e.currentTarget,file=input.files?.[0];input.value=''
        if(file)try{setRaw(await file.text());setNotice('已读取文件，请核对后导入')}catch(e){setNotice(String(e))}
      }}/>
    </div>
    <label>课表内容<textarea rows={7} value={raw} onChange={e=>setRaw(e.target.value)} placeholder="粘贴旧应用导出的 JSON 或课程文本"/></label>
    <div className="study-actions">
      <button className="button primary" onClick={()=>{try{setNotice('');setCandidate(importStudy(raw,study))}catch(e){setNotice(String(e))}}}>预览导入</button>
      <button className="button secondary" disabled={!study.courses.length} onClick={()=>{setNotice('');setClear(true)}}>清空课程</button>
    </div>
    {notice&&!candidate&&!clear&&<p role="status">{notice}</p>}
    {candidate&&<Modal className="study-panel" title="确认导入课表" onClose={()=>{if(!busy)setCandidate(undefined)}}>
      <p>导入后有 {candidate.study.courses.length} 门课程、{candidate.study.todos.length} 条待办、{candidate.study.memos.length} 条备忘。{candidate.note}</p>
      {notice&&<p role="alert">{notice}</p>}
      <button className="button primary" disabled={busy} onClick={()=>void commit(candidate.study)}>确认导入</button>
    </Modal>}
    {clear&&<Modal className="study-panel" title="清空全部课程？" onClose={()=>{if(!busy)setClear(false)}}>
      {notice&&<p role="alert">{notice}</p>}
      <button className="button danger" disabled={busy} onClick={()=>void commit({...study,courses:[]})}>确认清空</button>
    </Modal>}
  </div>
}

export function StudyCenter({route,study,now,save,journalQuery,creating,onCancelCreate}: {route:StudyRoute;study:Study;now:Date;save:Change;journalQuery?:string;creating?:boolean;onCancelCreate:()=>void}) {
  if(route==='study')return <Timetable study={study} now={now} save={save}/>
  const key=({'study-todos':'todos','study-memos':'memos','study-dates':'countdowns','study-sites':'sites'} as const)[route as 'study-todos'|'study-memos'|'study-dates'|'study-sites']
  const totals=route==='study-stats'?statistics(study):undefined
  return <>
    {journalQuery===undefined&&<PageHeading title={studyRoutes[route]} back="#me"/>}
    {key&&<StudyList key={key} study={study} type={key} now={now} save={save} journalQuery={journalQuery} creating={creating} onCancelCreate={onCancelCreate}/>}
    {(route==='study-term'||route==='study-periods')&&<TermForm study={study} save={save} periods={route==='study-periods'} now={now}/>}
    {route==='study-calendar'&&<Calendar study={study} now={now} save={save}/>}
    {route==='study-data'&&<DataTools study={study} save={save}/>}
    {totals&&<div className="study-surface study-list">
      <p>{study.courses.length} 门课 · {totals.sessions} 节 · {(totals.minutes/45).toFixed(1)} 学时 · {Number(totals.credit.toFixed(2))} 学分</p>
      {study.courses.map(course=><div className="study-row" key={course.id}><b>{course.name}</b><small>{courseWeeks(course).length} 周 · {course.credit} 学分</small></div>)}
    </div>}
  </>
}
