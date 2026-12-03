import { useState, type ReactNode } from 'react'
import Input from '@ntestercui/Input'
import Select from '@ntestercui/Select'
import { IconPlus, IconRefresh } from '@tabler/icons-react'
import { Dialog, DialogClose } from '@ntestercui/Dialog'
import FormField from '@/components/business/FormField'
import { ToolbarButton } from '@/components/core/toolbar'
import toast from '@/utils/core/toast'
import type { useAppAutomationProjectScope } from '../hooks/useAppAutomationProjectScope'
import '@/styles/modules/apptest/page.css'

type Scope = ReturnType<typeof useAppAutomationProjectScope>

interface PrimaryAction {
  label: string
  onClick: () => void
  disabled?: boolean
}

interface AppAutomationPageShellProps {
  scope: Scope
  hint?: string
  onRefresh?: () => void
  primaryAction?: PrimaryAction
  extra?: ReactNode
  children: ReactNode
}

export function AppAutomationPageShell({
  scope,
  hint,
  onRefresh,
  primaryAction,
  extra,
  children,
}: AppAutomationPageShellProps) {
  const [projectOpen, setProjectOpen] = useState(false)
  const [newProjectName, setNewProjectName] = useState('')
  const [creating, setCreating] = useState(false)

  const submitProject = async () => {
    if (!newProjectName.trim()) {
      toast.warning('请输入项目名称')
      return
    }
    setCreating(true)
    try {
      const ok = await scope.createProject(newProjectName)
      if (!ok) return
      toast.success('项目已创建')
      setProjectOpen(false)
      setNewProjectName('')
      onRefresh?.()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '创建项目失败')
    } finally {
      setCreating(false)
    }
  }

  return (
    <div className="app-auto-page">
      <div className="app-auto-page__toolbar">
        <div className="app-auto-page__toolbar-left">
          <span className="app-auto-page__label">项目</span>
          <Select
            placeholder={scope.loadingProjects ? '加载中…' : '选择 APP 项目'}
            value={scope.projectId != null ? String(scope.projectId) : undefined}
            onValueChange={(v) => scope.setProjectId(Number(v))}
            items={scope.projectItems}
            className="min-w-[200px]"
          />
          <ToolbarButton action="create" onClick={() => setProjectOpen(true)}>
            <IconPlus size={16} />
            新建项目
          </ToolbarButton>
          {primaryAction ? (
            <ToolbarButton
              action="create"
              disabled={primaryAction.disabled ?? !scope.projectId}
              onClick={primaryAction.onClick}
            >
              {primaryAction.label}
            </ToolbarButton>
          ) : null}
          {extra}
          <ToolbarButton
            action="refresh"
            disabled={!scope.projectId}
            onClick={() => {
              void scope.loadProjects()
              onRefresh?.()
            }}
          >
            <IconRefresh size={16} />
            刷新
          </ToolbarButton>
        </div>
      </div>
      {hint ? <p className="app-auto-page__hint">{hint}</p> : null}
      {children}

      <Dialog hideFooter open={projectOpen} onOpenChange={setProjectOpen}>
        <div className="module-dialog-body">
          <h3 className="text-base font-semibold">新建 APP 项目</h3>
          <FormField name="项目名称" required>
            <Input
              value={newProjectName}
              onChange={(e) => setNewProjectName(e.target.value)}
              placeholder="项目名称"
            />
          </FormField>
          <div className="flex justify-end gap-2">
            <DialogClose asChild>
              <ToolbarButton action="cancel">取消</ToolbarButton>
            </DialogClose>
            <ToolbarButton action="create" disabled={creating} onClick={() => void submitProject()}>
              创建
            </ToolbarButton>
          </div>
        </div>
      </Dialog>
    </div>
  )
}
