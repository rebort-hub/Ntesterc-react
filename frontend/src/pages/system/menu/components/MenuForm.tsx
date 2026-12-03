import { Controller, useFieldArray, type UseFormReturn } from 'react-hook-form'
import {
  IconClick,
  IconExternalLink,
  IconFolder,
  IconHelpCircle,
  IconMenu2,
  IconMinus,
  IconPlus,
} from '@tabler/icons-react'
import Input from '@ntestercui/Input'
import NumberInput from '@ntestercui/NumberInput'
import Textarea from '@ntestercui/Textarea'
import Select from '@ntestercui/Select'
import { Radio, RadioGroup } from '@ntestercui/RadioGroup'
import ToolTip from '@ntestercui/Tooltip'
import { Button } from '@ntestercui/Button'
import FormField from '@/components/business/FormField'
import IconSelect from '@/components/common/IconSelect'
import {
  DEFAULT_MENU_FORM,
  MENU_TYPE_LABELS,
  MenuTypeEnum,
  typesAllowedUnderParent,
} from '@/constants/menuManage'
import { findTreeNodeById } from '@/utils/core/tree'

const MENU_TYPE_ICONS: Record<number, React.ReactNode> = {
  [MenuTypeEnum.CATALOG]: <IconFolder size={16} />,
  [MenuTypeEnum.MENU]: <IconMenu2 size={16} />,
  [MenuTypeEnum.BUTTON]: <IconClick size={16} />,
  [MenuTypeEnum.EXTLINK]: <IconExternalLink size={16} />,
}

function LabelWithTip({ label, tip }: { label: string; tip?: string }) {
  if (!tip) return <>{label}</>
  return (
    <span className="inline-flex items-center gap-1">
      <span>{label}</span>
      <ToolTip
        side="top"
        delayDuration={200}
        trigger={
          <span className="text-description inline-flex cursor-help">
            <IconHelpCircle size={14} />
          </span>
        }
      >
        {tip}
      </ToolTip>
    </span>
  )
}

function BoolRadio({
  value,
  onChange,
  yesLabel = '是',
  noLabel = '否',
  name,
}: {
  value?: boolean
  onChange: (v: boolean) => void
  yesLabel?: string
  noLabel?: string
  name: string
}) {
  return (
    <RadioGroup
      orientation="horizontal"
      value={value ? '1' : '0'}
      onValueChange={(v) => onChange(v === '1')}
    >
      <Radio value="1" id={`${name}-yes`} size="sm">
        {yesLabel}
      </Radio>
      <Radio value="0" id={`${name}-no`} size="sm">
        {noLabel}
      </Radio>
    </RadioGroup>
  )
}

interface MenuFormProps {
  form: UseFormReturn<any>
  parentItems?: Array<{ id: string; label: string; value: string }>
  fullMenuTree?: any[]
  createParentLocked?: boolean
}

function MenuForm({
  form,
  parentItems = [],
  fullMenuTree = [],
  createParentLocked = false,
}: MenuFormProps) {
  const type = Number(form.watch('type'))
  const parentId = form.watch('parent_id')
  const {
    fields: paramFields,
    append,
    remove,
  } = useFieldArray({
    control: form.control,
    name: 'params',
  })

  const allowedTypes = (() => {
    const parentNode = findTreeNodeById(
      parentId === '' || parentId == null ? undefined : Number(parentId),
      fullMenuTree,
    )
    if (!parentNode?.type) {
      return [MenuTypeEnum.CATALOG, MenuTypeEnum.MENU, MenuTypeEnum.EXTLINK]
    }
    return typesAllowedUnderParent(parentNode.type)
  })()

  return (
    <div className="menu-form space-y-1">
      {type !== MenuTypeEnum.CATALOG ? (
        <FormField layout="horizontal" name="父级菜单" required showError={form.formState.errors.parent_id} errorMsg="请选择父级菜单">
          <Controller
            control={form.control}
            name="parent_id"
            rules={{ required: true }}
            render={({ field }) => (
              <Select
                placeholder="选择上级菜单"
                value={field.value != null && field.value !== '' ? String(field.value) : undefined}
                onValueChange={field.onChange}
                items={parentItems}
                className="w-full"
                disabled={createParentLocked}
              />
            )}
          />
        </FormField>
      ) : null}

      {createParentLocked ? (
        <p className="menu-form__hint text-description">在菜单下仅可新增按钮，父级已固定</p>
      ) : null}

      <FormField layout="horizontal" name="菜单名称" required showError={form.formState.errors.name} errorMsg="请输入菜单名称">
        <Input
          placeholder="请输入菜单名称"
          {...form.register('name', { required: true, minLength: 2, maxLength: 50 })}
        />
      </FormField>

      <FormField layout="horizontal" name="菜单标题" required showError={form.formState.errors.title} errorMsg="请输入菜单标题">
        <Input
          placeholder="请输入菜单标题"
          {...form.register('title', { required: true, minLength: 2, maxLength: 50 })}
        />
      </FormField>

      <FormField layout="horizontal" name="菜单类型" required>
        <Controller
          control={form.control}
          name="type"
          rules={{ required: true }}
          render={({ field }) => (
            <RadioGroup
              orientation="horizontal"
              value={String(field.value)}
              onValueChange={(v) => field.onChange(Number(v))}
              className="flex-wrap"
            >
              {allowedTypes.map((item) => (
                <Radio key={item} value={String(item)} id={`menu-type-${item}`} size="sm">
                  <span className="inline-flex items-center gap-1.5">
                    {MENU_TYPE_ICONS[item]}
                    {MENU_TYPE_LABELS[item]}
                  </span>
                </Radio>
              ))}
            </RadioGroup>
          )}
        />
      </FormField>

      {type === MenuTypeEnum.EXTLINK ? (
        <FormField layout="horizontal" name="外链地址" required showError={form.formState.errors.route_path} errorMsg="请输入外链完整路径">
          <Input placeholder="请输入外链完整路径" {...form.register('route_path', { required: true })} />
        </FormField>
      ) : null}

      {type !== MenuTypeEnum.BUTTON ? (
        <FormField
          layout="horizontal"
          name={<LabelWithTip label="路由名称" tip="如需开启缓存，需保证页面 name 与此处一致，建议使用驼峰。" />}
          required
          showError={form.formState.errors.route_name}
          errorMsg="请输入路由名称"
        >
          <Input placeholder="请输入路由名称" {...form.register('route_name', { required: true })} />
        </FormField>
      ) : null}

      {type === MenuTypeEnum.CATALOG || type === MenuTypeEnum.MENU ? (
        <FormField
          layout="horizontal"
          name={<LabelWithTip label="路由路径" tip="目录需以 / 开头，菜单项可不带 /。" />}
          required
          showError={form.formState.errors.route_path}
          errorMsg="请输入路由路径"
        >
          <Input
            placeholder="请输入路由路径，如 /system"
            {...form.register('route_path', {
              required: true,
              validate: (value) => !value || String(value).startsWith('/') || '目录和菜单路由必须以 / 开头',
            })}
          />
        </FormField>
      ) : null}

      {type === MenuTypeEnum.MENU ? (
        <FormField
          layout="horizontal"
          name={<LabelWithTip label="组件路径" tip="相对于 src/pages/，如 system/menu/index" />}
          required
          showError={form.formState.errors.component_path}
          errorMsg="请输入组件路径"
        >
          <div className="flex w-full items-stretch">
            <span className="border-line bg-neutral/40 text-description flex items-center rounded-l-md border border-r-0 px-2 text-xs whitespace-nowrap">
              src/pages/
            </span>
            <Input
              className="rounded-l-none"
              placeholder="system/menu/index"
              {...form.register('component_path', { required: true })}
            />
          </div>
        </FormField>
      ) : null}

      {type === MenuTypeEnum.MENU ? (
        <FormField layout="horizontal" name="路由参数">
          <div className="w-full space-y-2">
            {paramFields.length === 0 ? (
              <Button
                type="button"
                size="sm"
                variant="bordered"
                colors="neutral"
                onClick={() => append({ key: '', value: '' })}
              >
                <IconPlus size={14} />
                添加路由参数
              </Button>
            ) : (
              paramFields.map((field, index) => (
                <div key={field.id} className="flex flex-wrap items-center gap-2">
                  <Input
                    className="w-28"
                    placeholder="参数名"
                    {...form.register(`params.${index}.key` as const)}
                  />
                  <span className="text-description">=</span>
                  <Input
                    className="w-28"
                    placeholder="参数值"
                    {...form.register(`params.${index}.value` as const)}
                  />
                  <Button type="button" asIcon size="sm" variant="light" colors="neutral" onClick={() => remove(index)}>
                    <IconMinus size={14} />
                  </Button>
                  {index === paramFields.length - 1 ? (
                    <Button
                      type="button"
                      asIcon
                      size="sm"
                      variant="light"
                      colors="neutral"
                      onClick={() => append({ key: '', value: '' })}
                    >
                      <IconPlus size={14} />
                    </Button>
                  ) : null}
                </div>
              ))
            )}
          </div>
        </FormField>
      ) : null}

      {type !== MenuTypeEnum.BUTTON ? (
        <FormField layout="horizontal" name="是否隐藏">
          <Controller
            control={form.control}
            name="hidden"
            render={({ field }) => (
              <BoolRadio name="hidden" value={!!field.value} onChange={field.onChange} />
            )}
          />
        </FormField>
      ) : null}

      {type === MenuTypeEnum.CATALOG || type === MenuTypeEnum.MENU ? (
        <FormField layout="horizontal" name="始终显示">
          <Controller
            control={form.control}
            name="always_show"
            render={({ field }) => (
              <BoolRadio name="always_show" value={!!field.value} onChange={field.onChange} />
            )}
          />
        </FormField>
      ) : null}

      {type === MenuTypeEnum.MENU ? (
        <FormField layout="horizontal" name="缓存页面">
          <Controller
            control={form.control}
            name="keep_alive"
            render={({ field }) => (
              <BoolRadio
                name="keep_alive"
                value={!!field.value}
                onChange={field.onChange}
                yesLabel="开启"
                noLabel="关闭"
              />
            )}
          />
        </FormField>
      ) : null}

      <FormField layout="horizontal" name="排序" required showError={form.formState.errors.order} errorMsg="请输入排序">
        <Controller
          control={form.control}
          name="order"
          rules={{ required: true, min: 1 }}
          render={({ field }) => (
            <NumberInput
              className="w-full"
              min={1}
              value={field.value ?? DEFAULT_MENU_FORM.order}
              onChange={(e) => field.onChange(Number(e.target.value) || 1)}
              onStepperAction={(_action, value) => field.onChange(value || 1)}
            />
          )}
        />
      </FormField>

      {type === MenuTypeEnum.BUTTON || type === MenuTypeEnum.MENU ? (
        <FormField layout="horizontal" name="权限标识" required showError={form.formState.errors.permission} errorMsg="请输入权限标识">
          <Input placeholder="如 ntesterc_system:menu:create" {...form.register('permission', { required: true })} />
        </FormField>
      ) : null}

      {type !== MenuTypeEnum.BUTTON ? (
        <FormField layout="horizontal" name="图标">
          <Controller
            control={form.control}
            name="icon"
            render={({ field }) => (
              <IconSelect value={field.value || ''} onChange={field.onChange} placeholder="选择或输入图标" />
            )}
          />
        </FormField>
      ) : null}

      {type === MenuTypeEnum.CATALOG || type === MenuTypeEnum.MENU ? (
        <FormField
          layout="horizontal"
          name="重定向"
          required={type === MenuTypeEnum.CATALOG}
          showError={form.formState.errors.redirect}
          errorMsg="目录类型必须填写重定向地址"
        >
          <Input
            placeholder={type === MenuTypeEnum.CATALOG ? '目录必填，如 /system/menu' : '可选，请输入重定向路由'}
            {...form.register('redirect', {
              validate: (value) =>
                type !== MenuTypeEnum.CATALOG || String(value || '').trim()
                  ? true
                  : '目录类型必须填写重定向地址',
            })}
          />
        </FormField>
      ) : null}

      {type !== MenuTypeEnum.BUTTON ? (
        <FormField layout="horizontal" name="常驻标签栏">
          <Controller
            control={form.control}
            name="affix"
            render={({ field }) => (
              <BoolRadio name="affix" value={!!field.value} onChange={field.onChange} />
            )}
          />
        </FormField>
      ) : null}

      <FormField layout="horizontal" name="状态" required>
        <Controller
          control={form.control}
          name="status"
          rules={{ required: true }}
          render={({ field }) => (
            <RadioGroup orientation="horizontal" value={field.value} onValueChange={field.onChange}>
              <Radio value="0" id="menu-status-0" size="sm">
                启用
              </Radio>
              <Radio value="1" id="menu-status-1" size="sm">
                禁用
              </Radio>
            </RadioGroup>
          )}
        />
      </FormField>

      <FormField layout="horizontal" name="描述">
        <Textarea rows={4} maxLength={100} className="w-full" placeholder="请输入描述" {...form.register('description')} />
      </FormField>
    </div>
  )
}

export default MenuForm
