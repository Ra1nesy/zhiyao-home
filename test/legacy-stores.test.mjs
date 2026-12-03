import assert from 'node:assert/strict'
import { test } from 'node:test'
import 'fake-indexeddb/auto'

function memoryStorage() {
  const items = new Map()
  return {
    getItem: key => items.has(key) ? items.get(key) : null,
    setItem: (key, value) => { items.set(String(key), String(value)) },
    removeItem: key => { items.delete(String(key)) },
    key: index => [...items.keys()][index] ?? null,
    get length() { return items.size },
    clear() { items.clear() },
  }
}
if (typeof globalThis.localStorage === 'undefined') globalThis.localStorage = memoryStorage()
if (typeof globalThis.sessionStorage === 'undefined') globalThis.sessionStorage = memoryStorage()

test('打开后删除课表仓库和壁纸仓库，手账、照片、主题和昵称仍在', async () => {
  const photo = new Blob([Uint8Array.from([9, 8, 7])], { type: 'image/png' })
  await new Promise((resolve, reject) => {
    const request = indexedDB.open('zhiyao-home', 3)
    request.onupgradeneeded = () => {
      const entries = request.result.createObjectStore('entries', { keyPath: 'id' })
      entries.put({ id: 'note', kind: 'memory', title: '原手账', detail: '原文', category: '日常', favorite: false, updated: 1, day: '2026-01-02' })
      entries.put({ id: 'pic', kind: 'photo', title: '一张照片', detail: '', category: '', favorite: true, updated: 2, image: photo })
      request.result.createObjectStore('appearance').put({ glass: 81, image: 'kept-wallpaper', scope: 'global' }, 'wallpaper')
      request.result.createObjectStore('study').put({
        todos: [{ id: 'todo', text: '期末复习' }],
        memos: [{ id: 'memo', title: '备忘' }],
      }, 'current')
    }
    request.onsuccess = () => { request.result.close(); resolve() }
    request.onerror = () => reject(request.error)
  })

  localStorage.setItem('zhiyao-theme', 'black')
  localStorage.setItem('zhiyao-nickname', '阿轩')
  localStorage.setItem('zhiyao-greeting', 'show')
  localStorage.setItem('zhiyao-dragon', 'show')
  localStorage.setItem('zhiyao-appreciation-button', 'show')
  localStorage.setItem('zhiyao-home-widgets', JSON.stringify([{ id: 'todos', wide: true }, { id: 'classes', wide: false }]))
  localStorage.setItem('zhiyao-home-widget-preset', 'study')
  localStorage.setItem('zhiyao-home-layout', 'scenic')
  localStorage.setItem('zhiyao-home-placement', 'center')
  sessionStorage.setItem('zhiyao-learning-advanced', 'open')
  sessionStorage.setItem('zhiyao-study-selected-week', '3')
  sessionStorage.setItem('zhiyao-study-day', '2026-01-02')

  const { list, readFullBackup, restoreBackup } = await import('../src/data.ts')
  const kept = await list()
  assert.equal(kept.find(entry => entry.id === 'note').title, '原手账')
  assert.deepEqual(new Uint8Array(await kept.find(entry => entry.id === 'pic').image.arrayBuffer()), new Uint8Array([9, 8, 7]))

  const database = await new Promise((resolve, reject) => {
    const request = indexedDB.open('zhiyao-home')
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
  assert.deepEqual([...database.objectStoreNames], ['entries'])
  database.close()

  assert.equal(localStorage.getItem('zhiyao-theme'), 'black')
  assert.equal(localStorage.getItem('zhiyao-nickname'), '阿轩')
  assert.equal(localStorage.getItem('zhiyao-greeting'), 'show')
  assert.equal(localStorage.getItem('zhiyao-dragon'), 'show')
  for (const key of ['zhiyao-appreciation-button', 'zhiyao-home-widgets', 'zhiyao-home-widget-preset', 'zhiyao-home-layout', 'zhiyao-home-placement']) {
    assert.equal(localStorage.getItem(key), null, key)
  }
  for (const key of ['zhiyao-learning-advanced', 'zhiyao-study-selected-week', 'zhiyao-study-day']) {
    assert.equal(sessionStorage.getItem(key), null, key)
  }

  const backup = readFullBackup(JSON.stringify({
    version: 1,
    records: [{ id: 'imported', kind: 'memory', title: '新手账', detail: '新正文', category: '', favorite: false, updated: 4, day: '2026-02-02' }],
    wallpaper: { zoom: 99, image: 'not-a-picture' },
    study: { todos: [{ text: '不要回来' }], memos: [{ title: '也不要回来' }] },
  }))
  await restoreBackup(backup)
  const titles = (await list()).map(entry => entry.title)
  assert.equal(titles.includes('原手账'), true)
  assert.equal(titles.includes('一张照片'), true)
  assert.equal(titles.includes('新手账'), true)
  const after = await new Promise((resolve, reject) => {
    const request = indexedDB.open('zhiyao-home')
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
  assert.deepEqual([...after.objectStoreNames], ['entries'])
  after.close()
})
