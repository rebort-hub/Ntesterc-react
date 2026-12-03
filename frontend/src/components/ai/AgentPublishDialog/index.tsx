import { useEffect, useState } from 'react'
import { Dialog, DialogClose } from '@ntestercui/Dialog'
import { Button } from '@ntestercui/Button'
import Input from '@ntestercui/Input'
import Textarea from '@ntestercui/Textarea'
import Select from '@ntestercui/Select'
import Switch from '@ntestercui/Switch'
import Divider from '@ntestercui/Divider'
import FormField from '@/components/business/FormField'
import MultiSelect from '@/components/business/MultiSelect'
import { listRoleApi } from '@/api/system/role'
import { AGENT_CATEGORIES } from '@/config/ai/constants'
import normalizePageResult from '@/utils/core/pagination'

interface AgentPublishDialogProps {
  open: boolean
  agent?: any | null
  loading?: boolean
  mode?: 'publish' | 'manage'
  showOffline?: boolean
  showRepublish?: boolean
  onClose: () => void
  onConfirm: (payload: any) => void
  onOffline?: () => void
}

const rightItems = [
  { id: '1', label: '使用', value: '1' },
  { id: '2', label: '可复制', value: '2' },
]

function AgentPublishDialog({
  open,
  agent,
  loading,
  mode = 'publish',
  showOffline,
  showRepublish,
  onClose,
  onConfirm,
  onOffline,
}: AgentPublishDialogProps) {
  const [form, setForm] = useState({ name: '', type: 'internal', description: '' })
  const [categories, setCategories] = useState(AGENT_CATEGORIES)
  const [roles, setRoles] = useState<{ id?: number; name?: string }[]>([])
  const [globalOn, setGlobalOn] = useState(false)
  const [globalRight, setGlobalRight] = useState<1 | 2>(1)
  const [roleOn, setRoleOn] = useState(false)
  const [userOn, setUserOn] = useState(false)
  const [roleIds, setRoleIds] = useState<number[]>([])
  const [roleRights, setRoleRights] = useState<Record<number, 1 | 2>>({})
  const [userIds, setUserIds] = useState<number[]>([])
  const [userRights, setUserRights] = useState<Record<number, 1 | 2>>({})
  const [userNames, setUserNames] = useState<Record<number, string>>({})
  const [pickUserId, setPickUserId] = useState('')

  const dialogTitle = mode === 'manage' ? '管理广场智能体' : '发布到广场'
  const noticeText =
    mode === 'manage' ? '更新广场展示信息与授权规则。' : '发布后按下方规则控制谁可使用或复制该智能体。'

  const normalize = (rules: any[] = []) => {
    setGlobalOn(rules.some((r) => r.target_type === 'global'))
    setGlobalRight(rules.find((r) => r.target_type === 'global')?.target_right === 2 ? 2 : 1)
    const rr = rules.filter((r) => r.target_type === 'role')
    setRoleOn(rr.length > 0)
    setRoleIds(rr.map((r) => Number(r.target_value)).filter(Boolean))
    setRoleRights(
      Object.fromEntries(rr.map((r) => [Number(r.target_value), r.target_right === 2 ? 2 : 1])) as Record<number, 1 | 2>,
    )
    const ur = rules.filter((r) => r.target_type === 'user')
    setUserOn(ur.length > 0)
    setUserIds(ur.map((r) => Number(r.target_value)).filter(Boolean))
    setUserRights(
      Object.fromEntries(ur.map((r) => [Number(r.target_value), r.target_right === 2 ? 2 : 1])) as Record<number, 1 | 2>,
    )
    setUserNames(
      Object.fromEntries(ur.map((r) => [Number(r.target_value), r.target_label || String(r.target_value)])),
    )
  }

  useEffect(() => {
    if (open) {
      listRoleApi({ page_no: 1, page_size: 100, status: '0' }).then((res) => {
        setRoles(normalizePageResult(res, { page: 1, pageSize: 100 }).items)
      })
      setCategories(AGENT_CATEGORIES)
    }
  }, [open])

  useEffect(() => {
    if (open && agent) {
      setForm({
        name: agent.name || '',
        type: agent.type || 'internal',
        description: agent.description || '',
      })
      normalize(agent.auth_rules || [])
    }
  }, [open, agent])

  const roleName = (id: number) => roles.find((r) => r.id === id)?.name || id

  const buildPayload = () => {
    const auth_rules: any[] = []
    if (globalOn) auth_rules.push({ target_type: 'global', target_value: null, target_right: globalRight })
    if (roleOn) {
      roleIds.forEach((id) => {
        auth_rules.push({
          target_type: 'role',
          target_value: String(id),
          target_label: roleName(id),
          target_right: roleRights[id] || 1,
        })
      })
    }
    if (userOn) {
      userIds.forEach((id) => {
        auth_rules.push({
          target_type: 'user',
          target_value: String(id),
          target_label: userNames[id],
          target_right: userRights[id] || 1,
        })
      })
    }
    return { ...form, auth_rules }
  }

  const addUser = () => {
    const id = Number(pickUserId.trim())
    if (!id || userIds.includes(id)) return
    setUserIds((prev) => [...prev, id])
    setUserRights((prev) => ({ ...prev, [id]: 1 }))
    setUserNames((prev) => ({ ...prev, [id]: pickUserId.trim() }))
    setPickUserId('')
  }

  const removeUser = (id: number) => {
    setUserIds((prev) => prev.filter((x) => x !== id))
  }

  const primaryLabel = showRepublish ? '重新上线' : mode === 'manage' ? '保存' : '发布'

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose()
      }}
      size="lg"
      title={dialogTitle}
      hideFooter
      footer={
        <div className="flex w-full items-center justify-between gap-2 px-3.5 pt-3">
          <div>
            {showOffline ? (
              <Button colors="danger" variant="light" onClick={onOffline}>
                下线
              </Button>
            ) : null}
          </div>
          <div className="flex gap-2">
            <DialogClose>
              <Button colors="neutral" variant="light">
                取消
              </Button>
            </DialogClose>
            <Button disabled={!form.name.trim() || loading} onClick={() => onConfirm(buildPayload())}>
              {loading ? '提交中…' : primaryLabel}
            </Button>
          </div>
        </div>
      }
    >
      <div className="bg-primary/5 text-description mb-4 rounded-md px-3 py-2 text-sm">{noticeText}</div>
      <div className="space-y-1">
        <FormField name="名称" required>
          <Input value={form.name} maxLength={100} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        </FormField>
        <FormField name="智能体类型" required>
          <Select
            value={form.type}
            onValueChange={(v) => setForm({ ...form, type: v })}
            items={categories.map((c) => ({ id: c.id, label: c.label, value: c.id }))}
            className="w-full"
          />
        </FormField>
        <FormField name="广场说明">
          <Textarea
            value={form.description}
            rows={4}
            maxLength={500}
            className="w-full"
            onChange={(e) => setForm({ ...form, description: e.target.value })}
          />
        </FormField>
        <Divider className="my-3" />
        <p className="mb-2 text-sm font-medium">授权范围</p>
        <FormField name="全员开放">
          <div className="flex flex-wrap items-center gap-2">
            <Switch checked={globalOn} onCheckedChange={setGlobalOn} />
            {globalOn ? (
              <Select
                value={String(globalRight)}
                onValueChange={(v) => setGlobalRight(Number(v) as 1 | 2)}
                items={rightItems}
                className="w-28"
              />
            ) : null}
          </div>
        </FormField>
        <FormField name="角色">
          <Switch checked={roleOn} onCheckedChange={setRoleOn} className="mb-2" />
          {roleOn ? (
            <div className="space-y-2">
              <MultiSelect
                options={roles.map((r) => ({ label: r.name!, value: r.id! }))}
                value={roleIds}
                onChange={(ids) => {
                  setRoleIds(ids as number[])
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
              {roleIds.map((id) => (
                <div key={id} className="auth-rule-row flex items-center justify-between gap-2">
                  <span>{roleName(id)}</span>
                  <Select
                    value={String(roleRights[id] || 1)}
                    onValueChange={(v) => setRoleRights((prev) => ({ ...prev, [id]: Number(v) as 1 | 2 }))}
                    items={rightItems}
                    className="w-28"
                  />
                </div>
              ))}
            </div>
          ) : null}
        </FormField>
        <FormField name="用户">
          <Switch checked={userOn} onCheckedChange={setUserOn} className="mb-2" />
          {userOn ? (
            <div className="space-y-2">
              <div className="flex gap-2">
                <Input
                  placeholder="输入用户 ID"
                  value={pickUserId}
                  onChange={(e) => setPickUserId(e.target.value)}
                />
                <Button type="button" variant="bordered" colors="neutral" onClick={addUser}>
                  添加
                </Button>
              </div>
              {userIds.map((id) => (
                <div key={id} className="auth-rule-row flex items-center justify-between gap-2">
                  <span>{userNames[id] || id}</span>
                  <div className="flex items-center gap-2">
                    <Select
                      value={String(userRights[id] || 1)}
                      onValueChange={(v) => setUserRights((prev) => ({ ...prev, [id]: Number(v) as 1 | 2 }))}
                      items={rightItems}
                      className="w-28"
                    />
                    <Button type="button" size="sm" variant="light" colors="danger" onClick={() => removeUser(id)}>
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

export default AgentPublishDialog
