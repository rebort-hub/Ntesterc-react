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
import { MOCK_REPORTS } from './mock'
import '@/styles/modules/system/page.css'

const STATUS_COLOR: Record<string, 'neutral' | 'secondary' | 'warning'> = {
  草稿: 'neutral',
  已发布: 'secondary',
  已归档: 'warning',
}

const STATUS_ITEMS = [
  { id: '__all__', label: '全部', value: '__all__' },
  { id: '草稿', label: '草稿', value: '草稿' },
  { id: '已发布', label: '已发布', value: '已发布' },
  { id: '已归档', label: '已归档', value: '已归档' },
]

function passRateColor(value: number): 'secondary' | 'primary' | 'danger' {
  if (value >= 90) return 'secondary'
  if (value >= 70) return 'primary'
  return 'danger'
}

function TestReportPage() {
  const [showSearchBar, setShowSearchBar] = useState(true)
  const [loading] = useState(false)
  const [data] = useState(MOCK_REPORTS)
  const searchForm = useForm({ defaultValues: { name: '', status: '' } })

  const columns = useMemo(
    () => [
      { title: '报告编号', dataIndex: 'id', width: 140 },
      { title: '报告名称', dataIndex: 'name', ellipsis: true },
      { title: '关联计划', dataIndex: 'plan', width: 180, ellipsis: true },
      {
        title: '通过率',
        dataIndex: 'passRate',
        width: 140,
        render: (value: number) => <Progress value={value} size="sm" colors={passRateColor(value)} />,
      },
      {
        title: '用例统计',
        key: 'caseStats',
        width: 140,
        render: (_: unknown, row: (typeof MOCK_REPORTS)[number]) =>
          `${row.passed}/${row.failed}/${row.blocked}`,
      },
      { title: '总用例', dataIndex: 'totalCases', width: 80, align: 'center' as const },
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
      { title: '创建人', dataIndex: 'author', width: 88 },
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
      defaultValues={{ name: '', status: '' }}
    >
      <FormField name="报告名称" layout="compact">
        <Input placeholder="请输入报告名称" {...searchForm.register('name')} />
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

export default TestReportPage
