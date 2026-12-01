import assert from 'node:assert/strict'
import { test } from 'node:test'
import { teachingWeek, weekStart, courseWeeks, conflicts, classClock, weekSpec, daysBetween, statistics } from '../src/study/calendar.ts'
import { emptyStudy } from '../src/study/model.ts'
import { timetableBlocks } from '../src/study/timetable-layout.ts'
import { autoCourseColor, courseColorPalette, displayedCourseColors } from "../src/study/course-color.ts"
import { exportStudy, importStudy } from '../src/study/import.ts'

const local = (date,time='00:00:00')=>new Date(date+'T'+time)
const course = (extra={})=>({id:'one',name:'测试课',day:1,start:0,end:0,startWeek:1,endWeek:16,oe:'all',weeks:[],credit:2,color:'#a6c4f0',location:'A101',teacher:'教师',...extra})

test('起始日按所在周周一归一，跨月跨年和夏令时按民用日差计算',()=>{
  assert.equal(teachingWeek('2025-12-31',local('2025-12-28')),0)
  assert.equal(teachingWeek('2025-12-31',local('2025-12-29')),1)
  assert.equal(teachingWeek('2025-12-31',local('2026-01-05')),2)
  assert.equal(weekStart('2025-12-31',2).getDate(),5)
  assert.equal(daysBetween(local('2026-03-07'),local('2026-03-09')),2)
})
test('单双周、指定周和重叠节次',()=>{
  const odd=course({oe:'odd',endWeek:8})
  assert.deepEqual(courseWeeks(odd),[1,3,5,7])
  assert.deepEqual(courseWeeks(course({oe:'even',endWeek:8})),[2,4,6,8])
  assert.deepEqual(weekSpec('第1-3，8、11 至 10、41'),[1,2,3,8,10,11])
  assert.deepEqual(conflicts(odd,[course({id:'two',weeks:[4,5]}),course({id:'three',oe:'even'}),course({id:'four',start:1,end:2})]).map(c=>c.id),['two'])
})
test('调休优先于假期，按目标星期与实际教学周，倒计时区间左闭右开',()=>{
  const study=emptyStudy()
  study.term.start='2025-12-29'
  study.courses=[course({weeks:[2]})]
  study.holidays=[{id:'h',name:'假期',start:'2026-01-05',end:'2026-01-11'}]
  assert.equal(classClock(study,local('2026-01-05','08:00:00')).current,undefined)
  study.workdays=[{date:'2026-01-10',asDay:1,note:'补周一'}]
  assert.equal(classClock(study,local('2026-01-10','07:59:59')).seconds,1)
  assert.equal(classClock(study,local('2026-01-10','08:00:00')).seconds,5700)
  assert.equal(classClock(study,local('2026-01-10','09:34:59')).seconds,1)
  assert.equal(classClock(study,local('2026-01-10','09:35:00')).current,undefined)
  assert.deepEqual(statistics(study),{sessions:1,credit:2,minutes:95})
})
test('兼容原 JSON、双 key、纯文本，并能够往返新格式',()=>{
  const old={courses:[course({start:0,end:0,oe:'odd'})],settings:{startDate:'2026-01-01',showNoon:true,todos:[{text:'复习',pri:2}],memos:[{title:'提纲',body:'ABC'}]}}
  const v1=importStudy(JSON.stringify(old),emptyStudy()).study
  const v2=importStudy(JSON.stringify({kb2_courses:JSON.stringify(old.courses),kb2_settings:JSON.stringify(old.settings)}),emptyStudy()).study
  assert.equal(v1.courses[0].start,0)
  assert.equal(v2.term.periods[2].hidden,false)
  assert.equal(v2.todos[0].pri,2)
  assert.deepEqual(importStudy(exportStudy(v1),emptyStudy()).study.courses,v1.courses)
  const text=importStudy('数学 周一 1-2节 1,3,8周 A101 张老师\n英语 周五 2节 双周 B101',v1).study
  assert.deepEqual(text.courses[1].weeks,[1,3,8])
  assert.equal(text.courses[2].oe,'even')
  assert.throws(()=>importStudy('{"courses":{}}',v1))
})

test('课表连跨节次只生成一个色块，重叠课程各占一列，跳过隐藏节次',()=>{
  const blocks=timetableBlocks([
    course({id:'span',start:0,end:3}),course({id:'parallel',start:2,end:2}),
    course({id:'hidden',start:1,end:1}),course({id:'later',start:4,end:4}),
  ],[0,2,3,4])
  assert.deepEqual(blocks.map(({course,first,last,lane,lanes})=>[course.id,first,last,lane,lanes]),[
    ['span',0,2,0,2],['parallel',1,1,1,2],['later',3,3,0,1],
  ])
})

test('课程自动分色沿用同名课程颜色并保留手动颜色，旧默认色按名称区分',()=>{
  const first=course({name:'内科学',color:autoCourseColor('内科学',[])})
  assert.equal(autoCourseColor(' 内科学 ',[first]),first.color)
  assert.notEqual(autoCourseColor('诊断学',[first]),first.color)
  const occupied=courseColorPalette.map((color,i)=>course({id:String(i),name:String(i),color}))
  assert.ok(!courseColorPalette.includes(autoCourseColor('病理学',occupied)))
  const old=[course({id:'a',name:'旧课 A'}),course({id:'b',name:'旧课 B'}),course({id:'c',name:'旧课 A'}),first]
  const presentation=displayedCourseColors(old)
  assert.equal(presentation.get('a'),presentation.get('c'))
  assert.notEqual(presentation.get('a'),presentation.get('b'))
  assert.equal(presentation.get(first.id),undefined)
  assert.equal(old[0].color,'#a6c4f0')
})
