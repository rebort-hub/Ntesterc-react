import { useEffect, useState, type ReactNode } from 'react'
import { Button } from '@ntestercui/Button'
import { ToolbarButton } from '@/components/core/toolbar'
import Input from '@ntestercui/Input'
import Select from '@ntestercui/Select'
import Textarea from '@ntestercui/Textarea'
import { IconPlus, IconRefresh, IconSettings } from '@tabler/icons-react'
import { Dialog, DialogClose } from '@ntestercui/Dialog'
import FormField from '@/components/business/FormField'
import { ContentLoading } from '@/components/common/LoadingSpinner'
import toast from '@/utils/core/toast'
import { confirm } from '@/utils/core/modal'
import {
  emptyUiProjectForm,
  type UiProjectFormValues,
  type useUiAutomationProjectScope,
} from '../hooks/useUiAutomationProjectScope'
import '@/styles/modules/uitest/page.css'

type Scope = ReturnType<typeof useUiAutomationProjectScope>

interface PrimaryAction {
  label: string
  onClick: () => void
  disabled?: boolean
}

interface UiAutomationPageShellProps {
  scope: Scope
  hint?: string
  onRefresh?: () => void
  primaryAction?: PrimaryAction
  extra?: ReactNode
  children: ReactNode
}

function UiProjectFormBody({
  values,
  onChange,
  showCode = false,
}: {
  values: UiProjectFormValues
  onChange: (next: UiProjectFormValues) => void
  showCode?: boolean
}) {
  const patch = (partial: Partial<UiProjectFormValues>) => onChange({ ...values, ...partial })

  return (
    <>
      <FormField name="项目名称" required>
        <Input
          value={values.name}
          onChange={(e) => patch({ name: e.target.value })}
          placeholder="如：Web 项目测试"
        />
      </FormField>
      {showCode ? (
        <FormField name="项目编码" required>
          <Input
            value={values.code}
            onChange={(e) => patch({ code: e.target.value })}
            placeholder="项目编码"
          />
        </FormField>
      ) : null}
      <FormField name="基础 URL">
        <Input
          value={values.base_url}
          onChange={(e) => patch({ base_url: e.target.value })}
          placeholder="如：https://example.com"
        />
      </FormField>
      <FormField name="本地项目路径">
        <Input
          value={values.local_path}
          onChange={(e) => patch({ local_path: e.target.value })}
          placeholder="如：D:\workspace\my-ui 或 /data/projects/my-ui"
        />
      </FormField>
      <FormField name="描述">
        <Textarea
          rows={2}
          value={values.description}
          onChange={(e) => patch({ description: e.target.value })}
          placeholder="项目说明（可选）"
        />
      </FormField>
    </>
  )
}

export function UiAutomationPageShell({
  scope,
  hint,
  onRefresh,
  primaryAction,
  extra,
  children,
}: UiAutomationPageShellProps) {
  const [createOpen, setCreateOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [createForm, setCreateForm] = useState<UiProjectFormValues>(emptyUiProjectForm)
  const [settingsForm, setSettingsForm] = useState<UiProjectFormValues>(emptyUiProjectForm)
  const [loadingSettings, setLoadingSettings] = useState(false)
  const [creating, setCreating] = useState(false)
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    if (!settingsOpen || !scope.projectId) return
    let cancelled = false
    setLoadingSettings(true)
    void scope
      .loadProjectDetail(scope.projectId)
      .then((detail) => {
        if (cancelled) return
        setSettingsForm(scope.projectToForm(detail))
      })
      .catch((error) => {
        if (cancelled) return
        toast.error(error instanceof Error ? error.message : '加载项目设置失败')
        setSettingsOpen(false)
      })
      .finally(() => {
        if (!cancelled) setLoadingSettings(false)
      })
    return () => {
      cancelled = true
    }
  }, [scope.loadProjectDetail, scope.projectToForm, settingsOpen, scope.projectId])

  const submitCreate = async () => {
    if (!createForm.name.trim()) {
      toast.warning('请输入项目名称')
      return
    }
    setCreating(true)
    try {
      const ok = await scope.createProject(createForm)
      if (!ok) return
      toast.success('项目已创建')
      setCreateOpen(false)
      setCreateForm(emptyUiProjectForm())
      onRefresh?.()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '创建项目失败')
    } finally {
      setCreating(false)
    }
  }

  const submitSettings = async () => {
    if (!scope.projectId) return
    setSaving(true)
    try {
      const ok = await scope.updateProject(scope.projectId, settingsForm)
      if (!ok) return
      toast.success('项目已更新')
      setSettingsOpen(false)
      onRefresh?.()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '更新项目失败')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = () => {
    if (!scope.projectId) return
    confirm({
      title: '删除项目',
      content: `确认删除项目「${scope.currentProjectName || scope.projectId}」？相关数据可能无法恢复。`,
      okType: 'danger',
      onOk: async () => {
        setDeleting(true)
        try {
          await scope.deleteProject(scope.projectId!)
          toast.success('项目已删除')
          setSettingsOpen(false)
          onRefresh?.()
        } catch (error) {
          toast.error(error instanceof Error ? error.message : '删除项目失败')
        } finally {
          setDeleting(false)
        }
      },
    })
  }

  const handleRefresh = () => {
    void scope.loadProjects()
    onRefresh?.()
  }

  return (
    <div className="ui-auto-page">
      <div className="ui-auto-page__topbar content-card">
        <div className="ui-auto-page__project-block">
          <div className="ui-auto-page__project-main">
            <span className="ui-auto-page__project-label">当前项目</span>
            <div className="ui-auto-page__project-row">
              <Select
                placeholder={scope.loadingProjects ? '加载中…' : '选择 UI 项目'}
                value={scope.projectId != null ? String(scope.projectId) : undefined}
                onValueChange={(v) => scope.setProjectId(Number(v))}
                items={scope.projectItems}
                className="ui-auto-page__project-select"
              />
              <ToolbarButton action="create" className="ui-auto-page__topbar-btn" onClick={() => setCreateOpen(true)}>
                <IconPlus size={16} />
                新建项目
              </ToolbarButton>
            </div>
          </div>
        </div>

        <div className="ui-auto-page__topbar-actions">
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
          <div className="ui-auto-page__topbar-divider" aria-hidden />
          <ToolbarButton
            action="settings"
            className="ui-auto-page__topbar-btn"
            disabled={!scope.projectId}
            onClick={() => setSettingsOpen(true)}
          >
            <IconSettings size={16} />
            设置
          </ToolbarButton>
          <ToolbarButton
            action="refresh"
            className="ui-auto-page__topbar-btn"
            disabled={!scope.projectId}
            onClick={handleRefresh}
          >
            <IconRefresh size={16} />
            刷新
          </ToolbarButton>
        </div>
      </div>

      {hint ? <p className="ui-auto-page__hint">{hint}</p> : null}
      {children}

      <Dialog hideFooter open={createOpen} onOpenChange={setCreateOpen} title="新建 UI 项目" size="md">
        <div className="module-dialog-body">
          <UiProjectFormBody values={createForm} onChange={setCreateForm} />
          <div className="flex justify-end gap-2">
            <DialogClose asChild>
              <ToolbarButton action="cancel">取消</ToolbarButton>
            </DialogClose>
            <ToolbarButton action="create" disabled={creating} onClick={() => void submitCreate()}>
              创建
            </ToolbarButton>
          </div>
        </div>
      </Dialog>

      <Dialog
        hideFooter
        open={settingsOpen}
        onOpenChange={setSettingsOpen}
        title={`项目设置${scope.currentProjectName ? ` · ${scope.currentProjectName}` : ''}`}
        size="md"
      >
        <div className="module-dialog-body">
          {loadingSettings ? (
            <ContentLoading className="min-h-32" />
          ) : (
            <>
              <UiProjectFormBody values={settingsForm} onChange={setSettingsForm} showCode />
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="bordered"
                  colors="danger"
                  disabled={deleting}
                  onClick={handleDelete}
                >
                  删除项目
                </Button>
                <div className="flex-1" />
                <DialogClose asChild>
                  <ToolbarButton action="cancel">取消</ToolbarButton>
                </DialogClose>
                <ToolbarButton action="create" disabled={saving} onClick={() => void submitSettings()}>
                  保存
                </ToolbarButton>
              </div>
            </>
          )}
        </div>
      </Dialog>
    </div>
  )
}
