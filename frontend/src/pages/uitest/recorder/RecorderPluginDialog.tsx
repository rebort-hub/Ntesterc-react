import { useNavigate } from 'react-router-dom'
import { IconDownload } from '@tabler/icons-react'
import { Button } from '@ntestercui/Button'
import Tag from '@ntestercui/Tag'
import { Dialog, DialogClose } from '@ntestercui/Dialog'
import { resolveResourceUrl } from '@/utils/core/resourceUrl'
import { RECORDER_PLUGIN_GUIDES, RECORDER_PLUGIN_TOOLS } from './recorderPluginCatalog'

interface RecorderPluginDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function RecorderPluginDialog({ open, onOpenChange }: RecorderPluginDialogProps) {
  const navigate = useNavigate()

  const downloadTool = (downloadPath: string, filename: string) => {
    const url = resolveResourceUrl(downloadPath)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = filename
    anchor.rel = 'noopener'
    anchor.click()
  }

  return (
    <Dialog hideFooter open={open} onOpenChange={onOpenChange}>
      <div className="module-dialog-body ui-recorder-plugin-dialog">
        <h3 className="text-base font-semibold">自动化插件</h3>
        <p className="ui-auto-page__hint">
          本地工具与配套组件。可下载后在执行机直接使用；更多工具将陆续上架。
        </p>

        <section className="ui-recorder-plugin-dialog__section">
          <h4>可下载工具</h4>
          <ul className="ui-recorder-plugin-list">
            {RECORDER_PLUGIN_TOOLS.map((item) => (
              <li key={item.id} className="ui-recorder-plugin-list__item">
                <div className="ui-recorder-plugin-list__head">
                  <strong>{item.name}</strong>
                  <div className="ui-recorder-plugin-list__tags">
                    {item.platform ? <Tag size="sm" bordered colors="primary">{item.platform}</Tag> : null}
                    {item.tags?.map((tag) => (
                      <Tag key={tag} size="sm" bordered colors="secondary">{tag}</Tag>
                    ))}
                  </div>
                </div>
                <p className="ui-recorder-plugin-list__desc">{item.description}</p>
                {item.docHint ? <p className="ui-auto-page__hint">{item.docHint}</p> : null}
                {item.downloadPath && item.filename ? (
                  <Button
                    size="sm"
                    variant="bordered"
                    colors="primary"
                    className="ui-recorder-plugin-list__action"
                    onClick={() => downloadTool(item.downloadPath!, item.filename!)}
                  >
                    <IconDownload size={14} />
                    下载 {item.filename}
                  </Button>
                ) : null}
              </li>
            ))}
          </ul>
        </section>

        <section className="ui-recorder-plugin-dialog__section">
          <h4>平台配套</h4>
          <ul className="ui-recorder-plugin-list">
            {RECORDER_PLUGIN_GUIDES.map((item) => (
              <li key={item.id} className="ui-recorder-plugin-list__item is-muted">
                <div className="ui-recorder-plugin-list__head">
                  <strong>{item.name}</strong>
                  <Tag size="sm" bordered colors="primary">即将提供</Tag>
                </div>
                <p className="ui-recorder-plugin-list__desc">{item.description}</p>
              </li>
            ))}
          </ul>
        </section>

        <div className="flex justify-end gap-2">
          <Button size="sm" variant="bordered" colors="primary" onClick={() => navigate('/uitest/browser')}>
            浏览器实例
          </Button>
          <DialogClose asChild>
            <Button size="sm" variant="bordered" colors="primary">关闭</Button>
          </DialogClose>
        </div>
      </div>
    </Dialog>
  )
}
