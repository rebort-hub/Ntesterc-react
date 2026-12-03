import { Button } from '@ntestercui/Button'
import { Dialog, DialogClose } from '@ntestercui/Dialog'
import FlatPage from '@/components/core/FlatPage'
import { useResourcePage } from './hooks/useResourcePage'
import './resource.css'
import '@/styles/modules/system/page.css'

function ResourceManagePage() {
  const page = useResourcePage()

  return (
    <div className="system-page space-y-4">
      {page.statsBar}
      <FlatPage
        {...page}
        enableCreate={false}
        toolbarLeft={page.toolbarExtra}
        formContent={null}
      />

      <Dialog
        open={page.configOpen}
        onOpenChange={(open) => {
          if (!open) page.closeConfig()
        }}
        title="存储配置"
        size="lg"
        hideFooter
        footer={
          <div className="flex justify-end gap-2 px-3.5 pt-3">
            <DialogClose>
              <Button colors="neutral" variant="light" disabled={page.configLoading}>
                取消
              </Button>
            </DialogClose>
            <Button disabled={page.configLoading} onClick={() => void page.saveConfig()}>
              {page.configLoading ? '保存中…' : '确定'}
            </Button>
          </div>
        }
      >
        {page.configFormContent}
      </Dialog>

      <Dialog
        open={page.createDirOpen}
        onOpenChange={(open) => {
          if (!open) page.closeCreateDir()
        }}
        title="创建文件夹"
        hideFooter
        footer={
          <div className="flex justify-end gap-2 px-3.5 pt-3">
            <DialogClose>
              <Button colors="neutral" variant="light" disabled={page.createDirLoading}>
                取消
              </Button>
            </DialogClose>
            <Button disabled={page.createDirLoading} onClick={() => void page.submitCreateDir()}>
              {page.createDirLoading ? '创建中…' : '确定'}
            </Button>
          </div>
        }
      >
        {page.createDirFormContent}
      </Dialog>

      <Dialog
        open={page.moveOpen}
        onOpenChange={(open) => {
          if (!open) page.closeMove()
        }}
        title={`移动文件：${page.movingFileName}`}
        hideFooter
        footer={
          <div className="flex justify-end gap-2 px-3.5 pt-3">
            <DialogClose>
              <Button colors="neutral" variant="light" disabled={page.moveLoading}>
                取消
              </Button>
            </DialogClose>
            <Button disabled={page.moveLoading} onClick={() => void page.submitMove()}>
              {page.moveLoading ? '移动中…' : '确定'}
            </Button>
          </div>
        }
      >
        {page.moveFormContent}
      </Dialog>

      <Dialog
        open={!!page.previewUrl}
        onOpenChange={(open) => {
          if (!open) page.closePreview()
        }}
        title="图片预览"
        size="lg"
        hideFooter
      >
        {page.previewUrl ? (
          <img src={page.previewUrl} alt="预览" className="mx-auto max-h-[70vh] max-w-full object-contain" />
        ) : null}
      </Dialog>
    </div>
  )
}

export default ResourceManagePage
