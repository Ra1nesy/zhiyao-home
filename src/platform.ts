import { App } from '@capacitor/app'
import { Capacitor, registerPlugin, SystemBars, SystemBarsStyle } from '@capacitor/core'
import { Haptics, ImpactStyle } from '@capacitor/haptics'

export const android = Capacitor.getPlatform() === 'android'
export const minimizeApp = () => App.minimizeApp()
export const addAndroidBackListener = (listener: (event: { canGoBack: boolean }) => void) => App.addListener('backButton', listener)

const documents = registerPlugin<{
  save(options: { name: string; mime: string; text?: string; base64?: string }): Promise<{ saved: boolean }>
}>('LocalDocuments')

function asBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(reader.error)
    reader.onload = () => resolve(String(reader.result).split(',', 2)[1])
    reader.readAsDataURL(blob)
  })
}

export async function saveLocalFile(name: string, mime: string, content: string | Blob) {
  if (android) {
    const data = typeof content === 'string' ? { text: content } : { base64: await asBase64(content) }
    return (await documents.save({ name, mime, ...data })).saved
  }
  const url = URL.createObjectURL(typeof content === 'string' ? new Blob([content], { type: mime }) : content)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = name
  anchor.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
  return true
}

export function setDarkSystemBars(dark: boolean) {
  if (android) void SystemBars.setStyle({ style: dark ? SystemBarsStyle.Dark : SystemBarsStyle.Light }).catch(() => {})
}

export function tapHaptic() {
  if (android) void Haptics.impact({ style: ImpactStyle.Light }).catch(() => {})
}

const displayGeometry = registerPlugin<{
  read(): Promise<{ top?: number; right?: number; bottom?: number; left?: number; radius?: number; keyboard?: boolean; ime?: number }>
}>('DisplayGeometry')
export const readDisplayGeometry = () => displayGeometry.read()
