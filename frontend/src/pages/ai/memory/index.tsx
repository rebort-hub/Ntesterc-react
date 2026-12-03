import { Button } from '@ntestercui/Button'
import Empty from '@ntestercui/Empty'
import Input from '@ntestercui/Input'
import { IconMessageCircle, IconRefresh, IconSearch } from '@tabler/icons-react'
import { ContentLoading } from '@/components/common/LoadingSpinner'
import { TablePagination } from '@/components/core/tables'
import { MemorySessionCard } from './components/MemorySessionCard'
import { useMemoryPage } from './hooks/useMemoryPage'
import '@/styles/modules/system/page.css'
import '@/styles/modules/ai/page.css'

function MemoryPage() {
  const page = useMemoryPage()

  return (
    <div className="system-manage-page agent-square-page memory-page">
      <div className="memory-page__hero">
        <div className="memory-page__hero-copy">
          <h1 className="agent-square-header__title">会话记忆</h1>
          <p className="agent-square-header__desc">记录与 AI 的历史对话，便于回顾、管理和继续对话</p>
        </div>
        <div className="memory-page__hero-art" aria-hidden>
          <span className="memory-page__bubble memory-page__bubble--lg">
            <IconMessageCircle size={28} />
          </span>
          <span className="memory-page__bubble memory-page__bubble--sm">
            <IconMessageCircle size={16} />
          </span>
          <span className="memory-page__bubble memory-page__bubble--md">
            <IconMessageCircle size={20} />
          </span>
        </div>
      </div>

      <div className="memory-page__search">
        <div className="memory-page__search-field">
          <IconSearch size={16} className="text-description" />
          <Input
            className="memory-page__search-input"
            placeholder="搜索对话标题..."
            value={page.keyword}
            onChange={(e) => page.setKeyword(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') page.onSearch()
            }}
          />
        </div>
        <Button size="sm" variant="bordered" colors="neutral" onClick={page.onReset} disabled={page.loading}>
          <IconRefresh size={16} />
          重置
        </Button>
        <Button size="sm" onClick={page.onSearch} disabled={page.loading}>
          <IconSearch size={16} />
          搜索
        </Button>
      </div>

      {page.loading && !page.rows.length ? (
        <ContentLoading className="min-h-60" />
      ) : page.rows.length ? (
        <>
          <div className="memory-card-grid">
            {page.rows.map((row) => (
              <MemorySessionCard
                key={String(row.session_id ?? row.id)}
                row={row}
                onView={() => page.viewSession(row)}
                onDelete={() => page.removeSession(row)}
              />
            ))}
          </div>
          <TablePagination
            current={page.page.current}
            pageSize={page.page.pageSize}
            total={page.listTotal}
            onChange={page.onPageChange}
          />
        </>
      ) : (
        <div className="memory-page__empty">
          <Empty description="暂无会话记忆" />
        </div>
      )}
    </div>
  )
}

export default MemoryPage
