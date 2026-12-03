import Input from '@ntestercui/Input'
import Select from '@ntestercui/Select'

const TAG_COLORS: Record<string, { bg: string; text: string; border: string }> = {
  primary: { bg: 'var(--color-primary-100, #e6f4ff)', text: 'var(--color-primary, #1677ff)', border: 'var(--color-primary-200, #91caff)' },
  success: { bg: 'var(--color-success-100, #f6ffed)', text: 'var(--color-success, #52c41a)', border: 'var(--color-success-200, #b7eb8f)' },
  warning: { bg: 'var(--color-warning-100, #fffbe6)', text: 'var(--color-warning, #faad14)', border: 'var(--color-warning-200, #ffe58f)' },
  danger: { bg: 'var(--color-danger-100, #fff2f0)', text: 'var(--color-danger, #ff4d4f)', border: 'var(--color-danger-200, #ffccc7)' },
  info: { bg: 'var(--color-info-100, #e6fffb)', text: 'var(--color-info, #13c2c2)', border: 'var(--color-info-200, #87e8de)' },
}

const PRESET_LABELS: Record<string, string> = {
  primary: '主要(primary)',
  success: '成功(success)',
  warning: '警告(warning)',
  danger: '危险(danger)',
  info: '信息(info)',
  default: '默认(default)',
}

function getTagPreviewStyle(value: string): React.CSSProperties {
  const preset = value ? TAG_COLORS[value] : undefined
  if (preset) {
    return {
      backgroundColor: preset.bg,
      color: preset.text,
      borderColor: preset.border,
    }
  }
  if (!value) return {}
  return {
    backgroundColor: value,
    color: '#fff',
    borderColor: value,
  }
}

interface TagOptionPreviewProps {
  value: string
  label: string
}

function TagOptionPreview({ value, label }: TagOptionPreviewProps) {
  const isDefault = value === 'default'
  return (
    <span
      className={`dict-tag-preview inline-block rounded border px-2 py-0.5 text-xs${isDefault ? ' dict-tag-preview--default border-line bg-background' : ''}`}
      style={isDefault ? undefined : getTagPreviewStyle(value)}
    >
      {label}
    </span>
  )
}

const CSS_CLASS_PRESETS = Object.keys(PRESET_LABELS)
  .filter((key) => key !== 'default')
  .map((key) => ({ id: key, value: key, label: PRESET_LABELS[key] }))

const LIST_CLASS_ITEMS = ['default', 'primary', 'success', 'warning', 'danger', 'info'].map((key) => ({
  id: key,
  value: key,
  label: <TagOptionPreview value={key} label={PRESET_LABELS[key]} />,
}))

interface CssClassSelectProps {
  value?: string
  onChange?: (value: string) => void
  className?: string
}

export function CssClassSelect({ value = '', onChange, className }: CssClassSelectProps) {
  return (
    <div className={`space-y-2 ${className || ''}`}>
      <Input
        placeholder="请选择常用颜色或输入自定义"
        value={value}
        onChange={(e) => onChange?.(e.target.value)}
      />
      <div className="flex flex-wrap gap-1">
        {CSS_CLASS_PRESETS.map((item) => (
          <button
            key={item.id}
            type="button"
            className="cursor-pointer rounded border-0 bg-transparent p-0"
            onClick={() => onChange?.(item.value)}
          >
            <TagOptionPreview value={item.value} label={item.label} />
          </button>
        ))}
      </div>
    </div>
  )
}

interface ListClassSelectProps {
  value?: string
  onValueChange?: (value: string) => void
  className?: string
}

export function ListClassSelect({ value, onValueChange, className }: ListClassSelectProps) {
  return (
    <Select
      placeholder="请选择列表类样式"
      value={value || undefined}
      onValueChange={onValueChange}
      items={LIST_CLASS_ITEMS}
      className={className || 'w-full'}
    />
  )
}

export default CssClassSelect
