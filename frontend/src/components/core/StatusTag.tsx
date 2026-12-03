import Tag from '@ntestercui/Tag'

interface StatusTagProps {
  value: string | number
}

export function StatusTag({ value }: StatusTagProps) {
  const enabled = String(value) === '0'
  return (
    <Tag colors={enabled ? 'secondary' : 'danger'} size="sm" bordered>
      {enabled ? '启用' : '停用'}
    </Tag>
  )
}

interface YesNoTagProps {
  value: boolean
}

export function YesNoTag({ value }: YesNoTagProps) {
  return (
    <Tag colors={value ? 'secondary' : 'neutral'} size="sm" bordered>
      {value ? '是' : '否'}
    </Tag>
  )
}

export default StatusTag
