import { validDay } from './journal.ts'

export type Kind = 'photo' | 'face' | 'role' | 'wardrobe' | 'memory'
export type Entry = {
  id: string
  kind: Kind
  title: string
  detail: string
  category: string
  favorite: boolean
  updated: number
  day?: string
  image?: Blob
}
type Serialized = Omit<Entry, 'image'> & { image?: string }
const kinds = ['photo', 'face', 'role', 'wardrobe', 'memory']
const imageTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif', 'image/bmp']
export const supportsImage = (type: string) => imageTypes.includes(type)

export const roles: Entry[] = [
  ['女朋友', '把日常过成约会，喜欢分享小事，也珍惜两个人的安静时光。'],
  ['妈妈系', '温柔稳重，善于照顾情绪，让人可以放心卸下疲惫。'],
  ['年上姐姐', '从容又俏皮，愿意分享经验，也尊重彼此的步调。'],
  ['女王', '自信果断，热爱有仪式感的生活，拥有鲜明的个人风格。'],
].map(([title, detail], index) => ({
  id: 'role-' + index, kind: 'role', title, detail, category: '', favorite: false, updated: 0,
}))

/** Preferences that belong to the removed timetable or wallpaper. Theme and nickname are not in this list. */
export const retiredPreferenceKeys = [
  'zhiyao-appreciation-button',
  'zhiyao-home-widgets',
  'zhiyao-home-widget-preset',
  'zhiyao-home-layout',
  'zhiyao-home-placement',
] as const
export const retiredSessionKeys = [
  'zhiyao-learning-advanced',
  'zhiyao-study-selected-week',
  'zhiyao-study-day',
] as const

export function clearRetiredPreferences() {
  for (const key of retiredPreferenceKeys) {
    try { localStorage.removeItem(key) } catch { /* Storage can be unavailable. */ }
  }
  for (const key of retiredSessionKeys) {
    try { sessionStorage.removeItem(key) } catch { /* Storage can be unavailable. */ }
  }
}

let connection: Promise<IDBDatabase> | undefined
function open() {
  clearRetiredPreferences()
  connection ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('zhiyao-home', 4)
    request.onupgradeneeded = event => {
      const database = request.result
      if (event.oldVersion < 1) {
        const store = database.createObjectStore('entries', { keyPath: 'id' })
        roles.forEach(role => store.put(role))
      }
      // Version 4 drops the timetable store and the wallpaper store.
      // Theme stays in localStorage (`zhiyao-theme`) and is not stored here.
      if (event.oldVersion < 4) {
        if (database.objectStoreNames.contains('study')) database.deleteObjectStore('study')
        if (database.objectStoreNames.contains('appearance')) database.deleteObjectStore('appearance')
      }
    }
    request.onsuccess = () => {
      const database = request.result
      database.onversionchange = () => { database.close(); connection = undefined }
      resolve(database)
    }
    request.onerror = () => { connection = undefined; reject(request.error) }
  })
  return connection
}

async function transact<T>(mode: IDBTransactionMode, run: (store: IDBObjectStore, transaction: IDBTransaction) => IDBRequest<T>, stores = ['entries']) {
  const database = await open()
  return new Promise<T>((resolve, reject) => {
    const transaction = database.transaction(stores, mode)
    transaction.onabort = () => reject(transaction.error ?? new Error('储存操作已取消'))
    try {
      const request = run(transaction.objectStore(stores[0]), transaction)
      transaction.oncomplete = () => resolve(request.result)
    } catch (error) {
      transaction.abort()
      reject(error)
    }
  })
}

export const list = () => transact('readonly', store => store.getAll() as IDBRequest<Entry[]>)
export async function removeMany(ids: string[]) {
  const [first, ...rest] = ids
  if (!first) return
  await transact('readwrite', store => {
    for (const id of rest) store.delete(id)
    return store.delete(first)
  })
}
export const remove = (id: string) => removeMany([id])
export async function save(entries: Entry[]) {
  if (!entries.length) return
  const last = entries[entries.length - 1]
  await transact('readwrite', store => {
    for (const entry of entries.slice(0, -1)) store.put(entry)
    return store.put(last)
  })
}

export async function restoreBackup({ entries }: { entries: Entry[] }) {
  await save(entries)
}

async function encodeImage(image?: Blob) {
  if (!image) return undefined
  const bytes = new Uint8Array(await image.arrayBuffer())
  let binary = ''
  for (let i = 0; i < bytes.length; i += 8192) binary += String.fromCharCode(...bytes.subarray(i, i + 8192))
  return 'data:' + image.type + ';base64,' + btoa(binary)
}

function decodeImage(value: unknown) {
  if (value === undefined) return undefined
  const parts = typeof value === 'string' && value.split(';base64,')
  if (!parts || parts.length !== 2 || !parts[0].startsWith('data:') || !supportsImage(parts[0].slice(5)) || !parts[1]) {
    throw new Error('备份含有不支持的图片')
  }
  return new Blob([Uint8Array.from(atob(parts[1]), character => character.charCodeAt(0))], { type: parts[0].slice(5) })
}

export async function exportBackup(entries: Entry[]) {
  const records = await Promise.all(entries.map(async ({ image, ...entry }) => ({ ...entry, image: await encodeImage(image) })))
  return JSON.stringify({ version: 1, exportedAt: new Date().toISOString(), records })
}

export function readFullBackup(raw: string): { entries: Entry[] } {
  const backup = JSON.parse(raw)
  return { entries: readRecords(backup) }
}

export const readBackup = (raw: string): Entry[] => readFullBackup(raw).entries

function readRecords(backup: { version: number; records: Serialized[] }): Entry[] {
  if (backup?.version !== 1 || !Array.isArray(backup.records)) throw new Error('无法识别此备份格式')
  const seen = new Set<string>()
  return backup.records.map((record: Serialized) => {
    if (!record || typeof record.id !== 'string' || !record.id || seen.has(record.id) ||
        !kinds.includes(record.kind) || typeof record.title !== 'string' || !record.title.trim() ||
        typeof record.detail !== 'string' || typeof record.category !== 'string' ||
        typeof record.favorite !== 'boolean' || !Number.isFinite(record.updated)) {
      throw new Error('备份含有无效或重复记录')
    }
    if (record.kind === 'role' && !roles.some(role => role.id === record.id) ||
        record.kind !== 'role' && roles.some(role => role.id === record.id)) throw new Error('角色档案编号无效')
    seen.add(record.id)
    const { id, kind, title, detail, category, favorite, updated } = record
    const image = decodeImage(record.image)
    if ((kind === 'photo' || kind === 'face') && !image) throw new Error('图库记录缺少图片')
    const day = record.day
    if (day !== undefined && (kind !== 'memory' || !validDay(day))) throw new Error('备份包含无效的手账日期')
    return { id, kind, title, detail, category, favorite, updated, image, ...(day !== undefined ? { day } : {}) }
  })
}
