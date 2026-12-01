import { validDay } from '../journal.ts'
import { validTime, weekSpec } from './calendar.ts'
import { defaultColor, emptyStudy } from './model.ts'
import type { Course, Study } from './model.ts'

type Item = Record<string, unknown>
const obj = (value: unknown): Item => value !== null && typeof value === 'object' && !Array.isArray(value) ? value as Item : {}
const str = (value: unknown) => typeof value === 'string' ? value : ''
const num = (value: unknown, fallback = 0) => {
  const n = typeof value === 'number' || (typeof value === 'string' && value.trim()) ? Number(value) : NaN
  return Number.isFinite(n) ? n : fallback
}
const int = (value: unknown, min: number, max: number, fallback: number) => {
  const n = num(value,fallback)
  return Number.isInteger(n) && n>=min && n<=max ? n : fallback
}
const id = (value: unknown) => str(value) || crypto.randomUUID()
const day = (value: unknown) => validDay(value) ? value : ''
const array = (value: unknown, label: string) => {
  if (value === undefined) return []
  if (!Array.isArray(value) || value.some(item => !item || typeof item !== 'object' || Array.isArray(item))) throw new Error(label+'格式错误')
  return value.map(obj)
}
const unique = <T extends {id:string}>(items: T[]) => {
  if (new Set(items.map(item=>item.id)).size!==items.length) throw new Error('存在重复记录编号')
  return items
}
export function siteUrl(raw: string) {
  const value = raw.trim()
  if (!value) return ''
  try {
    const url = new URL(value.includes('://') ? value : 'https://'+value)
    return ['https:','http:'].includes(url.protocol) && !url.username && !url.password ? url.href : ''
  } catch { return '' }
}

export function parseStudy(value: unknown, legacy = false): Study {
  const root = obj(value)
  if (!Array.isArray(root.courses)) throw new Error('找不到课表课程列表')
  const study = emptyStudy()
  const source = legacy ? obj(root.settings) : root
  const term = legacy ? {name:source.termName,school:source.school,start:source.startDate} : obj(source.term)
  const start = day(term.start)
  if (term.start && !start) throw new Error('学期日期无效')
  study.term = {...study.term,name:str(term.name),school:str(term.school),start}
  if (legacy) {
    study.term.periods[2].hidden = !source.showNoon
    study.term.periods[5].hidden = !source.showEve
  } else if (term.periods !== undefined) {
    const rows = array(term.periods,'节次')
    if (!rows.length || rows.length>24) throw new Error('节次须为 1 至 24 行')
    study.term.periods = rows.map(row=>{
      const start=str(row.start), end=str(row.end)
      if (!validTime(start) || !validTime(end) || start>=end) throw new Error('节次时间无效')
      return { name:str(row.name)||'课程',start,end,hidden:Boolean(row.hidden) }
    })
    if (study.term.periods.some((period,index)=>index>0 && period.start<study.term.periods[index-1].end)) throw new Error('节次时间重叠或顺序错误')
  }
  const last = study.term.periods.length-1
  study.courses = unique(array(root.courses,'课程').map(course=>{
    const name = str(course.name).trim()
    if (!name && !legacy) throw new Error('课程名称为空')
    const start = int(course.start,0,last,0), end = int(course.end,start,last,start)
    if (!legacy && (start!==course.start || end!==course.end)) throw new Error('课程节次与时间表不匹配')
    const startWeek = int(course.startWeek,1,40,1)
    const endWeek = int(course.endWeek,startWeek,40,Math.max(startWeek,16))
    const weeks = Array.isArray(course.weeks) ? [...new Set(course.weeks.map(Number).filter(n=>Number.isInteger(n)&&n>=1&&n<=40))].sort((a,b)=>a-b) : []
    const oe = course.oe==='odd'||course.oe==='even' ? course.oe : 'all'
    return {id:id(course.id), name:name||'未命名', teacher:str(course.teacher),location:str(course.location),
      day:int(course.day,1,7,1),start,end,startWeek,endWeek,weeks,oe,credit:Math.max(0,num(course.credit)),
      color:/^#[a-f\d]{6}$/i.test(str(course.color))?str(course.color):defaultColor}
  }))
  study.todos=unique(array(source.todos,'待办').map(x=>({id:id(x.id),text:str(x.text),done:Boolean(x.done),t:num(x.t),pri:int(x.pri,0,2,0),due:day(x.due),top:Boolean(x.top)})))
  study.memos=unique(array(source.memos,'备忘').map(x=>({id:id(x.id),title:str(x.title)||'无标题',body:str(x.body),t:num(x.t)})))
  study.countdowns=unique(array(source.countdowns,'倒计时').map(x=>{
    if (!validDay(x.date)) throw new Error('倒计时日期无效')
    return {id:id(x.id),name:str(x.name),date:x.date,kind:x.kind==='exam'||x.kind==='hw'?x.kind:'other'}
  }))
  study.holidays=unique(array(source.holidays,'假期').map(x=>{
    const start=day(x.start),end=day(x.end)
    if (!start || !end || start>end) throw new Error('假期范围无效')
    return {id:id(x.id),name:str(x.name),start,end}
  }))
  study.workdays=array(source.workdays,'调休').map(x=>{
    if (!validDay(x.date)) throw new Error('调休日期无效')
    return {date:x.date,asDay:int(x.asDay,1,7,0)||null,note:str(x.note)}
  })
  if (new Set(study.workdays.map(x=>x.date)).size!==study.workdays.length) throw new Error('调休日期重复')
  study.sites=unique(array(source.sites,'网站').flatMap(x=> {
    const url=siteUrl(str(x.url))
    return url ? [{id:id(x.id),name:str(x.name)||url,url}] : []
  }))
  return study
}

function parseLines(text: string, count: number) {
  const courses: Course[] = []
  let adjusted = 0
  for (const source of text.split(/\r?\n/)) {
    let line = source.trim()
    if (!line || line.startsWith('#')) continue
    const take = (expression: RegExp) => {
      const match=line.match(expression)
      if (match) line=line.replace(match[0],' ')
      return match
    }
    const weekday = take(/(?:周|星期|礼拜)([一二三四五六日天1-7])/)
    const index = weekday ? '一二三四五六日天'.indexOf(weekday[1]) : -1
    let oe: Course['oe'] = take(/单周/) ? 'odd' : take(/双周/) ? 'even' : 'all'
    const weeksText = take(/((?:第)?\d+(?:\s*[-~—至到]\s*\d+)?(?:\s*[,，、]\s*(?:第)?\d+(?:\s*[-~—至到]\s*\d+)?)*)\s*周/)
    const times = take(/第?(\d+)(?:\s*[-~—至到]\s*(\d+))?\s*大?节/)
    const [name,...fields]=line.split(/[\s|,，、]+/).filter(Boolean)
    if (!name) continue
    const bareRange = () => {
      const pos=fields.findIndex(field=>/^\d+[-~—至到]\d+$/.test(field))
      return pos<0?undefined:fields.splice(pos,1)[0]
    }
    const barePeriods = times ? undefined : bareRange()?.split(/[-~—至到]/)
    let start = Number(times?.[1] ?? barePeriods?.[0])-1
    let end = Number(times?.[2] ?? times?.[1] ?? barePeriods?.[1])-1
    if (!Number.isInteger(start)||start<0||start>=count) { adjusted++;start=0;end=0 }
    const selected=weekSpec(weeksText?.[1] ?? bareRange() ?? '')
    const startWeek=selected[0]??1,endWeek=selected.at(-1)??16
    let weeks = oe==='all' ? selected : []
    if (weeks.length && weeks.every((w,i)=>w===startWeek+i)) weeks=[]
    else if (weeks.length && weeks.every((w,i)=>w===startWeek+i*2)) { oe=startWeek%2?'odd':'even';weeks=[] }
    courses.push({id:crypto.randomUUID(),name,day:index>=0?Math.min(index+1,7):Number(weekday?.[1]??1),start,end:Math.max(start,Math.min(count-1,end)),
      startWeek,endWeek,oe,weeks,location:fields[0]??'',teacher:fields[1]??'',credit:0,color:defaultColor})
  }
  if (!courses.length) throw new Error('没有可导入的课程')
  return {courses,adjusted}
}

export function importStudy(raw: string, current: Study) {
  const data=raw.trim()
  if (!data) throw new Error('请选择文件或粘贴内容')
  if (!/^[{[]/.test(data)) {
    const {courses,adjusted}=parseLines(data,current.term.periods.length)
    return { study:{...current,courses:[...current.courses,...courses]}, note:adjusted?adjusted+' 行节次按第一节处理':'' }
  }
  const value: unknown=JSON.parse(data)
  const root=obj(value)
  const unwrap=(entry: unknown): unknown => typeof entry==='string'?JSON.parse(entry):entry
  if (root.format==='zhiyao-study' && root.version===1) return {study:parseStudy(root.study),note:''}
  if (Array.isArray(value)) return {study:{...current,courses:parseStudy({courses:value},true).courses},note:''}
  if ('kb2_courses' in root || 'kb2_settings' in root) return {
    study:parseStudy({courses:unwrap(root.kb2_courses)??[],settings:unwrap(root.kb2_settings)},true),note:'',
  }
  return {study:parseStudy(root,true),note:''}
}

export const exportStudy = (study: Study) => JSON.stringify({format:'zhiyao-study',version:1,study})
