import type { ChangeEvent } from 'react'

type NumberFieldLike = {
  value: unknown
  onChange: (value: unknown) => void
  onBlur?: () => void
}

/** 绑定 NumberInput：允许清空输入，失焦时回落到 fallback */
export function bindNumberInputField(field: NumberFieldLike, options?: { fallback?: number; min?: number }) {
  const fallback = options?.fallback ?? options?.min ?? 0

  return {
    value:
      field.value === '' || field.value === null || field.value === undefined
        ? ''
        : Number(field.value),
    onChange: (e: ChangeEvent<HTMLInputElement>) => {
      const raw = e.target.value
      if (raw === '') {
        field.onChange('')
        return
      }
      const n = Number(raw)
      if (!Number.isNaN(n)) field.onChange(n)
    },
    onBlur: () => {
      if (field.value === '') field.onChange(fallback)
      field.onBlur?.()
    },
  }
}

export function coerceNumberField(value: unknown, fallback = 0): number {
  if (value === '' || value === null || value === undefined) return fallback
  const n = Number(value)
  return Number.isFinite(n) ? n : fallback
}

export function coerceNumberFields(
  values: Record<string, unknown>,
  fields: string[],
  fallback = 0,
): Record<string, unknown> {
  const next = { ...values }
  for (const key of fields) {
    if (key in next) next[key] = coerceNumberField(next[key], fallback)
  }
  return next
}
