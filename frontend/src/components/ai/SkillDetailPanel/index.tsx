import { useEffect, useState } from 'react'
import { Button } from '@ntestercui/Button'
import Empty from '@ntestercui/Empty'
import Textarea from '@ntestercui/Textarea'
import { Dialog, DialogClose } from '@ntestercui/Dialog'
import {
  IconChevronRight,
  IconCopy,
  IconFile,
  IconFolder,
  IconFolderOpen,
  IconMaximize,
  IconX,
} from '@tabler/icons-react'
import { listSkillFilesApi, readSkillFileApi, type SkillFileItem } from '@/api/ai/skills'
import { SectionLoading } from '@/components/common/LoadingSpinner'
import { copyToClipboard } from '@/utils/core/utils'
import toast from '@/utils/core/toast'
import { cn } from '@/lib/utils'

interface SkillDetailPanelProps {
  skillName: string
  version?: string
  author?: string
  createdTime?: string
  updatedTime?: string
  onEditContent?: () => void
  onDelete?: () => void
  onClose?: () => void
}

type TreeNode = {
  name: string
  path: string
  isDir: boolean
  size?: number
  children?: TreeNode[]
  loaded?: boolean
}

function formatSize(size?: number) {
  if (!size || size <= 0) return '-'
  if (size < 1024) return `${size} B`
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(2)} KB`
  return `${(size / 1024 / 1024).toFixed(2)} MB`
}

function SkillDetailPanel({
  skillName,
  version,
  author,
  createdTime,
  updatedTime,
  onEditContent,
  onDelete,
  onClose,
}: SkillDetailPanelProps) {
  const [tab, setTab] = useState<'files' | 'content'>('files')
  const [treeLoading, setTreeLoading] = useState(false)
  const [fileLoading, setFileLoading] = useState(false)
  const [rootNodes, setRootNodes] = useState<TreeNode[]>([])
  const [expanded, setExpanded] = useState<Set<string>>(new Set())
  const [activeFile, setActiveFile] = useState<TreeNode | null>(null)
  const [fileContent, setFileContent] = useState('')
  const [skillMdContent, setSkillMdContent] = useState('')
  const [contentLoading, setContentLoading] = useState(false)
  const [fullscreenOpen, setFullscreenOpen] = useState(false)

  const mapItems = (items: SkillFileItem[], parentPath: string): TreeNode[] =>
    (items || []).map((item) => {
      const isDir = item.type === 'directory' || !!item.is_dir
      const path = item.path || [parentPath, item.name].filter(Boolean).join('/')
      return {
        name: item.name,
        path,
        isDir,
        size: item.size,
        children: isDir ? [] : undefined,
        loaded: !isDir,
      }
    })

  const loadRoot = async () => {
    if (!skillName) return
    setTreeLoading(true)
    try {
      const res = await listSkillFilesApi(skillName)
      setRootNodes(mapItems(res?.items || [], skillName))
      setExpanded(new Set())
      setActiveFile(null)
      setFileContent('')
      setFullscreenOpen(false)
    } catch (e: any) {
      toast.error(e.message || '加载文件列表失败')
      setRootNodes([])
    } finally {
      setTreeLoading(false)
    }
  }

  useEffect(() => {
    void loadRoot()
    setTab('files')
  }, [skillName])

  const loadChildren = async (node: TreeNode) => {
    if (!node.isDir || node.loaded) return
    try {
      const res = await listSkillFilesApi(node.path)
      const children = mapItems(res?.items || [], node.path)
      const patch = (list: TreeNode[]): TreeNode[] =>
        list.map((item) => {
          if (item.path === node.path) return { ...item, children, loaded: true }
          if (item.children?.length) return { ...item, children: patch(item.children) }
          return item
        })
      setRootNodes((prev) => patch(prev))
    } catch (e: any) {
      toast.error(e.message || '加载目录失败')
    }
  }

  const toggleDir = async (node: TreeNode) => {
    const next = new Set(expanded)
    if (next.has(node.path)) {
      next.delete(node.path)
      setExpanded(next)
      return
    }
    next.add(node.path)
    setExpanded(next)
    await loadChildren(node)
  }

  const openFile = async (node: TreeNode) => {
    if (node.isDir) {
      await toggleDir(node)
      return
    }
    setActiveFile(node)
    setFileLoading(true)
    try {
      const res = await readSkillFileApi(node.path)
      setFileContent(typeof res?.content === 'string' ? res.content : '')
    } catch (e: any) {
      toast.error(e.message || '读取文件失败')
      setFileContent('')
    } finally {
      setFileLoading(false)
    }
  }

  const loadSkillMd = async () => {
    setContentLoading(true)
    try {
      const res = await readSkillFileApi(`${skillName}/SKILL.md`)
      setSkillMdContent(typeof res?.content === 'string' ? res.content : '')
    } catch {
      setSkillMdContent('')
    } finally {
      setContentLoading(false)
    }
  }

  useEffect(() => {
    if (tab === 'content') void loadSkillMd()
  }, [tab, skillName])

  const currentPreviewText = tab === 'content' ? skillMdContent : fileContent
  const currentPreviewTitle = tab === 'content' ? 'SKILL.md' : activeFile?.name || '文件预览'

  const copyContent = async () => {
    if (!currentPreviewText) {
      toast.warning('请先选择文件查看内容后再复制')
      return
    }
    try {
      await copyToClipboard(currentPreviewText)
      toast.success('已复制')
    } catch {
      toast.error('复制失败，请手动选择文本复制')
    }
  }

  const openFullscreen = () => {
    if (!currentPreviewText) {
      toast.warning('请先选择文件查看内容后再全屏')
      return
    }
    setFullscreenOpen(true)
  }

  const renderTree = (nodes: TreeNode[], depth = 0) =>
    nodes.map((node) => {
      const isOpen = expanded.has(node.path)
      const isActive = !node.isDir && activeFile?.path === node.path
      return (
        <div key={node.path}>
          <button
            type="button"
            className={cn('skill-tree-row', isActive && 'is-active')}
            style={{ paddingLeft: 8 + depth * 14 }}
            onClick={() => void openFile(node)}
          >
            {node.isDir ? (
              <IconChevronRight size={14} className={cn('skill-tree-chevron', isOpen && 'is-open')} />
            ) : (
              <span className="skill-tree-chevron-spacer" />
            )}
            {node.isDir ? (
              isOpen ? (
                <IconFolderOpen size={15} className="skill-tree-folder-icon" />
              ) : (
                <IconFolder size={15} className="skill-tree-folder-icon" />
              )
            ) : (
              <IconFile size={15} className="skill-tree-file-icon" />
            )}
            <span className="truncate">{node.name}{node.isDir ? '/' : ''}</span>
          </button>
          {node.isDir && isOpen && node.children?.length ? renderTree(node.children, depth + 1) : null}
        </div>
      )
    })

  const previewTitle = activeFile?.name || '选择文件查看'
  const previewExt = activeFile?.name?.includes('.') ? activeFile.name.split('.').pop()?.toUpperCase() : '-'

  return (
    <aside className="skill-detail-panel">
      <div className="skill-detail-panel__header">
        <div className="min-w-0">
          <h3 className="skill-detail-panel__title">
            {skillName}
            {version ? <span className="skill-detail-panel__ver"> v{version}</span> : null}
          </h3>
        </div>
        <div className="skill-detail-panel__actions">
          {onEditContent ? (
            <Button size="sm" variant="bordered" colors="primary" onClick={onEditContent}>
              编辑
            </Button>
          ) : null}
          {onDelete ? (
            <Button size="sm" variant="bordered" colors="danger" onClick={onDelete}>
              删除
            </Button>
          ) : null}
          {onClose ? (
            <Button size="sm" variant="bordered" colors="neutral" onClick={onClose}>
              关闭
            </Button>
          ) : null}
        </div>
      </div>

      <div className="skill-detail-tabs">
        <button type="button" className={cn('skill-detail-tab', tab === 'files' && 'is-active')} onClick={() => setTab('files')}>
          文件结构
        </button>
        <button
          type="button"
          className={cn('skill-detail-tab', tab === 'content' && 'is-active')}
          onClick={() => setTab('content')}
        >
          整体内容
        </button>
      </div>

      {tab === 'files' ? (
        <>
          <div className="skill-detail-tree">
            <div className="skill-detail-tree__root">
              <IconFolder size={15} className="skill-tree-folder-icon" />
              <span className="truncate">{skillName}/</span>
            </div>
            {treeLoading ? <SectionLoading className="py-8" /> : rootNodes.length ? renderTree(rootNodes) : <Empty description="无文件" />}
          </div>

          <div className="skill-detail-preview">
            <div className="skill-detail-preview__head">
              <div className="min-w-0">
                <div className="skill-detail-preview__name truncate">{previewTitle}</div>
                <div className="skill-detail-preview__meta">
                  {formatSize(activeFile?.size)} · {previewExt || '-'}
                </div>
              </div>
              <div className="flex items-center gap-1">
                <Button size="sm" variant="light" colors="neutral" onClick={() => void copyContent()} disabled={!fileContent}>
                  <IconCopy size={14} />
                </Button>
                <Button size="sm" variant="light" colors="neutral" disabled={!fileContent} onClick={openFullscreen}>
                  <IconMaximize size={14} />
                  全屏查看
                </Button>
              </div>
            </div>
            <div className="skill-detail-preview__body">
              {fileLoading ? (
                <SectionLoading className="py-8" />
              ) : (
                <pre className="skill-detail-preview__code">{fileContent || '选择左侧文件查看内容'}</pre>
              )}
            </div>
          </div>
        </>
      ) : (
        <div className="skill-detail-preview skill-detail-preview--full">
          <div className="skill-detail-preview__head">
            <div className="skill-detail-preview__name">SKILL.md</div>
            <div className="flex items-center gap-1">
              <Button size="sm" variant="light" colors="neutral" onClick={() => void copyContent()} disabled={!skillMdContent}>
                <IconCopy size={14} />
                复制
              </Button>
              <Button size="sm" variant="light" colors="neutral" disabled={!skillMdContent} onClick={openFullscreen}>
                <IconMaximize size={14} />
                全屏查看
              </Button>
            </div>
          </div>
          <div className="skill-detail-preview__body">
            {contentLoading ? (
              <SectionLoading className="py-8" />
            ) : (
              <Textarea
                className="skill-detail-preview__textarea"
                rows={18}
                readOnly
                value={skillMdContent}
                placeholder="暂无 SKILL.md 内容"
              />
            )}
          </div>
        </div>
      )}

      <div className="skill-detail-meta">
        <div>
          <span>创建人</span>
          <strong>{author || '-'}</strong>
        </div>
        <div>
          <span>创建时间</span>
          <strong>{createdTime || '-'}</strong>
        </div>
        <div>
          <span>最后更新</span>
          <strong>{updatedTime || '-'}</strong>
        </div>
      </div>

      <Dialog
        open={fullscreenOpen}
        onOpenChange={setFullscreenOpen}
        size="lg"
        hideFooter
        hideCloseButton
        className="skill-file-fullscreen-dialog"
        title={currentPreviewTitle}
      >
        <div className="skill-file-fullscreen">
          <div className="skill-file-fullscreen__toolbar">
            <Button size="sm" variant="bordered" colors="primary" onClick={() => void copyContent()}>
              <IconCopy size={14} />
              复制内容
            </Button>
            <DialogClose>
              <Button size="sm" variant="bordered" colors="neutral" asIcon aria-label="关闭全屏">
                <IconX size={16} />
              </Button>
            </DialogClose>
          </div>
          <pre className="skill-file-fullscreen__code">{currentPreviewText}</pre>
        </div>
      </Dialog>
    </aside>
  )
}

export default SkillDetailPanel
