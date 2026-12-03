import type { DragEndEvent } from '@dnd-kit/core'
import { DndContext, PointerSensor, useSensor, useSensors } from '@dnd-kit/core'
import { SortableContext, arrayMove, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { IconGripVertical } from '@tabler/icons-react'
import { Checkbox } from '@ntestercui/Checkbox'
import type { TableColumnCheck } from '@/hooks/useTableColumnSettings'

interface TableColumnSettingProps {
  columns: TableColumnCheck[]
  onChange: (checks: TableColumnCheck[]) => void
}

function SortableColumnItem({
  item,
  index,
  onToggle,
}: {
  item: TableColumnCheck
  index: number
  onToggle: (index: number) => void
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: item.key })

  return (
    <div
      ref={setNodeRef}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
      }}
      className={`table-column-setting__item${isDragging ? ' is-dragging' : ''}`}
    >
      <button type="button" className="table-column-setting__drag" aria-label="拖拽排序" {...attributes} {...listeners}>
        <IconGripVertical size={16} />
      </button>
      <Checkbox checked={item.checked} onCheckedChange={() => onToggle(index)}>
        <span className="table-column-setting__label">{item.title}</span>
      </Checkbox>
    </div>
  )
}

function TableColumnSetting({ columns, onChange }: TableColumnSettingProps) {
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }))

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event
    if (!over || active.id === over.id) return
    const oldIndex = columns.findIndex((item) => item.key === active.id)
    const newIndex = columns.findIndex((item) => item.key === over.id)
    if (oldIndex < 0 || newIndex < 0) return
    onChange(arrayMove(columns, oldIndex, newIndex))
  }

  const handleToggle = (index: number) => {
    const next = [...columns]
    next[index] = { ...next[index], checked: !next[index].checked }
    onChange(next)
  }

  if (!columns.length) {
    return <div className="table-column-setting__empty">暂无可配置列</div>
  }

  return (
    <div className="table-column-setting">
      <div className="table-column-setting__title">列设置</div>
      <DndContext sensors={sensors} onDragEnd={handleDragEnd}>
        <SortableContext items={columns.map((item) => item.key)} strategy={verticalListSortingStrategy}>
          <div className="table-column-setting__list">
            {columns.map((item, index) => (
              <SortableColumnItem key={item.key} item={item} index={index} onToggle={handleToggle} />
            ))}
          </div>
        </SortableContext>
      </DndContext>
    </div>
  )
}

export default TableColumnSetting
