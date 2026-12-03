import { Drawer } from '@ntestercui/Drawer'
import { Button } from '@ntestercui/Button'
import type { UseFormReturn } from 'react-hook-form'
import MenuDetail from './MenuDetail'
import MenuForm from './MenuForm'

interface MenuDrawerProps {
  open?: boolean
  title?: string
  mode?: string
  detail?: any
  form: UseFormReturn<any>
  parentItems?: Array<{ id: string; label: string; value: string }>
  fullMenuTree?: any[]
  createParentLocked?: boolean
  submitLoading?: boolean
  onClose?: () => void
  onSubmit?: () => void
}

function MenuDrawer({
  open,
  title,
  mode,
  detail,
  form,
  parentItems,
  fullMenuTree,
  createParentLocked,
  submitLoading,
  onClose,
  onSubmit,
}: MenuDrawerProps) {
  const isDetail = mode === 'detail'

  return (
    <Drawer
      open={!!open}
      onOpenChange={(next) => {
        if (!next) onClose?.()
      }}
      placement="right"
      width="40rem"
      className="menu-drawer flex h-full flex-col overflow-hidden p-0"
    >
      <div className="border-line flex h-(--header-height) shrink-0 items-center border-b px-4">
        <h3 className="text-base font-semibold">{title}</h3>
      </div>

      <div className="min-h-0 flex-1 overflow-auto px-4 py-4">
        {isDetail ? (
          <MenuDetail data={detail} />
        ) : (
          <MenuForm
            form={form}
            parentItems={parentItems}
            fullMenuTree={fullMenuTree}
            createParentLocked={createParentLocked}
          />
        )}
      </div>

      <div className="border-line flex shrink-0 justify-end gap-2 border-t px-4 py-3">
        {isDetail ? (
          <Button onClick={onClose}>确定</Button>
        ) : (
          <Button disabled={submitLoading} onClick={onSubmit}>
            {submitLoading ? '提交中…' : '确定'}
          </Button>
        )}
        <Button colors="neutral" variant="light" onClick={onClose}>
          取消
        </Button>
      </div>
    </Drawer>
  )
}

export default MenuDrawer
