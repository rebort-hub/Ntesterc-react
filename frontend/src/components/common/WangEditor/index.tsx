import { useEffect, useMemo, useState } from 'react'
import type { IDomEditor, IEditorConfig } from '@wangeditor/editor'
import { Editor, Toolbar } from '@wangeditor/editor-for-react'
import '@wangeditor/editor/dist/css/style.css'
import { cn } from '@/lib/utils'
import './index.css'
import { defaultEditorUpload, runEditorUpload, type EditorUploadFn } from './upload'

export { isWangEditorEmpty } from './utils'
export type { EditorUploadFn, EditorUploadResult } from './upload'

interface WangEditorProps {
  value?: string
  onChange?: (html: string) => void
  placeholder?: string
  className?: string
  height?: number
  mode?: 'default' | 'simple'
  readOnly?: boolean
  uploadFile?: EditorUploadFn
  enableUpload?: boolean
}

function clipboardImageFiles(clipboardData: DataTransfer | null | undefined) {
  if (!clipboardData?.items?.length) return [] as File[]
  const files: File[] = []
  for (let i = 0; i < clipboardData.items.length; i += 1) {
    const item = clipboardData.items[i]
    if (item.kind === 'file' && item.type.startsWith('image/')) {
      const file = item.getAsFile()
      if (!file) continue
      const ext = (file.type.split('/')[1] || 'png').replace('jpeg', 'jpg')
      const name =
        file.name && file.name !== 'image.png'
          ? file.name
          : `paste-${Date.now()}-${i}.${ext}`
      files.push(file.name === name ? file : new File([file], name, { type: file.type || 'image/png' }))
    }
  }
  return files
}

function WangEditor({
  value = '',
  onChange,
  placeholder = '请输入内容',
  className,
  height = 320,
  mode = 'default',
  readOnly,
  uploadFile = defaultEditorUpload,
  enableUpload = true,
}: WangEditorProps) {
  const [editor, setEditor] = useState<IDomEditor | null>(null)

  const editorConfig = useMemo<Partial<IEditorConfig>>(() => {
    const config: Partial<IEditorConfig> = {
      placeholder,
      readOnly,
      MENU_CONF: {},
    }

    if (enableUpload && !readOnly) {
      config.MENU_CONF = {
        uploadImage: {
          allowedFileTypes: ['image/*'],
          maxFileSize: 20 * 1024 * 1024,
          maxNumberOfFiles: 10,
          // 强制走上传，避免粘贴时插入超大 base64
          base64LimitSize: 0,
          async customUpload(file: File, insertFn: (url: string, alt: string, href: string) => void) {
            const result = await runEditorUpload(file, uploadFile)
            insertFn(result.url, result.alt || file.name, result.url)
          },
        },
        uploadVideo: {
          allowedFileTypes: ['video/*'],
          maxFileSize: 200 * 1024 * 1024,
          maxNumberOfFiles: 5,
          async customUpload(file: File, insertFn: (url: string, poster?: string) => void) {
            const result = await runEditorUpload(file, uploadFile)
            insertFn(result.url, result.poster)
          },
        },
      }


      config.customPaste = (ed, event) => {
        const files = clipboardImageFiles(event.clipboardData)
        if (!files.length) return true
        event.preventDefault()
        void (async () => {
          for (const file of files) {
            try {
              const result = await runEditorUpload(file, uploadFile)
              const alt = (result.alt || file.name || 'image').replace(/"/g, '&quot;')
              ed.dangerouslyInsertHtml(
                `<img src="${result.url}" alt="${alt}" data-href="${result.url}" style="max-width:100%;" />`,
              )
            } catch {
              /* toast 已在 runEditorUpload 中提示 */
            }
          }
        })()
        return false
      }
    }

    return config
  }, [placeholder, readOnly, enableUpload, uploadFile])

  useEffect(() => {
    return () => {
      editor?.destroy()
    }
  }, [editor])

  return (
    <div className={cn('wang-editor', className)}>
      <Toolbar className="wang-editor__toolbar" editor={editor} mode={mode} />
      <Editor
        className="wang-editor__content"
        defaultConfig={editorConfig}
        mode={mode}
        style={{ height }}
        value={value}
        onCreated={setEditor}
        onChange={(nextEditor) => onChange?.(nextEditor.getHtml())}
      />
    </div>
  )
}

export default WangEditor
