export type Kind = 'photo' | 'face' | 'role' | 'wardrobe' | 'memory'
export type Entry = {
  id: string
  kind: Kind
  title: string
  detail: string
  category: string
  favorite: boolean
  updated: number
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
    const request = indexedDB.open('zhiyao-home', 1)
    request.onupgradeneeded = () => {
      const store = request.result.createObjectStore('entries', { keyPath: 'id' })
      roles.forEach(role => store.put(role))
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

async function transact<T>(mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest<T>) {
  const database = await open()
  return new Promise<T>((resolve, reject) => {
    const transaction = database.transaction('entries', mode)
    transaction.onabort = () => reject(transaction.error ?? new Error('储存操作已取消'))
    try {
      const request = run(transaction.objectStore('entries'))
      transaction.oncomplete = () => resolve(request.result)
    } catch (error) {
      transaction.abort()
      reject(error)
    }
  })
}

export const list = () => transact('readonly', store => store.getAll() as IDBRequest<Entry[]>)
export const remove = (id: string) => transact('readwrite', store => store.delete(id))
export async function save(entries: Entry[]) {
  if (!entries.length) return
  const last = entries[entries.length - 1]
  await transact('readwrite', store => {
    for (const entry of entries.slice(0, -1)) store.put(entry)
    return store.put(last)
  })
}

export async function exportBackup(entries: Entry[]) {
  const records = await Promise.all(entries.map(async ({ image, ...entry }) => {
    if (!image) return entry
    const bytes = new Uint8Array(await image.arrayBuffer())
    let binary = ''
    for (let i = 0; i < bytes.length; i += 8192) binary += String.fromCharCode(...bytes.subarray(i, i + 8192))
    return { ...entry, image: 'data:' + image.type + ';base64,' + btoa(binary) }
  }))
  return JSON.stringify({ version: 1, exportedAt: new Date().toISOString(), records })
}

export function readBackup(raw: string): Entry[] {
  const backup = JSON.parse(raw)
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
    let image: Blob | undefined
    if (record.image !== undefined) {
      const match = typeof record.image === 'string' && /^data:(image\/[\w+-]+);base64,([A-Za-z0-9+/=]+)$/.exec(record.image)
      if (!match || !supportsImage(match[1])) throw new Error('备份含有不支持的图片')
      image = new Blob([Uint8Array.from(atob(match[2]), character => character.charCodeAt(0))], { type: match[1] })
    }
    if ((kind === 'photo' || kind === 'face') && !image) throw new Error('图库记录缺少图片')
    return { id, kind, title, detail, category, favorite, updated, image }
  })
}
