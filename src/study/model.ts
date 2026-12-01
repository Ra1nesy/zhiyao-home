export type Period = { name: string; start: string; end: string; hidden?: boolean }
export type Course = {
  id: string; name: string; teacher: string; location: string; credit: number; color: string
  day: number; start: number; end: number; startWeek: number; endWeek: number; oe: 'all' | 'odd' | 'even'; weeks: number[]
}
export type Todo = { id: string; text: string; done: boolean; t: number; pri: number; due: string; top: boolean }
export type Memo = { id: string; title: string; body: string; t: number }
export type Milestone = { id: string; name: string; date: string; kind: 'exam' | 'hw' | 'other' }
export type Holiday = { id: string; name: string; start: string; end: string }
export type Workday = { date: string; asDay: number | null; note: string }
export type Site = { id: string; name: string; url: string }
export type Term = { name: string; school: string; start: string; periods: Period[] }
export type Study = { term: Term; courses: Course[]; todos: Todo[]; memos: Memo[]; countdowns: Milestone[]; holidays: Holiday[]; workdays: Workday[]; sites: Site[] }

export const weekdays = ['周一','周二','周三','周四','周五','周六','周日']
export const defaultColor = '#A6C4F0'
export const defaultPeriods: Period[] = [
  {name:'第一大节',start:'08:00',end:'09:35'}, {name:'第二大节',start:'10:05',end:'11:40'},
  {name:'午间课',start:'11:45',end:'12:30',hidden:true}, {name:'第三大节',start:'14:00',end:'15:35'},
  {name:'第四大节',start:'16:05',end:'17:40'}, {name:'晚间课',start:'17:45',end:'18:30',hidden:true},
  {name:'第五大节',start:'19:00',end:'20:35'}, {name:'第六大节',start:'20:45',end:'22:20'},
]
export const emptyStudy = (): Study => ({
  term:{ name:'', school:'', start:'', periods:defaultPeriods.map(period => ({...period})) },
  courses:[],todos:[],memos:[],countdowns:[],holidays:[],workdays:[],sites:[],
})
