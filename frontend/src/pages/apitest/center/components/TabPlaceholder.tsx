import type { WorkbenchTabItem } from '../../constants'

export function TabPlaceholder({ tab }: { tab: WorkbenchTabItem }) {
  const Icon = tab.icon
  return (
    <div className="api-workbench__placeholder">
      <Icon size={28} className="mx-auto mb-3 opacity-70" />
      <h3>{tab.label}</h3>
      <p>{tab.description}</p>
    </div>
  )
}
