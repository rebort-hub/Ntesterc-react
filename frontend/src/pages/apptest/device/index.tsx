import { useCallback, useEffect, useMemo, useState } from 'react'
import { AppAutoDeviceAPI } from '@/api/apptest'
import AppTableCard from '@/components/core/cards/AppTableCard'
import TablePagination from '@/components/core/tables/TablePagination'
import { type ViewMode } from '@/components/ai/ViewModeToggle'
import { Button } from '@ntestercui/Button'
import Input from '@ntestercui/Input'
import Select from '@ntestercui/Select'
import Tag from '@ntestercui/Tag'
import Textarea from '@ntestercui/Textarea'
import { Dialog, DialogClose } from '@ntestercui/Dialog'
import FormField from '@/components/business/FormField'
import { ToolbarButton } from '@/components/core/toolbar'
import { AppTable, type DataColumn } from '@/components/core/tables'
import { APP_AUTOMATION_LIST_PAGE_SIZE, APP_PLATFORMS } from '@/api/apptest/constants'
import type { AppAutoDevice } from '@/api/apptest/types'
import { confirm } from '@/utils/core/modal'
import toast from '@/utils/core/toast'
import { buildOpColumn, buildRowActions } from '@/utils/framework/tableHelpers'
import { AppAutomationPageShell } from '../components/AppAutomationPageShell'
import { useAppAutomationProjectScope } from '../hooks/useAppAutomationProjectScope'
import { appConnectionStatusLabel, appDeviceKindLabel, runStatusTone, unwrapPageItems } from '../utils'
import AgentPairDialog from './components/AgentPairDialog'
import DeviceCatalogCard from './components/DeviceCatalogCard'
import DeviceCatalogFilterPanel from './components/DeviceCatalogFilterPanel'
import DeviceGroupControlPanel from './components/DeviceGroupControlPanel'
import DeviceRemoteControlPanel from './components/DeviceRemoteControlPanel'
import {
  EMPTY_CATALOG_FILTERS,
  filterCatalogDevices,
  loadDeviceFavorites,
  parseDeviceInfoInput,
  stringifyDeviceInfo,
  toggleDeviceFavorite,
  type AppDeviceCatalogFilterState,
  type AppDeviceCatalogFilters,
} from './deviceCatalog'
import DeviceDriverConfigPanel from './components/DeviceDriverConfigPanel'
import {
  mergeDeviceExtraConfig,
  parseDeviceExtraConfig,
  type DeviceDriverExtra,
} from './deviceDriverConfig'

const PLATFORM_LABEL: Record<string, string> = {
  android: 'Android · ADB',
  ios: 'iOS · WDA',
  harmonyos: 'HarmonyOS · HDC',
}

interface DeviceForm {
  name: string
  code: string
  platform: string
  device_kind: string
  udid: string
  device_name: string
  host: string
  port: string
  wda_port: string
  os_version: string
  brand: string
  file_path: string
  device_info: string
}

const DEFAULT_FORM: DeviceForm = {
  name: '',
  code: '',
  platform: 'android',
  device_kind: 'real',
  udid: '',
  device_name: '',
  host: '127.0.0.1',
  port: '',
  wda_port: '8100',
  os_version: '',
  brand: '',
  file_path: '',
  device_info: '',
}

const EMPTY_FILTERS: AppDeviceCatalogFilters = {
  brands: [],
  os_versions: [],
  resolutions: [],
}

const CARD_PAGE_SIZE_OPTIONS = [12, 18, 24, 30]
const TABLE_PAGE_SIZE_OPTIONS = [10, 20, 30, 50]

function unwrapCatalogFilters(res: unknown): AppDeviceCatalogFilters {
  const data = (res as { data?: AppDeviceCatalogFilters })?.data ?? res
  const payload = data as AppDeviceCatalogFilters
  return {
    brands: payload.brands ?? [],
    os_versions: payload.os_versions ?? [],
    resolutions: payload.resolutions ?? [],
  }
}

export default function AppAutomationDevicePage() {
  const scope = useAppAutomationProjectScope()
  const [loading, setLoading] = useState(false)
  const [rows, setRows] = useState<AppAutoDevice[]>([])
  const [catalogFilters, setCatalogFilters] = useState<AppDeviceCatalogFilters>(EMPTY_FILTERS)
  const [filterState, setFilterState] = useState<AppDeviceCatalogFilterState>(EMPTY_CATALOG_FILTERS)
  const [favorites, setFavorites] = useState<Set<number>>(() => new Set())
  const [keywordDraft, setKeywordDraft] = useState('')
  const [viewMode, setViewMode] = useState<ViewMode>('card')
  const [currentPage, setCurrentPage] = useState(1)
  const [pageSize, setPageSize] = useState(12)
  const [open, setOpen] = useState(false)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [form, setForm] = useState<DeviceForm>(DEFAULT_FORM)
  const [driverExtra, setDriverExtra] = useState<DeviceDriverExtra>({})
  const [extraConfigRaw, setExtraConfigRaw] = useState<string | null>(null)
  const [pairOpen, setPairOpen] = useState(false)
  const [groupControlOpen, setGroupControlOpen] = useState(false)
  const [remoteDevice, setRemoteDevice] = useState<AppAutoDevice | null>(null)

  const loadFilters = useCallback(async () => {
    if (!scope.projectId) {
      setCatalogFilters(EMPTY_FILTERS)
      return
    }
    try {
      const res = await AppAutoDeviceAPI.catalogFilters(scope.projectId)
      setCatalogFilters(unwrapCatalogFilters(res))
    } catch {
      setCatalogFilters(EMPTY_FILTERS)
    }
  }, [scope.projectId])

  const load = useCallback(async () => {
    if (!scope.projectId) {
      setRows([])
      return
    }
    setLoading(true)
    try {
      const res = await AppAutoDeviceAPI.listDevice({
        project_id: scope.projectId,
        page_no: 1,
        page_size: APP_AUTOMATION_LIST_PAGE_SIZE,
      })
      setRows(unwrapPageItems<AppAutoDevice>(res))
      await loadFilters()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '加载设备失败')
      setRows([])
    } finally {
      setLoading(false)
    }
  }, [loadFilters, scope.projectId])

  useEffect(() => {
    void load()
  }, [load])

  useEffect(() => {
    setCurrentPage(1)
  }, [filterState])

  useEffect(() => {
    setPageSize(viewMode === 'card' ? 12 : 10)
    setCurrentPage(1)
  }, [viewMode])

  useEffect(() => {
    if (!scope.projectId) {
      setFavorites(new Set())
      return
    }
    setFavorites(loadDeviceFavorites(scope.projectId))
  }, [scope.projectId])

  const filteredRows = useMemo(
    () => filterCatalogDevices(rows, filterState, favorites),
    [filterState, favorites, rows],
  )

  const paginatedRows = useMemo(() => {
    const start = (currentPage - 1) * pageSize
    return filteredRows.slice(start, start + pageSize)
  }, [currentPage, filteredRows, pageSize])

  const stats = useMemo(() => {
    const online = filteredRows.filter((row) => row.connection_status === 'online').length
    const busy = filteredRows.filter((row) => row.connection_status === 'busy').length
    const offline = filteredRows.filter((row) => row.connection_status === 'offline').length
    return { total: filteredRows.length, online, busy, offline }
  }, [filteredRows])

  const applySearch = () => {
    setFilterState((prev) => ({ ...prev, keyword: keywordDraft.trim() }))
    setCurrentPage(1)
  }

  const resetFilters = () => {
    setKeywordDraft('')
    setFilterState(EMPTY_CATALOG_FILTERS)
    setCurrentPage(1)
  }

  const openRemoteControl = (row: AppAutoDevice) => {
    if (row.connection_status === 'offline' || !row.agent_host_id) {
      toast.warning('请先接入推流节点并确保设备在线')
      return
    }
    setRemoteDevice(row)
  }

  const openCreate = () => {
    setEditingId(null)
    setForm(DEFAULT_FORM)
    setDriverExtra({})
    setExtraConfigRaw(null)
    setOpen(true)
  }

  const openEdit = (row: AppAutoDevice) => {
    setEditingId(row.id)
    setForm({
      name: row.name,
      code: row.code,
      platform: row.platform,
      device_kind: row.device_kind,
      udid: row.udid,
      device_name: row.device_name || '',
      host: row.host || '127.0.0.1',
      port: row.port != null ? String(row.port) : '',
      wda_port: row.wda_port != null ? String(row.wda_port) : '8100',
      os_version: row.os_version || '',
      brand: row.brand || '',
      file_path: row.file_path || '',
      device_info: stringifyDeviceInfo(row.device_info),
    })
    setDriverExtra(parseDeviceExtraConfig(row.extra_config))
    setExtraConfigRaw(row.extra_config ?? null)
    setOpen(true)
  }

  const refreshDevice = async (row: AppAutoDevice) => {
    try {
      const res = await AppAutoDeviceAPI.refresh(row.id) as { device?: AppAutoDevice }
      if (res?.device) {
        setRows((prev) => prev.map((r) => (r.id === row.id ? { ...r, ...res.device! } : r)))
      } else {
        await load()
      }
      toast.success('状态已刷新')
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '刷新失败')
    }
  }

  const toggleFavorite = (row: AppAutoDevice) => {
    if (!scope.projectId) return
    const wasFavorite = favorites.has(row.id)
    const next = toggleDeviceFavorite(scope.projectId, favorites, row.id)
    setFavorites(next)
    toast.success(wasFavorite ? '已取消收藏' : '已加入收藏')
  }

  const submit = async () => {
    if (!scope.projectId) return
    if (!form.name.trim() || !form.code.trim() || !form.udid.trim()) {
      toast.warning('请填写名称、编码与 UDID')
      return
    }
    let deviceInfo: Record<string, unknown> | null = null
    if (form.device_info.trim()) {
      try {
        deviceInfo = parseDeviceInfoInput(form.device_info)
      } catch (error) {
        toast.error(error instanceof Error ? error.message : '设备规格 JSON 格式错误')
        return
      }
    }
    const port = form.port.trim() ? Number(form.port) : undefined
    const wdaPort = form.wda_port.trim() ? Number(form.wda_port) : 8100
    const payload = {
      project_id: scope.projectId,
      name: form.name.trim(),
      code: form.code.trim(),
      platform: form.platform,
      device_kind: form.device_kind,
      udid: form.udid.trim(),
      device_name: form.device_name.trim() || null,
      host: form.host.trim() || '127.0.0.1',
      port,
      wda_port: form.platform === 'ios' ? wdaPort : null,
      os_version: form.os_version.trim() || null,
      brand: form.brand.trim() || null,
      file_path: form.file_path.trim() || null,
      device_info: deviceInfo,
      extra_config: mergeDeviceExtraConfig(extraConfigRaw, driverExtra),
    }
    setSubmitting(true)
    try {
      if (editingId != null) await AppAutoDeviceAPI.updateDevice(editingId, payload)
      else await AppAutoDeviceAPI.createDevice(payload)
      toast.success('已保存')
      setOpen(false)
      await load()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '保存失败')
    } finally {
      setSubmitting(false)
    }
  }

  const discover = async (autoRegister: boolean) => {
    if (!scope.projectId) return
    try {
      const res = await AppAutoDeviceAPI.discover({
        project_id: scope.projectId,
        auto_register: autoRegister,
      })
      const data = (res as { data?: { total?: number } })?.data ?? res
      const total = (data as { total?: number }).total ?? 0
      toast.success(`扫描完成，发现 ${total} 台设备`)
      if (autoRegister) await load()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '扫描失败')
    }
  }

  const columns = useMemo<DataColumn<AppAutoDevice>[]>(
    () => [
      { title: '名称', dataIndex: 'name', ellipsis: true },
      {
        title: '品牌',
        dataIndex: 'brand',
        width: 100,
        render: (v?: string | null) => v || '—',
      },
      {
        title: '平台',
        dataIndex: 'platform',
        width: 140,
        render: (v: string) => (
          <Tag size="sm" bordered colors="primary">{PLATFORM_LABEL[v] || v}</Tag>
        ),
      },
      { title: 'UDID', dataIndex: 'udid', width: 180, ellipsis: true },
      {
        title: '类型',
        dataIndex: 'device_kind',
        width: 88,
        render: (v: string) => appDeviceKindLabel(v),
      },
      {
        title: '连接',
        dataIndex: 'connection_status',
        width: 96,
        render: (v: string) => (
          <Tag size="sm" bordered colors={runStatusTone(v)}>{appConnectionStatusLabel(v)}</Tag>
        ),
      },
      {
        title: '系统版本',
        dataIndex: 'os_version',
        width: 100,
        render: (v?: string) => v || '—',
      },
      {
        ...buildOpColumn(220),
        render: (_: unknown, row) =>
          buildRowActions(row, [
            {
              key: 'use',
              label: '云真机',
              onClick: () => openRemoteControl(row),
            },
            {
              key: 'favorite',
              label: favorites.has(row.id) ? '取消收藏' : '收藏',
              onClick: () => toggleFavorite(row),
            },
            {
              key: 'refresh',
              label: '刷新',
              onClick: () => void refreshDevice(row),
            },
            {
              key: 'release',
              label: '释放',
              onClick: async () => {
                try {
                  await AppAutoDeviceAPI.release(row.id)
                  toast.success('设备已释放')
                  await load()
                } catch (error) {
                  toast.error(error instanceof Error ? error.message : '释放失败')
                }
              },
            },
            { key: 'edit', label: '编辑', onClick: () => openEdit(row) },
            {
              key: 'delete',
              label: '删除',
              onClick: () => {
                confirm({
                  title: '删除设备',
                  content: `确定删除「${row.name}」？`,
                  onOk: async () => {
                    await AppAutoDeviceAPI.deleteDevice([row.id])
                    toast.success('已删除')
                    await load()
                  },
                })
              },
            },
          ]),
      },
    ],
    [favorites, load],
  )

  const platformItems = APP_PLATFORMS.map((p) => ({
    id: p.value,
    label: p.label,
    value: p.value,
  }))

  const filterPanel = (
    <DeviceCatalogFilterPanel
      brands={catalogFilters.brands}
      osVersions={catalogFilters.os_versions}
      resolutions={catalogFilters.resolutions}
      brand={filterState.brand}
      osVersion={filterState.osVersion}
      resolution={filterState.resolution}
      catalogTab={filterState.catalogTab}
      keyword={keywordDraft}
      viewMode={viewMode}
      onBrandChange={(value) => setFilterState((prev) => ({ ...prev, brand: value }))}
      onOsVersionChange={(value) => setFilterState((prev) => ({ ...prev, osVersion: value }))}
      onResolutionChange={(value) => setFilterState((prev) => ({ ...prev, resolution: value }))}
      onCatalogTabChange={(value) => setFilterState((prev) => ({ ...prev, catalogTab: value }))}
      onKeywordChange={setKeywordDraft}
      onSearch={applySearch}
      onReset={resetFilters}
      onViewModeChange={setViewMode}
    />
  )

  const footerBar = (
    <div className="app-device-catalog__footer">
      <div className="app-device-catalog__stats">
        <span>共 <strong>{stats.total}</strong> 台</span>
        <span className="app-device-catalog__stat-dot is-online">空闲 <strong>{stats.online}</strong></span>
        <span className="app-device-catalog__stat-dot is-busy">使用中 <strong>{stats.busy}</strong></span>
        <span className="app-device-catalog__stat-dot is-offline">离线 <strong>{stats.offline}</strong></span>
      </div>
      <TablePagination
        current={currentPage}
        pageSize={pageSize}
        total={filteredRows.length}
        pageSizeOptions={viewMode === 'card' ? CARD_PAGE_SIZE_OPTIONS : TABLE_PAGE_SIZE_OPTIONS}
        onChange={({ current, pageSize: nextSize }) => {
          setCurrentPage(current)
          setPageSize(nextSize)
        }}
      />
    </div>
  )

  const content =
    viewMode === 'card' ? (
      <div className="app-device-catalog__grid-wrap">
        {filterPanel}
        <div className="app-device-catalog__body">
          {loading ? (
            <div className="app-auto-page__empty">加载中…</div>
          ) : filteredRows.length === 0 ? (
            <div className="app-auto-page__empty">暂无设备，可注册设备或导入历史数据</div>
          ) : (
            <div className="app-device-catalog__grid">
              {paginatedRows.map((device) => (
                <DeviceCatalogCard
                  key={device.id}
                  device={device}
                  isFavorite={favorites.has(device.id)}
                  onUse={openRemoteControl}
                  onEdit={openEdit}
                  onRefresh={(row) => void refreshDevice(row)}
                  onToggleFavorite={toggleFavorite}
                />
              ))}
            </div>
          )}
        </div>
        {footerBar}
      </div>
    ) : (
      <AppTableCard>
        {filterPanel}
        <AppTable rowKey="id" loading={loading} columns={columns} dataSource={paginatedRows} scroll={{ x: 1200 }} />
        {footerBar}
      </AppTableCard>
    )

  return (
    <AppAutomationPageShell
      scope={scope}
      hint="设备库支持按品牌、系统、分辨率筛选"
      onRefresh={() => void load()}
      primaryAction={{ label: '注册设备', onClick: openCreate }}
      extra={
        <>
          <ToolbarButton
            action="action"
            disabled={!scope.projectId}
            onClick={() => setGroupControlOpen(true)}
          >
            群控
          </ToolbarButton>
          <Button
            size="sm"
            variant="bordered"
            colors="secondary"
            disabled={!scope.projectId}
            onClick={() => setPairOpen(true)}
          >
            接入推流节点
          </Button>
          <Button size="sm" variant="bordered" colors="warning" disabled={!scope.projectId} onClick={() => void discover(false)}>
            扫描本机
          </Button>
          <Button size="sm" variant="bordered" colors="secondary" disabled={!scope.projectId} onClick={() => void discover(true)}>
            扫描并注册
          </Button>
        </>
      }
    >
      {content}

      <AgentPairDialog
        open={pairOpen}
        onOpenChange={setPairOpen}
        projectId={scope.projectId}
      />

      <DeviceRemoteControlPanel
        device={remoteDevice}
        open={remoteDevice != null}
        onClose={() => setRemoteDevice(null)}
        projectId={scope.projectId ?? 0}
        devices={rows}
        favorites={favorites}
        onSelectDevice={(row) => setRemoteDevice(row)}
      />

      <Dialog
        hideFooter
        size="lg"
        open={groupControlOpen}
        onOpenChange={setGroupControlOpen}
        title="设备群控"
        className="device-group-control-dialog"
      >
        <DeviceGroupControlPanel devices={rows} />
      </Dialog>

      <Dialog
        hideFooter
        size="md"
        open={open}
        onOpenChange={setOpen}
        title={editingId != null ? '编辑设备' : '注册设备'}
        footer={
          <div className="flex justify-end gap-2 px-3.5 pb-1">
            <DialogClose asChild>
              <Button size="sm" variant="bordered" colors="neutral">取消</Button>
            </DialogClose>
            <Button size="sm" colors="primary" disabled={submitting} onClick={() => void submit()}>
              保存
            </Button>
          </div>
        }
      >
        <div className="module-dialog-body">
          <FormField name="名称" required>
            <Input value={form.name} onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))} />
          </FormField>
          <FormField name="编码" required>
            <Input value={form.code} onChange={(e) => setForm((p) => ({ ...p, code: e.target.value }))} />
          </FormField>
          <FormField name="品牌">
            <Input value={form.brand} onChange={(e) => setForm((p) => ({ ...p, brand: e.target.value }))} placeholder="HUAWEI / OPPO / XIAOMI" />
          </FormField>
          <FormField name="封面图 URL">
            <Input value={form.file_path} onChange={(e) => setForm((p) => ({ ...p, file_path: e.target.value }))} placeholder="http://.../device.png" />
          </FormField>
          <FormField name="平台">
            <Select
              value={form.platform}
              onValueChange={(v) => setForm((p) => ({ ...p, platform: v }))}
              items={platformItems}
            />
          </FormField>
          <FormField name="设备类型">
            <Select
              value={form.device_kind}
              onValueChange={(v) => setForm((p) => ({ ...p, device_kind: v }))}
              items={[
                { id: 'real', label: '真机', value: 'real' },
                { id: 'emulator', label: '模拟器', value: 'emulator' },
              ]}
            />
          </FormField>
          <FormField name="UDID / 序列号" required>
            <Input value={form.udid} onChange={(e) => setForm((p) => ({ ...p, udid: e.target.value }))} />
          </FormField>
          <FormField name="系统版本">
            <Input value={form.os_version} onChange={(e) => setForm((p) => ({ ...p, os_version: e.target.value }))} />
          </FormField>
          <FormField name="系统设备名">
            <Input value={form.device_name} onChange={(e) => setForm((p) => ({ ...p, device_name: e.target.value }))} />
          </FormField>
          <FormField name="Host">
            <Input value={form.host} onChange={(e) => setForm((p) => ({ ...p, host: e.target.value }))} />
          </FormField>
          {form.platform === 'ios' ? (
            <FormField name="WDA 端口">
              <Input value={form.wda_port} onChange={(e) => setForm((p) => ({ ...p, wda_port: e.target.value }))} />
            </FormField>
          ) : (
            <FormField name="端口（可选）">
              <Input value={form.port} onChange={(e) => setForm((p) => ({ ...p, port: e.target.value }))} />
            </FormField>
          )}
          <FormField name="设备规格 JSON（含 display、cpu、running_memory 等）">
            <Textarea
              rows={5}
              className="w-full font-mono text-xs"
              value={form.device_info}
              onChange={(e) => setForm((p) => ({ ...p, device_info: e.target.value }))}
              placeholder='{"display":"2400*1080","cpu":"..."}'
            />
          </FormField>
          <div className="app-device-driver-config__section">
            <h4 className="app-device-driver-config__title">远程驱动（Appium / AiTest / Hypium）</h4>
            <DeviceDriverConfigPanel
              platform={form.platform}
              deviceId={editingId}
              value={driverExtra}
              onChange={setDriverExtra}
            />
          </div>
        </div>
      </Dialog>
    </AppAutomationPageShell>
  )
}
