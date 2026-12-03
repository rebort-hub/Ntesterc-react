import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { IconExternalLink, IconMessageCircle, IconX } from '@tabler/icons-react'
import { Button } from '@ntestercui/Button'
import { Drawer } from '@ntestercui/Drawer'
import ChatAssistantPage from '@/pages/ai/chat'

export default function HeaderAiChatShortcut() {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)

  return (
    <Drawer
      open={open}
      onOpenChange={setOpen}
      placement="right"
      backdrop="blur"
      width="min(480px, 100vw)"
      className="header-ai-chat-drawer flex h-full flex-col overflow-hidden !p-0"
      trigger={
        <Button asIcon colors="neutral" variant="light" size="sm" title={t('header.aiChat.title')}>
          <IconMessageCircle size={17} />
        </Button>
      }
    >
      <div className="border-line flex h-12 shrink-0 items-center justify-between gap-2 border-b px-3">
        <div className="min-w-0">
          <div className="truncate text-sm font-semibold">{t('header.aiChat.title')}</div>
          <div className="text-description truncate text-xs">{t('header.aiChat.hint')}</div>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <Button asChild size="sm" variant="light" colors="neutral" className="gap-1 px-2">
            <Link to="/ai/chat" onClick={() => setOpen(false)}>
              <IconExternalLink size={14} />
              {t('header.aiChat.openFull')}
            </Link>
          </Button>
          <Button asIcon size="sm" variant="light" colors="neutral" onClick={() => setOpen(false)}>
            <IconX size={16} />
          </Button>
        </div>
      </div>
      <div className="min-h-0 flex-1 overflow-hidden">{open ? <ChatAssistantPage embedded /> : null}</div>
    </Drawer>
  )
}
