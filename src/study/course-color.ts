import { defaultColor } from './model.ts'
import type { Course } from './model.ts'

export const courseColorPalette = [
  '#9abbdf', '#c5ace0', '#a0c3a4', '#d9b08f', '#df9fba', '#93c6c5',
  '#d4c381', '#b1b1e6', '#a6bf8b', '#c99ecf', '#8dbbd0', '#d4a98c',
] as const

const key = (name: string) => name.trim().normalize('NFKC').toLowerCase()
export const sameCourseName = (a: string, b: string) => key(a) === key(b)
const tone = (value: string) => value.toLowerCase()

export function autoCourseColor(name: string, courses: Course[]) {
  const label = key(name)
  const sameName = courses.filter(course => key(course.name) === label)
  const existing = sameName.find(course => tone(course.color) !== tone(defaultColor)) ?? sameName[0]
  if (existing) return existing.color
  if (!label) return defaultColor
  const used = new Set(courses.map(course => tone(course.color)))
  const slot = [...label].reduce((hash, letter) => (hash * 31 + letter.codePointAt(0)!) >>> 0, 0)
  for (let offset = 0; offset < courseColorPalette.length; offset++) {
    const color = courseColorPalette[(slot + offset) % courseColorPalette.length]
    if (!used.has(color)) return color
  }
  for (let offset = 0; ; offset++) {
    const hue = (slot % 360 + offset * 47) % 360
    const saturation = 33 + (Math.floor(offset / 360) % 23)
    const lightness = 67 + (Math.floor(offset / 8280) % 17)
    const channel = (step: number) => {
      const phase = (step + hue / 30) % 12
      const amplitude = saturation / 100 * Math.min(lightness, 100 - lightness)
      return Math.round(2.55 * (lightness - amplitude * Math.max(-1, Math.min(phase - 3, 9 - phase, 1))))
        .toString(16).padStart(2, '0')
    }
    const color = '#' + channel(0) + channel(8) + channel(4)
    if (!used.has(color)) return color
    if (offset >= 140759) return courseColorPalette[slot % courseColorPalette.length]
  }
}

export function displayedCourseColors(courses: Course[]) {
  const explicit = courses.filter(course => tone(course.color) !== tone(defaultColor))
  const defaults = courses.filter(course => tone(course.color) === tone(defaultColor))
  const colors = new Map<string, string>()
  const assigned = [...explicit]
  const canonical = new Map<string, string>()
  const diffuseDefaults = new Set(defaults.map(course=>key(course.name))).size > 1
  for (const course of explicit) {
    const label = key(course.name)
    const prior = canonical.get(label)
    if (prior && tone(prior) !== tone(course.color)) colors.set(course.id, prior)
    if (!prior) canonical.set(label, course.color)
  }
  for (const course of [...defaults].sort((a,b)=>key(a.name).localeCompare(key(b.name)))) {
    const label = key(course.name)
    const related = canonical.get(label)
    if (!related && !diffuseDefaults) continue
    const color = related ?? autoCourseColor(course.name, assigned)
    colors.set(course.id, color)
    if (!related) {
      canonical.set(label, color)
      assigned.push({ ...course, color })
    }
  }
  return colors
}
