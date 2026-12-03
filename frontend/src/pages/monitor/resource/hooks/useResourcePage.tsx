import { useEffect, useMemo, useRef, useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import Input from '@ntestercui/Input'
import Select from '@ntestercui/Select'
import { Button } from '@ntestercui/Button'
import {
  IconFileExport,
  IconFolderPlus,
  IconLink,
  IconSettings,
  IconUpload,
} from '@tabler/icons-react'
import FormField from '@/components/business/FormField'
import SearchBar from '@/components/core/SearchBar'
import { confirm } from '@/utils/core/modal'
import toast from '@/utils/core/toast'
import { downloadBlob } from '@/utils/core/download'
import { resolveResourceUrl } from '@/utils/core/resourceUrl'
import { buildIndexColumn, buildOpColumn } from '@/utils/framework/tableHelpers'
import useFlatCrudPage from '@/hooks/useFlatCrudPage'
import {
  batchDeleteFileApi,
  createFileDirectoryApi,
  deleteFileApi,
  downloadFileApi,
  exportFileApi,
  FILE_TYPE_OPTIONS,
  FileTypeLabels,
  formatFileSize,
  getFileStatisticsApi,
  getStorageConfigApi,
  getStorageConfigDetailApi,
  moveFileApi,
  STORAGE_TYPE_OPTIONS,
  StorageTypeLabels,
  listFileApi,
  updateStorageConfigApi,
  uploadFileApi,
} from '@/api/monitor/file'

interface FileStatistics {
  total_count: number
  total_size: number
  type_stats: Array<{ file_type: string; count: number }>
  storage_stats: Array<{ storage_type: string; count: number }>
}

interface StorageConfigSummary {
  storage_type: string
  max_size: number
  allowed_extensions: string[]
}

const fileTypeItems = [
  { id: '__all__', label: '全部类型', value: '__all__' },
  ...FILE_TYPE_OPTIONS.map((o) => ({ id: o.value, label: o.label, value: o.value })),
]

const storageTypeItems = [
  { id: '__all__', label: '全部存储', value: '__all__' },
  ...STORAGE_TYPE_OPTIONS.map((o) => ({ id: o.value, label: o.label, value: o.value })),
]

const storageConfigTypeItems = STORAGE_TYPE_OPTIONS.map((o) => ({
  id: o.value,
  label: o.label,
  value: o.value,
}))

const boolItems = [
  { id: 'true', label: '是', value: 'true' },
  { id: 'false', label: '否', value: 'false' },
]

function toStorageConfigSummary(raw: unknown): StorageConfigSummary {
  const data = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {}
  return {
    storage_type: String(data.storage_type ?? 'local'),
    max_size: Number(data.max_size ?? 100),
    allowed_extensions: Array.isArray(data.allowed_extensions)
      ? data.allowed_extensions.map(String)
      : String(data.allowed_extensions ?? '')
          .split(',')
          .map((item) => item.trim())
          .filter(Boolean),
  }
}

function toStorageConfigFormValues(raw: unknown) {
  const data = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {}
  return {
    storage_type: String(data.storage_type ?? 'local'),
    max_size: Number(data.max_size ?? 100),
    allowed_extensions: Array.isArray(data.allowed_extensions)
      ? data.allowed_extensions.join(',')
      : String(data.allowed_extensions ?? ''),
    upload_local_path: String(data.upload_local_path ?? 'static/upload'),
    upload_url_prefix: String(data.upload_url_prefix ?? '/static/upload'),
    aliyun_oss_access_key: String(data.aliyun_oss_access_key ?? ''),
    aliyun_oss_secret_key: String(data.aliyun_oss_secret_key ?? ''),
    aliyun_oss_bucket: String(data.aliyun_oss_bucket ?? ''),
    aliyun_oss_endpoint: String(data.aliyun_oss_endpoint ?? ''),
    aliyun_oss_domain: String(data.aliyun_oss_domain ?? ''),
    tencent_cos_secret_id: String(data.tencent_cos_secret_id ?? ''),
    tencent_cos_secret_key: String(data.tencent_cos_secret_key ?? ''),
    tencent_cos_bucket: String(data.tencent_cos_bucket ?? ''),
    tencent_cos_region: String(data.tencent_cos_region ?? ''),
    tencent_cos_domain: String(data.tencent_cos_domain ?? ''),
    qiniu_access_key: String(data.qiniu_access_key ?? ''),
    qiniu_secret_key: String(data.qiniu_secret_key ?? ''),
    qiniu_bucket: String(data.qiniu_bucket ?? ''),
    qiniu_domain: String(data.qiniu_domain ?? ''),
    minio_endpoint: String(data.minio_endpoint ?? ''),
    minio_access_key: String(data.minio_access_key ?? ''),
    minio_secret_key: String(data.minio_secret_key ?? ''),
    minio_bucket: String(data.minio_bucket ?? ''),
    minio_secure: String(data.minio_secure ?? 'false'),
  }
}

function resolveFolderPath(row: { folder?: string; storage_key?: string }) {
  if (row.folder) return row.folder
  if (!row.storage_key) return ''
  const parts = row.storage_key.replace(/\\/g, '/').split('/')
  if (parts.length <= 1) return ''
  return parts.slice(0, -1).join('/')
}

export function useResourcePage() {
  const handlersRef = useRef<any>({})
  const uploadInputRef = useRef<HTMLInputElement>(null)
  const searchForm = useForm({ defaultValues: { name: '', file_type: '', storage_type: '' } })
  const configForm = useForm({
    defaultValues: toStorageConfigFormValues({}),
  })
  const createDirForm = useForm({ defaultValues: { parent_path: '', dir_name: '' } })
  const moveForm = useForm({ defaultValues: { target_folder: '' } })

  const [statistics, setStatistics] = useState({
    total_count: 0,
    total_size: 0,
    type_stats: [] as Array<{ file_type: string; count: number }>,
    storage_stats: [] as Array<{ storage_type: string; count: number }>,
  })
  const [storageConfig, setStorageConfig] = useState({
    storage_type: 'local',
    max_size: 100,
    allowed_extensions: [] as string[],
  })
  const [configOpen, setConfigOpen] = useState(false)
  const [configLoading, setConfigLoading] = useState(false)
  const storageType = configForm.watch('storage_type')
  const [uploading, setUploading] = useState(false)
  const [uploadFolder, setUploadFolder] = useState('')
  const [previewUrl, setPreviewUrl] = useState('')
  const [createDirOpen, setCreateDirOpen] = useState(false)
  const [createDirLoading, setCreateDirLoading] = useState(false)
  const [moveOpen, setMoveOpen] = useState(false)
  const [moveLoading, setMoveLoading] = useState(false)
  const [movingFile, setMovingFile] = useState<{ id: number; name: string } | null>(null)
  const [exporting, setExporting] = useState(false)
  const [exportQuery, setExportQuery] = useState<Record<string, unknown>>({})

  async function loadMeta() {
    const [statsRes, configRes] = await Promise.all([
      getFileStatisticsApi(),
      getStorageConfigApi(),
    ])

    if (statsRes && typeof statsRes === 'object') {
      const stats = statsRes as FileStatistics
      setStatistics({
        total_count: stats.total_count ?? 0,
        total_size: stats.total_size ?? 0,
        type_stats: stats.type_stats ?? [],
        storage_stats: stats.storage_stats ?? [],
      })
    }

    if (configRes) {
      setStorageConfig(toStorageConfigSummary(configRes))
    }
  }

  const crud = useFlatCrudPage({
    listApi: listFileApi,
    deleteApi: batchDeleteFileApi as (ids: number[]) => Promise<void>,
    enableBatchPatch: false,
    enableCreate: false,
    defaultPageSize: 20,
    scrollX: 1800,
    buildColumns: ({ buildRowActions, pagination }) => [
      buildIndexColumn(pagination),
      {
        title: '文件名',
        dataIndex: 'name',
        width: 220,
        ellipsis: true,
        render: (name: string, row: any) =>
          row.file_type === 'image' ? (
            <Button size="sm" variant="light" onClick={() => setPreviewUrl(resolveResourceUrl(row.url))}>
              {name}
            </Button>
          ) : (
            name
          ),
      },
      {
        title: '类型',
        dataIndex: 'file_type',
        width: 90,
        render: (v: string) => FileTypeLabels[v] || v,
      },
      {
        title: '大小',
        dataIndex: 'size',
        width: 100,
        render: (v: number) => formatFileSize(v),
      },
      {
        title: '存储',
        dataIndex: 'storage_type',
        width: 120,
        render: (v: string) => StorageTypeLabels[v] || v,
      },
      {
        title: '文件夹',
        dataIndex: 'folder',
        width: 160,
        ellipsis: true,
        render: (_: string, row: any) => resolveFolderPath(row) || '-',
      },
      { title: '上传者', dataIndex: 'uploader_name', width: 100, ellipsis: true },
      { title: '上传时间', dataIndex: 'created_time', width: 168 },
      {
        title: '访问',
        dataIndex: 'url',
        width: 80,
        render: (url: string) => {
          const resolved = resolveResourceUrl(url)
          return resolved ? (
            <a href={resolved} target="_blank" rel="noreferrer" className="text-primary inline-flex">
              <IconLink size={16} />
            </a>
          ) : (
            '-'
          )
        },
      },
      {
        ...buildOpColumn(220),
        render: (_: unknown, row: any) =>
          buildRowActions(row, [
            {
              key: 'download',
              label: '下载',
              onClick: () => handlersRef.current.handleDownload?.(row),
            },
            {
              key: 'move',
              label: '移动',
              onClick: () => handlersRef.current.handleOpenMove?.(row),
            },
            {
              key: 'delete',
              label: '删除',
              danger: true,
              onClick: () => handlersRef.current.handleDelete?.(row),
            },
          ]),
      },
    ],
  })

  async function handleDownload(row: any) {
    if (row.storage_type === 'local') {
      const blob = await downloadFileApi(row.id)
      downloadBlob(blob as Blob, row.name)
      return
    }
    window.open(resolveResourceUrl(row.url), '_blank')
  }

  function handleOpenMove(row: any) {
    setMovingFile({ id: row.id, name: row.name })
    moveForm.reset({ target_folder: resolveFolderPath(row) })
    setMoveOpen(true)
  }

  async function submitMove() {
    if (!movingFile) return
    const values = moveForm.getValues()
    if (!values.target_folder?.trim() && values.target_folder !== '') {
      // allow empty for root
    }
    setMoveLoading(true)
    try {
      await moveFileApi({
        id: movingFile.id,
        target_folder: values.target_folder?.trim() ?? '',
      })
      toast.success('移动成功')
      setMoveOpen(false)
      setMovingFile(null)
      moveForm.reset({ target_folder: '' })
      await crud.loadData()
    } finally {
      setMoveLoading(false)
    }
  }

  async function submitCreateDir() {
    const values = createDirForm.getValues()
    if (!values.dir_name?.trim()) {
      toast.warning('请输入文件夹名称')
      return
    }
    setCreateDirLoading(true)
    try {
      await createFileDirectoryApi({
        parent_path: values.parent_path?.trim() ?? '',
        dir_name: values.dir_name.trim(),
      })
      toast.success('文件夹创建成功')
      setCreateDirOpen(false)
      createDirForm.reset({ parent_path: '', dir_name: '' })
    } finally {
      setCreateDirLoading(false)
    }
  }

  async function handleExport() {
    setExporting(true)
    try {
      const blob = await exportFileApi(exportQuery)
      downloadBlob(blob as Blob, 'file_list.xlsx')
    } finally {
      setExporting(false)
    }
  }

  handlersRef.current = {
    handleDelete: (row: any) => {
      confirm({
        title: '删除确认',
        content: `确定删除「${row.name}」吗？`,
        okType: 'danger',
        onOk: async () => {
          await deleteFileApi(row.id)
          toast.success('删除成功')
          await crud.loadData()
          await loadMeta()
        },
      })
    },
    handleDownload,
    handleOpenMove,
  }

  useEffect(() => {
    loadMeta().catch(() => {})
  }, [])

  async function openConfigModal() {
    setConfigOpen(true)
    setConfigLoading(true)
    try {
      const detail = await getStorageConfigDetailApi()
      configForm.reset(toStorageConfigFormValues(detail))
    } finally {
      setConfigLoading(false)
    }
  }

  async function saveConfig() {
    const values = configForm.getValues()
    if (!values.storage_type) {
      toast.warning('请选择存储类型')
      return
    }
    setConfigLoading(true)
    try {
      const detail = await updateStorageConfigApi(values)
      toast.success('存储配置已更新')
      setConfigOpen(false)
      setStorageConfig(toStorageConfigSummary(detail))
      await loadMeta()
    } finally {
      setConfigLoading(false)
    }
  }

  async function handleUpload(file: File) {
    const formData = new FormData()
    formData.append('file', file)
    setUploading(true)
    try {
      await uploadFileApi(formData, uploadFolder.trim())
      toast.success('上传成功')
      await crud.loadData()
      await loadMeta()
    } finally {
      setUploading(false)
    }
  }

  const handleSearch = (values: Record<string, unknown>) => {
    const query = {
      ...values,
      file_type: values.file_type || undefined,
      storage_type: values.storage_type || undefined,
    }
    setExportQuery(query)
    crud.handleSearch(query)
  }

  const handleResetSearch = () => {
    setExportQuery({})
    crud.handleResetSearch()
  }

  const searchBar = useMemo(
    () => (
      <SearchBar
        form={searchForm}
        loading={crud.loading}
        onSearch={handleSearch}
        onReset={handleResetSearch}
        defaultValues={{ name: '', file_type: '', storage_type: '' }}
      >
        <FormField name="文件名" layout="compact">
          <Input placeholder="请输入文件名" {...searchForm.register('name')} />
        </FormField>
        <FormField name="文件类型" layout="compact">
          <Controller
            control={searchForm.control}
            name="file_type"
            render={({ field }) => (
              <Select
                placeholder="全部类型"
                value={field.value || '__all__'}
                onValueChange={(v) => field.onChange(v === '__all__' ? '' : v)}
                items={fileTypeItems}
                className="w-full"
              />
            )}
          />
        </FormField>
        <FormField name="存储方式" layout="compact">
          <Controller
            control={searchForm.control}
            name="storage_type"
            render={({ field }) => (
              <Select
                placeholder="全部存储"
                value={field.value || '__all__'}
                onValueChange={(v) => field.onChange(v === '__all__' ? '' : v)}
                items={storageTypeItems}
                className="w-full"
              />
            )}
          />
        </FormField>
      </SearchBar>
    ),
    [crud.loading, searchForm],
  )

  const statsBar = (
    <div className="file-stats-bar">
      <div className="file-stat-item file-stat-item--primary">
        <div className="file-stat-value">{statistics.total_count}</div>
        <div className="file-stat-label">文件总数</div>
      </div>
      <div className="file-stat-item file-stat-item--secondary">
        <div className="file-stat-value">{formatFileSize(statistics.total_size)}</div>
        <div className="file-stat-label">总大小</div>
      </div>
      <div className="file-stat-item file-stat-item--warning">
        <div className="file-stat-value">
          {StorageTypeLabels[storageConfig.storage_type] || storageConfig.storage_type}
        </div>
        <div className="file-stat-label">当前存储</div>
      </div>
      <div className="file-stat-item file-stat-item--accent">
        <div className="file-stat-value">{storageConfig.max_size} MB</div>
        <div className="file-stat-label">大小限制</div>
      </div>
    </div>
  )

  const toolbarExtra = (
    <div className="flex flex-wrap items-center gap-2">
      <Input
        placeholder="上传目录（可选）"
        value={uploadFolder}
        onChange={(e) => setUploadFolder(e.target.value)}
        className="w-44"
      />
      <input
        ref={uploadInputRef}
        type="file"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0]
          if (file) void handleUpload(file)
          e.target.value = ''
        }}
      />
      <Button size="sm" disabled={uploading} onClick={() => uploadInputRef.current?.click()}>
        <IconUpload size={16} />
        {uploading ? '上传中…' : '上传文件'}
      </Button>
      {storageConfig.storage_type === 'local' ? (
        <Button size="sm" variant="bordered" colors="secondary" onClick={() => setCreateDirOpen(true)}>
          <IconFolderPlus size={16} />
          创建文件夹
        </Button>
      ) : null}
      <Button size="sm" variant="bordered" colors="primary" disabled={exporting} onClick={() => void handleExport()}>
        <IconFileExport size={16} />
        {exporting ? '导出中…' : '导出'}
      </Button>
      <Button size="sm" variant="bordered" colors="warning" onClick={() => void openConfigModal()}>
        <IconSettings size={16} />
        存储配置
      </Button>
    </div>
  )

  const configFormContent = (
    <div className="space-y-1">
      <FormField name="存储类型" required>
        <Controller
          control={configForm.control}
          name="storage_type"
          render={({ field }) => (
            <Select
              value={field.value || undefined}
              onValueChange={field.onChange}
              items={storageConfigTypeItems}
              className="w-full"
            />
          )}
        />
      </FormField>
      <FormField name="单文件限制(MB)" required>
        <Input
          type="number"
          min={1}
          max={1024}
          {...configForm.register('max_size', { valueAsNumber: true })}
        />
      </FormField>
      <FormField name="允许扩展名">
        <Input placeholder="逗号分隔，如 jpg,png,pdf" {...configForm.register('allowed_extensions')} />
      </FormField>
      {storageType === 'local' ? (
        <>
          <FormField name="本地存储路径">
            <Input placeholder="static/upload" {...configForm.register('upload_local_path')} />
          </FormField>
          <FormField name="访问 URL 前缀">
            <Input placeholder="/static/upload" {...configForm.register('upload_url_prefix')} />
          </FormField>
        </>
      ) : null}
      {storageType === 'aliyun_oss' ? (
        <>
          <FormField name="AccessKey"><Input {...configForm.register('aliyun_oss_access_key')} /></FormField>
          <FormField name="SecretKey"><Input type="password" {...configForm.register('aliyun_oss_secret_key')} /></FormField>
          <FormField name="Bucket"><Input {...configForm.register('aliyun_oss_bucket')} /></FormField>
          <FormField name="Endpoint"><Input {...configForm.register('aliyun_oss_endpoint')} /></FormField>
          <FormField name="自定义域名"><Input {...configForm.register('aliyun_oss_domain')} /></FormField>
        </>
      ) : null}
      {storageType === 'tencent_cos' ? (
        <>
          <FormField name="SecretId"><Input {...configForm.register('tencent_cos_secret_id')} /></FormField>
          <FormField name="SecretKey"><Input type="password" {...configForm.register('tencent_cos_secret_key')} /></FormField>
          <FormField name="Bucket"><Input {...configForm.register('tencent_cos_bucket')} /></FormField>
          <FormField name="Region"><Input {...configForm.register('tencent_cos_region')} /></FormField>
          <FormField name="自定义域名"><Input {...configForm.register('tencent_cos_domain')} /></FormField>
        </>
      ) : null}
      {storageType === 'qiniu' ? (
        <>
          <FormField name="AccessKey"><Input {...configForm.register('qiniu_access_key')} /></FormField>
          <FormField name="SecretKey"><Input type="password" {...configForm.register('qiniu_secret_key')} /></FormField>
          <FormField name="Bucket"><Input {...configForm.register('qiniu_bucket')} /></FormField>
          <FormField name="域名"><Input {...configForm.register('qiniu_domain')} /></FormField>
        </>
      ) : null}
      {storageType === 'minio' ? (
        <>
          <FormField name="Endpoint"><Input {...configForm.register('minio_endpoint')} /></FormField>
          <FormField name="AccessKey"><Input {...configForm.register('minio_access_key')} /></FormField>
          <FormField name="SecretKey"><Input type="password" {...configForm.register('minio_secret_key')} /></FormField>
          <FormField name="Bucket"><Input {...configForm.register('minio_bucket')} /></FormField>
          <FormField name="启用 HTTPS">
            <Controller
              control={configForm.control}
              name="minio_secure"
              render={({ field }) => (
                <Select
                  value={field.value || 'false'}
                  onValueChange={field.onChange}
                  items={boolItems}
                  className="w-full"
                />
              )}
            />
          </FormField>
        </>
      ) : null}
    </div>
  )

  const createDirFormContent = (
    <div className="space-y-1">
      <FormField name="父目录路径">
        <Input placeholder="留空表示根目录，如 images/docs" {...createDirForm.register('parent_path')} />
      </FormField>
      <FormField name="文件夹名称" required>
        <Input placeholder="请输入文件夹名称" {...createDirForm.register('dir_name')} />
      </FormField>
    </div>
  )

  const moveFormContent = (
    <FormField name="目标文件夹">
      <Input placeholder="留空表示根目录，如 images/2026" {...moveForm.register('target_folder')} />
    </FormField>
  )

  return {
    ...crud,
    handleSearch,
    handleResetSearch,
    searchBar,
    statsBar,
    toolbarExtra,
    configOpen,
    configLoading,
    configFormContent,
    closeConfig: () => setConfigOpen(false),
    saveConfig,
    createDirOpen,
    createDirLoading,
    createDirFormContent,
    closeCreateDir: () => {
      setCreateDirOpen(false)
      createDirForm.reset({ parent_path: '', dir_name: '' })
    },
    submitCreateDir,
    moveOpen,
    moveLoading,
    moveFormContent,
    movingFileName: movingFile?.name ?? '',
    closeMove: () => {
      setMoveOpen(false)
      setMovingFile(null)
      moveForm.reset({ target_folder: '' })
    },
    submitMove,
    previewUrl,
    closePreview: () => setPreviewUrl(''),
    onAdd: undefined,
  }
}

export default useResourcePage
