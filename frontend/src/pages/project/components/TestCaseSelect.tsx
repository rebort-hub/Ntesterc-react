import { useEffect, useState } from 'react'
import Select from '@ntestercui/Select'
import { listTestCaseApi } from '@/api/project'
import { SELECT_OPTIONS_PAGE_SIZE } from '../constants'

interface TestCaseSelectProps {
  projectId?: unknown
  value?: unknown | string[]
  onValueChange?: (value: string) => void
  multiple?: boolean
  className?: string
  disabled?: boolean
}

function TestCaseSelect({
  projectId,
  value,
  onValueChange,
  className,
  disabled,
}: TestCaseSelectProps) {
  const [loading, setLoading] = useState(false)
  const [items, setItems] = useState<{ id: string; label: string; value: string }[]>([])

  useEffect(() => {
    if (!projectId) {
      setItems([])
      return undefined
    }
    let mounted = true
    setLoading(true)
    listTestCaseApi({ page_no: 1, page_size: SELECT_OPTIONS_PAGE_SIZE, project_id: Number(projectId) })
      .then((page) => {
        if (!mounted) return
        setItems(
          (page.records ?? []).map((item: Api.ProjectModule.TestCase) => ({
            id: String(item.id),
            label: `${item.title} (${item.code})`,
            value: String(item.id),
          })),
        )
      })
      .finally(() => {
        if (mounted) setLoading(false)
      })
    return () => {
      mounted = false
    }
  }, [projectId])

  return (
    <Select
      placeholder={projectId ? '请选择测试用例' : '请先选择项目'}
      value={Array.isArray(value) ? value[0] : value ? String(value) : undefined}
      onValueChange={onValueChange}
      items={items}
      className={className ?? 'w-full'}
      disabled={disabled || loading || !projectId}
    />
  )
}

export default TestCaseSelect
