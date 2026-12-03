import Input from '@ntestercui/Input'
import Textarea from '@ntestercui/Textarea'
import Select from '@ntestercui/Select'
import type { AppAutoCase, AppAutoElementStrategy } from '@/api/apptest/types'
import type { AppOrchCanvasNode } from '../utils/orchestration'
import {
  ASSERT_TYPE_OPTIONS,
  DIRECTION_OPTIONS,
  LOCATOR_TYPE_OPTIONS,
  usesCoordinates,
  WAIT_MODE_OPTIONS,
} from '../utils/appActionDefaults'

interface StepInspectorFieldsProps {
  step: AppOrchCanvasNode
  caseRow: AppAutoCase
  elements: AppAutoElementStrategy[]
  onPatchStep: (patch: Partial<AppOrchCanvasNode>) => void
  onPatchAction: (key: string, value: unknown) => void
}

export function StepInspectorFields({
  step,
  caseRow,
  elements,
  onPatchStep,
  onPatchAction,
}: StepInspectorFieldsProps) {
  const action = step.action ?? {}
  const actionType = String(action.action_type || '')
  const elementItems = elements.map((el) => ({
    id: String(el.id),
    label: `${el.name}${el.page_name ? ` · ${el.page_name}` : ''}`,
    value: String(el.id),
  }))

  const locatorFields = (
    <>
      <label className="text-sm">定位方式</label>
      <Select
        value={String(action.locator_type ?? 'id')}
        onValueChange={(v) => onPatchAction('locator_type', v)}
        items={LOCATOR_TYPE_OPTIONS.map((o) => ({ id: o.value, label: o.label, value: o.value }))}
      />
      {!usesCoordinates(action) ? (
        <>
          <label className="text-sm">定位值</label>
          <Input
            value={String(action.locator_value ?? '')}
            onChange={(e) => onPatchAction('locator_value', e.target.value)}
          />
        </>
      ) : (
        <>
          <label className="text-sm">X 坐标</label>
          <Input
            value={String(action.x ?? 0)}
            onChange={(e) => onPatchAction('x', Number(e.target.value) || 0)}
          />
          <label className="text-sm">Y 坐标</label>
          <Input
            value={String(action.y ?? 0)}
            onChange={(e) => onPatchAction('y', Number(e.target.value) || 0)}
          />
        </>
      )}
    </>
  )

  return (
    <div className="app-auto-orch__inspector-form">
      <label className="text-sm">步骤名称</label>
      <Input value={step.name} onChange={(e) => onPatchStep({ name: e.target.value })} />

      {actionType === 'launch_app' ? (
        <>
          <label className="text-sm">包名</label>
          <Input
            value={String(action.package ?? caseRow.package_name ?? '')}
            onChange={(e) => onPatchAction('package', e.target.value)}
          />
          <label className="text-sm">Activity（可选）</label>
          <Input
            value={String(action.activity ?? '')}
            onChange={(e) => onPatchAction('activity', e.target.value)}
            placeholder=".MainActivity"
          />
        </>
      ) : null}

      {actionType === 'wait' ? (
        <>
          <label className="text-sm">等待方式</label>
          <Select
            value={String(action.wait_mode ?? 'seconds')}
            onValueChange={(v) => onPatchAction('wait_mode', v)}
            items={WAIT_MODE_OPTIONS.map((o) => ({ id: o.value, label: o.label, value: o.value }))}
          />
          {action.wait_mode === 'seconds' || !action.wait_mode ? (
            <>
              <label className="text-sm">秒数</label>
              <Input
                value={String(action.seconds ?? 2)}
                onChange={(e) => onPatchAction('seconds', Number(e.target.value) || 0)}
              />
            </>
          ) : (
            <>
              {locatorFields}
              <label className="text-sm">超时(秒)</label>
              <Input
                value={String(action.timeout ?? 10)}
                onChange={(e) => onPatchAction('timeout', Number(e.target.value) || 10)}
              />
            </>
          )}
        </>
      ) : null}

      {actionType === 'tap' ? locatorFields : null}

      {actionType === 'input' ? (
        <>
          {locatorFields}
          <label className="text-sm">输入内容</label>
          <Input value={String(action.value ?? '')} onChange={(e) => onPatchAction('value', e.target.value)} />
        </>
      ) : null}

      {actionType === 'swipe' || actionType === 'scroll' ? (
        <>
          <label className="text-sm">方向</label>
          <Select
            value={String(action.direction ?? 'up')}
            onValueChange={(v) => onPatchAction('direction', v)}
            items={DIRECTION_OPTIONS.map((o) => ({ id: o.value, label: o.label, value: o.value }))}
          />
          <label className="text-sm">距离(px)</label>
          <Input
            value={String(action.distance ?? 500)}
            onChange={(e) => onPatchAction('distance', Number(e.target.value) || 0)}
          />
        </>
      ) : null}

      {actionType === 'find_element' ? (
        <>
          {locatorFields}
          <label className="text-sm">存为变量（可选）</label>
          <Input
            value={String(action.save_to ?? '')}
            onChange={(e) => onPatchAction('save_to', e.target.value)}
          />
        </>
      ) : null}

      {actionType === 'assert' ? (
        <>
          <label className="text-sm">断言类型</label>
          <Select
            value={String(action.assert_type ?? 'element_exists')}
            onValueChange={(v) => onPatchAction('assert_type', v)}
            items={ASSERT_TYPE_OPTIONS.map((o) => ({ id: o.value, label: o.label, value: o.value }))}
          />
          {locatorFields}
          {action.assert_type === 'text_equals' || action.assert_type === 'text_contains' ? (
            <>
              <label className="text-sm">期望文本</label>
              <Input
                value={String(action.expected ?? '')}
                onChange={(e) => onPatchAction('expected', e.target.value)}
              />
            </>
          ) : null}
        </>
      ) : null}

      {actionType === 'screenshot' ? (
        <>
          <label className="text-sm">存为变量（可选）</label>
          <Input
            value={String(action.save_to_var ?? '')}
            onChange={(e) => onPatchAction('save_to_var', e.target.value)}
          />
        </>
      ) : null}

      {actionType === 'long_press' ? (
        <>
          {locatorFields}
          <label className="text-sm">时长(ms)</label>
          <Input
            value={String(action.duration ?? 2000)}
            onChange={(e) => onPatchAction('duration', Number(e.target.value) || 0)}
          />
        </>
      ) : null}

      {actionType === 'get_text' ? (
        <>
          {locatorFields}
          <label className="text-sm">存为变量</label>
          <Input
            value={String(action.save_to_var ?? '')}
            onChange={(e) => onPatchAction('save_to_var', e.target.value)}
          />
        </>
      ) : null}

      {actionType === 'install_app' ? (
        <>
          <label className="text-sm">安装包路径</label>
          <Input
            value={String(action.app_path ?? '')}
            onChange={(e) => onPatchAction('app_path', e.target.value)}
            placeholder="/path/to/app.apk"
          />
        </>
      ) : null}

      {actionType === 'keyevent' ? (
        <>
          <label className="text-sm">按键码</label>
          <Input value={String(action.code ?? '66')} onChange={(e) => onPatchAction('code', e.target.value)} />
        </>
      ) : null}

      {actionType === 'shell' ? (
        <>
          <label className="text-sm">Shell 命令</label>
          <Textarea
            rows={4}
            value={String(action.command ?? '')}
            onChange={(e) => onPatchAction('command', e.target.value)}
          />
        </>
      ) : null}

      {['tap', 'input', 'find_element', 'assert', 'long_press', 'get_text'].includes(actionType) ? (
        <>
          <label className="text-sm">元素库（可选）</label>
          <Select
            placeholder="选择元素"
            value={step.elementId != null ? String(step.elementId) : undefined}
            onValueChange={(v) => onPatchStep({ elementId: Number(v) })}
            items={elementItems}
          />
        </>
      ) : null}
    </div>
  )
}
