import { useEffect, useMemo, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { Button } from '@ntestercui/Button'
import Input from '@ntestercui/Input'
import Textarea from '@ntestercui/Textarea'
import Empty from '@ntestercui/Empty'
import { Dialog, DialogClose } from '@ntestercui/Dialog'
import FormField from '@/components/business/FormField'
import { AppTable } from '@/components/core/tables'
import { SectionLoading } from '@/components/common/LoadingSpinner'
import { confirm } from '@/utils/core/modal'
import {
  createDatasetApi,
  deleteDatasetsApi,
  deleteDocumentsApi,
  listDatasetsApi,
  listDocumentsApi,
  parseDocumentsApi,
  updateDatasetApi,
  uploadDocumentsApi,
} from '@/api/ai/ragflow'
import toast from '@/utils/core/toast'
import DatasetAuthDialog from '@/components/ai/DatasetAuthDialog'
import { buildRowActions } from '@/utils/framework/tableHelpers'
import '@/styles/modules/system/page.css'
import '@/styles/modules/ai/page.css'

function KnowledgePage() {
  const [loadingDatasets, setLoadingDatasets] = useState(false)
  const [datasets, setDatasets] = useState<any[]>([])
  const [activeDatasetId, setActiveDatasetId] = useState('')
  const [loadingDocs, setLoadingDocs] = useState(false)
  const [documents, setDocuments] = useState<any[]>([])
  const [datasetDialogVisible, setDatasetDialogVisible] = useState(false)
  const [datasetSaving, setDatasetSaving] = useState(false)
  const [authVisible, setAuthVisible] = useState(false)
  const uploadInputRef = useRef<HTMLInputElement>(null)

  const datasetForm = useForm({
    defaultValues: { id: '', name: '', description: '' },
  })

  const activeDataset = useMemo(
    () => datasets.find((d) => d.id === activeDatasetId),
    [datasets, activeDatasetId],
  )

  const loadDatasets = async () => {
    setLoadingDatasets(true)
    try {
      const res = (await listDatasetsApi({ page: 1, page_size: 200 })) as any
      const items = res?.data || res?.items || (Array.isArray(res) ? res : [])
      setDatasets(items)
      if (!activeDatasetId && items[0]) {
        setActiveDatasetId(items[0].id || items[0].dataset_id)
      }
    } catch (e: any) {
      toast.error(e.message || '加载数据集失败')
    } finally {
      setLoadingDatasets(false)
    }
  }

  const loadDocuments = async (datasetId = activeDatasetId) => {
    if (!datasetId) return
    setLoadingDocs(true)
    try {
      const res = (await listDocumentsApi(datasetId, { page: 1, page_size: 100 })) as any
      setDocuments(res?.data || res?.items || (Array.isArray(res) ? res : []))
    } catch (e: any) {
      toast.error(e.message || '加载文档失败')
    } finally {
      setLoadingDocs(false)
    }
  }

  useEffect(() => {
    void loadDatasets()
  }, [])

  useEffect(() => {
    if (activeDatasetId) void loadDocuments(activeDatasetId)
  }, [activeDatasetId])

  const openDatasetDialog = (row?: any) => {
    datasetForm.reset(
      row
        ? { id: row.id, name: row.name, description: row.description || '' }
        : { id: '', name: '', description: '' },
    )
    setDatasetDialogVisible(true)
  }

  const saveDataset = datasetForm.handleSubmit(async (values) => {
    if (!values.name.trim()) {
      toast.warning('请输入名称')
      return
    }
    setDatasetSaving(true)
    try {
      if (values.id) {
        await updateDatasetApi(values.id, {
          name: values.name,
          description: values.description,
        })
      } else {
        await createDatasetApi({
          name: values.name,
          description: values.description,
        })
      }
      setDatasetDialogVisible(false)
      await loadDatasets()
      toast.success('保存成功')
    } finally {
      setDatasetSaving(false)
    }
  })

  const removeDataset = () => {
    if (!activeDatasetId) return
    confirm({
      title: '删除确认',
      content: '确定删除该数据集？',
      okType: 'danger',
      onOk: async () => {
        await deleteDatasetsApi({ ids: [activeDatasetId] })
        setActiveDatasetId('')
        setDocuments([])
        await loadDatasets()
        toast.success('删除成功')
      },
    })
  }

  const uploadDocument = async (file: File) => {
    if (!activeDatasetId) return
    const fd = new FormData()
    fd.append('file', file)
    await uploadDocumentsApi(activeDatasetId, fd)
    await loadDocuments()
    toast.success('上传成功')
  }

  const handleUploadChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files
    if (!files?.length) return
    try {
      for (const file of Array.from(files)) {
        await uploadDocument(file)
      }
    } catch (err: any) {
      toast.error(err.message || '上传失败')
    } finally {
      e.target.value = ''
    }
  }

  const parseDoc = async (row: any) => {
    if (!activeDatasetId) return
    await parseDocumentsApi(activeDatasetId, { document_ids: [row.id] })
    await loadDocuments()
    toast.success('已开始解析')
  }

  const deleteDoc = (row: any) => {
    if (!activeDatasetId) return
    confirm({
      title: '删除确认',
      content: `删除文档「${row.name}」？`,
      okType: 'danger',
      onOk: async () => {
        await deleteDocumentsApi(activeDatasetId, { ids: [row.id] })
        await loadDocuments()
        toast.success('删除成功')
      },
    })
  }

  const docColumns = [
    { title: '序号', width: 60, render: (_: any, __: any, i: number) => i + 1 },
    { title: '文件名', dataIndex: 'name', ellipsis: true },
    { title: '解析状态', dataIndex: 'run', width: 120 },
    { title: '切片数', dataIndex: 'chunk_count', width: 90 },
    {
      title: '操作',
      width: 160,
      render: (_: any, row: any) =>
        buildRowActions(row, [
          { key: 'parse', label: '解析', onClick: () => void parseDoc(row) },
          { key: 'delete', label: '删除', danger: true, onClick: () => deleteDoc(row) },
        ]),
    },
  ]

  return (
    <div className="system-page knowledge-page">
      <div className="knowledge-layout">
        <aside className="knowledge-aside">
          <div className="knowledge-aside-toolbar">
            <span>数据集</span>
            <Button size="sm" variant="light" onClick={() => openDatasetDialog()}>
              新建
            </Button>
          </div>
          {loadingDatasets ? (
            <SectionLoading className="py-8" />
          ) : (
            <div className="knowledge-dataset-list">
              {datasets.map((item) => (
                <div
                  key={item.id}
                  className={`knowledge-dataset-item ${activeDatasetId === item.id ? 'active' : ''}`}
                  onClick={() => setActiveDatasetId(item.id)}
                >
                  <div className="knowledge-dataset-name">{item.name}</div>
                  <div className="knowledge-dataset-meta">文档 {item.document_count ?? 0}</div>
                </div>
              ))}
              {!datasets.length ? <Empty description="暂无数据集" /> : null}
            </div>
          )}
        </aside>

        <main className="knowledge-main">
          {!activeDatasetId ? (
            <Empty description="请选择左侧数据集" />
          ) : (
            <>
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <span className="font-medium">{activeDataset?.name}</span>
                <Button size="sm" variant="light" onClick={() => openDatasetDialog(activeDataset)}>
                  编辑
                </Button>
                {activeDataset?.can_manage ? (
                  <Button size="sm" variant="light" onClick={() => setAuthVisible(true)}>
                    权限
                  </Button>
                ) : null}
                <Button size="sm" variant="light" colors="danger" onClick={removeDataset}>
                  删除
                </Button>
                <Button size="sm" onClick={() => uploadInputRef.current?.click()}>
                  上传文档
                </Button>
                <input
                  ref={uploadInputRef}
                  type="file"
                  multiple
                  className="hidden"
                  onChange={(e) => void handleUploadChange(e)}
                />
                <Button size="sm" variant="bordered" colors="neutral" onClick={() => void loadDocuments()}>
                  刷新
                </Button>
              </div>

              <AppTable
                rowKey="id"
                loading={loadingDocs}
                columns={docColumns}
                dataSource={documents}
              />
            </>
          )}
        </main>
      </div>

      <Dialog
        open={datasetDialogVisible}
        onOpenChange={(open) => {
          if (!open) setDatasetDialogVisible(false)
        }}
        title={datasetForm.watch('id') ? '编辑数据集' : '新建数据集'}
        hideFooter
        footer={
          <div className="flex justify-end gap-2 px-3.5 pt-3">
            <DialogClose>
              <Button colors="neutral" variant="light" disabled={datasetSaving}>
                取消
              </Button>
            </DialogClose>
            <Button disabled={datasetSaving} onClick={() => void saveDataset()}>
              {datasetSaving ? '保存中…' : '确定'}
            </Button>
          </div>
        }
      >
        <div className="space-y-1">
          <FormField name="名称" required>
            <Input placeholder="数据集名称" {...datasetForm.register('name', { required: true })} />
          </FormField>
          <FormField name="描述">
            <Textarea rows={3} className="w-full" {...datasetForm.register('description')} />
          </FormField>
        </div>
      </Dialog>

      <DatasetAuthDialog
        open={authVisible}
        datasetId={activeDatasetId}
        onClose={() => setAuthVisible(false)}
      />
    </div>
  )
}

export default KnowledgePage
