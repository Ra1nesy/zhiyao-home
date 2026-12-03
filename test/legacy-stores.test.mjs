import assert from 'node:assert/strict'
import { test } from 'node:test'
import 'fake-indexeddb/auto'

test('旧库升级后保留外观与学习仓库，导入含旧键的备份不改写它们', async () => {
  await new Promise((resolve, reject) => {
    const request = indexedDB.open('zhiyao-home', 2)
    request.onupgradeneeded = () => {
      const entries = request.result.createObjectStore('entries', { keyPath: 'id' })
      entries.put({ id: 'retained', kind: 'memory', title: '原手账', detail: '原文', category: '', favorite: false, updated: 1 })
      request.result.createObjectStore('appearance').put({ glass: 81, image: 'kept-wallpaper' }, 'wallpaper')
    }
    request.onsuccess = () => { request.result.close(); resolve() }
    request.onerror = () => reject(request.error)
  })

  const { list, readFullBackup, restoreBackup } = await import('../src/data.ts')
  assert.equal((await list()).find(entry => entry.id === 'retained').title, '原手账')

  const database = await new Promise((resolve, reject) => {
    const request = indexedDB.open('zhiyao-home')
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
  assert.deepEqual([...database.objectStoreNames].sort(), ['appearance', 'entries', 'study'])
  await new Promise((resolve, reject) => {
    const tx = database.transaction('study', 'readwrite')
    tx.objectStore('study').put({ todos: [{ id: 'todo', text: '期末复习' }] }, 'current')
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
  })

  const backup = readFullBackup(JSON.stringify({
    version: 1,
    records: [{ id: 'imported', kind: 'memory', title: '新手账', detail: '新正文', category: '', favorite: false, updated: 4 }],
    wallpaper: { zoom: 99, scope: 'nope' },
    study: { todos: 'broken' },
  }))
  assert.deepEqual(Object.keys(backup), ['entries'])
  await restoreBackup(backup)

  const wallpaper = await new Promise((resolve, reject) => {
    const tx = database.transaction('appearance', 'readonly')
    const request = tx.objectStore('appearance').get('wallpaper')
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
  const study = await new Promise((resolve, reject) => {
    const tx = database.transaction('study', 'readonly')
    const request = tx.objectStore('study').get('current')
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
  assert.equal(wallpaper.glass, 81)
  assert.equal(wallpaper.image, 'kept-wallpaper')
  assert.equal(study.todos[0].text, '期末复习')
  const titles = (await list()).map(entry => entry.title)
  assert.equal(titles.includes('原手账'), true)
  assert.equal(titles.includes('新手账'), true)
  database.close()
})
