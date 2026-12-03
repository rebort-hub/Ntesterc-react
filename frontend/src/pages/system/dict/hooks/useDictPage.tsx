import { useMemo, useRef, useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import Input from '@ntestercui/Input'
import Textarea from '@ntestercui/Textarea'
import { Radio, RadioGroup } from '@ntestercui/RadioGroup'
import Select from '@ntestercui/Select'
import Tag from '@ntestercui/Tag'
import FormField from '@/components/business/FormField'
import SearchBar from '@/components/core/SearchBar'
import { StatusTag } from '@/components/core/StatusTag'
import { confirm } from '@/utils/core/modal'
import {
  batchDictTypeApi,
  createDictTypeApi,
  deleteDictTypeApi,
  getDictTypeDetailApi,
  listDictTypeApi,
  updateDictTypeApi,
} from '@/api/system/dict'
import toast from '@/utils/core/toast'
import { useCrudModal } from '@/hooks/useCrudModal'
import useFlatCrudPage from '@/hooks/useFlatCrudPage'
import { buildIndexColumn, buildOpColumn, renderStatusTag } from '@/utils/framework/tableHelpers'

const DEFAULT_FORM = { dict_name: '', dict_type: '', status: '0', description: '' }

export function useDictPage() {
  const handlersRef = useRef<any>({})
  const [dataDrawer, setDataDrawer] = useState({ open: false, dictTypeId: null as number | null, dictType: '', dictLabel: '' })
  const searchForm = useForm({ defaultValues: { dict_name: '', dict_type: '', status: '' } })

  const crud = useFlatCrudPage({
    listApi: listDictTypeApi,
    deleteApi: deleteDictTypeApi,
    patchStatusApi: batchDictTypeApi,
    buildColumns: ({ buildRowActions, pagination }) => [
      buildIndexColumn(pagination),
      { title: '字典名称', dataIndex: 'dict_name', width: 160, ellipsis: true },
      {
        title: '字典类型',
        dataIndex: 'dict_type',
        width: 180,
        render: (v: string) => (
          <Tag colors="primary" size="sm" bordered>
            {v}
          </Tag>
        ),
      },
      { title: '状态', dataIndex: 'status', width: 88, render: renderStatusTag },
      { title: '描述', dataIndex: 'description', width: 160, ellipsis: true },
      { title: '创建时间', dataIndex: 'created_time', width: 168 },
      { title: '更新时间', dataIndex: 'updated_time', width: 168 },
      {
        ...buildOpColumn(240),
        render: (_: any, row: any) =>
          buildRowActions(row, [
            { key: 'data', label: '字典数据', onClick: () => handlersRef.current.openData?.(row) },
            { key: 'detail', label: '详情', onClick: () => handlersRef.current.openDetail?.(row) },
            { key: 'edit', label: '编辑', onClick: () => handlersRef.current.openEdit?.(row) },
            { key: 'delete', label: '删除', danger: true, onClick: () => handlersRef.current.handleDelete?.(row) },
          ]),
      },
    ],
  })

  const modal = useCrudModal({
    entityLabel: '字典类型',
    defaultForm: DEFAULT_FORM,
    getDetailApi: getDictTypeDetailApi,
    createApi: createDictTypeApi,
    updateApi: updateDictTypeApi,
    onSuccess: crud.loadData,
  })

  handlersRef.current = {
    openData: (row: any) =>
      setDataDrawer({
        open: true,
        dictTypeId: row.id,
        dictType: row.dict_type,
        dictLabel: row.dict_name,
      }),
    openDetail: (row: any) => modal.openModal('detail', row),
    openEdit: (row: any) => modal.openModal('edit', row),
    handleDelete: (row: any) => {
      confirm({
        title: '删除确认',
        content: `确定删除「${row.dict_name}」吗？`,
        okType: 'danger',
        onOk: async () => {
          await deleteDictTypeApi([row.id])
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
        onSearch={(values) => crud.handleSearch(values)}
        onReset={() => crud.handleResetSearch()}
        defaultValues={{ dict_name: '', dict_type: '', status: '' }}
      >
        <FormField name="字典名称" layout="compact">
          <Input placeholder="请输入字典名称" {...searchForm.register('dict_name')} />
        </FormField>
        <FormField name="字典类型" layout="compact">
          <Input placeholder="请输入字典类型" {...searchForm.register('dict_type')} />
        </FormField>
        <FormField name="状态" layout="compact">
          <Controller
            control={searchForm.control}
            name="status"
            render={({ field }) => (
              <Select
                placeholder="全部状态"
                value={field.value || undefined}
                onValueChange={(v) => field.onChange(v === '__all__' ? '' : v)}
                items={[
                  { id: '__all__', label: '全部', value: '__all__' },
                  { id: '0', label: '启用', value: '0' },
                  { id: '1', label: '停用', value: '1' },
                ]}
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
      <FormField name="字典名称" required showError={modal.form.formState.errors.dict_name} errorMsg="请输入字典名称">
        <Input placeholder="请输入字典名称" {...modal.form.register('dict_name', { required: true })} />
      </FormField>
      <FormField name="字典类型" required showError={modal.form.formState.errors.dict_type} errorMsg="请输入字典类型">
        <Input
          placeholder="请输入字典类型"
          disabled={modal.mode === 'edit'}
          {...modal.form.register('dict_type', { required: true })}
        />
      </FormField>
      <FormField name="状态">
        <Controller
          control={modal.form.control}
          name="status"
          render={({ field }) => (
            <RadioGroup orientation="horizontal" value={field.value} onValueChange={field.onChange}>
              <Radio value="0" id="dict-status-0">
                启用
              </Radio>
              <Radio value="1" id="dict-status-1">
                停用
              </Radio>
            </RadioGroup>
          )}
        />
      </FormField>
      <FormField name="描述">
        <Textarea rows={2} className="w-full" placeholder="请输入描述" {...modal.form.register('description')} />
      </FormField>
    </div>
  )

  const detailContent = (
    <div className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
      <div>
        <div className="text-description mb-1">字典名称</div>
        <div>{modal.detail.dict_name}</div>
      </div>
      <div>
        <div className="text-description mb-1">字典类型</div>
        <Tag colors="primary" size="sm" bordered>
          {modal.detail.dict_type}
        </Tag>
      </div>
      <div>
        <div className="text-description mb-1">状态</div>
        <StatusTag value={modal.detail.status} />
      </div>
      <div className="sm:col-span-2">
        <div className="text-description mb-1">描述</div>
        <div>{modal.detail.description || '-'}</div>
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
    dataDrawer,
    closeDataDrawer: () => setDataDrawer((prev) => ({ ...prev, open: false })),
  }
}

export default useDictPage
