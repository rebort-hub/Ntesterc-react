import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { ApiAutoAuthProfileAPI, ApiAutoCollectionAPI, ApiAutoEnvironmentAPI, ApiAutoFolderAPI, ApiAutoRequestAPI, ApiAutoTestCaseAPI } from '@/api/apitest'
import { Button } from '@ntestercui/Button'
import Input from '@ntestercui/Input'
import CodeEditor, { guessCodeLanguage } from '@/components/core/editors/CodeEditor'
import Select from '@ntestercui/Select'
import Tag from '@ntestercui/Tag'
import { Popover } from '@ntestercui/Popover'
import { Dialog, DialogClose } from '@ntestercui/Dialog'
import FormField from '@/components/business/FormField'
import {
  IconChevronDown,
  IconChevronRight,
  IconDots,
  IconFolder,
  IconFolderOpen,
  IconPlus,
  IconSend,
  IconTrash,
  IconX,
} from '@tabler/icons-react'
import type { ApiAutoEnvironment, ApiAutoFolderTreeNode } from '@/api/apitest/types'
import { confirm } from '@/utils/core/modal'
import toast from '@/utils/core/toast'
import { HTTP_METHODS_ALL, methodToneClass } from '../../utils/httpMethodCatalog'
import {
  BODY_FORM_TYPE_OPTIONS,
  PARAM_TYPE_OPTIONS,
  buildPayload,
  buildStudioTree,
  countKvBadge,
  defaultEditor,
  filterStudioTree,
  findFolderNode,
  flattenFolderOptions,
  loadEditorFromRow,
  methodChip,
  requestCountInFolderSubtree,
  requestPayloadFromServerRow,
  treeLabelText,
  type DocTab,
  type EditorState,
  type RequestRow,
  type StudioTreeNode,
} from '../../utils/requestStudioHelpers'
import { unwrapArray } from '../../utils'
import {
  AsideSearch,
  KvRowsEditor,
  MethodChip,
  StudioEmptyTip,
  StudioSubTabs,
  StudioTree,
} from './studio'

const PROTOCOL_ITEMS = [
  { id: 'http', label: 'HTTP', value: 'http' },
  { id: 'https', label: 'HTTPS', value: 'https' },
  { id: 'dubbo', label: 'Dubbo', value: 'dubbo' },
]

const BODY_MODES = ['none', 'form_data', 'urlencoded', 'json', 'text'] as const

const METHOD_ITEMS = HTTP_METHODS_ALL.map((m) => ({ id: m, label: m, value: m }))

const HTTP_PRESET = { name: 'HTTP 接口', protocol: 'http', method: 'GET', url_path: '' }
const DUBBO_PRESET = {
  name: 'Dubbo 接口',
  protocol: 'dubbo',
  method: 'POST',
  url_path: 'http://127.0.0.1:8080/dubbo/invoke',
  body_type: 'json',
  body_json: { args: [] },
  extra_config: {
    dubbo: {
      mode: 'gateway_json',
      gateway_url: 'http://127.0.0.1:8080/dubbo/invoke',
      interface: 'com.example.service.DemoService',
      method: 'hello',
      parameterTypes: ['java.lang.String'],
      args: ['world'],
    },
  },
}

interface RunMetrics {
  status_code?: number | string
  duration_ms?: number
}

function extractCreatedId(res: unknown): number | undefined {
  const root = (res as { id?: number; data?: { id?: number } }) || {}
  return root.id ?? root.data?.id
}

function collectTreeExpandableKeys(nodes: StudioTreeNode[]): string[] {
  const keys: string[] = []
  const walk = (list: StudioTreeNode[]) => {
    for (const node of list) {
      if (node.children?.length) {
        keys.push(node.key)
        walk(node.children)
      }
    }
  }
  walk(nodes)
  return keys
}

export function RequestStudioPanel({
  projectId,
  reloadToken,
}: {
  projectId: number
  reloadToken: number
}) {
  const [loading, setLoading] = useState(false)
  const [folderTree, setFolderTree] = useState<ApiAutoFolderTreeNode[]>([])
  const [requests, setRequests] = useState<RequestRow[]>([])
  const [envs, setEnvs] = useState<ApiAutoEnvironment[]>([])
  const [authProfiles, setAuthProfiles] = useState<Array<{ id: number; name?: string; auth_type?: string }>>([])
  const [treeSearch, setTreeSearch] = useState('')
  const [treeContextFolderId, setTreeContextFolderId] = useState<number | undefined>()
  const [selectedTreeKey, setSelectedTreeKey] = useState<string>()

  const [editor, setEditor] = useState<EditorState>(defaultEditor())
  const [docTabs, setDocTabs] = useState<DocTab[]>([{ key: 'draft', name: '新接口', method: 'GET' }])
  const [activeDocKey, setActiveDocKey] = useState('draft')
  const [leftTab, setLeftTab] = useState('q')
  const [rightTab, setRightTab] = useState('rb')
  const [requestExpanded, setRequestExpanded] = useState(true)
  const [responseExpanded, setResponseExpanded] = useState(true)
  const [envId, setEnvId] = useState('')
  const [saving, setSaving] = useState(false)
  const [sending, setSending] = useState(false)
  const [respText, setRespText] = useState('')
  const [respHeaders, setRespHeaders] = useState('')
  const [runMetrics, setRunMetrics] = useState<RunMetrics | null>(null)
  const [moreOpen, setMoreOpen] = useState(false)
  const [quickAddOpen, setQuickAddOpen] = useState(false)
  const [nodeMenuKey, setNodeMenuKey] = useState<string | null>(null)

  const [promptOpen, setPromptOpen] = useState(false)
  const [promptTitle, setPromptTitle] = useState('')
  const [promptValue, setPromptValue] = useState('')
  const [promptBusy, setPromptBusy] = useState(false)
  const [promptAction, setPromptAction] = useState<((value: string) => Promise<void>) | null>(null)

  const [moveOpen, setMoveOpen] = useState(false)
  const [moveRequestId, setMoveRequestId] = useState<number | null>(null)
  const [moveFolderId, setMoveFolderId] = useState<string>('0')
  const [moveBusy, setMoveBusy] = useState(false)

  const [saveToCaseOpen, setSaveToCaseOpen] = useState(false)
  const [saveToCollectionOpen, setSaveToCollectionOpen] = useState(false)
  const [saveToCaseFolderId, setSaveToCaseFolderId] = useState<string>('0')
  const [saveToCaseName, setSaveToCaseName] = useState('')
  const [saveToCollectionId, setSaveToCollectionId] = useState<string>('')
  const [saveToCollectionOptions, setSaveToCollectionOptions] = useState<{ id: number; name: string }[]>([])
  const [saveToBusy, setSaveToBusy] = useState(false)

  const patchEditor = useCallback((partial: Partial<EditorState>) => {
    setEditor((prev) => ({ ...prev, ...partial }))
  }, [])

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [treeRes, reqRes, envRes, authRes] = await Promise.all([
        ApiAutoFolderAPI.treeFolder(projectId),
        ApiAutoRequestAPI.listRequest({ project_id: projectId }),
        ApiAutoEnvironmentAPI.listEnvironment({ project_id: projectId }),
        ApiAutoAuthProfileAPI.listAuthProfile({ project_id: projectId }),
      ])
      setFolderTree(unwrapArray<ApiAutoFolderTreeNode>(treeRes))
      setRequests(unwrapArray<RequestRow>(reqRes))
      setAuthProfiles(
        unwrapArray<{ id: number; name?: string; auth_type?: string }>(authRes).map((row) => ({
          id: row.id,
          name: row.name,
          auth_type: row.auth_type,
        })),
      )
      const envList = unwrapArray<ApiAutoEnvironment>(envRes)
      setEnvs(envList)
      setEnvId((prev) => {
        if (prev) return prev
        const current = envList.find((e) => e.is_current) || envList[0]
        return current ? String(current.id) : ''
      })
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '加载接口失败')
      setFolderTree([])
      setRequests([])
      setAuthProfiles([])
    } finally {
      setLoading(false)
    }
  }, [projectId])

  useEffect(() => {
    void load()
    setEditor(defaultEditor())
    setDocTabs([{ key: 'draft', name: '新接口', method: 'GET' }])
    setActiveDocKey('draft')
    setRespText('')
    setRespHeaders('')
    setRunMetrics(null)
    setSelectedTreeKey(undefined)
    setTreeContextFolderId(undefined)
  }, [load, reloadToken])

  const treeData = useMemo(() => {
    const built = buildStudioTree(folderTree, requests)
    return filterStudioTree(built, treeSearch)
  }, [folderTree, requests, treeSearch])

  const treeAutoExpandKeys = useMemo(
    () => (treeSearch.trim() ? collectTreeExpandableKeys(treeData) : undefined),
    [treeData, treeSearch],
  )

  const folderSelectItems = useMemo(
    () => [
      { id: '0', label: '根目录（未分类）', value: '0' },
      ...flattenFolderOptions(folderTree).map((o) => ({
        id: String(o.value),
        label: o.label,
        value: String(o.value),
      })),
    ],
    [folderTree],
  )

  const authProfileItems = useMemo(
    () =>
      authProfiles.map((row) => ({
        id: String(row.id),
        label: `${row.name || `鉴权 #${row.id}`}${row.auth_type ? ` · ${row.auth_type}` : ''}`,
        value: String(row.id),
      })),
    [authProfiles],
  )

  const badgeQuery = countKvBadge(editor.queryJson)
  const badgeHeaders = countKvBadge(editor.headersJson)
  const badgeCookies = countKvBadge(editor.cookiesJson)
  const badgeBody =
    editor.body_type === 'none'
      ? 0
      : editor.body_type === 'urlencoded' || editor.body_type === 'form_data'
        ? countKvBadge(editor.bodyFormJson)
        : editor.bodyJson.trim() || editor.body_text.trim()
          ? 1
          : 0
  const badgeAuth = editor.authSource !== 'none' ? 1 : 0

  const syncDocTab = (ed: EditorState) => {
    if (ed.id == null) {
      setDocTabs([{ key: 'draft', name: ed.name || '新接口', method: ed.method }])
      setActiveDocKey('draft')
      return
    }
    const key = `r-${ed.id}`
    setDocTabs([{ key, name: ed.name, method: ed.method, reqId: ed.id }])
    setActiveDocKey(key)
  }

  const openRequest = async (row: RequestRow) => {
    try {
      const detail = (await ApiAutoRequestAPI.detailRequest(row.id)) as RequestRow
      const next = loadEditorFromRow({ ...row, ...detail })
      setEditor(next)
      const key = `r-${row.id}`
      setDocTabs((tabs) => {
        if (tabs.some((t) => t.key === key)) return tabs
        return [
          ...tabs.filter((t) => t.key !== 'draft' || t.name !== '新接口'),
          { key, name: next.name, method: next.method, reqId: row.id },
        ]
      })
      setActiveDocKey(key)
      setSelectedTreeKey(key)
      if (row.folder_id != null && Number.isFinite(Number(row.folder_id))) {
        setTreeContextFolderId(Number(row.folder_id))
      }
      setRespText('')
      setRespHeaders('')
      setRunMetrics(null)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '加载接口详情失败')
    }
  }

  const onSelectNode = (node: StudioTreeNode) => {
    if (node.isReq && node.reqId != null) {
      const row = requests.find((r) => r.id === node.reqId)
      if (row) void openRequest(row)
      return
    }
    setSelectedTreeKey(node.key)
    if (node.folderId != null) setTreeContextFolderId(node.folderId)
  }

  const openPrompt = (title: string, initial: string, action: (value: string) => Promise<void>) => {
    setPromptTitle(title)
    setPromptValue(initial)
    setPromptAction(() => action)
    setPromptOpen(true)
  }

  const submitPrompt = async () => {
    const value = promptValue.trim()
    if (!value) {
      toast.error('不能为空')
      return
    }
    if (!promptAction) return
    setPromptBusy(true)
    try {
      await promptAction(value)
      setPromptOpen(false)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '操作失败')
    } finally {
      setPromptBusy(false)
    }
  }

  const createAndOpenRequest = async (
    partial: Record<string, unknown>,
    folderOverride?: number,
  ) => {
    const folderId =
      folderOverride !== undefined ? folderOverride : treeContextFolderId
    const body = {
      project_id: projectId,
      code: `REQ-${Date.now()}`,
      ...requestPayloadFromServerRow(
        {
          id: 0,
          name: String(partial.name || '新接口'),
          method: String(partial.method || 'GET'),
          url_path: String(partial.url_path ?? ''),
          protocol: String(partial.protocol || 'http'),
          folder_id: folderId ?? null,
          body_type: String(partial.body_type || 'json'),
          body_json: partial.body_json ?? {},
          extra_config: (partial.extra_config as Record<string, unknown> | undefined) ?? {},
        } as RequestRow,
        projectId,
      ),
    }
    const res = await ApiAutoRequestAPI.createRequest(body)
    const id = extractCreatedId(res)
    await load()
    if (folderOverride !== undefined) setTreeContextFolderId(folderOverride)
    if (id != null) {
      const list = unwrapArray<RequestRow>(await ApiAutoRequestAPI.listRequest({ project_id: projectId }))
      setRequests(list)
      const row = list.find((x) => x.id === id)
      if (row) {
        const ed = loadEditorFromRow(row)
        setEditor(ed)
        syncDocTab(ed)
        setSelectedTreeKey(`r-${id}`)
      }
    }
    toast.success('已创建')
    setQuickAddOpen(false)
    setNodeMenuKey(null)
  }

  const onQuickAdd = async (cmd: string) => {
    setQuickAddOpen(false)
    if (cmd === 'folder') {
      openPrompt('目录名称', '新目录', async (name) => {
        await ApiAutoFolderAPI.createFolder({
          project_id: projectId,
          name,
          parent_id: treeContextFolderId ?? null,
        })
        await load()
        toast.success('目录已创建')
      })
      return
    }
    if (cmd === 'req:http') {
      try {
        await createAndOpenRequest(HTTP_PRESET)
      } catch (error) {
        toast.error(error instanceof Error ? error.message : '创建失败')
      }
      return
    }
    if (cmd === 'req:dubbo') {
      try {
        await createAndOpenRequest(DUBBO_PRESET)
      } catch (error) {
        toast.error(error instanceof Error ? error.message : '创建失败')
      }
    }
  }

  const closeDocTab = (key: string) => {
    setDocTabs((tabs) => {
      const next = tabs.filter((t) => t.key !== key)
      if (!next.length) {
        setActiveDocKey('draft')
        setEditor(defaultEditor())
        setSelectedTreeKey(undefined)
        return [{ key: 'draft', name: '新接口', method: 'GET' }]
      }
      if (activeDocKey === key) {
        const last = next[next.length - 1]
        setActiveDocKey(last.key)
        if (last.reqId) {
          const row = requests.find((r) => r.id === last.reqId)
          if (row) void openRequest(row)
        } else {
          setEditor(defaultEditor())
          setSelectedTreeKey(undefined)
        }
      }
      return next
    })
  }

  const switchDocTab = (key: string) => {
    setActiveDocKey(key)
    const tab = docTabs.find((t) => t.key === key)
    if (tab?.reqId) {
      const row = requests.find((r) => r.id === tab.reqId)
      if (row) void openRequest(row)
    }
  }

  const save = async () => {
    if (!editor.name.trim()) {
      toast.error('请输入接口名称')
      return
    }
    setSaving(true)
    try {
      const payload = buildPayload(editor, projectId)
      if (editor.id != null) {
        await ApiAutoRequestAPI.updateRequest(editor.id, payload)
        toast.success('接口已保存')
        setDocTabs((tabs) =>
          tabs.map((t) =>
            t.key === activeDocKey ? { ...t, name: editor.name, method: editor.method } : t,
          ),
        )
      } else {
        const created = await ApiAutoRequestAPI.createRequest({
          ...payload,
          code: editor.code || `REQ-${Date.now()}`,
        })
        toast.success('接口已创建')
        const id = extractCreatedId(created)
        if (id != null) {
          setEditor((prev) => ({ ...prev, id }))
          const key = `r-${id}`
          setDocTabs([{ key, name: editor.name, method: editor.method, reqId: id }])
          setActiveDocKey(key)
          setSelectedTreeKey(key)
        }
      }
      await load()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '保存失败')
    } finally {
      setSaving(false)
      setMoreOpen(false)
    }
  }

  const ensureSavedRequestId = async (): Promise<number | null> => {
    if (editor.id != null) return editor.id
    if (!editor.name.trim()) {
      toast.error('请输入接口名称')
      return null
    }
    try {
      const payload = buildPayload(editor, projectId)
      const created = await ApiAutoRequestAPI.createRequest({
        ...payload,
        code: editor.code || `REQ-${Date.now()}`,
      })
      const id = extractCreatedId(created)
      if (id == null) {
        toast.error('保存接口失败')
        return null
      }
      setEditor((prev) => ({ ...prev, id }))
      const key = `r-${id}`
      setDocTabs([{ key, name: editor.name, method: editor.method, reqId: id }])
      setActiveDocKey(key)
      setSelectedTreeKey(key)
      await load()
      return id
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '保存接口失败')
      return null
    }
  }

  const openSaveToCase = async () => {
    setMoreOpen(false)
    const requestId = await ensureSavedRequestId()
    if (requestId == null) return
    const defaultFolder =
      editor.folder_id != null
        ? String(editor.folder_id)
        : treeContextFolderId != null
          ? String(treeContextFolderId)
          : '0'
    setSaveToCaseFolderId(defaultFolder)
    setSaveToCaseName(editor.name.trim() || '新用例')
    setSaveToCaseOpen(true)
  }

  const openSaveToCollection = async () => {
    setMoreOpen(false)
    const requestId = await ensureSavedRequestId()
    if (requestId == null) return
    try {
      const list = unwrapArray<{ id: number; name?: string }>(
        await ApiAutoCollectionAPI.listCollection({ project_id: projectId }),
      )
      if (!list.length) {
        toast.warning('当前项目暂无集合，请先创建集合')
        return
      }
      setSaveToCollectionOptions(list.map((row) => ({ id: row.id, name: row.name || `集合 #${row.id}` })))
      setSaveToCollectionId(String(list[0].id))
      setSaveToCollectionOpen(true)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '加载集合列表失败')
    }
  }

  const submitSaveToCase = async () => {
    const name = saveToCaseName.trim()
    if (!name) {
      toast.error('请输入用例名称')
      return
    }
    const requestId = editor.id
    if (requestId == null) {
      toast.error('接口未保存')
      return
    }
    const folderId = saveToCaseFolderId === '0' ? null : Number(saveToCaseFolderId)
    if (saveToCaseFolderId !== '0' && !Number.isFinite(folderId)) {
      toast.error('请选择所属模块')
      return
    }
    setSaveToBusy(true)
    try {
      await ApiAutoTestCaseAPI.createTestCase({
        project_id: projectId,
        name,
        code: `TC-${Date.now()}`,
        method: editor.method,
        api_path: editor.url_path?.trim() || '/',
        priority: 'P2',
        case_status: 'draft',
        request_id: requestId,
        ...(folderId != null ? { folder_id: folderId } : {}),
      })
      toast.success('已保存到用例模块')
      setSaveToCaseOpen(false)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '保存到用例失败')
    } finally {
      setSaveToBusy(false)
    }
  }

  const submitSaveToCollection = async () => {
    const collectionId = Number(saveToCollectionId)
    if (!Number.isFinite(collectionId) || collectionId <= 0) {
      toast.error('请选择集合')
      return
    }
    const requestId = editor.id
    if (requestId == null) {
      toast.error('接口未保存')
      return
    }
    setSaveToBusy(true)
    try {
      const detail = (await ApiAutoCollectionAPI.detailCollection(collectionId)) as {
        name?: string
        code?: string
        description?: string | null
        collection_status?: string
        steps?: Array<{ request_id?: number; sleep_ms?: number; order?: number }>
        case_links?: number[]
      }
      const steps = Array.isArray(detail.steps) ? [...detail.steps] : []
      if (!steps.some((s) => Number(s.request_id) === requestId)) {
        steps.push({ request_id: requestId, sleep_ms: 0, order: steps.length + 1 })
      }
      await ApiAutoCollectionAPI.updateCollection(collectionId, {
        project_id: projectId,
        name: String(detail.name || `集合 ${collectionId}`),
        code: detail.code,
        description: detail.description,
        collection_status: detail.collection_status,
        steps: steps.map((s, index) => ({
          request_id: Number(s.request_id),
          sleep_ms: Number(s.sleep_ms) || 0,
          order: index + 1,
        })),
        case_links: Array.isArray(detail.case_links) ? detail.case_links : [],
      })
      toast.success('已保存到集合')
      setSaveToCollectionOpen(false)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '保存到集合失败')
    } finally {
      setSaveToBusy(false)
    }
  }

  const send = async () => {
    if (editor.id == null) {
      toast.error('请先保存接口后再发送')
      return
    }
    setSending(true)
    try {
      const res = await ApiAutoRequestAPI.runRequest(editor.id, {
        environment_id: envId ? Number(envId) : undefined,
      })
      const data = ((res as { data?: unknown })?.data ?? res) as Record<string, unknown>
      const body = data?.body ?? data?.response_body ?? data?.text ?? data
      const headers = data?.headers ?? data?.response_headers
      setRespText(typeof body === 'string' ? body : JSON.stringify(body, null, 2))
      setRespHeaders(typeof headers === 'string' ? headers : JSON.stringify(headers ?? {}, null, 2))
      setRunMetrics({
        status_code: (data?.status_code ?? data?.status) as number | string | undefined,
        duration_ms: typeof data?.duration_ms === 'number' ? data.duration_ms : undefined,
      })
      setResponseExpanded(true)
      setRightTab('rb')
      toast.success('发送完成')
    } catch (error) {
      setRespText('')
      setRunMetrics(null)
      toast.error(error instanceof Error ? error.message : '发送失败')
    } finally {
      setSending(false)
    }
  }

  const handleDeleteCurrent = () => {
    if (editor.id == null) return
    confirm({
      title: '删除接口',
      content: `确认删除「${editor.name}」？`,
      okType: 'danger',
      onOk: async () => {
        await ApiAutoRequestAPI.deleteRequest([editor.id!])
        toast.success('已删除')
        setEditor(defaultEditor())
        syncDocTab(defaultEditor())
        setSelectedTreeKey(undefined)
        await load()
      },
    })
  }

  const submitMoveRequest = async () => {
    if (moveRequestId == null) return
    const r = requests.find((x) => x.id === moveRequestId)
    if (!r) return
    const targetFolderId = moveFolderId === '0' ? null : Number(moveFolderId)
    setMoveBusy(true)
    try {
      await ApiAutoRequestAPI.updateRequest(moveRequestId, {
        ...requestPayloadFromServerRow(r, projectId),
        folder_id: targetFolderId,
      })
      if (editor.id === moveRequestId) patchEditor({ folder_id: targetFolderId })
      setMoveOpen(false)
      await load()
      toast.success('已移动')
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '移动失败')
    } finally {
      setMoveBusy(false)
    }
  }

  const renderNodeActions = (node: StudioTreeNode) => {
    const open = nodeMenuKey === node.key
    const menuItems: { key: string; label: ReactNode; danger?: boolean; onClick: () => void }[] = []

    if (node.isReq && node.reqId) {
      const reqId = node.reqId
      menuItems.push(
        {
          key: 'copy',
          label: '复制接口',
          onClick: () => {
            void (async () => {
              const r = requests.find((x) => x.id === reqId)
              if (!r) return
              try {
                await ApiAutoRequestAPI.createRequest({
                  project_id: projectId,
                  code: `REQ-${Date.now()}`,
                  ...requestPayloadFromServerRow(r, projectId),
                  name: `${String(r.name || '接口').trim() || '接口'} 副本`,
                })
                await load()
                toast.success('已复制接口')
              } catch (error) {
                toast.error(error instanceof Error ? error.message : '复制失败')
              } finally {
                setNodeMenuKey(null)
              }
            })()
          },
        },
        {
          key: 'move',
          label: '移动到目录…',
          onClick: () => {
            const r = requests.find((x) => x.id === reqId)
            if (!r) return
            setMoveRequestId(reqId)
            setMoveFolderId(
              r.folder_id != null && Number.isFinite(Number(r.folder_id))
                ? String(r.folder_id)
                : '0',
            )
            setMoveOpen(true)
            setNodeMenuKey(null)
          },
        },
        {
          key: 'rename',
          label: '重命名',
          onClick: () => {
            const r = requests.find((x) => x.id === reqId)
            if (!r) return
            setNodeMenuKey(null)
            openPrompt('接口名称', r.name || '', async (name) => {
              await ApiAutoRequestAPI.updateRequest(reqId, {
                ...requestPayloadFromServerRow(r, projectId),
                name,
              })
              await load()
              if (editor.id === reqId) patchEditor({ name })
              toast.success('已重命名')
            })
          },
        },
        {
          key: 'delete',
          label: '删除',
          danger: true,
          onClick: () => {
            setNodeMenuKey(null)
            confirm({
              title: '删除接口',
              content: '确定删除该接口？',
              okType: 'danger',
              onOk: async () => {
                await ApiAutoRequestAPI.deleteRequest([reqId])
                if (editor.id === reqId) {
                  setEditor(defaultEditor())
                  syncDocTab(defaultEditor())
                }
                await load()
                toast.success('已删除')
              },
            })
          },
        },
      )
    } else if (node.folderId != null) {
      const fid = node.folderId
      menuItems.push(
        {
          key: 'subfolder',
          label: '添加子目录',
          onClick: () => {
            setNodeMenuKey(null)
            openPrompt('子目录名称', '子目录', async (name) => {
              await ApiAutoFolderAPI.createFolder({
                project_id: projectId,
                name,
                parent_id: fid,
              })
              await load()
              setTreeContextFolderId(fid)
              toast.success('子目录已创建')
            })
          },
        },
        {
          key: 'http',
          label: (
            <span className="tree-dm-item">
              <i className="dot dot-http" />
              HTTP / HTTPS
            </span>
          ),
          onClick: () => {
            void createAndOpenRequest(HTTP_PRESET, fid).catch((e) =>
              toast.error(e instanceof Error ? e.message : '创建失败'),
            )
          },
        },
        {
          key: 'rename-folder',
          label: '重命名',
          onClick: () => {
            setNodeMenuKey(null)
            openPrompt('目录名称', String(node.title || ''), async (name) => {
              const folderNode = findFolderNode(folderTree, fid)
              await ApiAutoFolderAPI.updateFolder(fid, {
                project_id: projectId,
                name,
                parent_id: folderNode?.parent_id ?? null,
              })
              await load()
              toast.success('已重命名')
            })
          },
        },
        {
          key: 'delete-folder',
          label: '删除目录',
          danger: true,
          onClick: () => {
            setNodeMenuKey(null)
            const cnt = requestCountInFolderSubtree(fid, folderTree, requests)
            if (cnt > 0) {
              toast.error(`该目录及其子目录下仍有 ${cnt} 个接口，请先移动或删除接口后再删目录`)
              return
            }
            confirm({
              title: '删除目录',
              content: '确定删除该空目录？',
              okType: 'danger',
              onOk: async () => {
                await ApiAutoFolderAPI.deleteFolder([fid])
                if (treeContextFolderId === fid) setTreeContextFolderId(undefined)
                await load()
                toast.success('已删除目录')
              },
            })
          },
        },
      )
    }

    if (!menuItems.length) return null

    return (
      <Popover
        open={open}
        onOpenChange={(next) => setNodeMenuKey(next ? node.key : null)}
        modal={false}
        align="end"
        trigger={
          <span
            className="tree-node__more"
            role="button"
            tabIndex={0}
            onClick={(e) => e.stopPropagation()}
            onKeyDown={(e) => e.stopPropagation()}
          >
            <IconDots size={14} />
          </span>
        }
      >
        <div className="tree-node-menu" onClick={(e) => e.stopPropagation()}>
          {menuItems.map((item) => (
            <button
              key={item.key}
              type="button"
              className={item.danger ? 'is-danger' : undefined}
              onClick={item.onClick}
            >
              {item.label}
            </button>
          ))}
        </div>
      </Popover>
    )
  }

  const envItems = useMemo(
    () => envs.map((e) => ({ id: String(e.id), label: e.name, value: String(e.id) })),
    [envs],
  )
  const methodTone = methodToneClass(editor.method)

  const leftTabItems = [
    {
      key: 'q',
      label: (
        <span className="tab-with-badge">
          Params {badgeQuery ? <i className="tab-badge">{badgeQuery}</i> : null}
        </span>
      ),
    },
    {
      key: 'b',
      label: (
        <span className="tab-with-badge">
          Body {badgeBody ? <i className="tab-badge">{badgeBody}</i> : null}
        </span>
      ),
    },
    {
      key: 'h',
      label: (
        <span className="tab-with-badge">
          Headers {badgeHeaders ? <i className="tab-badge">{badgeHeaders}</i> : null}
        </span>
      ),
    },
    {
      key: 'cookies',
      label: (
        <span className="tab-with-badge">
          Cookies {badgeCookies ? <i className="tab-badge">{badgeCookies}</i> : null}
        </span>
      ),
    },
    {
      key: 'auth',
      label: (
        <span className="tab-with-badge">
          Auth {badgeAuth ? <i className="tab-badge">{badgeAuth}</i> : null}
        </span>
      ),
    },
    { key: 'pre', label: '前置' },
    { key: 'post', label: '后置' },
  ]

  const rightTabItems = [
    { key: 'rb', label: '响应结果' },
    { key: 'rh', label: '返回头' },
  ]

  return (
    <div className="api-studio-root">
      <aside className="studio-aside studio-aside--tree">
        <div className="aside-toolbar">
          <AsideSearch value={treeSearch} onChange={setTreeSearch} placeholder="搜索接口 / 目录" />
        </div>
        <div className="aside-head">
          <IconFolderOpen size={18} className="aside-head__icon" />
          <span className="aside-head__title">接口树</span>
          <div className="aside-head__actions">
            <Popover
              open={quickAddOpen}
              onOpenChange={setQuickAddOpen}
              modal={false}
              align="end"
              trigger={
                <button type="button" className="aside-head__add" title="新建" aria-label="新建">
                  <IconPlus size={14} stroke={2.5} />
                </button>
              }
            >
              <div className="tree-quick-menu">
                <div className="tree-dm-hint">新建接口（落在当前选中目录）</div>
                <button type="button" onClick={() => void onQuickAdd('req:http')}>
                  <span className="tree-dm-item">
                    <i className="dot dot-http" />
                    HTTP / HTTPS
                  </span>
                </button>
                <button type="button" onClick={() => void onQuickAdd('req:dubbo')}>
                  <span className="tree-dm-item">
                    <i className="dot dot-http" />
                    Dubbo 网关
                  </span>
                </button>
                <div className="tree-quick-menu__divider" />
                <button type="button" onClick={() => void onQuickAdd('folder')}>
                  <span className="tree-dm-item">
                    <i className="dot dot-fold" />
                    新建目录…
                  </span>
                </button>
              </div>
            </Popover>
          </div>
        </div>
        <div className="aside-scroll">
          {loading && !requests.length && !folderTree.length ? (
            <StudioEmptyTip>加载中…</StudioEmptyTip>
          ) : treeData.length === 0 ? (
            <StudioEmptyTip>暂无接口，点击右上角 + 新建</StudioEmptyTip>
          ) : (
            <StudioTree
              nodes={treeData}
              selectedKey={selectedTreeKey}
              onSelect={onSelectNode}
              autoExpandKeys={treeAutoExpandKeys}
              renderNode={(node) => (
                <span className={`tree-node${node.isReq ? ' tree-node--req' : ''}`}>
                  {node.isReq ? (
                    <MethodChip method={methodChip(String(node.title))} />
                  ) : (
                    <IconFolder size={14} className="tree-node__ico tree-node__ico--folder" />
                  )}
                  <span className="tree-node__text">{treeLabelText(node)}</span>
                </span>
              )}
              renderActions={renderNodeActions}
            />
          )}
        </div>
        <div className="aside-foot">
          <button type="button" className="aside-foot__btn" disabled title="敬请期待">
            <IconTrash size={14} />
            <span>回收站</span>
          </button>
        </div>
      </aside>

      <div className="studio-workspace">
        <header className="studio-workbench-head">
          <div className="studio-doc-tabs" role="tablist">
            {docTabs.map((tab) => (
              <button
                key={tab.key}
                type="button"
                className={`studio-doc-tab${activeDocKey === tab.key ? ' is-active' : ''}`}
                onClick={() => switchDocTab(tab.key)}
              >
                <span className={`studio-doc-tab__method ${methodToneClass(tab.method)}`}>
                  {(tab.method || 'GET').toUpperCase()}
                </span>
                <span className="studio-doc-tab__name">{tab.name}</span>
                {docTabs.length > 1 ? (
                  <span
                    className="studio-doc-tab__close"
                    onClick={(e) => {
                      e.stopPropagation()
                      closeDocTab(tab.key)
                    }}
                  >
                    <IconX size={12} />
                  </span>
                ) : null}
              </button>
            ))}
          </div>

          <div className="studio-workbench-head__address">
            <div className="studio-address-shell">
              <div className="url-toolbar url-toolbar--single-line url-toolbar--in-shell">
                <div className="url-toolbar__row url-toolbar__row--single">
                  <div className="url-toolbar__group url-toolbar__group--proto">
                    <Select
                      className="proto-select"
                      value={editor.protocol}
                      onValueChange={(v) => patchEditor({ protocol: v })}
                      items={PROTOCOL_ITEMS}
                    />
                    <Select
                      className={`method-select method-select--wide ${methodTone}`}
                      value={editor.method}
                      onValueChange={(v) => {
                        patchEditor({ method: v })
                        setDocTabs((tabs) =>
                          tabs.map((t) => (t.key === activeDocKey ? { ...t, method: v } : t)),
                        )
                      }}
                      items={METHOD_ITEMS}
                    />
                  </div>
                  <Input
                    className="url-input url-toolbar__url"
                    value={editor.url_path}
                    onChange={(e) => patchEditor({ url_path: e.target.value })}
                    placeholder="路径或完整 URL（支持 {{变量}}）"
                  />
                  <Input
                    className="name-input url-toolbar__name"
                    value={editor.name}
                    onChange={(e) => {
                      patchEditor({ name: e.target.value })
                      setDocTabs((tabs) =>
                        tabs.map((t) => (t.key === activeDocKey ? { ...t, name: e.target.value } : t)),
                      )
                    }}
                    placeholder="接口名称"
                  />
                  <Button
                    className="btn-send url-toolbar__send"
                    colors="primary"
                    loading={sending}
                    onClick={() => void send()}
                  >
                    <IconSend size={14} />
                    发送
                  </Button>
                  <Select
                    className="env-select url-toolbar__env"
                    placeholder="环境"
                    value={envId || undefined}
                    onValueChange={setEnvId}
                    items={envItems}
                  />
                  <Popover
                    open={moreOpen}
                    onOpenChange={setMoreOpen}
                    modal={false}
                    align="end"
                    trigger={
                      <Button className="toolbar-more-btn" variant="bordered" colors="neutral">
                        更多
                        <IconChevronDown size={12} className="toolbar-more-btn__caret" />
                      </Button>
                    }
                  >
                    <div className="toolbar-more-menu">
                      <button type="button" disabled={saving} onClick={() => void save()}>
                        {saving ? '保存中…' : '保存'}
                      </button>
                      <button type="button" onClick={() => void openSaveToCase()}>
                        保存到用例
                      </button>
                      <button type="button" onClick={() => void openSaveToCollection()}>
                        保存到集合
                      </button>
                      {editor.id != null ? (
                        <button type="button" className="is-danger" onClick={handleDeleteCurrent}>
                          删除接口
                        </button>
                      ) : null}
                    </div>
                  </Popover>
                </div>
              </div>
            </div>
          </div>
        </header>

        <main className="studio-split">
          <section
            className={`panel panel--request studio-stack-card${requestExpanded ? '' : ' is-collapsed'}`}
          >
            <div className="studio-cap studio-cap--request">
              <div className="studio-cap__lead">
                <span className={`studio-cap__method ${methodTone}`}>{editor.method}</span>
                <span className="studio-cap__name">{editor.name?.trim() || '未命名接口'}</span>
                {editor.id ? (
                  <Tag size="sm" bordered colors="secondary">
                    已保存
                  </Tag>
                ) : (
                  <Tag size="sm" bordered colors="neutral">
                    草稿
                  </Tag>
                )}
              </div>
              <button
                type="button"
                className="studio-cap__fold"
                onClick={() => setRequestExpanded((v) => !v)}
              >
                {requestExpanded ? <IconChevronDown size={14} /> : <IconChevronRight size={14} />}
              </button>
            </div>
            {requestExpanded ? (
              <div className="panel-card-inner panel-card-inner--request">
                <StudioSubTabs
                  className="studio-tabs studio-tabs--primary studio-tabs--workbench"
                  tabClassName="studio-tab"
                  items={leftTabItems}
                  active={leftTab}
                  onChange={setLeftTab}
                />
                <div className="studio-tab-pane">
                  {leftTab === 'q' ? (
                    <div className="tab-pane-inner tab-pane-inner--kv">
                      <p className="tab-hint">Query 参数（勾选启用；未填写的行不会发出）</p>
                      <KvRowsEditor
                        value={editor.queryJson}
                        onChange={(v) => patchEditor({ queryJson: v })}
                        showEnabled
                        showType
                        typeOptions={PARAM_TYPE_OPTIONS}
                        keyLabel="参数名"
                        valueLabel="参数值"
                      />
                    </div>
                  ) : null}
                  {leftTab === 'b' ? (
                    <div className="tab-pane-inner tab-pane-inner--body">
                      <div className="body-mode-radio" role="radiogroup" aria-label="Body 类型">
                        {BODY_MODES.map((mode) => (
                          <button
                            key={mode}
                            type="button"
                            role="radio"
                            aria-checked={editor.body_type === mode}
                            className={`body-mode-radio__btn${editor.body_type === mode ? ' is-active' : ''}`}
                            onClick={() => patchEditor({ body_type: mode })}
                          >
                            {mode}
                          </button>
                        ))}
                      </div>
                      {editor.body_type === 'none' ? (
                        <div className="body-none-tip">此请求不发送 Body。</div>
                      ) : editor.body_type === 'urlencoded' || editor.body_type === 'form_data' ? (
                        <KvRowsEditor
                          value={editor.bodyFormJson}
                          onChange={(v) => patchEditor({ bodyFormJson: v })}
                          showEnabled
                          showType
                          typeOptions={BODY_FORM_TYPE_OPTIONS}
                        />
                      ) : editor.body_type === 'json' ? (
                        <>
                          <p className="tab-hint">JSON 对象（发送 application/json）</p>
                          <CodeEditor
                            language="json"
                            minHeight={280}
                            value={editor.bodyJson}
                            onChange={(v) => patchEditor({ bodyJson: v })}
                            className="app-code-editor--fill"
                          />
                        </>
                      ) : (
                        <CodeEditor
                          minHeight={280}
                          value={editor.body_text}
                          language={guessCodeLanguage(editor.body_text, 'plaintext')}
                          onChange={(v) => patchEditor({ body_text: v })}
                          className="app-code-editor--fill"
                        />
                      )}
                    </div>
                  ) : null}
                  {leftTab === 'h' ? (
                    <div className="tab-pane-inner tab-pane-inner--kv">
                      <p className="tab-hint">请求头（勾选启用）</p>
                      <KvRowsEditor
                        value={editor.headersJson}
                        onChange={(v) => patchEditor({ headersJson: v })}
                        showEnabled
                      />
                    </div>
                  ) : null}
                  {leftTab === 'cookies' ? (
                    <div className="tab-pane-inner tab-pane-inner--kv">
                      <p className="tab-hint">Cookie 参数（勾选启用；发送时合并为 Cookie 请求头）</p>
                      <KvRowsEditor
                        value={editor.cookiesJson}
                        onChange={(v) => patchEditor({ cookiesJson: v })}
                        showEnabled
                        keyLabel="Cookie 名"
                        valueLabel="Cookie 值"
                      />
                    </div>
                  ) : null}
                  {leftTab === 'auth' ? (
                    <div className="tab-pane-inner">
                      <div className="body-mode-radio" role="radiogroup" aria-label="认证方式">
                        {(
                          [
                            ['none', '无认证'],
                            ['profile', '鉴权配置'],
                            ['inline', '内联'],
                          ] as const
                        ).map(([value, label]) => (
                          <button
                            key={value}
                            type="button"
                            role="radio"
                            aria-checked={editor.authSource === value}
                            className={`body-mode-radio__btn${editor.authSource === value ? ' is-active' : ''}`}
                            onClick={() =>
                              patchEditor({
                                authSource: value,
                                auth_profile_id:
                                  value === 'profile'
                                    ? editor.auth_profile_id ?? authProfiles[0]?.id ?? null
                                    : null,
                                authType: value === 'inline' ? editor.authType : 'none',
                              })
                            }
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                      {editor.authSource === 'none' ? (
                        <StudioEmptyTip>当前请求不附加认证信息</StudioEmptyTip>
                      ) : editor.authSource === 'profile' ? (
                        authProfileItems.length ? (
                          <div className="api-req-settings-form api-studio-auth-profile">
                            <FormField name="鉴权配置" required>
                              <Select
                                className="api-studio-picker-select"
                                placeholder="选择鉴权配置"
                                value={
                                  editor.auth_profile_id != null
                                    ? String(editor.auth_profile_id)
                                    : undefined
                                }
                                onValueChange={(v) =>
                                  patchEditor({ auth_profile_id: Number(v), authSource: 'profile' })
                                }
                                items={authProfileItems}
                              />
                            </FormField>
                          </div>
                        ) : (
                          <StudioEmptyTip>请先在「鉴权」Tab 创建鉴权配置</StudioEmptyTip>
                        )
                      ) : (
                        <div className="api-req-settings-form">
                          <Select
                            value={editor.authType}
                            onValueChange={(v) =>
                              patchEditor({ authType: v as EditorState['authType'] })
                            }
                            items={[
                              { id: 'none', label: 'none', value: 'none' },
                              { id: 'bearer', label: 'Bearer', value: 'bearer' },
                              { id: 'basic', label: 'Basic', value: 'basic' },
                            ]}
                          />
                          {editor.authType === 'bearer' ? (
                            <Input
                              placeholder="Bearer Token"
                              value={editor.authBearer}
                              onChange={(e) => patchEditor({ authBearer: e.target.value })}
                            />
                          ) : null}
                          {editor.authType === 'basic' ? (
                            <>
                              <Input
                                placeholder="Username"
                                value={editor.authBasicUser}
                                onChange={(e) => patchEditor({ authBasicUser: e.target.value })}
                              />
                              <Input
                                type="password"
                                placeholder="Password"
                                value={editor.authBasicPass}
                                onChange={(e) => patchEditor({ authBasicPass: e.target.value })}
                              />
                            </>
                          ) : null}
                        </div>
                      )}
                    </div>
                  ) : null}
                  {leftTab === 'pre' ? (
                    <div className="tab-pane-inner">
                      <CodeEditor
                        language="javascript"
                        minHeight={280}
                        value={editor.pre_script}
                        onChange={(v) => patchEditor({ pre_script: v })}
                        className="app-code-editor--fill"
                      />
                    </div>
                  ) : null}
                  {leftTab === 'post' ? (
                    <div className="tab-pane-inner">
                      <CodeEditor
                        language="javascript"
                        minHeight={280}
                        value={editor.post_script}
                        onChange={(v) => patchEditor({ post_script: v })}
                        className="app-code-editor--fill"
                      />
                    </div>
                  ) : null}
                </div>
              </div>
            ) : null}
          </section>

          <div className="studio-split-gutter" />

          <section
            className={`panel panel--response studio-stack-card${responseExpanded ? '' : ' is-collapsed'}`}
          >
            <div className="studio-cap studio-cap--response">
              <div className="studio-cap__lead">
                {respText || runMetrics ? (
                  <>
                    <span className="studio-cap__title-text">响应结果</span>
                    {runMetrics ? (
                      <span className="studio-cap__metrics">
                        {runMetrics.status_code != null ? (
                          <span className="studio-cap__metric">
                            <em>HTTP</em> {runMetrics.status_code}
                          </span>
                        ) : null}
                        {runMetrics.duration_ms != null ? (
                          <span className="studio-cap__metric">
                            <em>耗时</em> {runMetrics.duration_ms} ms
                          </span>
                        ) : null}
                      </span>
                    ) : null}
                  </>
                ) : (
                  <span className="studio-cap__placeholder">等待请求</span>
                )}
              </div>
              <button
                type="button"
                className="studio-cap__fold"
                onClick={() => setResponseExpanded((v) => !v)}
              >
                {responseExpanded ? <IconChevronDown size={14} /> : <IconChevronRight size={14} />}
              </button>
            </div>
            {responseExpanded ? (
              <div className="panel-card-inner panel-card-inner--response">
                <div className="response-tabs-shell">
                  <StudioSubTabs
                    className="studio-tabs studio-tabs--response studio-tabs--workbench"
                    tabClassName="studio-tab"
                    items={rightTabItems}
                    active={rightTab}
                    onChange={setRightTab}
                  />
                  <div className="studio-tab-pane">
                    {rightTab === 'rb' ? (
                      <CodeEditor
                        readOnly
                        value={respText || '发送请求后显示响应体'}
                        language={guessCodeLanguage(respText, 'plaintext')}
                        minHeight={280}
                        className="app-code-editor--fill"
                      />
                    ) : (
                      <CodeEditor
                        readOnly
                        value={respHeaders || '—'}
                        language="plaintext"
                        minHeight={280}
                        className="app-code-editor--fill"
                      />
                    )}
                  </div>
                </div>
              </div>
            ) : null}
          </section>
        </main>

        <footer className="studio-status-bar">
          <span className="studio-status-bar__online">
            <i className="studio-status-bar__dot" />
            在线
          </span>
          <span className="studio-status-bar__muted">
            {requests.length} 个接口 · Cookie 管理（敬请期待）
          </span>
        </footer>
      </div>

      <Dialog
        open={promptOpen}
        onOpenChange={setPromptOpen}
        title={promptTitle}
        size="sm"
        footer={
          <div className="flex justify-end gap-3 px-3.5 pt-4">
            <DialogClose>
              <Button variant="bordered" colors="neutral">
                取消
              </Button>
            </DialogClose>
            <Button colors="primary" loading={promptBusy} onClick={() => void submitPrompt()}>
              确定
            </Button>
          </div>
        }
      >
        <FormField name={promptTitle} required>
          <Input
            value={promptValue}
            autoFocus
            onChange={(e) => setPromptValue(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                void submitPrompt()
              }
            }}
          />
        </FormField>
      </Dialog>

      <Dialog
        open={saveToCaseOpen}
        onOpenChange={setSaveToCaseOpen}
        title="保存到用例"
        size="md"
        className="api-studio-save-dialog"
        footer={
          <div className="flex justify-end gap-3 px-3.5 pt-4">
            <DialogClose>
              <Button variant="bordered" colors="neutral">
                取消
              </Button>
            </DialogClose>
            <Button colors="primary" loading={saveToBusy} onClick={() => void submitSaveToCase()}>
              确定
            </Button>
          </div>
        }
      >
        <div className="api-studio-save-dialog__body">
          <FormField name="所属模块" required>
            <Select
              className="api-studio-picker-select"
              value={saveToCaseFolderId}
              onValueChange={setSaveToCaseFolderId}
              items={folderSelectItems}
            />
          </FormField>
          <FormField name="用例名称" required>
            <Input
              value={saveToCaseName}
              onChange={(e) => setSaveToCaseName(e.target.value)}
              placeholder="输入用例名称"
            />
          </FormField>
        </div>
      </Dialog>

      <Dialog
        open={saveToCollectionOpen}
        onOpenChange={setSaveToCollectionOpen}
        title="保存到集合"
        size="md"
        className="api-studio-save-dialog"
        footer={
          <div className="flex justify-end gap-3 px-3.5 pt-4">
            <DialogClose>
              <Button variant="bordered" colors="neutral">
                取消
              </Button>
            </DialogClose>
            <Button colors="primary" loading={saveToBusy} onClick={() => void submitSaveToCollection()}>
              确定
            </Button>
          </div>
        }
      >
        <FormField name="选择集合" required>
          <Select
            className="api-studio-picker-select"
            value={saveToCollectionId}
            onValueChange={setSaveToCollectionId}
            items={saveToCollectionOptions.map((row) => ({
              id: String(row.id),
              label: row.name,
              value: String(row.id),
            }))}
          />
        </FormField>
      </Dialog>

      <Dialog
        open={moveOpen}
        onOpenChange={setMoveOpen}
        title="移动到目录"
        size="sm"
        footer={
          <div className="flex justify-end gap-3 px-3.5 pt-4">
            <DialogClose>
              <Button variant="bordered" colors="neutral">
                取消
              </Button>
            </DialogClose>
            <Button colors="primary" loading={moveBusy} onClick={() => void submitMoveRequest()}>
              移动
            </Button>
          </div>
        }
      >
        <FormField name="目标目录">
          <Select value={moveFolderId} onValueChange={setMoveFolderId} items={folderSelectItems} />
        </FormField>
      </Dialog>
    </div>
  )
}
