import { useCallback, useEffect, useMemo, useState } from 'react'
import { ApiAutoToolAPI } from '@/api/apitest'

import { IconCopy } from '@tabler/icons-react'
import { Button } from '@ntestercui/Button'
import Input from '@ntestercui/Input'
import Textarea from '@ntestercui/Textarea'
import CodeEditor, { guessCodeLanguage } from '@/components/core/editors/CodeEditor'
import Tag from '@ntestercui/Tag'
import Select from '@ntestercui/Select'
import { Dialog, DialogClose } from '@ntestercui/Dialog'
import FormField from '@/components/business/FormField'
import { AppTable, type DataColumn } from '@/components/core/tables'
import { ToolbarButton } from '@/components/core/toolbar'
import toast from '@/utils/core/toast'
import { buildOpColumn, buildRowActions } from '@/utils/framework/tableHelpers'
import { unwrapArray } from '../../utils'
import {
  BUILTIN_CATEGORY_OPTIONS,
  categoryTagColor,
  customToCatalogItem,
  getBuiltinCatalog,
  mergeApiBuiltins,
  type BuiltinCatalogItem,
  type BuiltinCategoryKey,
} from '../../utils/builtinCatalog'
import {
  loadBuiltinDraft,
  newCustomBuiltinId,
  saveBuiltinDraft,
  type ApiBuiltinDraft,
} from '../../utils/useApiBuiltinDraft'
import { AsideSearch, StudioEmptyTip, StudioSubTabs } from './studio'

const CATEGORY_FILTER_ITEMS = BUILTIN_CATEGORY_OPTIONS
  .filter((x) => x.key !== 'custom')
  .map((c) => ({ id: c.key, label: c.label, value: c.key }))

export function BuiltinsPanel({ projectId, reloadToken }: { projectId: number; reloadToken: number }) {
  const [loading, setLoading] = useState(false)
  const [sidebarSearch, setSidebarSearch] = useState('')
  const [tableSearch, setTableSearch] = useState('')
  const [activeCategory, setActiveCategory] = useState<BuiltinCategoryKey>('all')
  const [filterCategory, setFilterCategory] = useState<BuiltinCategoryKey>('all')
  const [listPage, setListPage] = useState(1)
  const [listPageSize, setListPageSize] = useState(20)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [exampleTab, setExampleTab] = useState<'request' | 'script'>('request')
  const [catalog, setCatalog] = useState<BuiltinCatalogItem[]>(getBuiltinCatalog())
  const [draftStore, setDraftStore] = useState<ApiBuiltinDraft>(loadBuiltinDraft(projectId))
  const [customOpen, setCustomOpen] = useState(false)
  const [customForm, setCustomForm] = useState({ name: '', format: '', description: '' })

  const customRows = draftStore.customFunctions
  const kw = (sidebarSearch || tableSearch).trim().toLowerCase()

  const persistDraftStore = useCallback(
    (next: ApiBuiltinDraft) => {
      setDraftStore(next)
      saveBuiltinDraft(projectId, next)
    },
    [projectId],
  )

  const allRows = useMemo(() => {
    const custom = customRows.map((r) => customToCatalogItem(r))
    return [...catalog, ...custom]
  }, [catalog, customRows])

  const filteredRows = useMemo(() => {
    let rows = allRows
    const cat = filterCategory !== 'all' ? filterCategory : activeCategory
    if (cat && cat !== 'all') rows = rows.filter((r) => r.category === cat)
    if (kw) {
      rows = rows.filter((r) =>
        [r.displayName, r.format, r.description, r.name, ...(r.keywords || [])]
          .join(' ')
          .toLowerCase()
          .includes(kw),
      )
    }
    return rows
  }, [allRows, activeCategory, filterCategory, kw])

  const paginatedRows = useMemo(() => {
    const start = (listPage - 1) * listPageSize
    return filteredRows.slice(start, start + listPageSize)
  }, [filteredRows, listPage, listPageSize])

  const categoryNav = useMemo(
    () =>
      BUILTIN_CATEGORY_OPTIONS.filter((c) => c.key !== 'custom').map((c) => ({
        ...c,
        count: c.key === 'all' ? allRows.length : allRows.filter((r) => r.category === c.key).length,
      })),
    [allRows],
  )

  const selectedItem = allRows.find((r) => r.id === selectedId) ?? null
  const activeExample =
    selectedItem && (exampleTab === 'script' ? selectedItem.exampleScript : selectedItem.exampleRequest)

  const tableColumns = useMemo<DataColumn<BuiltinCatalogItem>[]>(
    () => [
      { title: '函数名', dataIndex: 'displayName', width: 148, ellipsis: true, align: 'left' },
      { title: '函数格式', dataIndex: 'format', ellipsis: true, align: 'left' },
      {
        title: '所属分类',
        dataIndex: 'categoryLabel',
        width: 120,
        render: (_: string, row) => (
          <Tag size="sm" bordered colors={categoryTagColor(row.category)}>
            {row.categoryLabel}
          </Tag>
        ),
      },
      { title: '描述', dataIndex: 'description', ellipsis: true, align: 'left' },
      {
        ...buildOpColumn(72),
        render: (_: unknown, row) =>
          buildRowActions(row, [{ key: 'detail', label: '查看', onClick: () => setSelectedId(row.id) }]),
      },
    ],
    [],
  )

  const paramColumns = useMemo<DataColumn<BuiltinCatalogItem['params'][number]>[]>(
    () => [
      { title: '参数名', dataIndex: 'name', width: 88 },
      { title: '类型', dataIndex: 'type', width: 72 },
      {
        title: '必填',
        dataIndex: 'required',
        width: 56,
        render: (v: boolean) => (v ? '是' : '否'),
      },
      { title: '描述', dataIndex: 'description', ellipsis: true },
    ],
    [],
  )

  const reload = useCallback(async () => {
    setLoading(true)
    try {
      const res = await ApiAutoToolAPI.builtins()
      const apiRows = unwrapArray<{ name: string; syntax: string; example: string }>(res)
      setCatalog(mergeApiBuiltins(getBuiltinCatalog(), apiRows))
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '加载内置函数失败')
      setCatalog(getBuiltinCatalog())
    } finally {
      setLoading(false)
    }
  }, [])

  const saveCustom = useCallback(() => {
    if (!customForm.name.trim() || !customForm.format.trim()) {
      toast.warning('请填写名称与格式')
      return
    }
    const row = {
      id: newCustomBuiltinId(),
      name: customForm.name.trim(),
      format: customForm.format.trim(),
      description: customForm.description,
      createdAt: new Date().toISOString(),
    }
    const next = { customFunctions: [row, ...draftStore.customFunctions] }
    persistDraftStore(next)
    setCustomOpen(false)
    setCustomForm({ name: '', format: '', description: '' })
    setSelectedId(row.id)
    setActiveCategory('custom')
    setFilterCategory('custom')
    toast.success('已保存自定义函数')
  }, [customForm, draftStore.customFunctions, persistDraftStore])

  const copyExample = useCallback(async () => {
    if (!activeExample) return
    try {
      await navigator.clipboard.writeText(activeExample)
      toast.success('已复制')
    } catch {
      toast.error('复制失败')
    }
  }, [activeExample])

  useEffect(() => {
    setDraftStore(loadBuiltinDraft(projectId))
    void reload()
  }, [projectId, reloadToken, reload])

  useEffect(() => {
    if (!selectedId && filteredRows.length) {
      setSelectedId(filteredRows[0].id)
      return
    }
    if (selectedId && !filteredRows.some((r) => r.id === selectedId)) {
      setSelectedId(filteredRows[0]?.id ?? null)
    }
  }, [filteredRows, selectedId])

  useEffect(() => {
    setListPage(1)
  }, [activeCategory, filterCategory, tableSearch, sidebarSearch])

  return (
    <div className="api-builtin-page art-full-height">
      <div className="api-builtin-workbench">
        <aside className="studio-aside api-builtin-aside">
          <div className="aside-toolbar">
            <AsideSearch
              value={sidebarSearch}
              onChange={setSidebarSearch}
              placeholder="搜索函数名称/描述"
            />
          </div>
          <div className="api-builtin-cat-scroll">
            <ul className="api-builtin-cat-list">
              {categoryNav.map((cat) => (
                <li
                  key={cat.key}
                  className={`api-builtin-cat-item${activeCategory === cat.key ? ' is-active' : ''}`}
                  onClick={() => setActiveCategory(cat.key)}
                >
                  <span>{cat.label}</span>
                  <span className="api-builtin-cat-item__cnt">{cat.count}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="api-builtin-aside__custom">
            <div className="api-builtin-aside__custom-head">
              <span>自定义函数</span>
              <Button size="sm" colors="primary" onClick={() => setCustomOpen(true)}>
                + 新建函数
              </Button>
            </div>
            {!customRows.length ? (
              <p className="api-builtin-aside__custom-hint">暂无自定义函数</p>
            ) : (
              <ul className="api-builtin-custom-mini">
                {customRows.map((c) => (
                  <li
                    key={c.id}
                    className={`api-builtin-custom-mini__item${selectedId === c.id ? ' is-active' : ''}`}
                    onClick={() => {
                      setActiveCategory('custom')
                      setFilterCategory('custom')
                      setSelectedId(c.id)
                    }}
                  >
                    {c.format.split(/\s/)[0] || c.name}
                  </li>
                ))}
              </ul>
            )}
          </div>
          <button
            type="button"
            className="api-builtin-help"
            onClick={() =>
              toast.info('在 URL / Header / Body 中书写 {{$函数名}} 或 {{变量Key}}')
            }
          >
            如何使用内置函数？
          </button>
        </aside>

        <main className="api-builtin-main">
          <header className="api-builtin-main__head">
            <div>
              <h2 className="api-builtin-main__title">内置函数</h2>
              <p className="api-builtin-main__desc">
                内置函数可在接口的请求参数、请求头、请求体、前置/后置脚本、断言中使用；先展开
                <code>{'{{$...}}'}</code>，再展开 <code>{'{{变量名}}'}</code>，支持嵌套组合。
              </p>
            </div>
            <Button
              variant="light"
              size="sm"
              colors="primary"
              onClick={() => toast.info('完整清单来自 GET /apitest/tool/builtins')}
            >
              使用文档
            </Button>
          </header>
          <div className="api-builtin-table-body">
            <div className="api-builtin-filters">
              <Input
                size="sm"
                className="api-builtin-filters__kw"
                placeholder="搜索函数名称/描述"
                value={tableSearch}
                onChange={(e) => setTableSearch(e.target.value)}
              />
              <Select
                size="sm"
                className="w-[140px]"
                value={filterCategory}
                items={CATEGORY_FILTER_ITEMS}
                onValueChange={(v) => setFilterCategory(v as BuiltinCategoryKey)}
              />
              <ToolbarButton action="import" loading={loading} onClick={() => void reload()}>
                刷新
              </ToolbarButton>
            </div>
            <div className="api-workbench-table-host">
              <AppTable<BuiltinCatalogItem>
                rowKey="id"
                loading={loading}
                columns={tableColumns}
                dataSource={paginatedRows}
                scroll={{ y: 420 }}
                pagination={{ current: listPage, pageSize: listPageSize, total: filteredRows.length }}
                onPageChange={({ current, pageSize }) => {
                  setListPage(current)
                  setListPageSize(pageSize)
                }}
                getRowClassName={(row) => (selectedId === row.id ? 'is-row-selected' : undefined)}
                onRowClick={(row) => setSelectedId(row.id)}
              />
            </div>
          </div>
        </main>

        {selectedItem ? (
          <aside className="api-builtin-detail">
            <header className="api-builtin-detail__head">
              <h3 className="api-builtin-detail__title">{selectedItem.displayName}</h3>
              <div className="api-builtin-detail__tags">
                <Tag size="sm" bordered colors={categoryTagColor(selectedItem.category)}>
                  {selectedItem.categoryLabel}
                </Tag>
                {!selectedItem.implemented ? (
                  <Tag size="sm" bordered colors="neutral">草稿</Tag>
                ) : null}
              </div>
            </header>
            <div className="api-builtin-detail__scroll">
              <p className="api-builtin-detail__desc">{selectedItem.description}</p>
              <section className="api-builtin-detail__sec">
                <h4>函数格式</h4>
                <CodeEditor
                  readOnly
                  value={selectedItem.format}
                  language={guessCodeLanguage(selectedItem.format, 'plaintext')}
                  minHeight={160}
                />
              </section>
              {selectedItem.params.length ? (
                <section className="api-builtin-detail__sec">
                  <h4>参数说明</h4>
                  <AppTable
                    rowKey="name"
                    columns={paramColumns}
                    dataSource={selectedItem.params}
                    pagination={false}
                  />
                </section>
              ) : null}
              <section className="api-builtin-detail__sec">
                <h4>返回值</h4>
                <p className="api-builtin-detail__ret">
                  <strong>{selectedItem.returnType}</strong> — {selectedItem.returnDesc}
                </p>
              </section>
              <section className="api-builtin-detail__sec">
                <h4>使用示例</h4>
                <StudioSubTabs
                  className="api-builtin-example-tabs"
                  items={[
                    { key: 'request', label: '在请求中使用' },
                    { key: 'script', label: '在脚本中使用' },
                  ]}
                  active={exampleTab}
                  onChange={(k) => setExampleTab(k as 'request' | 'script')}
                />
                <div className="api-builtin-code-wrap">
                  <CodeEditor
                    readOnly
                    value={activeExample ?? ''}
                    language={guessCodeLanguage(activeExample ?? '', 'plaintext')}
                    minHeight={200}
                    className="app-code-editor--fill"
                  />
                  <Button
                    className="api-builtin-copy"
                    size="sm"
                    variant="light"
                    colors="primary"
                    onClick={() => void copyExample()}
                  >
                    <IconCopy size={14} />
                    复制
                  </Button>
                </div>
              </section>
              {selectedItem.related.length ? (
                <section className="api-builtin-detail__sec">
                  <h4>相关函数</h4>
                  <div className="api-builtin-related">
                    {selectedItem.related.map((r) => (
                      <Tag
                        key={r}
                        size="sm"
                        bordered
                        colors="primary"
                        className="api-builtin-related__tag"
                        onClick={() => {
                          const hit = allRows.find((x) => x.displayName === r)
                          if (hit) setSelectedId(hit.id)
                        }}
                      >
                        {r}
                      </Tag>
                    ))}
                  </div>
                </section>
              ) : null}
            </div>
          </aside>
        ) : (
          <aside className="api-builtin-detail api-builtin-detail--empty">
            <StudioEmptyTip>选择左侧函数查看详情</StudioEmptyTip>
          </aside>
        )}
      </div>

      <Dialog
        open={customOpen}
        onOpenChange={setCustomOpen}
        title="新建自定义函数"
        size="md"
        className="api-builtin-custom-dialog"
        footer={
          <div className="flex justify-end gap-3 border-t border-line px-3.5 py-4">
            <DialogClose>
              <Button variant="bordered" colors="neutral">取消</Button>
            </DialogClose>
            <Button colors="primary" onClick={saveCustom}>保存</Button>
          </div>
        }
      >
        <div className="api-workbench__form">
          <FormField name="名称" required>
            <Input
              value={customForm.name}
              onChange={(e) => setCustomForm({ ...customForm, name: e.target.value })}
              placeholder="如 mySign"
            />
          </FormField>
          <FormField name="格式" required>
            <Input
              value={customForm.format}
              onChange={(e) => setCustomForm({ ...customForm, format: e.target.value })}
              placeholder="如 {{$mySign payload}}"
            />
          </FormField>
          <FormField name="描述">
            <Textarea
              rows={3}
              value={customForm.description}
              onChange={(e) => setCustomForm({ ...customForm, description: e.target.value })}
            />
          </FormField>
        </div>
      </Dialog>
    </div>
  )
}
