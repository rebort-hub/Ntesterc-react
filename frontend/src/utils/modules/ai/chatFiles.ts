const MAX_FILE_SIZE = 20 * 1024 * 1024
const MAX_FILE_COUNT = 10

export function fileKey(file: File) {
  return `${file.name}-${file.size}-${file.lastModified}`
}

export function isImageFile(file: File) {
  return file.type.startsWith('image/')
}

export function mergeSelectedFiles(current: File[], incoming: FileList | File[]) {
  const next = [...current]
  for (const file of Array.from(incoming)) {
    if (file.size > MAX_FILE_SIZE) continue
    if (next.length >= MAX_FILE_COUNT) break
    const duplicated = next.some(
      (item) =>
        item.name === file.name &&
        item.size === file.size &&
        (item.type === file.type || item.lastModified === file.lastModified),
    )
    if (duplicated) continue
    next.push(file)
  }
  return next
}

export function collectPastedFiles(dataTransfer: DataTransfer | null) {
  if (!dataTransfer) return [] as File[]

  if (dataTransfer.files?.length) {
    return Array.from(dataTransfer.files)
  }

  const pasted: File[] = []
  const seen = new Set<string>()
  for (const item of dataTransfer.items) {
    if (item.kind !== 'file') continue
    const file = item.getAsFile()
    if (!file) continue
    const sig = `${file.name}|${file.size}|${file.type}`
    if (seen.has(sig)) continue
    seen.add(sig)
    pasted.push(file)
  }
  return pasted
}
