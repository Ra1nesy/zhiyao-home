import { dayKey } from '../journal.ts'
import type { Course, Study, Todo } from './model.ts'

export function localDay(value: string) { return new Date(value + 'T00:00:00') }
export function plusDays(value: Date, count: number) {
  const day = new Date(value)
  day.setDate(day.getDate() + count)
  return day
}
const ordinal = (date: Date) => Date.UTC(date.getFullYear(),date.getMonth(),date.getDate()) / 86400000
export const daysBetween = (from: Date, to: Date) => ordinal(to) - ordinal(from)
export const weekday = (date: Date) => (date.getDay()+6)%7+1
export const monday = (date: Date) => plusDays(date, 1-weekday(date))
export const teachingWeek = (start: string, date: Date) => start ? Math.floor(daysBetween(monday(localDay(start)), date)/7)+1 : 1
export const weekStart = (start: string, week: number) => start ? plusDays(monday(localDay(start)), (week-1)*7) : undefined

export function courseWeeks(course: Pick<Course,'weeks'|'startWeek'|'endWeek'|'oe'>) {
  if (course.weeks.length) return [...course.weeks].sort((a,b)=>a-b)
  return Array.from({length:Math.max(0,course.endWeek-course.startWeek+1)},(_,i)=>course.startWeek+i)
    .filter(week => course.oe === 'all' || week%2 === (course.oe === 'odd' ? 1 : 0))
}

export function weekSpec(value: string) {
  const results = new Set<number>()
  for (const part of value.trim().replace(/\s*([-~—至到])\s*/g,'$1').split(/[,，、\s]+/)) {
    const match = /^第?(\d+)(?:[-~—至到](\d+))?$/.exec(part)
    if (!match) continue
    const first = Number(match[1]), last = Number(match[2] ?? match[1])
    for (let week=Math.max(1,Math.min(first,last));week<=Math.min(40,Math.max(first,last));week++) results.add(week)
  }
  return [...results].sort((a,b)=>a-b)
}

export function dayStatus(study: Study, date: Date) {
  const key = dayKey(date)
  const work = study.workdays.find(day => day.date === key)
  if (work) return { day: work.asDay ?? weekday(date), label: work.note || '调休补课', type:'work' as const }
  const holiday = study.holidays.find(day => key >= day.start && key <= day.end)
  return holiday ? { day:0,label:holiday.name,type:'off' as const } : { day:weekday(date),label:'',type:'normal' as const }
}

export function coursesFor(study: Study, day: number, week: number) {
  return study.courses.filter(course => course.day === day && courseWeeks(course).includes(week))
    .sort((a,b)=>a.start-b.start || a.end-b.end)
}

export function conflicts(course: Course, all: Course[]) {
  const weeks = new Set(courseWeeks(course))
  return all.filter(other => other.id !== course.id && other.day === course.day && other.start <= course.end &&
    other.end >= course.start && courseWeeks(other).some(week => weeks.has(week)))
}

export const timeMinutes = (time: string) => Number(time.slice(0,2))*60+Number(time.slice(3))
export const validTime = (value: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(value)
export function classClock(study: Study, now: Date) {
  const status = dayStatus(study,now)
  const courses = coursesFor(study,status.day,teachingWeek(study.term.start,now))
  const minute = now.getHours()*60+now.getMinutes()+now.getSeconds()/60
  const current = courses.find(course => minute>=timeMinutes(study.term.periods[course.start].start) && minute<timeMinutes(study.term.periods[course.end].end))
  const next = courses.find(course => minute<timeMinutes(study.term.periods[course.start].start))
  const deadline = current ? study.term.periods[current.end].end : next ? study.term.periods[next.start].start : undefined
  return { status,courses,current,next, seconds:deadline ? Math.max(0,Math.round((timeMinutes(deadline)-minute)*60)) : undefined }
}

export function compareTodos(a: Todo,b: Todo) {
  return Number(b.top)-Number(a.top) || Number(a.done)-Number(b.done) || b.pri-a.pri ||
    (a.due || '9999-12-31').localeCompare(b.due || '9999-12-31') || b.t-a.t
}

export function statistics(study: Study) {
  return study.courses.reduce((total,course)=>{
    const weeks = courseWeeks(course).length
    const periods = study.term.periods.slice(course.start,course.end+1)
    total.sessions += periods.length*weeks
    total.credit += course.credit
    total.minutes += periods.reduce((sum,period)=>sum+timeMinutes(period.end)-timeMinutes(period.start),0)*weeks
    return total
  },{sessions:0,credit:0,minutes:0})
}
