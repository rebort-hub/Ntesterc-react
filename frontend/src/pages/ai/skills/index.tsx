import { useEffect, useMemo, useRef, useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { Button } from '@ntestercui/Button'
import Input from '@ntestercui/Input'
import Textarea from '@ntestercui/Textarea'
import Empty from '@ntestercui/Empty'
import Select from '@ntestercui/Select'
import { Dialog, DialogClose } from '@ntestercui/Dialog'
import { Popover } from '@ntestercui/Popover'
import { Radio, RadioGroup } from '@ntestercui/RadioGroup'
import FormField from '@/components/business/FormField'
import { AppTable, TablePagination } from '@/components/core/tables'
import { ContentLoading, SectionLoading } from '@/components/common/LoadingSpinner'
import { ToolbarButton } from '@/components/core/toolbar'
import SkillDetailPanel from '@/components/ai/SkillDetailPanel'
import ViewModeToggle, { type ViewMode } from '@/components/ai/ViewModeToggle'
import {
  IconCode,
  IconDatabase,
  IconDotsVertical,
  IconFileText,
  IconSearch,
  IconTool,
  IconUpload,
} from '@tabler/icons-react'
import { confirm } from '@/utils/core/modal'
import {
  createSkillWithFileApi,
  createSkillWithUrlApi,
  deleteSkillApi,
  getSkillDetailApi,
  listSkillsApi,
  updateSkillApi,
  type SkillItem,
} from '@/api/ai/skills'
import { useUserStore } from '@/store/useUserStore'
import { buildRowActions } from '@/utils/framework/tableHelpers'
import toast from '@/utils/core/toast'
import { cn } from '@/lib/utils'
import '@/styles/modules/system/page.css'
import '@/styles/modules/ai/page.css'

interface CreateFormValues {
  name: string
  importType: 'file' | 'url'
  url: string
}

type ScopeTab = 'all' | 'mine' | 'team'

const SCOPE_TABS: { key: ScopeTab; label: string }[] = [
  { key: 'all', label: '全部技能' },
  { key: 'mine', label: '我创建的' },
  { key: 'team', label: '团队共享' },
]

const ICON_VARIANTS = ['is-blue', 'is-purple', 'is-green', 'is-orange'] as const

function pickIcon(name: string, skillType?: string) {
  const key = `${skillType || ''}${name}`.toLowerCase()
  if (key.includes('doc') || key.includes('文档') || key.includes('需求分析')) return IconFileText
  if (key.includes('code') || key.includes('代码') || key.includes('api')) return IconCode
  if (key.includes('data') || key.includes('数据') || key.includes('sql')) return IconDatabase
  return IconTool
}

function pickIconVariant(name: string) {
  let hash = 0
  for (let i = 0; i < name.length; i += 1) hash = (hash + name.charCodeAt(i) * (i + 1)) % ICON_VARIANTS.length
  return ICON_VARIANTS[hash]
}

function formatDate(value?: string) {
  if (!value) return '-'
  return value.slice(0, 10)
}

function SkillsPage() {
  const userInfo = useUserStore((s) => s.userInfo) as Record<string, any> | null
  const currentUserName = String(userInfo?.nickname || userInfo?.name || userInfo?.username || '')

  const [loading, setLoading] = useState(false)
  const [skills, setSkills] = useState<SkillItem[]>([])
  const [viewMode, setViewMode] = useState<ViewMode>('card')
  const [scopeTab, setScopeTab] = useState<ScopeTab>('all')
  const [typeFilter, setTypeFilter] = useState('all')
  const [keyword, setKeyword] = useState('')
  const [page, setPage] = useState({ current: 1, pageSize: 10 })
  const [selectedName, setSelectedName] = useState<string | null>(null)

  const [createVisible, setCreateVisible] = useState(false)
  const [createMode, setCreateMode] = useState<'create' | 'import'>('create')
  const [createLoading, setCreateLoading] = useState(false)
  const [createFile, setCreateFile] = useState<File | null>(null)
  const createFileInputRef = useRef<HTMLInputElement>(null)

  const [editVisible, setEditVisible] = useState(false)
  const [editContent, setEditContent] = useState('')
  const [editLoading, setEditLoading] = useState(false)
  const [editSaving, setEditSaving] = useState(false)

  const createForm = useForm<CreateFormValues>({
    defaultValues: { name: '', importType: 'file', url: '' },
  })
  const importType = createForm.watch('importType')

  const loadSkills = async (force = false) => {
    setLoading(true)
    try {
      const res = (await listSkillsApi(force)) as { skills?: SkillItem[] } | null
      setSkills(res?.skills || [])
    } catch (e: any) {
      toast.error(e.message || '加载失败')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadSkills()
  }, [])

  const typeOptions = useMemo(() => {
    const set = new Set<string>()
    skills.forEach((item) => {
      if (item.skill_type) set.add(item.skill_type)
      ;(item.tags || []).forEach((tag) => set.add(tag))
    })
    return [
      { id: 'all', value: 'all', label: '全部类型' },
      ...Array.from(set).map((value) => ({ id: value, value, label: value })),
    ]
  }, [skills])

  const scopeCounts = useMemo(() => {
    const mine = skills.filter((s) => {
      const scope = String(s.scope || '').toLowerCase()
      if (scope === 'mine' || scope === 'personal' || scope === 'private') return true
      if (!currentUserName) return false
      return String(s.author || '') === currentUserName
    }).length
    const team = skills.filter((s) => {
      const scope = String(s.scope || '').toLowerCase()
      return scope === 'team' || scope === 'shared' || scope === 'all' || !s.scope
    }).length
    return { all: skills.length, mine, team }
  }, [skills, currentUserName])

  const filteredSkills = useMemo(() => {
    const q = keyword.trim().toLowerCase()
    return skills.filter((item) => {
      const scope = String(item.scope || '').toLowerCase()
      if (scopeTab === 'mine') {
        const isMine =
          scope === 'mine' ||
          scope === 'personal' ||
          scope === 'private' ||
          (!!currentUserName && String(item.author || '') === currentUserName)
        if (!isMine) return false
      }
      if (scopeTab === 'team') {
        const isTeam = scope === 'team' || scope === 'shared' || scope === 'all' || !item.scope
        if (!isTeam) return false
      }
      if (typeFilter !== 'all') {
        const matched =
          item.skill_type === typeFilter || (item.tags || []).includes(typeFilter)
        if (!matched) return false
      }
      if (!q) return true
      const hay = `${item.name} ${item.description || ''} ${(item.tags || []).join(' ')}`.toLowerCase()
      return hay.includes(q)
    })
  }, [skills, scopeTab, typeFilter, keyword, currentUserName])

  useEffect(() => {
    setPage((prev) => ({ ...prev, current: 1 }))
  }, [scopeTab, typeFilter, keyword, viewMode])

  const pagedSkills = useMemo(() => {
    const start = (page.current - 1) * page.pageSize
    return filteredSkills.slice(start, start + page.pageSize)
  }, [filteredSkills, page])

  const selectedSkill = useMemo(
    () => skills.find((item) => item.name === selectedName) || null,
    [skills, selectedName],
  )

  const handleDelete = (name: string) => {
    confirm({
      title: '删除确认',
      content: `确定删除技能「${name}」吗？`,
      okType: 'danger',
      onOk: async () => {
        await deleteSkillApi(name)
        toast.success('删除成功')
        if (selectedName === name) setSelectedName(null)
        await loadSkills(true)
      },
    })
  }

  const openCreate = (mode: 'create' | 'import') => {
    setCreateMode(mode)
    createForm.reset({ name: '', importType: mode === 'import' ? 'file' : 'file', url: '' })
    setCreateFile(null)
    setCreateVisible(true)
  }

  const closeCreateDialog = () => {
    setCreateVisible(false)
    createForm.reset({ name: '', importType: 'file', url: '' })
    setCreateFile(null)
  }

  const submitCreate = createForm.handleSubmit(async (values) => {
    setCreateLoading(true)
    try {
      if (values.importType === 'url') {
        if (!values.url?.trim()) {
          toast.warning('请填写 ZIP 地址')
          return
        }
        await createSkillWithUrlApi(values.name, values.url.trim())
      } else {
        if (!createFile) {
          toast.warning('请选择 ZIP 文件')
          return
        }
        await createSkillWithFileApi(values.name, createFile)
      }
      toast.success(createMode === 'import' ? '导入成功' : '创建成功')
      closeCreateDialog()
      await loadSkills(true)
      setSelectedName(values.name)
    } finally {
      setCreateLoading(false)
    }
  })

  const openEdit = async (name: string) => {
    setEditVisible(true)
    setEditLoading(true)
    try {
      const res = (await getSkillDetailApi(name)) as { content?: string } | null
      setEditContent(res?.content ?? '')
    } catch (e: any) {
      toast.error(e.message || '加载失败')
      setEditVisible(false)
    } finally {
      setEditLoading(false)
    }
  }

  const saveEdit = async () => {
    if (!selectedName) return
    setEditSaving(true)
    try {
      await updateSkillApi(selectedName, editContent)
      toast.success('保存成功')
      setEditVisible(false)
      await loadSkills(true)
    } finally {
      setEditSaving(false)
    }
  }

  const cardView = (
    <div className={cn('skill-layout', selectedSkill && 'has-detail')}>
      <div className="skill-layout__main">
        {loading ? (
          <ContentLoading className="min-h-60" />
        ) : (
          <div className="skill-card-grid">
            {pagedSkills.map((row) => {
              const Icon = pickIcon(row.name, row.skill_type)
              const active = selectedName === row.name
              return (
                <div
                  key={row.name}
                  className={cn('skill-card-v2', active && 'is-selected')}
                  onClick={() => setSelectedName(row.name)}
                >
                  <div className="skill-card-v2__head">
                    <div className={cn('skill-card-v2__icon', pickIconVariant(row.name))}>
                      <Icon size={20} />
                    </div>
                    <div className="skill-card-v2__title-wrap">
                      <div className="skill-card-v2__title">
                        <span className="truncate">{row.name}</span>
                        <span className="skill-card-v2__version">v{row.version || '1.0'}</span>
                      </div>
                    </div>
                  </div>
                  <p className="skill-card-v2__desc">{row.description || '暂无描述'}</p>
                  <div className="skill-card-v2__tags">
                    {(row.tags?.length ? row.tags : row.skill_type ? [row.skill_type] : ['通用']).map((tag) => (
                      <span key={tag} className="skill-card-v2__tag">
                        {tag}
                      </span>
                    ))}
                  </div>
                  <div className="skill-card-v2__footer">
                    <span className="truncate">
                      {row.author || '未知'} · {formatDate(row.created_time)}
                    </span>
                    <Popover
                      modal={false}
                      align="end"
                      trigger={
                        <button
                          type="button"
                          className="skill-card-v2__more"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <IconDotsVertical size={16} />
                        </button>
                      }
                    >
                      <div className="skill-card-menu" onClick={(e) => e.stopPropagation()}>
                        <button type="button" onClick={() => setSelectedName(row.name)}>
                          查看详情
                        </button>
                        <button type="button" onClick={() => void openEdit(row.name)}>
                          编辑内容
                        </button>
                        <button type="button" className="is-danger" onClick={() => handleDelete(row.name)}>
                          删除
                        </button>
                      </div>
                    </Popover>
                  </div>
                </div>
              )
            })}
            {!pagedSkills.length ? (
              <div className="skill-card-empty">
                <Empty description="暂无技能" />
              </div>
            ) : null}
          </div>
        )}

        <TablePagination
          className="mt-4"
          current={page.current}
          pageSize={page.pageSize}
          total={filteredSkills.length}
          onChange={setPage}
        />
      </div>

      {selectedSkill ? (
        <SkillDetailPanel
          skillName={selectedSkill.name}
          version={selectedSkill.version}
          author={selectedSkill.author}
          createdTime={selectedSkill.created_time}
          updatedTime={selectedSkill.updated_time}
          onEditContent={() => void openEdit(selectedSkill.name)}
          onDelete={() => handleDelete(selectedSkill.name)}
          onClose={() => setSelectedName(null)}
        />
      ) : null}
    </div>
  )

  const tableView = (
    <AppTable
      rowKey="name"
      loading={loading}
      dataSource={pagedSkills}
      pagination={{
        current: page.current,
        pageSize: page.pageSize,
        total: filteredSkills.length,
      }}
      onPageChange={setPage}
      columns={[
        { title: '技能名称', dataIndex: 'name', width: 180 },
        {
          title: '版本',
          width: 90,
          render: (_: unknown, row: SkillItem) => `v${row.version || '1.0'}`,
        },
        { title: '描述', dataIndex: 'description', ellipsis: true },
        {
          title: '类型',
          width: 120,
          render: (_: unknown, row: SkillItem) => row.skill_type || row.tags?.[0] || '-',
        },
        {
          title: '创建人',
          width: 100,
          render: (_: unknown, row: SkillItem) => row.author || '-',
        },
        {
          title: '创建时间',
          width: 120,
          render: (_: unknown, row: SkillItem) => formatDate(row.created_time),
        },
        {
          title: '操作',
          width: 180,
          render: (_: unknown, row: SkillItem) =>
            buildRowActions(row, [
              { key: 'detail', label: '详情', onClick: () => setSelectedName(row.name) },
              { key: 'edit', label: '编辑', onClick: () => void openEdit(row.name) },
              { key: 'delete', label: '删除', danger: true, onClick: () => handleDelete(row.name) },
            ]),
        },
      ]}
    />
  )

  return (
    <div className="system-manage-page skill-page">
      <div className="skill-page-header">
        <div>
          <h1 className="skill-page-header__title">Skill 技能</h1>
          <p className="skill-page-header__desc">管理和维护智能体使用的技能，支持上传和导入多种格式的技能文件。</p>
        </div>
        <div className="skill-page-header__actions">
          <ToolbarButton action="create" onClick={() => openCreate('create')}>
            新增技能
          </ToolbarButton>
          <ToolbarButton action="import" onClick={() => openCreate('import')}>
            <IconUpload size={16} />
            导入技能
          </ToolbarButton>
        </div>
      </div>

      <div className="skill-toolbar">
        <div className="skill-scope-tabs">
          {SCOPE_TABS.map((tab) => (
            <button
              key={tab.key}
              type="button"
              className={cn('skill-scope-tab', scopeTab === tab.key && 'is-active')}
              onClick={() => setScopeTab(tab.key)}
            >
              {tab.label}
              <span>{scopeCounts[tab.key]}</span>
            </button>
          ))}
        </div>

        <div className="skill-toolbar__filters">
          <Select
            size="sm"
            className="w-32"
            value={typeFilter}
            onValueChange={setTypeFilter}
            items={typeOptions}
          />
          <div className="skill-search">
            <IconSearch size={16} className="text-description" />
            <Input
              className="skill-search__input"
              placeholder="搜索技能名称或描述"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
            />
          </div>
          <ViewModeToggle value={viewMode} onChange={setViewMode} />
          <Button size="sm" variant="light" colors="neutral" onClick={() => void loadSkills(true)}>
            刷新
          </Button>
        </div>
      </div>

      {viewMode === 'card' ? cardView : tableView}

      <Dialog
        open={createVisible}
        onOpenChange={(open) => {
          if (!open) closeCreateDialog()
        }}
        title={createMode === 'import' ? '导入技能' : '新建技能'}
        hideFooter
        footer={
          <div className="flex justify-end gap-2 px-3.5 pt-3">
            <DialogClose>
              <Button colors="neutral" variant="light" disabled={createLoading}>
                取消
              </Button>
            </DialogClose>
            <Button disabled={createLoading} onClick={() => void submitCreate()}>
              {createLoading ? '提交中…' : '确定'}
            </Button>
          </div>
        }
      >
        <div className="space-y-1">
          <FormField
            name="技能名称"
            required
            showError={createForm.formState.errors.name}
            errorMsg="请输入技能名称"
          >
            <Input placeholder="唯一名称" {...createForm.register('name', { required: true })} />
          </FormField>
          <FormField name="导入方式">
            <Controller
              control={createForm.control}
              name="importType"
              render={({ field }) => (
                <RadioGroup orientation="horizontal" value={field.value} onValueChange={field.onChange}>
                  <Radio value="file">上传 ZIP</Radio>
                  <Radio value="url">URL 导入</Radio>
                </RadioGroup>
              )}
            />
          </FormField>
          {importType === 'url' ? (
            <FormField name="ZIP 地址">
              <Input placeholder="https://..." {...createForm.register('url')} />
            </FormField>
          ) : (
            <FormField name="ZIP 文件">
              <div className="flex items-center gap-2">
                <Button type="button" size="sm" onClick={() => createFileInputRef.current?.click()}>
                  选择文件
                </Button>
                <span className="text-description text-sm">{createFile?.name || '未选择文件'}</span>
                <input
                  ref={createFileInputRef}
                  type="file"
                  accept=".zip"
                  className="hidden"
                  onChange={(e) => setCreateFile(e.target.files?.[0] || null)}
                />
              </div>
            </FormField>
          )}
        </div>
      </Dialog>

      <Dialog
        open={editVisible}
        onOpenChange={(open) => {
          if (!open) setEditVisible(false)
        }}
        size="lg"
        title={`编辑技能 - ${selectedName || ''}`}
        hideFooter
        footer={
          <div className="flex justify-end gap-2 px-3.5 pt-3">
            <DialogClose>
              <Button colors="neutral" variant="light">
                取消
              </Button>
            </DialogClose>
            <Button disabled={editSaving || editLoading} onClick={() => void saveEdit()}>
              {editSaving ? '保存中…' : '保存'}
            </Button>
          </div>
        }
      >
        {editLoading ? (
          <SectionLoading />
        ) : (
          <Textarea
            rows={18}
            className="w-full font-mono text-sm"
            value={editContent}
            onChange={(e) => setEditContent(e.target.value)}
          />
        )}
      </Dialog>
    </div>
  )
}

export default SkillsPage
