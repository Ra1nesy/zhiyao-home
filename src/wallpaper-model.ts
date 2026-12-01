export const wallpaperRanges = {
  zoom: [1, 3], x: [0, 100], y: [0, 100], blur: [0, 16],
  brightness: [40, 150], shade: [0, 80], glass: [35, 100], frost: [0, 16],
} as const

export type Adjustment = keyof typeof wallpaperRanges
type WallpaperOptions = Record<Adjustment, number> & {
  scope: 'home' | 'global'
  ink: 'auto' | 'light' | 'dark'
}
export const materials = [
  { value: 'clear', label: '通透玻璃' },
  { value: 'frosted', label: '磨砂玻璃' },
  { value: 'solid', label: '纯色' },
] as const
export type Material = typeof materials[number]['value']
export const backgrounds = [
  { value:'home', label:'仅首页显示壁纸' }, { value:'global', label:'所有页面显示壁纸' },
  { value:'solid', label:'内容页独立纯色' }, { value:'glass', label:'内容页独立玻璃' },
] as const
export type ContentTone = 'light' | 'dark' | 'theme'
export type Wallpaper = WallpaperOptions & { image?: Blob; material?: Material; contentSurface?: 'solid' | 'glass'; contentTone?: ContentTone }

export const defaultWallpaper: Wallpaper = {
  scope: 'home', ink: 'auto', zoom: 1, x: 50, y: 50,
  blur: 0, brightness: 100, shade: 22, glass: 74, frost: 8,
}

export function wallpaperOptions(value: Record<string, unknown>): Omit<Wallpaper, 'image'> {
  const { scope, ink } = value
  if ((scope !== 'home' && scope !== 'global') || (ink !== 'auto' && ink !== 'light' && ink !== 'dark')) {
    throw new Error('壁纸应用范围或文字颜色无效')
  }
  const options: WallpaperOptions = { ...defaultWallpaper, scope, ink }
  for (const key of Object.keys(wallpaperRanges) as Adjustment[]) {
    const setting = value[key]
    const [min, max] = wallpaperRanges[key]
    if (typeof setting !== 'number' || !Number.isFinite(setting) || setting < min || setting > max) {
      throw new Error('壁纸调节值超出范围')
    }
    options[key] = setting
  }
  const material = materials.find(option => option.value === value.material)?.value
  if (value.material !== undefined && !material) throw new Error('玻璃材质无效')
  const { contentSurface, contentTone } = value
  if (contentSurface !== undefined && contentSurface !== 'solid' && contentSurface !== 'glass') throw new Error('内容页背景无效')
  if (contentTone !== undefined && contentTone !== 'light' && contentTone !== 'dark' && contentTone !== 'theme') throw new Error('内容页颜色无效')
  return { ...options, ...(material ? { material } : {}), ...(contentSurface ? { contentSurface } : {}), ...(contentTone ? { contentTone } : {}) }
}
