import { useMemo, useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import Input from '@ntestercui/Input'
import Select from '@ntestercui/Select'
import Tag from '@ntestercui/Tag'
import FormField from '@/components/business/FormField'
import CrudShell from '@/components/core/CrudShell'
import SearchBar from '@/components/core/SearchBar'
import { AppTable } from '@/components/core/tables'
import { MOCK_DEFECTS } from './mock'
import '@/styles/modules/system/page.css'

const SEVERITY_COLOR: Record<string, 'danger' | 'warning' | 'neutral'> = {
  致命: 'danger',
  严重: 'danger',
  一般: 'warning',
  轻微: 'neutral',
}

const STATUS_COLOR: Record<string, 'danger' | 'primary' | 'warning' | 'secondary'> = {
  待修复: 'danger',
  修复中: 'primary',
  待验证: 'warning',
  已关闭: 'secondary',
}

const SEVERITY_ITEMS = [
  { id: '__all__', label: '全部', value: '__all__' },
  { id: '严重', label: '严重', value: '严重' },
  { id: '一般', label: '一般', value: '一般' },
  { id: '轻微', label: '轻微', value: '轻微' },
]

const STATUS_ITEMS = [
  { id: '__all__', label: '全部', value: '__all__' },
  { id: '待修复', label: '待修复', value: '待修复' },
  { id: '修复中', label: '修复中', value: '修复中' },
  { id: '已关闭', label: '已关闭', value: '已关闭' },
]

function DefectManagePage() {
  const [showSearchBar, setShowSearchBar] = useState(true)
  const [loading] = useState(false)
  const [data] = useState(MOCK_DEFECTS)
  const searchForm = useForm({ defaultValues: { title: '', severity: '', status: '' } })

  const columns = useMemo(
    () => [
      { title: '缺陷编号', dataIndex: 'id', width: 110 },
      { title: '缺陷标题', dataIndex: 'title', ellipsis: true },
      {
        title: '严重程度',
        dataIndex: 'severity',
        width: 96,
        render: (value: string) => (
          <Tag colors={SEVERITY_COLOR[value] || 'neutral'} size="sm" bordered>
            {value}
          </Tag>
        ),
      },
      {
        title: '状态',
        dataIndex: 'status',
        width: 96,
        render: (value: string) => (
          <Tag colors={STATUS_COLOR[value] || 'neutral'} size="sm" bordered>
            {value}
          </Tag>
        ),
      },
      { title: '处理人', dataIndex: 'assignee', width: 110 },
      { title: '关联计划', dataIndex: 'plan', width: 180, ellipsis: true },
      { title: '报告人', dataIndex: 'reporter', width: 88 },
      { title: '创建时间', dataIndex: 'createdAt', width: 120 },
    ],
    [],
  )

  const searchBar = (
    <SearchBar
      form={searchForm}
      loading={loading}
      onSearch={() => {}}
      onReset={() => {}}
      defaultValues={{ title: '', severity: '', status: '' }}
    >
      <FormField name="缺陷标题" layout="compact">
        <Input placeholder="请输入缺陷标题" {...searchForm.register('title')} />
      </FormField>
      <FormField name="严重程度" layout="compact">
        <Controller
          control={searchForm.control}
          name="severity"
          render={({ field }) => (
            <Select
              placeholder="请选择"
              value={field.value || undefined}
              onValueChange={(v) => field.onChange(v === '__all__' ? '' : v)}
              items={SEVERITY_ITEMS}
              className="w-full"
            />
          )}
        />
      </FormField>
      <FormField name="状态" layout="compact">
        <Controller
          control={searchForm.control}
          name="status"
          render={({ field }) => (
            <Select
              placeholder="请选择"
              value={field.value || undefined}
              onValueChange={(v) => field.onChange(v === '__all__' ? '' : v)}
              items={STATUS_ITEMS}
              className="w-full"
            />
          )}
        />
      </FormField>
    </SearchBar>
  )

  return (
    <CrudShell
      showSearchBar={showSearchBar}
      onToggleSearch={() => setShowSearchBar((v) => !v)}
      searchBar={searchBar}
      loading={loading}
      toolbarExtra={{ onAdd: () => {}, onDelete: () => {}, deleteDisabled: true }}
      table={
        <AppTable rowKey="id" loading={loading} columns={columns} dataSource={data} scroll={{ x: 1100 }} />
      }
    />
  )
}

export default DefectManagePage
