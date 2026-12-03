import { useEffect, useMemo, useState } from 'react'
import { Button } from '@ntestercui/Button'
import Empty from '@ntestercui/Empty'
import Textarea from '@ntestercui/Textarea'
import { listSkillFilesApi, readSkillFileApi } from '@/api/ai/skills'
import toast from '@/utils/core/toast'
import { SectionLoading } from '@/components/common/LoadingSpinner'

interface SkillFileEditorProps {
  skillName: string
  editable?: boolean
}

function SkillFileEditor({ skillName, editable = false }: SkillFileEditorProps) {
  const [treeLoading, setTreeLoading] = useState(false)
  const [fileLoading, setFileLoading] = useState(false)
  const [pathStack, setPathStack] = useState<string[]>([])
  const [treeItems, setTreeItems] = useState<{ name: string; path: string; isDir: boolean }[]>([])
  const [currentPath, setCurrentPath] = useState('')
  const [currentFilePath, setCurrentFilePath] = useState('')
  const [fileContent, setFileContent] = useState('')

  const basePath = useMemo(
    () => [skillName, ...pathStack].filter(Boolean).join('/'),
    [skillName, pathStack],
  )

  const loadTree = async () => {
    if (!skillName) return
    setTreeLoading(true)
    try {
      const path = basePath || skillName
      const res = await listSkillFilesApi(path)
      setTreeItems(
        (res?.items || []).map((item: any) => ({
          name: item.name,
          isDir: item.type === 'directory' || !!item.is_dir,
          path: [basePath, item.name].filter(Boolean).join('/'),
        })),
      )
    } catch (e: any) {
      toast.error(e.message || '加载文件列表失败')
    } finally {
      setTreeLoading(false)
    }
  }

  useEffect(() => {
    setPathStack([])
    setCurrentPath('')
    setCurrentFilePath('')
    setFileContent('')
  }, [skillName])

  useEffect(() => {
    void loadTree()
  }, [skillName, basePath])

  const onTreeClick = async (item: { path: string; isDir: boolean; name: string }) => {
    if (item.isDir) {
      setPathStack((prev) => [...prev, item.name])
      return
    }
    setCurrentPath(item.path)
    setCurrentFilePath(item.path)
    setFileLoading(true)
    try {
      const res = await readSkillFileApi(item.path)
      setFileContent(typeof res?.content === 'string' ? res.content : '')
    } catch (e: any) {
      toast.error(e.message || '读取文件失败')
      setFileContent('')
    } finally {
      setFileLoading(false)
    }
  }

  const goParent = () => {
    setPathStack((prev) => prev.slice(0, -1))
  }

  return (
    <div className="skill-file-editor grid grid-cols-1 gap-3 md:grid-cols-[1fr_2fr]">
      <div>
        <div className="mb-2 font-medium">文件树</div>
        {treeLoading ? (
          <SectionLoading className="py-8" />
        ) : (
          <div className="max-h-[420px] overflow-y-auto">
            {treeItems.map((item) => (
              <div
                key={item.path}
                className={`skill-file-tree-item ${item.path === currentPath && !item.isDir ? 'active' : ''}`}
                onClick={() => void onTreeClick(item)}
              >
                <span>{item.isDir ? '📁' : '📄'}</span>
                <span className="truncate">{item.name}</span>
              </div>
            ))}
            {!treeItems.length ? <Empty description="无文件" /> : null}
          </div>
        )}
        {pathStack.length ? (
          <Button type="button" size="sm" variant="light" colors="neutral" className="mt-2" onClick={goParent}>
            返回上级
          </Button>
        ) : null}
      </div>
      <div>
        <div className="mb-2 font-medium">{currentFilePath || '选择文件查看'}</div>
        {fileLoading ? (
          <SectionLoading className="py-8" />
        ) : (
          <Textarea
            value={fileContent}
            rows={18}
            readOnly={!editable}
            className="w-full font-mono text-xs"
            placeholder="选择左侧文件"
            onChange={(e) => setFileContent(e.target.value)}
          />
        )}
      </div>
    </div>
  )
}

export default SkillFileEditor
