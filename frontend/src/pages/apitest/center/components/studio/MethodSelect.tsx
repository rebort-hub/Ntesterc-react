import Select from '@ntestercui/Select'
import { HTTP_METHOD_OPTIONS } from '../../../constants'
import { methodToneClass } from '../../../utils/httpMethodCatalog'

interface MethodSelectProps {
  value: string
  onValueChange: (value: string) => void
  className?: string
  wide?: boolean
}

/** HTTP 方法选择器，自动套用 method-tone 配色 */
export default function MethodSelect({ value, onValueChange, className = '', wide = true }: MethodSelectProps) {
  const tone = methodToneClass(value)
  return (
    <Select
      className={`method-select${wide ? ' method-select--wide' : ''} ${tone}${className ? ` ${className}` : ''}`}
      value={value}
      onValueChange={onValueChange}
      items={HTTP_METHOD_OPTIONS}
    />
  )
}
