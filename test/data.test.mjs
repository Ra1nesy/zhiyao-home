import { test } from 'node:test'
import assert from 'node:assert/strict'
import 'fake-indexeddb/auto'
import { exportBackup, list, readBackup, remove, save } from '../src/data.ts'

test('初始化角色、保存资料、备份原图、合并与删除', async () => {
  const defaults = await list()
  assert.deepEqual(defaults.map(entry => entry.title), ['女朋友', '妈妈系', '年上姐姐', '女王'])
  const bytes = new Uint8Array([255, 216, 2, 7, 255, 217])
  const photo = {
    id: 'photo-1', kind: 'photo', title: '春日写真', detail: '花园里', category: '春日',
    favorite: true, updated: 20, image: new Blob([bytes], { type: 'image/jpeg' }),
  }
  const memory = { id: 'memory-1', kind: 'memory', title: '散步', detail: '第一行\n第二行', category: '', favorite: false, updated: 21 }
  await save([{ ...defaults[0], title: '我的角色' }, photo, memory])
  const raw = await exportBackup(await list())
  const restored = readBackup(raw)
  const restoredPhoto = restored.find(entry => entry.id === photo.id)
  assert.equal(restoredPhoto.image.type, 'image/jpeg')
  assert.deepEqual(new Uint8Array(await restoredPhoto.image.arrayBuffer()), bytes)
  assert.equal(restoredPhoto.favorite, true)
  assert.equal(restoredPhoto.category, '春日')
  await remove(memory.id)
  assert.equal((await list()).some(entry => entry.id === memory.id), false)
  await save(restored)
  await save(restored)
  const entries = await list()
  assert.deepEqual({ ...entries.find(entry => entry.id === memory.id), image: undefined }, { ...memory, image: undefined })
  assert.equal(entries.find(entry => entry.id === defaults[0].id).title, '我的角色')
  assert.equal(entries.length, 6)
})

test('拒绝损坏的备份、重复编号以及缺失原图', () => {
  const record = { id: 'example', kind: 'memory', title: '手账', detail: '', category: '', favorite: false, updated: 0 }
  const backup = records => JSON.stringify({ version: 1, records })
  assert.throws(() => readBackup('{'))
  assert.throws(() => readBackup('{"version":2,"records":[]}'), /备份格式/)
  assert.throws(() => readBackup(backup([record, record])), /重复/)
  assert.throws(() => readBackup(backup([{ ...record, kind: 'photo' }])), /缺少图片/)
  assert.throws(() => readBackup(backup([{ ...record, image: 'data:image/svg+xml;base64,AAAA' }])), /不支持/)
  assert.throws(() => readBackup(backup([{ ...record, id: 'role-0' }])), /编号无效/)
})

test('壁纸与原图备份往返，导入旧备份保留壁纸', async () => {
  const { getWallpaper, readFullBackup, restoreBackup, saveWallpaper } = await import('../src/data.ts')
  const { defaultWallpaper } = await import('../src/wallpaper-model.ts')
  const image = new Blob([new Uint8Array([1, 3, 9])], { type: 'image/png' })
  const wallpaper = { ...defaultWallpaper, scope: 'global', material: 'frosted', x: 23, zoom: 1.5, image }
  await saveWallpaper(wallpaper)
  const legacy = readFullBackup('{"version":1,"records":[]}')
  assert.equal(legacy.wallpaper, undefined)
  await restoreBackup(legacy)
  assert.equal((await getWallpaper()).zoom, 1.5)
  const exported = await exportBackup([], await getWallpaper())
  const restored = readFullBackup(exported)
  assert.equal(restored.wallpaper.scope, 'global')
  assert.equal(restored.wallpaper.material, 'frosted')
  assert.equal(restored.wallpaper.x, 23)
  assert.deepEqual([...new Uint8Array(await restored.wallpaper.image.arrayBuffer())], [1, 3, 9])
  await saveWallpaper(defaultWallpaper)
  await restoreBackup(restored)
  assert.equal((await getWallpaper()).zoom, 1.5)
  const invalid = JSON.parse(exported)
  invalid.wallpaper.zoom = 10
  assert.throws(() => readFullBackup(JSON.stringify(invalid)), /超出范围/)
})

test('新增手账日期与内容页材质可备份，旧记录仍可读取', async () => {
  const { removeMany, readFullBackup } = await import('../src/data.ts')
  const { defaultWallpaper } = await import('../src/wallpaper-model.ts')
  const { journalDay } = await import('../src/journal.ts')
  const entry = { id:'calendar-note', kind:'memory', title:'某一天', detail:'', category:'', favorite:false, updated:Date.now(), day:'2024-02-29' }
  const original = JSON.parse(await exportBackup([entry], { ...defaultWallpaper, contentSurface:'solid', contentTone:'dark' }))
  const restored = readFullBackup(JSON.stringify(original))
  assert.equal(journalDay(restored.entries[0]), '2024-02-29')
  assert.equal(restored.wallpaper.contentSurface, 'solid')
  assert.equal(restored.wallpaper.contentTone, 'dark')
  original.records[0].day = '2025-02-29'
  assert.throws(() => readFullBackup(JSON.stringify(original)), /手账日期/)
  original.records[0].day = undefined
  assert.ok(readFullBackup(JSON.stringify(original)).entries[0])
  await save([entry, { ...entry, id:'calendar-note-2' }])
  await removeMany(['calendar-note','calendar-note-2'])
  assert.equal((await list()).filter(record => record.id.startsWith('calendar-note')).length, 0)
})
