import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { IconLayersLinked } from '@tabler/icons-react'
import { AppAutoCaseAPI } from '@/api/apptest'
import { APP_AUTOMATION_LIST_PAGE_SIZE } from '@/api/apptest/constants'
import type { AppAutoCase } from '@/api/apptest/types'
import AppTableCard from '@/components/core/cards/AppTableCard'
import { Button } from '@ntestercui/Button'
import { AppTable, type DataColumn } from '@/components/core/tables'
import toast from '@/utils/core/toast'
import { buildOpColumn, buildRowActions } from '@/utils/framework/tableHelpers'
import type { useAppAutomationProjectScope } from '../../hooks/useAppAutomationProjectScope'
import { unwrapPageItems } from '../../utils'

type Scope = ReturnType<typeof useAppAutomationProjectScope>

interface OrchestrateTabProps {
  scope: Scope
  reloadToken: number
}

export function OrchestrateTab({ scope, reloadToken }: OrchestrateTabProps) {
  const navigate = useNavigate()
  const [loading, setLoading] = useState(false)
  const [rows, setRows] = useState<AppAutoCase[]>([])

  const load = useCallback(async () => {
    if (!scope.projectId) {
      setRows([])
      return
    }
    setLoading(true)
    try {
      const res = await AppAutoCaseAPI.listCase({
        project_id: scope.projectId,
        page_no: 1,
        page_size: APP_AUTOMATION_LIST_PAGE_SIZE,
      })
      setRows(unwrapPageItems<AppAutoCase>(res))
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '加载用例失败')
      setRows([])
    } finally {
      setLoading(false)
    }
  }, [scope.projectId])

  useEffect(() => {
    void load()
  }, [load, reloadToken])

  const columns: DataColumn<AppAutoCase>[] = [
    { title: '名称', dataIndex: 'name', ellipsis: true },
    { title: '编码', dataIndex: 'code', width: 120 },
    { title: '平台', dataIndex: 'platform', width: 96 },
    {
      title: '编排',
      width: 120,
      render: (_: unknown, row) => (row.flow_data?.trim() ? '已编排' : '未编排'),
    },
    {
      ...buildOpColumn(120),
      render: (_: unknown, row) =>
        buildRowActions(row, [
          {
            key: 'orchestrate',
            label: '进入编排',
            onClick: () => navigate(`/apptest/orchestrator?caseId=${row.id}`),
          },
        ]),
    },
  ]

  if (!scope.projectId) {
    return <div className="content-card p-6 text-description">请先选择 APP 自动化项目</div>
  }

  return (
    <div className="app-auto-tab-panel">
      <div className="app-auto-tab-panel__toolbar">
        <p className="app-auto-tab-panel__tip">
          <IconLayersLinked size={16} />
          选择用例进入可视化步骤编排；保存后同步生成可执行的 steps_json。
        </p>
        <Button size="sm" variant="bordered" colors="primary" asChild>
          <Link to="/apptest/execution">前往执行中心</Link>
        </Button>
      </div>
      <AppTableCard className="app-case-manage__table-card">
        <AppTable rowKey="id" loading={loading} columns={columns} dataSource={rows} scroll={{ x: 760 }} />
      </AppTableCard>
    </div>
  )
}
