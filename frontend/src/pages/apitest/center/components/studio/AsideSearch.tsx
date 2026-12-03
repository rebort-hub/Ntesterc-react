import { IconSearch, IconX } from '@tabler/icons-react'
import Input from '@ntestercui/Input'

interface AsideSearchProps {
  value: string
  onChange: (value: string) => void
  placeholder?: string
}

export default function AsideSearch({
  value,
  onChange,
  placeholder = '搜索',
}: AsideSearchProps) {
  return (
    <div className="aside-search">
      <IconSearch size={14} className="aside-search__ico" />
      <Input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="aside-search__input"
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.stopPropagation()
            onChange('')
          }
        }}
      />
      {value ? (
        <button
          type="button"
          className="aside-search__clear"
          aria-label="清除搜索"
          onClick={() => onChange('')}
        >
          <IconX size={12} />
        </button>
      ) : null}
    </div>
  )
}
