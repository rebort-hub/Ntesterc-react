import type { ExternalAssertRule } from './useApiExternalDraft'import { ApiAutoToolAPI } from '@/api/apitest'


export interface AssertCheckResult {
  rule: ExternalAssertRule
  passed: boolean
  detail: string
}

export async function evaluateAssertRules(
  rules: ExternalAssertRule[],
  response: Record<string, unknown>,
): Promise<{ passed: boolean; results: AssertCheckResult[] }> {
  const results: AssertCheckResult[] = []
  let allPassed = true
  const sc = Number(response.status_code ?? 0)
  const body = response.body ?? response.response_body ?? response

  for (const rule of rules.filter((r) => r.label || r.kind)) {
    if (rule.kind === 'status') {
      const expected = String(rule.expected || '200')
      const ok = String(sc) === expected
      results.push({
        rule,
        passed: ok,
        detail: ok ? `状态码 ${sc}` : `期望 ${expected}，实际 ${sc}`,
      })
      if (!ok) allPassed = false
      continue
    }

    const path = rule.jsonPath || '$'
    try {
      const res = await ApiAutoToolAPI.jsonPath({ payload: body, json_path: path })
      const root = res as { data?: unknown }
      const value = root?.data ?? res
      if (rule.kind === 'jsonpath_exists') {
        const ok = value != null && value !== ''
        results.push({
          rule,
          passed: ok,
          detail: ok ? `${path} 存在` : `${path} 不存在或为空`,
        })
        if (!ok) allPassed = false
      } else {
        const ok = String(value) === String(rule.expected ?? '')
        results.push({
          rule,
          passed: ok,
          detail: ok ? `${path} = ${value}` : `${path} 期望 ${rule.expected}，实际 ${value}`,
        })
        if (!ok) allPassed = false
      }
    } catch (error) {
      results.push({
        rule,
        passed: false,
        detail: error instanceof Error ? error.message : 'JSONPath 解析失败',
      })
      allPassed = false
    }
  }

  return { passed: allPassed, results }
}

export function runEncScript(script: string, ctx: Record<string, unknown>): Record<string, unknown> {
  const trimmed = script.trim()
  if (!trimmed) return ctx
  const fn = new Function('ctx', `"use strict";\n${trimmed}`)
  fn(ctx)
  return ctx
}
