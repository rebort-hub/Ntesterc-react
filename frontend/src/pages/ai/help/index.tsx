import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button } from '@ntestercui/Button'
import { Card, CardBody, CardHeader, CardTitle } from '@ntestercui/Card'
import Collapsible from '@ntestercui/Collapsible'
import { Timeline, TimelineContent, TimelineIndicator, TimelineItem, TimelineTitle } from '@ntestercui/Timeline'
import { IconChevronDown } from '@tabler/icons-react'
import { helpConcepts } from '@/config/helpConcepts'
import { cn } from '@/lib/utils'
import '@/styles/modules/system/page.css'

function AiHelpPage() {
  const navigate = useNavigate()
  const grouped = useMemo(() => {
    const map = new Map<string, typeof helpConcepts>()
    helpConcepts.forEach((item) => {
      const group = item.group || '其他'
      if (!map.has(group)) map.set(group, [])
      map.get(group)!.push(item)
    })
    return Array.from(map.entries()).map(([name, items]) => ({ name, items }))
  }, [])

  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {}
    if (grouped[0]?.name) initial[grouped[0].name] = true
    return initial
  })

  const toggleGroup = (name: string) => {
    setOpenGroups((prev) => ({ ...prev, [name]: !prev[name] }))
  }

  return (
    <div className="system-page">
      <Card>
        <CardHeader>
          <CardTitle>帮助中心</CardTitle>
        </CardHeader>
        <CardBody className="space-y-2">
          {grouped.map((group) => (
            <Collapsible
              key={group.name}
              open={!!openGroups[group.name]}
              onOpenChange={() => toggleGroup(group.name)}
              trigger={
                <button
                  type="button"
                  className="border-line flex w-full items-center justify-between rounded-md border px-3 py-2 text-left text-sm font-medium"
                >
                  {group.name}
                  <IconChevronDown
                    size={16}
                    className={cn('transition-transform', openGroups[group.name] && 'rotate-180')}
                  />
                </button>
              }
            >
              <Timeline className="mt-3 pl-1">
                {group.items.map((item) => (
                  <TimelineItem key={item.id}>
                    <TimelineIndicator colors="primary" />
                    <TimelineContent>
                      <TimelineTitle>{item.title}</TimelineTitle>
                      <div className="text-description mb-2 text-xs">{item.subtitle}</div>
                      <pre className="text-description m-0 whitespace-pre-wrap font-[inherit] text-sm">
                        {item.content.trim()}
                      </pre>
                    </TimelineContent>
                  </TimelineItem>
                ))}
              </Timeline>
            </Collapsible>
          ))}
          <div className="pt-2">
            <Button onClick={() => navigate('/ai/chat')}>打开 AI 对话</Button>
          </div>
        </CardBody>
      </Card>
    </div>
  )
}

export default AiHelpPage
