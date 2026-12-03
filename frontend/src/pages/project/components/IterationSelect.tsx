import { useEffect, useState } from 'react'
import Select from '@ntestercui/Select'
import { listIterationApi } from '@/api/project'
import { SELECT_OPTIONS_PAGE_SIZE } from '../constants'

interface IterationSelectProps {
  projectId?: unknown
  value?: unknown
  onValueChange?: (value: string) => void
  className?: string
  disabled?: boolean
}

function IterationSelect({ projectId, value, onValueChange, className, disabled }: IterationSelectProps) {
  const [loading, setLoading] = useState(false)
  const [items, setItems] = useState<{ id: string; label: string; value: string }[]>([])

  useEffect(() => {
    if (!projectId) {
      setItems([])
      return undefined
    }
    let mounted = true
    setLoading(true)
    listIterationApi({ page_no: 1, page_size: SELECT_OPTIONS_PAGE_SIZE, project_id: Number(projectId) })
      .then((page) => {
        if (!mounted) return
        setItems(
          (page.records ?? []).map((item: Api.ProjectModule.Iteration) => ({
            id: String(item.id),
            label: `${item.name} (${item.code})`,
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
      placeholder={projectId ? '请选择迭代' : '请先选择项目'}
      value={value ? String(value) : undefined}
      onValueChange={onValueChange}
      items={items}
      className={className ?? 'w-full'}
      disabled={disabled || loading || !projectId}
    />
  )
}

export default IterationSelect
