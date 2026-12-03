import { useCallback, useEffect, useMemo, useState } from 'react'
import { fetchAiFailedCases } from '@/api/apitest/aiWorkspace'
import { Button } from '@ntestercui/Button'
import Input from '@ntestercui/Input'
import Select from '@ntestercui/Select'
import Tag from '@ntestercui/Tag'
import { IconRefresh } from '@tabler/icons-react'
import { AppTable, type DataColumn } from '@/components/core/tables'
import toast from '@/utils/core/toast'
import { MethodChip } from '../studio'
import type { AiFailedCaseRow } from './types'

interface FailedCasePickerProps {
  projectId: number
  selectedId?: string
  onSelect: (row: AiFailedCaseRow) => void
}

export function FailedCasePicker({ projectId, selectedId, onSelect }: FailedCasePickerProps) {
  const [filterEnv, setFilterEnv] = useState('all')
  const [filterTime, setFilterTime] = useState('24h')
  const [searchKw, setSearchKw] = useState('')
  const [loading, setLoading] = useState(false)
  const [rows, setRows] = useState<AiFailedCaseRow[]>([])

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const list = await fetchAiFailedCases(projectId, searchKw.trim() || undefined)
      setRows(list)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '加载失败用例失败')
      setRows([])
    } finally {
      setLoading(false)
    }
  }, [projectId, searchKw])

  useEffect(() => {
    void load()
  }, [load])

  const columns = useMemo<DataColumn<AiFailedCaseRow>[]>(
    () => [
      {
        title: '',
        width: 44,
        render: (_: unknown, row: AiFailedCaseRow) => (
          <input
            type="radio"
            className="api-ai-table-radio"
            checked={selectedId === row.id}
            onChange={() => onSelect(row)}
            aria-label={`选择 ${row.name}`}
          />
        ),
      },
      { title: '用例名称', dataIndex: 'name', ellipsis: true },
      {
        title: '接口',
        width: 180,
        render: (_: unknown, row: AiFailedCaseRow) => (
          <span className="api-ai-api-line">
            <MethodChip method={row.method} />
            <span>{row.path}</span>
          </span>
        ),
      },
      {
        title: '状态',
        width: 72,
        render: () => <Tag size="sm" bordered colors="danger">失败</Tag>,
      },
      { title: '失败时间', dataIndex: 'failedAt', width: 150 },
      { title: '错误信息', dataIndex: 'errorMessage', ellipsis: true },
    ],
    [onSelect, selectedId],
  )

  return (
    <>
      <div className="api-ai-filter-row">
        <Select
          size="sm"
          value={filterEnv}
          onValueChange={setFilterEnv}
          items={[{ id: 'all', label: '全部环境', value: 'all' }]}
          className="api-ai-filter-row__select"
        />
        <Select
          size="sm"
          value={filterTime}
          onValueChange={setFilterTime}
          items={[{ id: '24h', label: '最近 24 小时', value: '24h' }]}
          className="api-ai-filter-row__select"
        />
        <Input
          size="sm"
          placeholder="搜索接口/用例"
          value={searchKw}
          onChange={(e) => setSearchKw(e.target.value)}
          className="api-ai-filter-row__search"
        />
        <Button size="sm" variant="bordered" colors="primary" loading={loading} onClick={() => void load()}>
          <IconRefresh size={14} />
          刷新
        </Button>
      </div>
      <AppTable
        rowKey="id"
        loading={loading}
        columns={columns}
        dataSource={rows}
        pagination={false}
        scroll={{ y: 200 }}
        onRowClick={(row) => onSelect(row)}
        getRowClassName={(row) => (selectedId === row.id ? 'is-row-selected' : undefined)}
      />
      {!loading && rows.length === 0 ? (
        <p className="api-ai-text-secondary api-ai-mt-2">暂无失败执行记录，请先运行用例或接口后再试。</p>
      ) : null}
    </>
  )
}
