export const wallpaperRanges = {
  zoom: [1, 3], x: [0, 100], y: [0, 100], blur: [0, 16],
  brightness: [40, 150], shade: [0, 80], glass: [35, 100], frost: [0, 16],
} as const

export type Adjustment = keyof typeof wallpaperRanges
type WallpaperOptions = Record<Adjustment, number> & {
  scope: 'home' | 'global'
  ink: 'auto' | 'light' | 'dark'
}
export type Wallpaper = WallpaperOptions & { image?: Blob }

export const defaultWallpaper: Wallpaper = {
  scope: 'home', ink: 'auto', zoom: 1, x: 50, y: 50,
  blur: 0, brightness: 100, shade: 22, glass: 74, frost: 8,
}

export function wallpaperOptions(value: Record<string, unknown>): WallpaperOptions {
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
  return options
}
