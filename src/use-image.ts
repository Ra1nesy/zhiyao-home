import { useEffect, useState } from 'react'

export function useImage(image?: Blob) {
  const [url, setUrl] = useState('')
  useEffect(() => {
    if (!image) { setUrl(''); return }
    const local = URL.createObjectURL(image)
    setUrl(local)
    return () => URL.revokeObjectURL(local)
  }, [image])
  return url
}
