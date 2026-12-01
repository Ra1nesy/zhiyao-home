import assert from 'node:assert/strict'
import { test } from 'node:test'
import 'fake-indexeddb/auto'
import { exportBackup, getStudy, getWallpaper, list, readFullBackup, restoreBackup, saveStudy } from '../src/data.ts'
import { emptyStudy } from '../src/study/model.ts'
import { defaultWallpaper } from '../src/wallpaper-model.ts'

test('从 V1.5 数据库平滑升级，统一备份含学习数据，旧备份不抹掉学习内容',async()=>{
  await new Promise((resolve,reject)=>{
    const request=indexedDB.open('zhiyao-home',2)
    request.onupgradeneeded=()=>{
      const entries=request.result.createObjectStore('entries',{keyPath:'id'})
      entries.put({id:'retained',kind:'memory',title:'原手账',detail:'原文',category:'',favorite:false,updated:1})
      request.result.createObjectStore('appearance').put({...defaultWallpaper,glass:81},'wallpaper')
    }
    request.onsuccess=()=>{request.result.close();resolve()}
    request.onerror=()=>reject(request.error)
  })
  assert.equal((await list())[0].title,'原手账')
  assert.equal((await getWallpaper()).glass,81)
  const study=emptyStudy()
  study.todos.push({id:'todo',text:'期末复习',done:false,t:1,pri:2,due:'2026-12-01',top:true})
  await saveStudy(study)
  const backup=readFullBackup(await exportBackup(await list(),await getWallpaper(),await getStudy()))
  assert.equal(backup.study.todos[0].text,'期末复习')
  await restoreBackup(readFullBackup('{"version":1,"records":[]}'))
  assert.equal((await getStudy()).todos[0].id,'todo')
  await saveStudy(emptyStudy())
  await restoreBackup(backup)
  assert.equal((await getStudy()).todos[0].pri,2)
  assert.equal((await list())[0].detail,'原文')
})
