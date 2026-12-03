import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ApiAutoProjectAPI } from '@/api/apitest'

import { useSearchParams } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import toast from '@/utils/core/toast'
import { confirm } from '@/utils/core/modal'
import {
  isWorkbenchTabKey,
  type WorkbenchTabKey,
} from '../../constants'
import { useApiAutoProjectScope } from '../../hooks/useApiAutoProjectScope'
import {
  emptyIntegrationForm,
  integrationFromForm,
  loadProjectIntegrationSettings,
  saveProjectIntegrationSettings,
  type ProjectFormWithIntegration,
} from '../../utils/projectSettings'

const defaultProjectForm = (): ProjectFormWithIntegration => ({
  name: '',
  description: '',
  ...emptyIntegrationForm(),
})

export function useWorkbench() {
  const [searchParams, setSearchParams] = useSearchParams()
  const preferredProjectId = Number(searchParams.get('project_id') || '') || undefined
  const tabFromUrl = searchParams.get('tab')

  const [activeTab, setActiveTabState] = useState<WorkbenchTabKey>(() =>
    isWorkbenchTabKey(tabFromUrl) ? tabFromUrl : 'studio',
  )
  const [refreshing, setRefreshing] = useState(false)
  const [tabReloadToken, setTabReloadToken] = useState(0)
  const [projectModalOpen, setProjectModalOpen] = useState(false)
  const [projectSettingsOpen, setProjectSettingsOpen] = useState(false)
  const [savingProject, setSavingProject] = useState(false)
  const [deletingProject, setDeletingProject] = useState(false)
  const [loadingProjectSettings, setLoadingProjectSettings] = useState(false)

  const activeTabRef = useRef(activeTab)
  activeTabRef.current = activeTab

  const syncSearch = useCallback(
    (next: { project_id?: number | null; tab?: WorkbenchTabKey }) => {
      setSearchParams(
        (prev) => {
          const params = new URLSearchParams(prev)
          if (next.project_id === null) params.delete('project_id')
          else if (next.project_id != null) params.set('project_id', String(next.project_id))
          if (next.tab) params.set('tab', next.tab)
          return params.toString() === prev.toString() ? prev : params
        },
        { replace: true },
      )
    },
    [setSearchParams],
  )

  const scope = useApiAutoProjectScope({ preferredProjectId })
  const { projectId, setProjectId, loadProjects, currentProject } = scope

  useEffect(() => {
    if (projectId == null) return
    syncSearch({ project_id: projectId, tab: activeTab })
  }, [activeTab, projectId, syncSearch])

  useEffect(() => {
    if (isWorkbenchTabKey(tabFromUrl) && tabFromUrl !== activeTabRef.current) {
      setActiveTabState(tabFromUrl)
    }
  }, [tabFromUrl])

  const setActiveTab = useCallback(
    (tab: WorkbenchTabKey) => {
      setActiveTabState(tab)
      syncSearch({ project_id: projectId, tab })
    },
    [projectId, syncSearch],
  )

  const onProjectChange = useCallback(
    (id: number) => {
      setProjectId(id)
      syncSearch({ project_id: id, tab: activeTabRef.current })
    },
    [setProjectId, syncSearch],
  )

  const projectForm = useForm<ProjectFormWithIntegration>({
    defaultValues: defaultProjectForm(),
  })
  const settingsForm = useForm<ProjectFormWithIntegration>({
    defaultValues: defaultProjectForm(),
  })

  const loadSettingsForm = useCallback(async () => {
    if (!projectId || !currentProject) return
    setLoadingProjectSettings(true)
    try {
      const integration = await loadProjectIntegrationSettings(projectId)
      settingsForm.reset({
        name: currentProject.name,
        code: currentProject.code || '',
        description: currentProject.description || '',
        ...integration,
      })
    } catch {
      settingsForm.reset({
        name: currentProject.name,
        code: currentProject.code || '',
        description: currentProject.description || '',
        ...emptyIntegrationForm(),
      })
    } finally {
      setLoadingProjectSettings(false)
    }
  }, [currentProject, projectId, settingsForm])

  useEffect(() => {
    if (!projectSettingsOpen) return
    void loadSettingsForm()
  }, [loadSettingsForm, projectSettingsOpen])

  useEffect(() => {
    if (!projectModalOpen) return
    projectForm.reset(defaultProjectForm())
  }, [projectForm, projectModalOpen])

  const createProject = useCallback(async () => {
    const values = projectForm.getValues()
    if (!values.name?.trim()) {
      toast.error('请输入项目名称')
      return
    }
    setSavingProject(true)
    try {
      const created = (await ApiAutoProjectAPI.createProject({
        name: values.name.trim(),
        code: `PRJ-${Date.now()}`,
        description: values.description?.trim() || undefined,
      })) as { id?: number }
      const list = await loadProjects()
      const nextId = created?.id ?? list.find((p) => p.name === values.name.trim())?.id
      if (nextId) {
        await saveProjectIntegrationSettings(nextId, integrationFromForm(values))
      }
      toast.success('创建项目成功')
      setProjectModalOpen(false)
      projectForm.reset(defaultProjectForm())
      if (nextId) onProjectChange(nextId)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '创建项目失败')
    } finally {
      setSavingProject(false)
    }
  }, [loadProjects, onProjectChange, projectForm])

  const updateProject = useCallback(async () => {
    if (!projectId) return
    const values = settingsForm.getValues()
    if (!values.name?.trim()) {
      toast.error('请输入项目名称')
      return
    }
    const code = (values.code || currentProject?.code || '').trim()
    if (!code) {
      toast.error('项目编码缺失')
      return
    }
    setSavingProject(true)
    try {
      await ApiAutoProjectAPI.updateProject(projectId, {
        name: values.name.trim(),
        code,
        description: values.description?.trim() || undefined,
      })
      await saveProjectIntegrationSettings(projectId, integrationFromForm(values))
      toast.success('项目已更新')
      setProjectSettingsOpen(false)
      setTabReloadToken((n) => n + 1)
      await loadProjects()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '更新项目失败')
    } finally {
      setSavingProject(false)
    }
  }, [currentProject?.code, loadProjects, projectId, settingsForm])

  const deleteProject = useCallback(() => {
    if (!projectId) return
    confirm({
      title: '删除项目',
      content: `确认删除项目「${currentProject?.name || projectId}」？相关数据可能无法恢复。`,
      okType: 'danger',
      onOk: async () => {
        setDeletingProject(true)
        try {
          await ApiAutoProjectAPI.deleteProject([projectId])
          toast.success('项目已删除')
          setProjectSettingsOpen(false)
          const list = await loadProjects()
          const next = list[0]?.id
          if (next) onProjectChange(next)
          else {
            setProjectId(undefined)
            syncSearch({ project_id: null, tab: activeTabRef.current })
          }
        } catch (error) {
          toast.error(error instanceof Error ? error.message : '删除项目失败')
        } finally {
          setDeletingProject(false)
        }
      },
    })
  }, [currentProject?.name, loadProjects, onProjectChange, projectId, setProjectId, syncSearch])

  const reloadAll = useCallback(async () => {
    setRefreshing(true)
    try {
      await loadProjects()
      setTabReloadToken((n) => n + 1)
    } finally {
      setRefreshing(false)
    }
  }, [loadProjects])

  const currentProjectName = useMemo(() => currentProject?.name ?? '', [currentProject])

  return {
    ...scope,
    activeTab,
    setActiveTab,
    onProjectChange,
    refreshing,
    tabReloadToken,
    reloadAll,
    currentProjectName,
    projectModalOpen,
    setProjectModalOpen,
    projectSettingsOpen,
    setProjectSettingsOpen,
    projectForm,
    settingsForm,
    createProject,
    updateProject,
    deleteProject,
    savingProject,
    deletingProject,
    loadingProjectSettings,
  }
}
