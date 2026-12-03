import { lazy, type ComponentType, type LazyExoticComponent } from 'react'
import type { WorkbenchTabKey } from '../constants'

export interface WorkbenchPanelProps {
  projectId: number
  reloadToken?: number
  projectName?: string
}

function lazyNamedPanel(
  loader: () => Promise<Record<string, unknown>>,
  exportName: string,
) {
  return lazy(async () => {
    const mod = await loader()
    const Component = mod[exportName] as ComponentType<WorkbenchPanelProps> | undefined
    if (!Component) {
      throw new Error(`Panel export "${exportName}" not found`)
    }
    return { default: Component }
  })
}


export const WORKBENCH_PANELS: Partial<
  Record<WorkbenchTabKey, LazyExoticComponent<ComponentType<WorkbenchPanelProps>>>
> = {
  studio: lazyNamedPanel(() => import('./components/RequestStudioPanel'), 'RequestStudioPanel'),
  cases: lazyNamedPanel(() => import('./components/TestCasePanel'), 'TestCasePanel'),
  env: lazyNamedPanel(() => import('./components/EnvironmentPanel'), 'EnvironmentPanel'),
  auth: lazyNamedPanel(() => import('./components/AuthProfilePanel'), 'AuthProfilePanel'),
  col: lazyNamedPanel(() => import('./components/CollectionPanel'), 'CollectionPanel'),
  reports: lazyNamedPanel(() => import('./components/ReportsPanel'), 'ReportsPanel'),
  runs: lazyNamedPanel(() => import('./components/RunLogPanel'), 'RunLogPanel'),
  governance: lazyNamedPanel(() => import('./components/GovernancePanel'), 'GovernancePanel'),
  batch: lazyNamedPanel(() => import('./components/RunBatchPanel'), 'RunBatchPanel'),
  import: lazyNamedPanel(() => import('./components/ImportPanel'), 'ImportPanel'),
  swurl: lazyNamedPanel(() => import('./components/SwaggerUrlPanel'), 'SwaggerUrlPanel'),
  global: lazyNamedPanel(() => import('./components/GlobalParamsPanel'), 'GlobalParamsPanel'),
  export: lazyNamedPanel(() => import('./components/ExportPanel'), 'ExportPanel'),
  builtins: lazyNamedPanel(() => import('./components/BuiltinsPanel'), 'BuiltinsPanel'),
  jp: lazyNamedPanel(() => import('./components/JsonPathPanel'), 'JsonPathPanel'),
  enc: lazyNamedPanel(() => import('./components/EncDebugPanel'), 'EncDebugPanel'),
  external: lazyNamedPanel(() => import('./components/ExternalServicePanel'), 'ExternalServicePanel'),
  sync: lazyNamedPanel(() => import('./components/SyncPanel'), 'SyncPanel'),
  distributed: lazyNamedPanel(() => import('./components/DistributedPanel'), 'DistributedPanel'),
  extension: lazyNamedPanel(() => import('./components/ExtensionPanel'), 'ExtensionPanel'),
  service_profile: lazyNamedPanel(
    () => import('./components/ServiceProfilePanel'),
    'ServiceProfilePanel',
  ),
  portal: lazyNamedPanel(() => import('./components/PortalCoveragePanel'), 'PortalCoveragePanel'),
}
