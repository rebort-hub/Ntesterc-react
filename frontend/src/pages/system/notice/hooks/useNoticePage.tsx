import { lazy, Suspense, useMemo, useRef } from 'react'
import { Controller } from 'react-hook-form'
import Input from '@ntestercui/Input'
import Select from '@ntestercui/Select'
import { Radio, RadioGroup } from '@ntestercui/RadioGroup'
import FormField from '@/components/business/FormField'
import SearchBar from '@/components/core/SearchBar'
import { isWangEditorEmpty } from '@/components/common/WangEditor/utils'
import { StatusTag } from '@/components/core/StatusTag'
import { confirm } from '@/utils/core/modal'
import {
  batchNoticeApi,
  createNoticeApi,
  deleteNoticeApi,
  getNoticeDetailApi,
  listNoticeApi,
  updateNoticeApi,
} from '@/api/system/notice'
import toast from '@/utils/core/toast'
import { useNoticeStore } from '@/store/useNoticeStore'
import { useCrudModal } from '@/hooks/useCrudModal'
import useFlatCrudPage from '@/hooks/useFlatCrudPage'
import { buildIndexColumn, buildOpColumn, renderStatusTag } from '@/utils/framework/tableHelpers'
import { NOTICE_TYPE_OPTIONS } from '@/constants/systemManage'
import { useForm } from 'react-hook-form'

const WangEditor = lazy(() => import('@/components/common/WangEditor'))

const DEFAULT_FORM = {
  notice_title: '',
  notice_type: '1',
  notice_content: '',
  status: '1',
  description: '',
}

const noticeTypeLabel = (v: string) => NOTICE_TYPE_OPTIONS.find((o) => o.value === v)?.label || v

const noticeTypeItems = NOTICE_TYPE_OPTIONS.map((o) => ({
  id: String(o.value),
  label: o.label,
  value: String(o.value),
}))

function refreshHeaderNotice() {
  useNoticeStore.getState().getNotice().catch(() => {})
}

export function useNoticePage() {
  const handlersRef = useRef<any>({})
  const searchForm = useForm({
    defaultValues: { notice_title: '', notice_type: '' },
  })

  const crud = useFlatCrudPage({
    listApi: listNoticeApi,
    deleteApi: deleteNoticeApi,
    patchStatusApi: batchNoticeApi,
    scrollX: 1500,
    buildColumns: ({ buildRowActions, pagination }) => [
      buildIndexColumn(pagination),
      { title: '公告标题', dataIndex: 'notice_title', width: 200, ellipsis: true },
      { title: '公告类型', dataIndex: 'notice_type', width: 100, render: noticeTypeLabel },
      { title: '状态', dataIndex: 'status', width: 88, render: renderStatusTag },
      { title: '创建时间', dataIndex: 'created_time', width: 168 },
      { title: '更新时间', dataIndex: 'updated_time', width: 168 },
      {
        ...buildOpColumn(280),
        render: (_: any, row: any) =>
          buildRowActions(row, [
            { key: 'detail', label: '详情', onClick: () => handlersRef.current.openDetail?.(row) },
            { key: 'edit', label: '编辑', onClick: () => handlersRef.current.openEdit?.(row) },
            {
              key: 'publish',
              label: '发布',
              disabled: row.status === '0',
              onClick: () => handlersRef.current.handlePublish?.(row),
            },
            {
              key: 'revoke',
              label: '撤销',
              disabled: row.status === '1',
              onClick: () => handlersRef.current.handleRevoke?.(row),
            },
            { key: 'delete', label: '删除', danger: true, onClick: () => handlersRef.current.handleDelete?.(row) },
          ]),
      },
    ],
  })

  const modal = useCrudModal({
    entityLabel: '公告',
    defaultForm: DEFAULT_FORM,
    getDetailApi: getNoticeDetailApi,
    createApi: createNoticeApi,
    updateApi: updateNoticeApi,
    onSuccess: async () => {
      await crud.loadData()
      refreshHeaderNotice()
    },
  })

  handlersRef.current = {
    openDetail: (row: any) => modal.openModal('detail', row),
    openEdit: (row: any) => modal.openModal('edit', row),
    handlePublish: (row: any) => {
      if (row.status === '0') return
      confirm({
        title: '发布确认',
        content: `确定发布「${row.notice_title}」？发布后将在右上角通知列表展示。`,
        onOk: async () => {
          await batchNoticeApi({ ids: [row.id], status: '0' })
          useNoticeStore.getState().clearReadState(row.id)
          toast.success('发布成功')
          await crud.loadData()
          refreshHeaderNotice()
        },
      })
    },
    handleRevoke: (row: any) => {
      if (row.status === '1') return
      confirm({
        title: '撤销确认',
        content: `确定撤销「${row.notice_title}」？撤销后将从右上角通知列表移除。`,
        onOk: async () => {
          await batchNoticeApi({ ids: [row.id], status: '1' })
          toast.success('已撤销发布')
          await crud.loadData()
          refreshHeaderNotice()
        },
      })
    },
    handleDelete: (row: any) => {
      confirm({
        title: '删除确认',
        content: `确定删除「${row.notice_title}」吗？`,
        okType: 'danger',
        onOk: async () => {
          await deleteNoticeApi([row.id])
          toast.success('删除成功')
          await crud.loadData()
          refreshHeaderNotice()
        },
      })
    },
  }

  const searchBar = useMemo(
    () => (
      <SearchBar
        form={searchForm}
        loading={crud.loading}
        onSearch={(values) => crud.handleSearch(values)}
        onReset={() => crud.handleResetSearch()}
        defaultValues={{ notice_title: '', notice_type: '' }}
      >
        <FormField name="公告标题" layout="compact">
          <Input placeholder="请输入公告标题" {...searchForm.register('notice_title')} />
        </FormField>
        <FormField name="公告类型" layout="compact">
          <Controller
            control={searchForm.control}
            name="notice_type"
            render={({ field }) => (
              <Select
                placeholder="请选择类型"
                value={field.value || undefined}
                onValueChange={(v) => field.onChange(v === '__all__' ? '' : v)}
                items={[{ id: '__all__', label: '全部', value: '__all__' }, ...noticeTypeItems]}
                className="w-full"
              />
            )}
          />
        </FormField>
      </SearchBar>
    ),
    [crud, searchForm],
  )

  const formContent = (
    <div className="space-y-1">
      <FormField name="公告标题" required showError={modal.form.formState.errors.notice_title} errorMsg="请输入公告标题">
        <Input
          placeholder="请输入公告标题"
          state={modal.form.formState.errors.notice_title ? 'error' : undefined}
          {...modal.form.register('notice_title', { required: true })}
        />
      </FormField>
      <FormField name="公告类型" required showError={modal.form.formState.errors.notice_type} errorMsg="请选择公告类型">
        <Controller
          control={modal.form.control}
          name="notice_type"
          rules={{ required: true }}
          render={({ field }) => (
            <Select
              placeholder="请选择类型"
              value={field.value}
              onValueChange={field.onChange}
              items={noticeTypeItems}
              className="w-full"
            />
          )}
        />
      </FormField>
      <FormField name="公告内容" required showError={modal.form.formState.errors.notice_content} errorMsg="请输入公告内容">
        <Controller
          control={modal.form.control}
          name="notice_content"
          rules={{
            required: true,
            validate: (value) => !isWangEditorEmpty(value) || '请输入公告内容',
          }}
          render={({ field }) => (
            <Suspense fallback={<div className="min-h-[360px] rounded-md border border-border/60 bg-muted/20" />}>
              <WangEditor
                key={modal.open ? `${modal.mode}-${modal.detail?.id ?? 'new'}` : 'closed'}
                value={field.value}
                onChange={field.onChange}
                placeholder="请输入公告内容"
                height={360}
              />
            </Suspense>
          )}
        />
      </FormField>
      <FormField name="状态">
        <Controller
          control={modal.form.control}
          name="status"
          render={({ field }) => (
            <RadioGroup orientation="horizontal" value={field.value} onValueChange={field.onChange}>
              <Radio value="0" id="notice-status-0">
                启用
              </Radio>
              <Radio value="1" id="notice-status-1">
                停用
              </Radio>
            </RadioGroup>
          )}
        />
      </FormField>
    </div>
  )

  const detailContent = (
    <div className="space-y-3 text-sm">
      <div>
        <div className="text-description mb-1">公告标题</div>
        <div>{modal.detail.notice_title}</div>
      </div>
      <div>
        <div className="text-description mb-1">公告类型</div>
        <div>{noticeTypeLabel(modal.detail.notice_type)}</div>
      </div>
      <div>
        <div className="text-description mb-1">状态</div>
        <StatusTag value={modal.detail.status} />
      </div>
      <div>
        <div className="text-description mb-1">公告内容</div>
        <div dangerouslySetInnerHTML={{ __html: modal.detail.notice_content || '' }} />
      </div>
      <div>
        <div className="text-description mb-1">创建时间</div>
        <div>{modal.detail.created_time}</div>
      </div>
      <div>
        <div className="text-description mb-1">更新时间</div>
        <div>{modal.detail.updated_time}</div>
      </div>
    </div>
  )

  return {
    ...crud,
    modal,
    searchBar,
    formContent,
    detailContent,
    onAdd: () => modal.openModal('create'),
  }
}

export default useNoticePage
