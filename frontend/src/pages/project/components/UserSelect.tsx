import { useEffect, useState } from 'react'
import Select from '@ntestercui/Select'
import { listUserApi } from '@/api/system/user'
import { SELECT_OPTIONS_PAGE_SIZE } from '../constants'

interface UserSelectProps {
  value?: unknown
  onValueChange?: (value: string) => void
  className?: string
  disabled?: boolean
}

function UserSelect({ value, onValueChange, className, disabled }: UserSelectProps) {
  const [loading, setLoading] = useState(false)
  const [items, setItems] = useState<{ id: string; label: string; value: string }[]>([])

  useEffect(() => {
    let mounted = true
    setLoading(true)
    listUserApi({ page_no: 1, page_size: SELECT_OPTIONS_PAGE_SIZE, status: '0' })
      .then((page) => {
        if (!mounted) return
        setItems(
          (page.records ?? []).map((item: Api.SystemModule.User) => ({
            id: String(item.id),
            label: item.name || item.username,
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
      placeholder="请选择用户"
      value={value ? String(value) : undefined}
      onValueChange={onValueChange}
      items={items}
      className={className ?? 'w-full'}
      disabled={disabled || loading}
    />
  )
}

export default UserSelect
