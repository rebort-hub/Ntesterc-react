import { methodToneClass } from '../../../utils/httpMethodCatalog'

interface MethodChipProps {
  method: string
  className?: string
}

export default function MethodChip({ method, className = '' }: MethodChipProps) {
  const tone = methodToneClass(method)
  return <span className={`method-chip ${tone}${className ? ` ${className}` : ''}`}>{method}</span>
}
