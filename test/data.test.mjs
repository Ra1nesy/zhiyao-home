import { test } from 'node:test'
import assert from 'node:assert/strict'
import 'fake-indexeddb/auto'
import { exportBackup, list, readBackup, readFullBackup, remove, save } from '../src/data.ts'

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

test('旧备份里的课表和壁纸键被忽略，其余记录仍可读取', () => {
  const record = { id: 'legacy-note', kind: 'memory', title: '留下来的手账', detail: '正文', category: '', favorite: false, updated: 8 }
  const restored = readFullBackup(JSON.stringify({
    version: 1, records: [record],
    wallpaper: { zoom: 10, image: 'not-a-picture' },
    study: { courses: [{ name: '高等数学' }] },
  }))
  assert.deepEqual(Object.keys(restored), ['entries'])
  assert.equal(restored.entries[0].title, '留下来的手账')
  assert.equal(restored.entries[0].detail, '正文')
  assert.throws(() => readFullBackup(JSON.stringify({
    version: 1, records: [{ ...record, kind: 'photo' }], wallpaper: null, study: {},
  })), /缺少图片/)
})

test('手账日期可备份，无效日期仍被拒绝', async () => {
  const { removeMany, readFullBackup } = await import('../src/data.ts')
  const { journalDay } = await import('../src/journal.ts')
  const entry = { id:'calendar-note', kind:'memory', title:'某一天', detail:'', category:'', favorite:false, updated:Date.now(), day:'2024-02-29' }
  const original = JSON.parse(await exportBackup([entry]))
  assert.equal(original.wallpaper, undefined)
  assert.equal(original.study, undefined)
  const restored = readFullBackup(JSON.stringify(original))
  assert.equal(journalDay(restored.entries[0]), '2024-02-29')
  original.records[0].day = '2025-02-29'
  assert.throws(() => readFullBackup(JSON.stringify(original)), /手账日期/)
  original.records[0].day = undefined
  assert.ok(readFullBackup(JSON.stringify(original)).entries[0])
  await save([entry, { ...entry, id:'calendar-note-2' }])
  await removeMany(['calendar-note','calendar-note-2'])
  assert.equal((await list()).filter(record => record.id.startsWith('calendar-note')).length, 0)
})
