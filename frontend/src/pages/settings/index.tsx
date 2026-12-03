import { useState } from 'react'
import { useForm } from 'react-hook-form'
import Input from '@ntestercui/Input'
import Textarea from '@ntestercui/Textarea'
import Select from '@ntestercui/Select'
import Switch from '@ntestercui/Switch'
import { Button } from '@ntestercui/Button'
import { Card, CardBody, CardHeader, CardTitle } from '@ntestercui/Card'
import { Radio, RadioGroup } from '@ntestercui/RadioGroup'
import FormField from '@/components/business/FormField'
import { cn } from '@/lib/utils'
import toast from '@/utils/core/toast'

const settingMenus = [
  { key: 'basic', label: '基础设置' },
  { key: 'login', label: '登录设置' },
  { key: 'register', label: '注册设置' },
  { key: 'security', label: '安全设置' },
  { key: 'notify', label: '消息通知' },
]

type SettingsForm = {
  systemName: string
  systemAbbr: string
  systemDesc: string
  recordNo: string
  theme: string
  themeColor: string
  layout: string
  menuCollapse: string
  contentWidth: string
  pageAnimation: boolean
  pageSize: string
  timezone: string
  timeFormat: string
}

function SettingsPage() {
  const [activeKey, setActiveKey] = useState('basic')
  const form = useForm<SettingsForm>({
    defaultValues: {
      systemName: 'Ntesterc',
      systemAbbr: 'NT',
      systemDesc: '',
      recordNo: '',
      theme: 'light',
      themeColor: 'blue',
      layout: 'sidebar',
      menuCollapse: 'expand',
      contentWidth: 'fluid',
      pageAnimation: true,
      pageSize: '10',
      timezone: 'Asia/Shanghai',
      timeFormat: '24h',
    },
  })

  const handleSave = form.handleSubmit(() => {
    toast.success('保存成功')
  })

  return (
    <Card>
      <CardHeader>
        <CardTitle>系统设置</CardTitle>
      </CardHeader>
      <CardBody>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[220px_1fr]">
          <nav className="border-line flex flex-col gap-1 border-r pr-4">
            {settingMenus.map((item) => (
              <button
                key={item.key}
                type="button"
                className={cn(
                  'rounded-md px-3 py-2 text-left text-sm transition-colors',
                  activeKey === item.key
                    ? 'state-tint-primary font-medium'
                    : 'text-description hover:bg-surface-hover',
                )}
                onClick={() => setActiveKey(item.key)}
              >
                {item.label}
              </button>
            ))}
          </nav>

          <form className="space-y-1" onSubmit={(e) => void handleSave(e)}>
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-base font-semibold">基础信息</h3>
              <Button type="submit">保存</Button>
            </div>

            <FormField name="系统名称">
              <Input {...form.register('systemName')} />
            </FormField>
            <FormField name="系统简称">
              <Input {...form.register('systemAbbr')} />
            </FormField>
            <FormField name="系统描述">
              <Textarea rows={3} {...form.register('systemDesc')} />
            </FormField>
            <FormField name="系统备案号">
              <Input {...form.register('recordNo')} />
            </FormField>

            <h3 className="mb-4 mt-6 text-base font-semibold">界面设置</h3>
            <FormField name="主题风格">
              <RadioGroup
                value={form.watch('theme')}
                onValueChange={(v) => form.setValue('theme', v)}
                className="flex flex-wrap gap-3"
              >
                <Radio value="light">浅色主题</Radio>
                <Radio value="dark">深色主题</Radio>
                <Radio value="auto">跟随系统</Radio>
              </RadioGroup>
            </FormField>
            <FormField name="布局模式">
              <RadioGroup
                value={form.watch('layout')}
                onValueChange={(v) => form.setValue('layout', v)}
                className="flex flex-wrap gap-3"
              >
                <Radio value="sidebar">侧边栏模式</Radio>
                <Radio value="top">顶部导航模式</Radio>
              </RadioGroup>
            </FormField>
            <FormField name="页面切换动画">
              <Switch
                checked={form.watch('pageAnimation')}
                onCheckedChange={(checked) => form.setValue('pageAnimation', checked)}
              />
            </FormField>

            <h3 className="mb-4 mt-6 text-base font-semibold">分页设置</h3>
            <FormField name="每页显示条数">
              <Select
                value={form.watch('pageSize')}
                onValueChange={(v) => form.setValue('pageSize', v)}
                items={[
                  { id: '10', label: '10 条/页', value: '10' },
                  { id: '20', label: '20 条/页', value: '20' },
                  { id: '50', label: '50 条/页', value: '50' },
                ]}
                className="w-full max-w-xs"
              />
            </FormField>

            <h3 className="mb-4 mt-6 text-base font-semibold">系统时间</h3>
            <FormField name="时区设置">
              <Select
                value={form.watch('timezone')}
                onValueChange={(v) => form.setValue('timezone', v)}
                items={[{ id: 'Asia/Shanghai', label: 'Asia/Shanghai (UTC+8)', value: 'Asia/Shanghai' }]}
                className="w-full max-w-xs"
              />
            </FormField>
            <FormField name="时间格式">
              <Select
                value={form.watch('timeFormat')}
                onValueChange={(v) => form.setValue('timeFormat', v)}
                items={[
                  { id: '24h', label: '24 小时制', value: '24h' },
                  { id: '12h', label: '12 小时制', value: '12h' },
                ]}
                className="w-full max-w-xs"
              />
            </FormField>
          </form>
        </div>
      </CardBody>
    </Card>
  )
}

export default SettingsPage
