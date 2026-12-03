import { useMemo, useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import Input from '@ntestercui/Input'
import Select from '@ntestercui/Select'
import Tag from '@ntestercui/Tag'
import Progress from '@ntestercui/Progress'
import FormField from '@/components/business/FormField'
import CrudShell from '@/components/core/CrudShell'
import SearchBar from '@/components/core/SearchBar'
import { AppTable } from '@/components/core/tables'
import { MOCK_EXECUTIONS } from './mock'
import '@/styles/modules/system/page.css'

const STATUS_COLOR: Record<string, 'primary' | 'secondary' | 'neutral' | 'warning'> = {
  进行中: 'primary',
  已完成: 'secondary',
  未开始: 'neutral',
  已暂停: 'warning',
}

const STATUS_ITEMS = [
  { id: '__all__', label: '全部', value: '__all__' },
  { id: '进行中', label: '进行中', value: '进行中' },
  { id: '已完成', label: '已完成', value: '已完成' },
  { id: '未开始', label: '未开始', value: '未开始' },
]

function TestExecutionPage() {
  const [showSearchBar, setShowSearchBar] = useState(true)
  const [loading] = useState(false)
  const [data] = useState(MOCK_EXECUTIONS)
  const searchForm = useForm({ defaultValues: { name: '', status: '' } })

  const columns = useMemo(
    () => [
      { title: '执行批次', dataIndex: 'id', width: 140 },
      { title: '执行名称', dataIndex: 'name', ellipsis: true },
      { title: '关联计划', dataIndex: 'plan', width: 180, ellipsis: true },
      { title: '执行人', dataIndex: 'executor', width: 88 },
      {
        title: '执行进度',
        dataIndex: 'progress',
        width: 140,
        render: (value: number) => <Progress value={value} size="sm" />,
      },
      {
        title: '通过/失败/阻塞',
        key: 'stats',
        width: 140,
        render: (_: unknown, row: (typeof MOCK_EXECUTIONS)[number]) =>
          `${row.passed}/${row.failed}/${row.blocked}`,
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
      { title: '开始时间', dataIndex: 'startTime', width: 160 },
    ],
    [],
  )

  const searchBar = (
    <SearchBar
      form={searchForm}
      loading={loading}
      onSearch={() => {}}
      onReset={() => {}}
      defaultValues={{ name: '', status: '' }}
    >
      <FormField name="执行名称" layout="compact">
        <Input placeholder="请输入执行名称" {...searchForm.register('name')} />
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

export default TestExecutionPage
