import { useCallback, useEffect, useMemo, useState } from 'react'
import { ApiAutoToolAPI } from '@/api/apitest'

import { IconCopy, IconDownload } from '@tabler/icons-react'
import { Button } from '@ntestercui/Button'
import Input from '@ntestercui/Input'
import CodeEditor, { JsonCodeEditor, guessCodeLanguage } from '@/components/core/editors/CodeEditor'
import { AppTable, type DataColumn } from '@/components/core/tables'
import toast from '@/utils/core/toast'
import { buildOpColumn, buildRowActions } from '@/utils/framework/tableHelpers'
import {
  BASIC_SYNTAX_NODES,
  BUILTIN_JP_FUNCTIONS,
  buildPathExplanation,
  COMMON_EXAMPLES,
  DEFAULT_SAMPLE_JSON,
  type JsonPathExample,
} from '../../utils/jsonPathCatalog'
import {
  loadJsonPathDraft,
  newJsonPathExprId,
  saveJsonPathDraft,
  type ApiJsonPathDraft,
  type ApiJsonPathSavedExpr,
} from '../../utils/useApiJsonPathDraft'
import { AsideSearch, StudioEmptyTip, StudioSubTabs } from './studio'

const MAIN_TABS = [
  { key: 'test', label: 'JSONPath 测试' },
  { key: 'library', label: '表达式库' },
]

const SIDE_TABS = [
  { key: 'example', label: '示例' },
  { key: 'result', label: '结果' },
]

interface PathExplainRow {
  segment: string
  description: string
}

export function JsonPathPanel({
  projectId,
  reloadToken,
}: {
  projectId: number
  reloadToken: number
}) {
  const [sidebarSearch, setSidebarSearch] = useState('')
  const [mainTab, setMainTab] = useState('test')
  const [sideTab, setSideTab] = useState('example')
  const [fnExpanded, setFnExpanded] = useState(true)
  const [jsonPayload, setJsonPayload] = useState(DEFAULT_SAMPLE_JSON)
  const [jsonPath, setJsonPath] = useState('$.data.user.name')
  const [running, setRunning] = useState(false)
  const [lastError, setLastError] = useState('')
  const [resultText, setResultText] = useState('')
  const [resultType, setResultType] = useState('')
  const [resultMatches, setResultMatches] = useState(0)
  const [libraryPage, setLibraryPage] = useState(1)
  const [libraryPageSize, setLibraryPageSize] = useState(20)
  const [draft, setDraft] = useState<ApiJsonPathDraft>(() => loadJsonPathDraft(projectId))

  const persistDraft = useCallback(
    (next: ApiJsonPathDraft) => {
      setDraft(next)
      saveJsonPathDraft(projectId, next)
    },
    [projectId],
  )

  const persistState = useCallback(
    (payload = jsonPayload, path = jsonPath) => {
      const next = { ...draft, lastPayload: payload, lastPath: path }
      setDraft(next)
      saveJsonPathDraft(projectId, next)
    },
    [draft, jsonPayload, jsonPath, projectId],
  )

  useEffect(() => {
    const d = loadJsonPathDraft(projectId)
    setDraft(d)
    setJsonPayload(d.lastPayload || DEFAULT_SAMPLE_JSON)
    setJsonPath(d.lastPath || '$.data.user.name')
    setMainTab('test')
    setSideTab('example')
    setLastError('')
    setResultText('')
    setResultType('')
    setResultMatches(0)
    setLibraryPage(1)
  }, [projectId, reloadToken])

  const filteredSyntax = useMemo(() => {
    const q = sidebarSearch.trim().toLowerCase()
    if (!q) return BASIC_SYNTAX_NODES
    return BASIC_SYNTAX_NODES.filter(
      (n) => n.symbol.toLowerCase().includes(q) || n.label.toLowerCase().includes(q),
    )
  }, [sidebarSearch])

  const filteredExamples = useMemo(() => {
    const q = sidebarSearch.trim().toLowerCase()
    if (!q) return COMMON_EXAMPLES
    return COMMON_EXAMPLES.filter((ex) =>
      [ex.title, ex.path, ...(ex.keywords || [])].join(' ').toLowerCase().includes(q),
    )
  }, [sidebarSearch])

  const pathExplanation = useMemo(() => buildPathExplanation(jsonPath), [jsonPath])
  const hasResult = !!resultText || !!lastError
  const activeJsonPath = jsonPath.trim()

  const activeSyntaxKey = useMemo(() => {
    const node = BASIC_SYNTAX_NODES.find((n) => activeJsonPath === (n.example || n.symbol).trim())
    return node?.key ?? null
  }, [activeJsonPath])

  const activeExampleId = useMemo(() => {
    const ex = COMMON_EXAMPLES.find((item) => activeJsonPath === item.path.trim())
    return ex?.id ?? null
  }, [activeJsonPath])

  const pagedLibrary = useMemo(() => {
    const start = (libraryPage - 1) * libraryPageSize
    return draft.expressions.slice(start, start + libraryPageSize)
  }, [draft.expressions, libraryPage, libraryPageSize])

  const runExtract = useCallback(
    async (overridePath?: string) => {
      const pathToUse = overridePath ?? jsonPath
      let payload: unknown
      try {
        payload = JSON.parse(jsonPayload)
      } catch {
        toast.error('JSON 数据格式无效')
        return
      }
      setRunning(true)
      setLastError('')
      try {
        const res = (await ApiAutoToolAPI.jsonPath({
          payload,
          json_path: pathToUse,
        })) as { matches?: unknown[]; error?: string; data?: { matches?: unknown[] } }
        const matches = Array.isArray(res?.matches)
          ? res.matches
          : Array.isArray(res?.data?.matches)
            ? res.data.matches
            : res
        const list = Array.isArray(matches) ? matches : [matches]
        setResultMatches(list.length)
        const first = list[0]
        setResultType(Array.isArray(first) ? 'array' : first === null ? 'null' : typeof first)
        setResultText(JSON.stringify(list.length === 1 ? list[0] : list, null, 2))
        persistState(jsonPayload, pathToUse)
      } catch (error) {
        setLastError(error instanceof Error ? error.message : '试算失败')
        setResultText('')
        setResultType('')
        setResultMatches(0)
      } finally {
        setRunning(false)
      }
    },
    [jsonPath, jsonPayload, persistState],
  )

  const applyExample = useCallback(
    (ex: JsonPathExample) => {
      setJsonPath(ex.path)
      void runExtract(ex.path)
    },
    [runExtract],
  )

  const saveCurrentToLibrary = useCallback(() => {
    const name = window.prompt('表达式名称', jsonPath) || jsonPath
    const row: ApiJsonPathSavedExpr = {
      id: newJsonPathExprId(),
      name,
      path: jsonPath,
      description: '',
      sampleJson: jsonPayload,
      createdAt: new Date().toISOString(),
    }
    persistDraft({ ...draft, expressions: [row, ...draft.expressions] })
    toast.success('已保存到表达式库')
  }, [draft, jsonPath, jsonPayload, persistDraft])

  const useLibraryRow = useCallback((row: ApiJsonPathSavedExpr) => {
    setJsonPath(row.path)
    if (row.sampleJson) setJsonPayload(row.sampleJson)
    setMainTab('test')
  }, [])

  const deleteLibraryRow = useCallback(
    (row: ApiJsonPathSavedExpr) => {
      persistDraft({ ...draft, expressions: draft.expressions.filter((e) => e.id !== row.id) })
      toast.success('已删除')
    },
    [draft, persistDraft],
  )

  const copyResult = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(resultText || lastError)
      toast.success('已复制')
    } catch {
      toast.error('复制失败')
    }
  }, [lastError, resultText])

  const downloadResult = useCallback(() => {
    const blob = new Blob([resultText || lastError], { type: 'text/plain' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = 'jsonpath-result.json'
    a.click()
    URL.revokeObjectURL(a.href)
  }, [lastError, resultText])

  const pathColumns = useMemo<DataColumn<PathExplainRow>[]>(
    () => [
      { title: '路径段', dataIndex: 'segment', ellipsis: true },
      { title: '说明', dataIndex: 'description', ellipsis: true },
    ],
    [],
  )

  const libraryColumns = useMemo<DataColumn<ApiJsonPathSavedExpr>[]>(
    () => [
      { title: '名称', dataIndex: 'name', width: 140, ellipsis: true },
      { title: '表达式', dataIndex: 'path', ellipsis: true },
      { title: '描述', dataIndex: 'description', ellipsis: true },
      {
        ...buildOpColumn(132),
        render: (_: unknown, row: ApiJsonPathSavedExpr) =>
          buildRowActions(row, [
            { key: 'use', label: '使用', onClick: () => useLibraryRow(row) },
            { key: 'delete', label: '删除', danger: true, onClick: () => deleteLibraryRow(row) },
          ]),
      },
    ],
    [deleteLibraryRow, useLibraryRow],
  )

  function isSyntaxActive(node: (typeof BASIC_SYNTAX_NODES)[number]) {
    return activeSyntaxKey === node.key
  }

  function isExampleActive(ex: JsonPathExample) {
    return activeExampleId === ex.id || activeJsonPath === ex.path.trim()
  }

  return (
    <div className="api-jp-page art-full-height">
      <div className="api-jp-workbench">
        <div className="api-jp-top">
          <aside className="studio-aside api-jp-aside">
            <div className="aside-toolbar">
              <AsideSearch
                value={sidebarSearch}
                onChange={setSidebarSearch}
                placeholder="搜索示例/表达式"
              />
            </div>
            <div className="api-jp-aside-scroll">
              <div className="api-jp-nav-block">
                <div className="api-jp-nav-block__title">基础语法</div>
                <ul className="api-jp-syntax-list">
                  {filteredSyntax.map((node) => (
                    <li
                      key={node.key}
                      className={`api-jp-syntax-item${isSyntaxActive(node) ? ' active' : ''}`}
                      onClick={() => setJsonPath(node.example || node.symbol)}
                    >
                      <code className="api-jp-syntax-item__sym">{node.symbol}</code>
                      <span>{node.label}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="api-jp-nav-block">
                <button
                  type="button"
                  className="api-jp-nav-block__title api-jp-nav-block__title--fold"
                  onClick={() => setFnExpanded((v) => !v)}
                >
                  函数 {fnExpanded ? '▾' : '▸'}
                </button>
                {fnExpanded ? (
                  <ul className="api-jp-fn-summary">
                    <li>内置函数 ({BUILTIN_JP_FUNCTIONS.length})</li>
                    <li>自定义表达式 ({draft.expressions.length})</li>
                  </ul>
                ) : null}
              </div>
            </div>
            <div className="api-jp-aside-help">
              <p>不知道如何写 JSONPath？</p>
              <Button size="sm" variant="bordered" colors="neutral" onClick={() => setMainTab('test')}>
                查看文档
              </Button>
            </div>
          </aside>

          <main className="api-jp-main">
            <header className="api-jp-main__head">
              <div>
                <h2 className="api-jp-main__title">JSONPath</h2>
                <p className="api-jp-main__desc">
                  在线试算 JSONPath 表达式，用于接口断言、关联提取与响应校验；引擎为服务端 jsonpath-ng。
                </p>
              </div>
            </header>

            <StudioSubTabs
              className="studio-sub-tabs api-jp-tabs"
              tabClassName="studio-sub-tab"
              activeKey={mainTab}
              items={MAIN_TABS}
              onChange={setMainTab}
            />

            {mainTab === 'test' ? (
              <div className="api-jp-tab-body">
                <div className="api-jp-test-grid">
                  <section className="api-jp-panel api-jp-panel--json">
                    <header className="api-jp-panel__head">
                      <span>JSON 数据</span>
                      <div className="api-jp-panel__tools">
                        <Button size="sm" variant="bordered" colors="neutral" onClick={() => setJsonPayload('')}>
                          清空
                        </Button>
                        <Button
                          size="sm"
                          variant="bordered"
                          colors="neutral"
                          onClick={() => setJsonPayload(DEFAULT_SAMPLE_JSON)}
                        >
                          恢复示例
                        </Button>
                        <Button
                          size="sm"
                          colors="primary"
                          onClick={() => {
                            try {
                              setJsonPayload(JSON.stringify(JSON.parse(jsonPayload), null, 2))
                            } catch {
                              toast.warning('JSON 无效')
                            }
                          }}
                        >
                          格式化
                        </Button>
                      </div>
                    </header>
                    <div onBlur={() => persistState()}>
                      <JsonCodeEditor
                        minHeight={280}
                        value={jsonPayload}
                        onChange={setJsonPayload}
                        className="app-code-editor--fill"
                      />
                    </div>
                  </section>

                  <section className="api-jp-panel api-jp-panel--expr">
                    <div className="api-jp-expr-row">
                      <div className="api-jp-expr-input-wrap">
                        <span className="api-jp-expr-prefix">JSONPath</span>
                        <Input
                          className="api-jp-expr-input"
                          value={jsonPath}
                          onChange={(e) => setJsonPath(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') void runExtract()
                          }}
                        />
                      </div>
                      <Button colors="primary" loading={running} onClick={() => void runExtract()}>
                        执行
                      </Button>
                    </div>

                    <header className="api-jp-panel__head api-jp-panel__head--sub">
                      <span>提取结果</span>
                      {hasResult ? (
                        <div className="api-jp-panel__tools">
                          <Button size="sm" variant="light" colors="neutral" onClick={() => void copyResult()}>
                            <IconCopy size={14} />
                          </Button>
                          <Button size="sm" variant="light" colors="neutral" onClick={downloadResult}>
                            <IconDownload size={14} />
                          </Button>
                        </div>
                      ) : null}
                    </header>
                    <div className={`api-jp-result-box${lastError ? ' is-error' : ''}`}>
                      {lastError ? (
                        <CodeEditor
                          readOnly
                          value={lastError}
                          language="plaintext"
                          minHeight={200}
                          className="app-code-editor--fill"
                        />
                      ) : hasResult ? (
                        <CodeEditor
                          readOnly
                          value={resultText}
                          language={guessCodeLanguage(resultText, 'json')}
                          minHeight={200}
                          className="app-code-editor--fill"
                        />
                      ) : (
                        <span className="api-jp-result-placeholder">执行表达式后显示结果</span>
                      )}
                    </div>
                    {hasResult && !lastError ? (
                      <div className="api-jp-result-meta">
                        <span>结果类型：{resultType}</span>
                        <span>匹配数量：{resultMatches}</span>
                      </div>
                    ) : null}

                    <header className="api-jp-panel__head api-jp-panel__head--sub">
                      <span>路径说明</span>
                    </header>
                    <div className="api-jp-path-table">
                      <AppTable<PathExplainRow>
                        rowKey="segment"
                        columns={pathColumns}
                        dataSource={pathExplanation}
                        pagination={false}
                        scroll={{ y: 140 }}
                      />
                    </div>
                  </section>

                  <section className="api-jp-panel api-jp-panel--side">
                    <StudioSubTabs
                      className="studio-sub-tabs api-jp-side-tabs"
                      tabClassName="studio-sub-tab"
                      activeKey={sideTab}
                      items={SIDE_TABS}
                      onChange={setSideTab}
                    />
                    {sideTab === 'example' ? (
                      <div className="api-jp-examples-scroll">
                        <ul className="api-jp-example-list">
                          {filteredExamples.map((ex) => (
                            <li
                              key={ex.id}
                              className={`api-jp-example-item${isExampleActive(ex) ? ' active' : ''}`}
                              onClick={() => applyExample(ex)}
                            >
                              <div className="api-jp-example-item__title">{ex.title}</div>
                              <code className="api-jp-example-item__path">{ex.path}</code>
                              {ex.resultHint ? (
                                <span className="api-jp-example-item__hint">≈ {ex.resultHint}</span>
                              ) : null}
                            </li>
                          ))}
                        </ul>
                      </div>
                    ) : (
                      <div className="api-jp-side-result">
                        {hasResult ? (
                          <CodeEditor
                            readOnly
                            value={resultText || lastError}
                            language={guessCodeLanguage(resultText || lastError, 'json')}
                            minHeight={200}
                            className="app-code-editor--fill"
                          />
                        ) : (
                          <StudioEmptyTip>暂无结果</StudioEmptyTip>
                        )}
                      </div>
                    )}
                    <header className="api-jp-panel__head api-jp-panel__head--sub">
                      <span>内置函数</span>
                    </header>
                    <ul className="api-jp-fn-list">
                      {BUILTIN_JP_FUNCTIONS.map((fn) => (
                        <li key={fn.name}>
                          <code>{fn.signature}</code>
                          <span>{fn.description}</span>
                        </li>
                      ))}
                    </ul>
                  </section>
                </div>
              </div>
            ) : (
              <div className="api-jp-tab-body">
                <div className="api-jp-library">
                  <div className="api-jp-library__bar">
                    <Button size="sm" colors="primary" onClick={saveCurrentToLibrary}>
                      保存当前表达式
                    </Button>
                    <span className="api-jp-library__hint">共 {draft.expressions.length} 条</span>
                  </div>
                  <div className="api-workbench-table-host">
                    <AppTable<ApiJsonPathSavedExpr>
                      rowKey="id"
                      columns={libraryColumns}
                      dataSource={pagedLibrary}
                      scroll={{ x: 720, y: 520 }}
                      pagination={{
                        current: libraryPage,
                        pageSize: libraryPageSize,
                        total: draft.expressions.length,
                      }}
                      onPageChange={({ current, pageSize }) => {
                        setLibraryPage(current)
                        setLibraryPageSize(pageSize)
                      }}
                      getRowClassName={(row) =>
                        row.path.trim() === activeJsonPath ? 'is-row-selected' : undefined
                      }
                    />
                  </div>
                </div>
              </div>
            )}
          </main>
        </div>
      </div>
    </div>
  )
}
