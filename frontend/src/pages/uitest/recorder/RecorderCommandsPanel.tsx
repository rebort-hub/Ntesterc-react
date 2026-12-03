import { STEP_CATALOG, stepCatalogLabel } from '../utils/stepCatalog'
import { RECORDER_MODE_MAP, type RecorderMode } from './recorderTypes'

interface RecorderCommandsPanelProps {
  mode: RecorderMode
}

export function RecorderCommandsPanel({ mode }: RecorderCommandsPanelProps) {
  const modeDef = RECORDER_MODE_MAP[mode]
  const runtime = modeDef.orchestratorRuntime
  const categoryKey = mode === 'browser' ? 'browser' : mode === 'visual' ? 'visual' : 'desktop'
  const category = STEP_CATALOG.find((cat) => cat.key === categoryKey)

  return (
    <div className="ui-recorder-commands">
      <p className="ui-recorder-commands__intro">
        以下为编排器已预留的
        {modeDef.shortLabel}
        类步骤；标记「未接入」的步骤暂不可执行，录制接入后将自动生成对应节点。
      </p>
      {category ? (
        <section className="ui-recorder-commands__section">
          <h4>{category.label}</h4>
          <ul>
            {category.items.map((item) => (
              <li key={`${item.type}-${item.name}`}>
                <span>{stepCatalogLabel(item)}</span>
                <span className="ui-recorder-commands__tag ui-recorder-commands__tag--type">
                  type {item.type}
                </span>
                <span className={`ui-recorder-commands__tag${item.implemented ? ' is-ready' : ''}`}>
                  {item.implemented ? '已接入' : '未接入'}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {runtime === 'web' ? (
        <section className="ui-recorder-commands__section">
          <h4>通用流程</h4>
          <ul>
            {STEP_CATALOG.find((c) => c.key === 'condition')?.items.slice(0, 4).map((item) => (
              <li key={item.name}>
                <span>{item.name}</span>
                <span className={`ui-recorder-commands__tag${item.implemented ? ' is-ready' : ''}`}>
                  {item.implemented ? '已接入' : '未接入'}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  )
}
