import { useMemo, useRef } from 'react'
import { Controller, useForm } from 'react-hook-form'
import Input from '@ntestercui/Input'
import Select from '@ntestercui/Select'
import Tag from '@ntestercui/Tag'
import FormField from '@/components/business/FormField'
import SearchBar from '@/components/core/SearchBar'
import { confirm } from '@/utils/core/modal'
import { deleteLogApi, getLogDetailApi, listLogApi } from '@/api/system/log'
import toast from '@/utils/core/toast'
import { useCrudModal } from '@/hooks/useCrudModal'
import useFlatCrudPage from '@/hooks/useFlatCrudPage'
import { buildIndexColumn, buildOpColumn } from '@/utils/framework/tableHelpers'

function logTypeLabel(type: number) {
  if (type === 1) return '登录日志'
  if (type === 2) return '操作日志'
  return type ?? '-'
}

function renderLogTypeTag(type: number) {
  return (
    <Tag colors={type === 1 ? 'secondary' : 'primary'} size="sm" bordered>
      {logTypeLabel(type)}
    </Tag>
  )
}

function renderUserName(user: any) {
  return user?.name || '-'
}

function formatJsonText(value: any) {
  if (value == null || value === '') return '-'
  try {
    const parsed = typeof value === 'string' ? JSON.parse(value) : value
    return JSON.stringify(parsed, null, 2)
  } catch {
    return String(value)
  }
}

interface JsonBlockProps {
  value: any
  maxHeight?: number
}

function JsonBlock({ value, maxHeight = 140 }: JsonBlockProps) {
  const text = formatJsonText(value)
  if (text === '-') return text

  return (
    <pre
      className="bg-neutral-50 dark:bg-neutral-900 m-0 overflow-auto rounded-md p-2 text-xs break-all whitespace-pre-wrap"
      style={{ maxHeight }}
    >
      {text}
    </pre>
  )
}

const logTypeItems = [
  { id: '__all__', label: '全部', value: '__all__' },
  { id: '1', label: '登录日志', value: '1' },
  { id: '2', label: '操作日志', value: '2' },
]

export function useLogPage() {
  const handlersRef = useRef<any>({})
  const searchForm = useForm({ defaultValues: { type: '', request_path: '' } })

  const crud = useFlatCrudPage({
    listApi: listLogApi,
    deleteApi: deleteLogApi,
    patchStatusApi: null,
    enableBatchPatch: false,
    scrollX: 2240,
    buildColumns: ({ buildRowActions, pagination }) => [
      buildIndexColumn(pagination),
      { title: '日志类型', dataIndex: 'type', width: 100, render: renderLogTypeTag },
      { title: '请求路径', dataIndex: 'request_path', width: 200, ellipsis: true },
      { title: '请求方式', dataIndex: 'request_method', width: 90 },
      { title: '状态码', dataIndex: 'response_code', width: 88 },
      { title: 'IP', dataIndex: 'request_ip', width: 130, ellipsis: true },
      { title: '登录地点', dataIndex: 'login_location', width: 140, ellipsis: true },
      { title: '处理时间', dataIndex: 'process_time', width: 100 },
      { title: '浏览器', dataIndex: 'request_browser', width: 140, ellipsis: true },
      { title: '系统', dataIndex: 'request_os', width: 100, ellipsis: true },
      { title: '描述', dataIndex: 'description', width: 140, ellipsis: true },
      { title: '创建时间', dataIndex: 'created_time', width: 168 },
      {
        title: '创建人',
        dataIndex: 'created_by',
        width: 100,
        ellipsis: true,
        render: renderUserName,
      },
      {
        title: '更新人',
        dataIndex: 'updated_by',
        width: 100,
        ellipsis: true,
        render: renderUserName,
      },
      {
        ...buildOpColumn(120),
        render: (_: any, row: any) =>
          buildRowActions(row, [
            { key: 'detail', label: '详情', onClick: () => handlersRef.current.openDetail?.(row) },
            { key: 'delete', label: '删除', danger: true, onClick: () => handlersRef.current.handleDelete?.(row) },
          ]),
      },
    ],
  })

  const modal = useCrudModal({
    entityLabel: '日志',
    defaultForm: {},
    getDetailApi: getLogDetailApi,
    createApi: async () => {},
    updateApi: async () => {},
    onSuccess: crud.loadData,
  })

  handlersRef.current = {
    openDetail: (row: any) => modal.openModal('detail', row),
    handleDelete: (row: any) => {
      confirm({
        title: '删除确认',
        content: '确定删除该日志吗？',
        okType: 'danger',
        onOk: async () => {
          await deleteLogApi([row.id])
          toast.success('删除成功')
          await crud.loadData()
        },
      })
    },
  }

  const searchBar = useMemo(
    () => (
      <SearchBar
        form={searchForm}
        loading={crud.loading}
        onSearch={(values) => {
          const next = { ...values }
          if (next.type) next.type = Number(next.type)
          crud.handleSearch(next)
        }}
        onReset={() => crud.handleResetSearch()}
        defaultValues={{ type: '', request_path: '' }}
      >
        <FormField name="日志类型" layout="compact">
          <Controller
            control={searchForm.control}
            name="type"
            render={({ field }) => (
              <Select
                placeholder="请选择类型"
                value={field.value || undefined}
                onValueChange={(v) => field.onChange(v === '__all__' ? '' : v)}
                items={logTypeItems}
                className="w-full"
              />
            )}
          />
        </FormField>
        <FormField name="请求路径" layout="compact">
          <Input placeholder="请输入请求路径" {...searchForm.register('request_path')} />
        </FormField>
      </SearchBar>
    ),
    [crud, searchForm],
  )

  const detailContent = (
    <div className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
      <div>
        <div className="text-description mb-1">日志类型</div>
        {renderLogTypeTag(modal.detail.type)}
      </div>
      <div>
        <div className="text-description mb-1">响应状态码</div>
        <div>{modal.detail.response_code ?? '-'}</div>
      </div>
      <div className="sm:col-span-2">
        <div className="text-description mb-1">请求路径</div>
        <div>{modal.detail.request_path || '-'}</div>
      </div>
      <div>
        <div className="text-description mb-1">请求方法</div>
        <div>{modal.detail.request_method || '-'}</div>
      </div>
      <div>
        <div className="text-description mb-1">请求IP</div>
        <div>{modal.detail.request_ip || '-'}</div>
      </div>
      <div>
        <div className="text-description mb-1">处理时间</div>
        <div>{modal.detail.process_time || '-'}</div>
      </div>
      <div>
        <div className="text-description mb-1">登录地点</div>
        <div>{modal.detail.login_location || '-'}</div>
      </div>
      <div>
        <div className="text-description mb-1">浏览器</div>
        <div>{modal.detail.request_browser || '-'}</div>
      </div>
      <div>
        <div className="text-description mb-1">操作系统</div>
        <div>{modal.detail.request_os || '-'}</div>
      </div>
      <div className="sm:col-span-2">
        <div className="text-description mb-1">请求参数</div>
        <JsonBlock value={modal.detail.request_payload} maxHeight={80} />
      </div>
      <div className="sm:col-span-2">
        <div className="text-description mb-1">响应数据</div>
        <JsonBlock value={modal.detail.response_json} maxHeight={140} />
      </div>
      <div className="sm:col-span-2">
        <div className="text-description mb-1">描述</div>
        <div>{modal.detail.description || '-'}</div>
      </div>
      <div>
        <div className="text-description mb-1">创建人</div>
        <div>{renderUserName(modal.detail.created_by)}</div>
      </div>
      <div>
        <div className="text-description mb-1">更新人</div>
        <div>{renderUserName(modal.detail.updated_by)}</div>
      </div>
      <div>
        <div className="text-description mb-1">创建时间</div>
        <div>{modal.detail.created_time || '-'}</div>
      </div>
      <div>
        <div className="text-description mb-1">更新时间</div>
        <div>{modal.detail.updated_time || '-'}</div>
      </div>
    </div>
  )

  return {
    ...crud,
    modal,
    searchBar,
    detailContent,
    onAdd: undefined,
  }
}

export default useLogPage
