import { useEffect, useState } from 'react'
import Select from '@ntestercui/Select'
import { listProjectApi } from '@/api/project'
import { SELECT_OPTIONS_PAGE_SIZE } from '../constants'

interface ProjectSelectProps {
  value?: unknown
  onValueChange?: (value: string) => void
  className?: string
  disabled?: boolean
}

function ProjectSelect({ value, onValueChange, className, disabled }: ProjectSelectProps) {
  const [loading, setLoading] = useState(false)
  const [items, setItems] = useState<{ id: string; label: string; value: string }[]>([])

  useEffect(() => {
    let mounted = true
    setLoading(true)
    listProjectApi({ page_no: 1, page_size: SELECT_OPTIONS_PAGE_SIZE, status: '0' })
      .then((page) => {
        if (!mounted) return
        setItems(
          (page.records ?? []).map((item: Api.ProjectModule.Project) => ({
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
  }, [])

  return (
    <Select
      placeholder="请选择项目"
      value={value ? String(value) : undefined}
      onValueChange={onValueChange}
      items={items}
      className={className ?? 'w-full'}
      disabled={disabled || loading}
    />
  )
}

export default ProjectSelect
