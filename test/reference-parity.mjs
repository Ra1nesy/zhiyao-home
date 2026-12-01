import fs from 'node:fs'
import vm from 'node:vm'
import assert from 'node:assert/strict'
import { teachingWeek, courseWeeks, weekSpec, dayStatus, conflicts, classClock } from '../src/study/calendar.ts'
import { emptyStudy } from '../src/study/model.ts'
const html=fs.readFileSync(process.argv[2],'utf8')
const fromTo=(a,b)=>{const start=html.indexOf(a);const stop=html.indexOf(b,start+a.length);assert.ok(start>=0&&stop>start);return html.slice(start,stop)}
const source=[
  fromTo('var PERIODS=[','var PALETTE='),
  fromTo('function pad(n)','function esc(s)'),
  fromTo('function curWeek()','function visibleRows()'),
  fromTo('function conflictOf(obj)','function weekCount(c)'),
  fromTo('function parseWeekSpec(s)','function weeksText(list)'),
  fromTo('function toMinute(t)','/* 外壳的「全屏'),
].join('\n')
const program=vm.createContext({courses:[],settings:{},Date})
vm.runInContext(source,program)
const study=emptyStudy()
study.term.start='2025-12-31'
const base={id:'a',name:'课程 A',day:1,start:0,end:1,startWeek:1,endWeek:16,oe:'odd',weeks:[],credit:0,location:'A',teacher:'',color:'#ffffff'}
study.courses=[base,{...base,id:'b',name:'课程 B',oe:'all',weeks:[3,5,6],start:1,end:1},{...base,id:'c',name:'课程 C',oe:'even'}]
study.holidays=[{id:'holiday',name:'假期',start:'2026-01-12',end:'2026-01-16'}]
study.workdays=[{date:'2026-01-16',asDay:1,note:'补周一'}]
program.settings={startDate:study.term.start,holidays:study.holidays,workdays:study.workdays}
program.courses=study.courses
const normalize=value=>JSON.parse(JSON.stringify(value))
let checks=0
for(const value of ['2025-12-28','2025-12-29','2026-01-01','2026-01-04','2026-01-05','2026-01-12','2026-01-16','2026-03-09']) {
  program.Date=class extends Date { constructor(...args) {super(...(args.length?args:[value+'T12:00:00']))} }
  assert.equal(teachingWeek(study.term.start,new Date(value+'T12:00:00')),vm.runInContext('curWeek()',program))
  const status=dayStatus(study,new Date(value+'T12:00:00'))
  assert.equal(status.day,vm.runInContext(`effDayOf('${value}')`,program)??0)
  checks+=2
}
for(const [index,course] of study.courses.entries()){
  assert.deepEqual(courseWeeks(course),normalize(vm.runInContext(`weekList(courses[${index}])`,program)))
  assert.deepEqual(conflicts(course,study.courses).map(x=>x.id),normalize(vm.runInContext(`conflictOf(courses[${index}]).map(x=>x.id)`,program)))
  checks+=2
}
for(const text of ['1-5，8、10','2、4、6','第9-7, 39-41']){
  assert.deepEqual(weekSpec(text),normalize(vm.runInContext(`parseWeekSpec(${JSON.stringify(text)})`,program)))
  checks++
}
for(const [time,expected] of [['07:59:00',60],['08:00:00',13200],['11:39:00',60],['11:40:00',undefined]]){
  program.Date=class extends Date { constructor(...args){super(...(args.length?args:['2025-12-29T'+time]))} }
  const old=vm.runInContext('classCountdown()',program)
  const migrated=classClock(study,new Date('2025-12-29T'+time))
  assert.equal(Boolean(migrated.current),old.now)
  assert.equal(migrated.seconds,expected)
  checks+=2
}
console.log(checks+' comparisons passed against selected pure functions from the supplied HTML.')
