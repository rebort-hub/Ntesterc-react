import { useEffect, useState } from 'react'
import { Dialog, DialogClose } from '@ntestercui/Dialog'
import { Button } from '@ntestercui/Button'
import Input from '@ntestercui/Input'
import Select from '@ntestercui/Select'
import Switch from '@ntestercui/Switch'
import FormField from '@/components/business/FormField'
import MultiSelect from '@/components/business/MultiSelect'
import { listRoleApi } from '@/api/system/role'
import { listDatasetAuthRulesApi, updateDatasetAuthRulesApi } from '@/api/ai/ragflow'
import toast from '@/utils/core/toast'
import normalizePageResult from '@/utils/core/pagination'

interface DatasetAuthDialogProps {
  open: boolean
  datasetId?: string
  onClose: () => void
  onSaved?: () => void
}

const rightItems = [
  { id: '1', label: '只读', value: '1' },
  { id: '2', label: '可写', value: '2' },
]

function DatasetAuthDialog({ open, datasetId, onClose, onSaved }: DatasetAuthDialogProps) {
  const [saving, setSaving] = useState(false)
  const [globalEnabled, setGlobalEnabled] = useState(false)
  const [globalRight, setGlobalRight] = useState<1 | 2>(1)
  const [roleEnabled, setRoleEnabled] = useState(false)
  const [userEnabled, setUserEnabled] = useState(false)
  const [roleOptions, setRoleOptions] = useState<{ id?: number; name?: string }[]>([])
  const [selectedRoleIds, setSelectedRoleIds] = useState<number[]>([])
  const [roleRights, setRoleRights] = useState<Record<number, 1 | 2>>({})
  const [selectedUserIds, setSelectedUserIds] = useState<number[]>([])
  const [userRights, setUserRights] = useState<Record<number, 1 | 2>>({})
  const [userLabels, setUserLabels] = useState<Record<number, string>>({})
  const [pickUserId, setPickUserId] = useState('')

  const roleLabel = (id: number) => roleOptions.find((r) => r.id === id)?.name || id
  const userLabel = (id: number) => userLabels[id] || id

  const applyRules = (rules: any[]) => {
    setGlobalEnabled(rules.some((r) => r.target_type === 'global'))
    setGlobalRight(rules.find((r) => r.target_type === 'global')?.target_right === 2 ? 2 : 1)
    const roleRules = rules.filter((r) => r.target_type === 'role')
    setRoleEnabled(roleRules.length > 0)
    setSelectedRoleIds(roleRules.map((r) => Number(r.target_value)).filter(Boolean))
    setRoleRights(
      Object.fromEntries(roleRules.map((r) => [Number(r.target_value), r.target_right === 2 ? 2 : 1])) as Record<number, 1 | 2>,
    )
    const userRules = rules.filter((r) => r.target_type === 'user')
    setUserEnabled(userRules.length > 0)
    setSelectedUserIds(userRules.map((r) => Number(r.target_value)).filter(Boolean))
    setUserRights(
      Object.fromEntries(userRules.map((r) => [Number(r.target_value), r.target_right === 2 ? 2 : 1])) as Record<number, 1 | 2>,
    )
    setUserLabels(
      Object.fromEntries(userRules.map((r) => [Number(r.target_value), r.target_label || String(r.target_value)])),
    )
  }

  const loadRoles = async () => {
    const res = await listRoleApi({ page_no: 1, page_size: 100, status: '0' })
    setRoleOptions(normalizePageResult(res, { page: 1, pageSize: 100 }).items)
  }

  const loadAuth = async () => {
    if (!datasetId) return
    const res = await listDatasetAuthRulesApi(datasetId)
    const rules = Array.isArray(res) ? res : (res as { data?: unknown[] })?.data || []
    applyRules(rules)
  }

  useEffect(() => {
    if (open && datasetId) {
      void loadRoles()
      void loadAuth()
    }
  }, [open, datasetId])

  const buildRules = () => {
    const rules: any[] = []
    if (globalEnabled) rules.push({ target_type: 'global', target_value: null, target_right: globalRight })
    if (roleEnabled) {
      selectedRoleIds.forEach((id) => {
        rules.push({ target_type: 'role', target_value: String(id), target_right: roleRights[id] || 1 })
      })
    }
    if (userEnabled) {
      selectedUserIds.forEach((id) => {
        rules.push({ target_type: 'user', target_value: String(id), target_right: userRights[id] || 1 })
      })
    }
    return rules
  }

  const save = async () => {
    if (!datasetId) return
    setSaving(true)
    try {
      await updateDatasetAuthRulesApi(datasetId, { auth_rules: buildRules() })
      toast.success('保存成功')
      onSaved?.()
      onClose()
    } catch (e: any) {
      toast.error(e.message || '保存失败')
    } finally {
      setSaving(false)
    }
  }

  const onUserPicked = () => {
    const id = Number(pickUserId.trim())
    if (!id || selectedUserIds.includes(id)) return
    setSelectedUserIds((prev) => [...prev, id])
    setUserRights((prev) => ({ ...prev, [id]: 1 }))
    setUserLabels((prev) => ({ ...prev, [id]: pickUserId.trim() }))
    setPickUserId('')
  }

  const removeUser = (id: number) => {
    setSelectedUserIds((prev) => prev.filter((x) => x !== id))
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose()
      }}
      size="lg"
      title="数据集权限"
      hideFooter
      footer={
        <div className="flex justify-end gap-2 px-3.5 pt-3">
          <DialogClose>
            <Button colors="neutral" variant="light">
              取消
            </Button>
          </DialogClose>
          <Button disabled={saving} onClick={() => void save()}>
            {saving ? '保存中…' : '保存'}
          </Button>
        </div>
      }
    >
      <div className="bg-primary/5 text-description mb-4 rounded-md px-3 py-2 text-sm">配置谁可查看或管理该数据集</div>
      <div className="space-y-1">
        <FormField name="全员开放">
          <div className="flex flex-wrap items-center gap-2">
            <Switch checked={globalEnabled} onCheckedChange={setGlobalEnabled} />
            {globalEnabled ? (
              <Select
                value={String(globalRight)}
                onValueChange={(v) => setGlobalRight(Number(v) as 1 | 2)}
                items={rightItems}
                className="w-32"
              />
            ) : null}
          </div>
        </FormField>
        <FormField name="角色授权">
          <Switch checked={roleEnabled} onCheckedChange={setRoleEnabled} className="mb-2" />
          {roleEnabled ? (
            <div className="space-y-2">
              <MultiSelect
                options={roleOptions.map((r) => ({ label: r.name!, value: r.id! }))}
                value={selectedRoleIds}
                onChange={(ids) => {
                  setSelectedRoleIds(ids as number[])
                  setRoleRights((prev) => {
                    const next = { ...prev }
                    ;(ids as number[]).forEach((id) => {
                      if (!next[id]) next[id] = 1
                    })
                    return next
                  })
                }}
                placeholder="选择角色"
              />
              {selectedRoleIds.map((rid) => (
                <div key={rid} className="auth-rule-row flex items-center justify-between gap-2">
                  <span>{roleLabel(rid)}</span>
                  <Select
                    value={String(roleRights[rid] || 1)}
                    onValueChange={(v) => setRoleRights((prev) => ({ ...prev, [rid]: Number(v) as 1 | 2 }))}
                    items={rightItems}
                    className="w-32"
                  />
                </div>
              ))}
            </div>
          ) : null}
        </FormField>
        <FormField name="用户授权">
          <Switch checked={userEnabled} onCheckedChange={setUserEnabled} className="mb-2" />
          {userEnabled ? (
            <div className="space-y-2">
              <div className="flex gap-2">
                <Input placeholder="输入用户 ID" value={pickUserId} onChange={(e) => setPickUserId(e.target.value)} />
                <Button type="button" variant="bordered" colors="neutral" onClick={onUserPicked}>
                  添加
                </Button>
              </div>
              {selectedUserIds.map((uid) => (
                <div key={uid} className="auth-rule-row flex items-center justify-between gap-2">
                  <span>{userLabel(uid)}</span>
                  <div className="flex items-center gap-2">
                    <Select
                      value={String(userRights[uid] || 1)}
                      onValueChange={(v) => setUserRights((prev) => ({ ...prev, [uid]: Number(v) as 1 | 2 }))}
                      items={rightItems}
                      className="w-32"
                    />
                    <Button type="button" size="sm" variant="light" colors="danger" onClick={() => removeUser(uid)}>
                      移除
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          ) : null}
        </FormField>
      </div>
    </Dialog>
  )
}

export default DatasetAuthDialog
