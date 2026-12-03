import { useCallback, useMemo, useRef } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { Drawer, DrawerClose } from '@ntestercui/Drawer'
import Input from '@ntestercui/Input'
import Textarea from '@ntestercui/Textarea'
import NumberInput from '@ntestercui/NumberInput'
import { Radio, RadioGroup } from '@ntestercui/RadioGroup'
import Select from '@ntestercui/Select'
import Switch from '@ntestercui/Switch'
import Tag from '@ntestercui/Tag'
import { Button } from '@ntestercui/Button'
import FormField from '@/components/business/FormField'
import SearchBar from '@/components/core/SearchBar'
import { StatusTag, YesNoTag } from '@/components/core/StatusTag'
import FlatPage from '@/components/core/FlatPage'
import { confirm } from '@/utils/core/modal'
import {
  batchDictDataApi,
  createDictDataApi,
  deleteDictDataApi,
  getDictDataDetailApi,
  listDictDataApi,
  updateDictDataApi,
} from '@/api/system/dict'
import toast from '@/utils/core/toast'
import { useCrudModal } from '@/hooks/useCrudModal'
import useFlatCrudPage from '@/hooks/useFlatCrudPage'
import { bindNumberInputField } from '@/utils/core/formNumber'
import { buildIndexColumn, buildOpColumn, renderStatusTag } from '@/utils/framework/tableHelpers'
import { CssClassSelect, ListClassSelect } from './DictStyleSelect'
import '@/styles/modules/system/dict-drawer.css'

const DEFAULT_FORM = {
  dict_label: '',
  dict_value: '',
  dict_type: '',
  dict_type_id: undefined as number | undefined,
  dict_sort: 1,
  css_class: '',
  list_class: '',
  is_default: false,
  status: '0',
  description: '',
}

interface DictDataDrawerProps {
  open?: boolean
  dictTypeId?: number | null
  dictType?: string
  dictLabel?: string
  onClose?: () => void
}

function DictDataDrawer({ open, dictTypeId, dictType, dictLabel, onClose }: DictDataDrawerProps) {
  const handlersRef = useRef<any>({})
  const searchForm = useForm({ defaultValues: { dict_label: '', status: '' } })

  const listApi = useCallback(
    (params: any) =>
      listDictDataApi({
        dict_type_id: dictTypeId,
        dict_type: dictType,
        ...params,
      }),
    [dictTypeId, dictType],
  )

  const crud = useFlatCrudPage({
    listApi,
    deleteApi: deleteDictDataApi,
    patchStatusApi: batchDictDataApi,
    defaultPageSize: 20,
    scrollX: 1600,
    buildColumns: ({ buildRowActions, pagination }) => [
      buildIndexColumn(pagination),
      { title: '标签', dataIndex: 'dict_label', width: 150, ellipsis: true },
      { title: '状态', dataIndex: 'status', width: 100, render: renderStatusTag },
      {
        title: '类型',
        dataIndex: 'dict_type',
        width: 180,
        ellipsis: true,
        render: (v: string) => (
          <Tag colors="primary" size="sm" bordered>
            {v}
          </Tag>
        ),
      },
      { title: '值', dataIndex: 'dict_value', width: 120, ellipsis: true },
      { title: '样式属性', dataIndex: 'css_class', width: 120, ellipsis: true },
      { title: '列表类样式', dataIndex: 'list_class', width: 120, ellipsis: true },
      { title: '排序', dataIndex: 'dict_sort', width: 72 },
      {
        title: '是否默认',
        dataIndex: 'is_default',
        width: 100,
        render: (v: boolean) => <YesNoTag value={v} />,
      },
      { title: '描述', dataIndex: 'description', width: 120, ellipsis: true },
      { title: '创建时间', dataIndex: 'created_time', width: 168 },
      { title: '更新时间', dataIndex: 'updated_time', width: 168 },
      {
        ...buildOpColumn(220),
        render: (_: any, row: any) =>
          buildRowActions(row, [
            { key: 'detail', label: '详情', onClick: () => handlersRef.current.openDetail?.(row) },
            { key: 'edit', label: '编辑', onClick: () => handlersRef.current.openEdit?.(row) },
            { key: 'delete', label: '删除', danger: true, onClick: () => handlersRef.current.handleDelete?.(row) },
          ]),
      },
    ],
  })

  const modal = useCrudModal({
    entityLabel: '字典数据',
    defaultForm: { ...DEFAULT_FORM, dict_type_id: dictTypeId ?? undefined, dict_type: dictType },
    getDetailApi: getDictDataDetailApi,
    createApi: createDictDataApi,
    updateApi: updateDictDataApi,
    onSuccess: crud.loadData,
  })

  handlersRef.current = {
    openDetail: (row: any) => modal.openModal('detail', row),
    openEdit: (row: any) => modal.openModal('edit', row),
    handleDelete: (row: any) => {
      confirm({
        title: '删除确认',
        content: `确定删除「${row.dict_label}」吗？`,
        okType: 'danger',
        onOk: async () => {
          await deleteDictDataApi([row.id])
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
        defaultValues={{ dict_label: '', status: '' }}
      >
        <FormField name="字典标签" layout="compact">
          <Input placeholder="请输入字典标签" {...searchForm.register('dict_label')} />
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
    <div className="dict-data-form space-y-1">
      <FormField name="数据类型" required showError={modal.form.formState.errors.dict_type} errorMsg="请输入数据类型">
        <Input disabled placeholder="请输入数据类型" maxLength={50} {...modal.form.register('dict_type', { required: true })} />
      </FormField>
      <div className="grid grid-cols-1 gap-x-4 sm:grid-cols-2">
        <FormField name="数据标签" required showError={modal.form.formState.errors.dict_label} errorMsg="请输入数据标签">
          <Input placeholder="请输入数据标签" maxLength={255} {...modal.form.register('dict_label', { required: true })} />
        </FormField>
        <FormField name="数据值" required showError={modal.form.formState.errors.dict_value} errorMsg="请输入数据值">
          <Input placeholder="请输入数据值" maxLength={255} {...modal.form.register('dict_value', { required: true })} />
        </FormField>
        <FormField name="样式属性">
          <Controller
            control={modal.form.control}
            name="css_class"
            render={({ field }) => <CssClassSelect value={field.value} onChange={field.onChange} />}
          />
        </FormField>
        <FormField name="列表类样式">
          <Controller
            control={modal.form.control}
            name="list_class"
            render={({ field }) => (
              <ListClassSelect value={field.value} onValueChange={field.onChange} className="w-full" />
            )}
          />
        </FormField>
        <FormField name="是否默认" required>
          <Controller
            control={modal.form.control}
            name="is_default"
            render={({ field }) => (
              <RadioGroup
                orientation="horizontal"
                value={String(field.value)}
                onValueChange={(v) => field.onChange(v === 'true')}
              >
                <Radio value="true" id="dict-data-default-true">
                  是
                </Radio>
                <Radio value="false" id="dict-data-default-false">
                  否
                </Radio>
              </RadioGroup>
            )}
          />
        </FormField>
        <FormField name="排序" required showError={modal.form.formState.errors.dict_sort} errorMsg="请输入排序">
          <Controller
            control={modal.form.control}
            name="dict_sort"
            rules={{ required: true }}
            render={({ field }) => (
              <NumberInput className="w-full" min={1} {...bindNumberInputField(field, { fallback: 1, min: 1 })} />
            )}
          />
        </FormField>
        <FormField name="状态">
          <Controller
            control={modal.form.control}
            name="status"
            render={({ field }) => (
              <Switch
                id="dict-data-status"
                checked={field.value === '0'}
                onCheckedChange={(checked) => field.onChange(checked ? '0' : '1')}
              >
                {field.value === '0' ? '启用' : '停用'}
              </Switch>
            )}
          />
        </FormField>
      </div>
      <FormField name="描述">
        <Textarea rows={2} className="w-full" maxLength={100} placeholder="请输入描述" {...modal.form.register('description')} />
      </FormField>
    </div>
  )

  const detailContent = (
    <div className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
      {[
        ['数据标签', modal.detail.dict_label],
        ['数据类型', modal.detail.dict_type],
        ['数据值', modal.detail.dict_value],
        ['样式属性', modal.detail.css_class],
        ['列表样式属性', modal.detail.list_class],
        ['排序', modal.detail.dict_sort],
      ].map(([label, value]) => (
        <div key={String(label)}>
          <div className="text-description mb-1">{label}</div>
          <div>{value || '-'}</div>
        </div>
      ))}
      <div>
        <div className="text-description mb-1">是否默认</div>
        <YesNoTag value={modal.detail.is_default} />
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

  const page = {
    ...crud,
    modal,
    searchBar,
    formContent,
    detailContent,
    onAdd: () => modal.openModal('create'),
  }

  return (
    <Drawer open={open} onOpenChange={(v) => !v && onClose?.()} placement="right" width="80%" className="dict-data-drawer">
      <div className="mb-4 flex items-center justify-between border-b border-line pb-3">
        <h2 className="text-base font-medium">【{dictLabel}】字典数据</h2>
        <DrawerClose>
          <Button size="sm" variant="light" colors="neutral">
            关闭
          </Button>
        </DrawerClose>
      </div>
      <FlatPage {...page} modalSize="lg" />
    </Drawer>
  )
}

export default DictDataDrawer
