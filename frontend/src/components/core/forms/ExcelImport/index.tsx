import { useRef } from 'react'
import { Button } from '@ntestercui/Button'
import { IconUpload } from '@tabler/icons-react'

interface ExcelImportProps {
  onFileChange?: (file: File) => void
  accept?: string
  maxSize?: number
  disabled?: boolean
  buttonText?: string
  className?: string
}

/** 轻量 Excel 文件选择（@ntestercui） */
function ExcelImport({
  onFileChange,
  accept = '.xlsx,.xls,.csv',
  maxSize = 5,
  disabled = false,
  buttonText = '导入 Excel',
  className = '',
}: ExcelImportProps) {
  const inputRef = useRef<HTMLInputElement>(null)

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (file.size / 1024 / 1024 > maxSize) {
      alert(`文件大小不能超过 ${maxSize}MB`)
      e.target.value = ''
      return
    }
    onFileChange?.(file)
    e.target.value = ''
  }

  return (
    <div className={className}>
      <Button size="sm" disabled={disabled} onClick={() => inputRef.current?.click()}>
        <IconUpload size={16} />
        {buttonText}
      </Button>
      <input ref={inputRef} type="file" accept={accept} className="hidden" disabled={disabled} onChange={handleChange} />
    </div>
  )
}

export default ExcelImport
