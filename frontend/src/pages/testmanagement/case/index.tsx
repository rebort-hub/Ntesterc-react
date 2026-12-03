import { useMemo, useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import Input from '@ntestercui/Input'
import Select from '@ntestercui/Select'
import Tag from '@ntestercui/Tag'
import FormField from '@/components/business/FormField'
import CrudShell from '@/components/core/CrudShell'
import SearchBar from '@/components/core/SearchBar'
import { AppTable } from '@/components/core/tables'
import { MOCK_TEST_CASES } from './mock'
import '@/styles/modules/system/page.css'

const PRIORITY_COLOR: Record<string, 'danger' | 'warning' | 'neutral'> = {
  高: 'danger',
  中: 'warning',
  低: 'neutral',
}

const STATUS_COLOR: Record<string, 'neutral' | 'primary' | 'warning'> = {
  草稿: 'neutral',
  已评审: 'primary',
  已废弃: 'warning',
}

const PRIORITY_ITEMS = [
  { id: '__all__', label: '全部', value: '__all__' },
  { id: '高', label: '高', value: '高' },
  { id: '中', label: '中', value: '中' },
  { id: '低', label: '低', value: '低' },
]

function TestCasePage() {
  const [showSearchBar, setShowSearchBar] = useState(true)
  const [loading] = useState(false)
  const [data] = useState(MOCK_TEST_CASES)
  const searchForm = useForm({ defaultValues: { name: '', module: '', priority: '' } })

  const columns = useMemo(
    () => [
      { title: '用例编号', dataIndex: 'id', width: 110 },
      { title: '用例名称', dataIndex: 'name', ellipsis: true },
      { title: '所属模块', dataIndex: 'module', width: 120 },
      {
        title: '优先级',
        dataIndex: 'priority',
        width: 88,
        render: (value: string) => (
          <Tag colors={PRIORITY_COLOR[value] || 'neutral'} size="sm" bordered>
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
      { title: '维护人', dataIndex: 'author', width: 88 },
      { title: '更新时间', dataIndex: 'updatedAt', width: 120 },
    ],
    [],
  )

  const searchBar = (
    <SearchBar
      form={searchForm}
      loading={loading}
      onSearch={() => {}}
      onReset={() => {}}
      defaultValues={{ name: '', module: '', priority: '' }}
    >
      <FormField name="用例名称" layout="compact">
        <Input placeholder="请输入用例名称" {...searchForm.register('name')} />
      </FormField>
      <FormField name="所属模块" layout="compact">
        <Input placeholder="请输入模块" {...searchForm.register('module')} />
      </FormField>
      <FormField name="优先级" layout="compact">
        <Controller
          control={searchForm.control}
          name="priority"
          render={({ field }) => (
            <Select
              placeholder="请选择"
              value={field.value || undefined}
              onValueChange={(v) => field.onChange(v === '__all__' ? '' : v)}
              items={PRIORITY_ITEMS}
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
        <AppTable rowKey="id" loading={loading} columns={columns} dataSource={data} scroll={{ x: 960 }} />
      }
    />
  )
}

export default TestCasePage
