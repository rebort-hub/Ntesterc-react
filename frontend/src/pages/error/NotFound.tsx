import NotFound from '@/components/error/NotFound'

function NotFoundPage() {
  return (
    <div className="flex min-h-screen items-center justify-center">
      <NotFound description="抱歉，您访问的页面不存在" />
    </div>
  )
}

export default NotFoundPage
