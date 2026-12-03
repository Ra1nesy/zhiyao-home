import { useRef, useState } from 'react'
import { ImagePlus } from 'lucide-react'
import { useImage } from './use-image'

export const imageAccept = 'image/jpeg,image/png,image/webp,image/gif,image/avif,image/bmp'

export function ImagePicker({ current, multiple }: { current?: Blob; multiple?: boolean }) {
  const input = useRef<HTMLInputElement>(null)
  const [selection, setSelection] = useState<File[]>([])
  const preview = useImage(selection[0] ?? current)
  return <div className="image-picker">
    {preview && <img className="image-picker-preview" src={preview} alt={selection.length ? '已选择图片预览' : '当前图片'}/>}
    <div>
      <button type="button" className="button secondary" onClick={() => input.current?.click()}><ImagePlus size={18}/>{current ? '更换图片' : '选择图片'}</button>
      <input ref={input} hidden type="file" name="image" multiple={multiple} accept={imageAccept}
        onChange={event => setSelection(Array.from(event.currentTarget.files ?? []))}/>
      {selection.length > 0 && <small aria-live="polite">{selection.map(file => file.name).join('、')}</small>}
    </div>
  </div>
}
