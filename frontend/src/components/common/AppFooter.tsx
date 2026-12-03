import config from '@/config'
import { cn } from '@/lib/utils'

interface AppFooterProps {
  className?: string
}

function AppFooter({ className }: AppFooterProps) {
  const year = new Date().getFullYear()

  return (
    <footer className={cn('app-footer', className)}>
      <p className="app-footer__text">
        © {year} {config.appName}. All rights reserved.
      </p>
    </footer>
  )
}

export default AppFooter
