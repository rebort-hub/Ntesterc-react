import { FormProvider, useForm, type UseFormReturn } from 'react-hook-form'
import { Button } from '@ntestercui/Button'
import { IconRefresh, IconSearch } from '@tabler/icons-react'
import { cn } from '@/lib/utils'

interface SearchBarProps {
  loading?: boolean
  onSearch?: (values: Record<string, any>) => void
  onReset?: () => void
  children?: React.ReactNode
  defaultValues?: Record<string, any>
  form?: UseFormReturn<any>
  className?: string
}

function SearchBar({ loading, onSearch, onReset, children, defaultValues, form: externalForm, className }: SearchBarProps) {
  const internalForm = useForm({ defaultValues })
  const form = externalForm ?? internalForm
  const { handleSubmit, reset } = form

  const submit = handleSubmit((values) => {
    onSearch?.(values)
  })

  const handleReset = () => {
    reset(defaultValues || {})
    onReset?.()
  }

  return (
    <FormProvider {...form}>
      <form onSubmit={submit} className={cn('content-card search-bar', className)}>
        <div className="search-bar__fields">{children}</div>
        <div className="search-bar__actions">
          <Button
            type="button"
            size="sm"
            variant="light"
            className="search-bar__reset-btn not-disabled:hover:opacity-100"
            disabled={loading}
            onClick={handleReset}
          >
            <IconRefresh size={16} />
            重置
          </Button>
          <Button type="submit" size="sm" disabled={loading}>
            <IconSearch size={16} />
            搜索
          </Button>
        </div>
      </form>
    </FormProvider>
  )
}

export default SearchBar
