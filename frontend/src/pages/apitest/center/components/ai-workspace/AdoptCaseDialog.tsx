import { useCallback, useEffect, useState } from 'react'
import { ApiAutoCollectionAPI, ApiAutoFolderAPI } from '@/api/apitest'
import { fetchAiAdoptCases, type AiAdoptTargetType } from '@/api/apitest/aiWorkspace'
import { Button } from '@ntestercui/Button'
import Select from '@ntestercui/Select'
import { Dialog, DialogClose } from '@ntestercui/Dialog'
import FormField from '@/components/business/FormField'
import toast from '@/utils/core/toast'
import { unwrapArray } from '@/pages/apitest/utils'
import type { AiGeneratedCaseRow } from './types'

interface FolderRow {
  id: number
  name?: string
}

interface CollectionRow {
  id: number
  name?: string
}

interface AdoptCaseDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  projectId: number
  cases: AiGeneratedCaseRow[]
  draftId?: number | null
  onSuccess?: () => void
}

export function AdoptCaseDialog({
  open,
  onOpenChange,
  projectId,
  cases,
  draftId,
  onSuccess,
}: AdoptCaseDialogProps) {
  const [targetType, setTargetType] = useState<AiAdoptTargetType>('test_case')
  const [folderId, setFolderId] = useState('none')
  const [collectionId, setCollectionId] = useState('')
  const [folders, setFolders] = useState<FolderRow[]>([])
  const [collections, setCollections] = useState<CollectionRow[]>([])
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (!open) return
    setTargetType('test_case')
    setFolderId('none')
    setCollectionId('')
    void (async () => {
      try {
        const [folderRes, colRes] = await Promise.all([
          ApiAutoFolderAPI.listFolder({ project_id: projectId }),
          ApiAutoCollectionAPI.listCollection({ project_id: projectId }),
        ])
        setFolders(unwrapArray<FolderRow>(folderRes))
        setCollections(unwrapArray<CollectionRow>(colRes))
      } catch {
        setFolders([])
        setCollections([])
      }
    })()
  }, [open, projectId])

  const submit = useCallback(async () => {
    if (!cases.length) {
      toast.error('请选择要采纳的用例')
      return
    }
    if (targetType === 'collection' && !collectionId) {
      toast.error('请选择集合')
      return
    }
    setSubmitting(true)
    try {
      await fetchAiAdoptCases({
        project_id: projectId,
        target_type: targetType,
        folder_id: targetType === 'test_case' && folderId !== 'none' ? Number(folderId) : null,
        collection_id: targetType === 'collection' ? Number(collectionId) : null,
        cases,
        draft_id: draftId ?? undefined,
      })
      toast.success(`已采纳 ${cases.length} 条用例`)
      onOpenChange(false)
      onSuccess?.()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '采纳失败')
    } finally {
      setSubmitting(false)
    }
  }, [cases, collectionId, draftId, folderId, onOpenChange, onSuccess, projectId, targetType])

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title="采纳用例"
      size="md"
      footer={
        <div className="flex justify-end gap-3 px-3.5 pt-4">
          <DialogClose>
            <Button variant="bordered" colors="neutral">取消</Button>
          </DialogClose>
          <Button colors="primary" loading={submitting} onClick={() => void submit()}>
            确认采纳
          </Button>
        </div>
      }
    >
      <p className="api-ai-text-sm api-ai-mb-2">将采纳 {cases.length} 条已审核用例</p>
      <FormField name="保存位置" required>
        <Select
          value={targetType}
          onValueChange={(v) => setTargetType(v as AiAdoptTargetType)}
          items={[
            { id: 'test_case', label: '用例管理（模块目录）', value: 'test_case' },
            { id: 'collection', label: '集合管理（场景集合）', value: 'collection' },
          ]}
          className="w-full"
        />
      </FormField>
      {targetType === 'test_case' ? (
        <FormField name="模块目录">
          <Select
            placeholder="选择目录（可选）"
            value={folderId}
            onValueChange={setFolderId}
            items={[
              { id: 'none', label: '默认（不指定目录）', value: 'none' },
              ...folders.map((f) => ({
                id: String(f.id),
                label: String(f.name || `#${f.id}`),
                value: String(f.id),
              })),
            ]}
            className="w-full"
          />
        </FormField>
      ) : (
        <FormField name="目标集合" required>
          {collections.length ? (
            <Select
              placeholder="选择集合"
              value={collectionId}
              onValueChange={setCollectionId}
              items={collections.map((c) => ({
                id: String(c.id),
                label: String(c.name || `#${c.id}`),
                value: String(c.id),
              }))}
              className="w-full"
            />
          ) : (
            <p className="api-ai-text-secondary">暂无可用集合，请先在集合管理中创建</p>
          )}
        </FormField>
      )}
    </Dialog>
  )
}
