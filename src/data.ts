import { parseStudy } from './study/import.ts'
import type { Study } from './study/model.ts'
import { validDay } from './journal.ts'
import { wallpaperOptions } from './wallpaper-model.ts'
import type { Wallpaper } from './wallpaper-model.ts'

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

let connection: Promise<IDBDatabase> | undefined
function open() {
  connection ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('zhiyao-home', 3)
    request.onupgradeneeded = event => {
      if (event.oldVersion < 1) {
        const store = request.result.createObjectStore('entries', { keyPath: 'id' })
        roles.forEach(role => store.put(role))
      }
      if (event.oldVersion < 2) request.result.createObjectStore('appearance')
      if (event.oldVersion < 3) request.result.createObjectStore('study')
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

export const getWallpaper = () => transact('readonly', store => store.get('wallpaper') as IDBRequest<Wallpaper | undefined>, ['appearance'])
export const saveWallpaper = (wallpaper: Wallpaper) => transact('readwrite', store => store.put(wallpaper, 'wallpaper'), ['appearance'])

export const getStudy = () => transact('readonly', store => store.get('current') as IDBRequest<Study | undefined>, ['study'])
export const saveStudy = (study: Study) => transact('readwrite', store => store.put(study, 'current'), ['study'])

export async function restoreBackup({ entries, wallpaper, study }: Backup) {
  if (wallpaper === undefined && study === undefined) return save(entries)
  await transact('readwrite', (store, transaction) => {
    for (const entry of entries) store.put(entry)
    if (wallpaper !== undefined) transaction.objectStore('appearance').put(wallpaper, 'wallpaper')
    if (study !== undefined) transaction.objectStore('study').put(study, 'current')
    return store.count()
  }, ['entries', 'appearance', 'study'])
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

type Backup = { entries: Entry[]; wallpaper?: Wallpaper; study?: Study }

export async function exportBackup(entries: Entry[], wallpaper?: Wallpaper, study?: Study) {
  const records = await Promise.all(entries.map(async ({ image, ...entry }) => ({ ...entry, image: await encodeImage(image) })))
  const appearance = wallpaper && { ...wallpaper, image: await encodeImage(wallpaper.image) }
  return JSON.stringify({ version: 1, exportedAt: new Date().toISOString(), records, wallpaper: appearance, study })
}

export function readFullBackup(raw: string): Backup {
  const backup = JSON.parse(raw)
  const entries = readRecords(backup)
  const study = backup.study === undefined ? undefined : parseStudy(backup.study)
  if (backup.wallpaper === undefined) return { entries, study }
  if (!backup.wallpaper || typeof backup.wallpaper !== 'object' || Array.isArray(backup.wallpaper)) throw new Error('壁纸备份无效')
  return { entries, study, wallpaper: { ...wallpaperOptions(backup.wallpaper), image: decodeImage(backup.wallpaper.image) } }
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
