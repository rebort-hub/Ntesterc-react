import config from '@/config'
import { API_AUTOMATION_BASE } from '@/api/apitest/constants'

export type CiModuleStatus = 'active' | 'coming'

export interface CiAutomationModule {
  key: string
  title: string
  description: string
  status: CiModuleStatus
}

export const CI_AUTOMATION_MODULES: CiAutomationModule[] = [
  {
    key: 'api',
    title: '接口自动化',
    description:
      '通过 Invoke API 触发单接口、集合、用例、批量作业与计划，适配 Jenkins / GitLab CI 等流水线。',
    status: 'active',
  },
  {
    key: 'web',
    title: 'Web UI 自动化',
    description: '浏览器端 UI 回归与冒烟测试的 CI 触发入口（规划中）。',
    status: 'coming',
  },
  {
    key: 'app',
    title: 'App 自动化',
    description: '移动端自动化测试的 CI 触发与设备调度（规划中）。',
    status: 'coming',
  },
]

export interface InvokeOptDoc {
  opt: string
  aliases?: string
  targetId: string
  description: string
  returns?: string
}

export const API_INVOKE_OPTS: InvokeOptDoc[] = [
  { opt: 'ping', description: '健康检查', targetId: '—' },
  {
    opt: 'runrequest',
    aliases: 'run_interface',
    targetId: 'request_id',
    description: '执行单个接口',
    returns: 'run_log_id',
  },
  {
    opt: 'runcollection',
    aliases: 'run_collection',
    targetId: 'collection_id',
    description: '执行接口集合',
  },
  {
    opt: 'runtestcase',
    aliases: 'run_test_case',
    targetId: 'test_case_id',
    description: '执行接口用例',
  },
  {
    opt: 'runbatch',
    aliases: 'run_batch',
    targetId: 'batch_id',
    description: '执行批量回归作业（异步）',
    returns: 'execution_id',
  },
  {
    opt: 'runplan',
    aliases: 'run_plan',
    targetId: 'plan_id',
    description: '执行回归计划（异步）',
    returns: 'execution_id',
  },
  {
    opt: 'runstatus',
    aliases: 'progress',
    targetId: 'run_log_id',
    description: '查询单条执行进度',
  },
  {
    opt: 'batchstatus',
    aliases: 'batch_progress',
    targetId: 'execution_id',
    description: '查询批量作业执行进度',
  },
  { opt: 'plan_progress', targetId: 'execution_id', description: '查询计划执行进度' },
  {
    opt: 'cancelbatch',
    aliases: 'cancel_batch',
    targetId: 'execution_id',
    description: '取消批量作业执行',
  },
  {
    opt: 'coordinator_status',
    aliases: 'queue_status',
    targetId: '—',
    description: '查询项目执行队列状态',
  },
]

export type CiSnippetKind = 'curl' | 'jenkins' | 'gitlab'

function toAbsoluteUrl(baseUrl: string): URL {
  if (/^https?:\/\//i.test(baseUrl)) {
    return new URL(baseUrl)
  }
  const origin = typeof window !== 'undefined' ? window.location.origin : 'http://localhost'
  return new URL(baseUrl, origin)
}

export function buildInvokeEndpointPath(): string {
  const root = config.apiBaseUrl.replace(/\/$/, '')
  const path = `${root}${API_AUTOMATION_BASE}/invoke`
  if (/^https?:\/\//i.test(path)) return path
  const origin = typeof window !== 'undefined' ? window.location.origin : ''
  return `${origin}${path}`
}

export function buildInvokeQuery(params: {
  baseUrl: string
  projectId: number
  token: string
  opt: string
  targetId?: number | string
  environmentId?: number
}) {
  const url = toAbsoluteUrl(params.baseUrl)
  url.searchParams.set('project_id', String(params.projectId))
  url.searchParams.set('token', params.token || '${INVOKE_TOKEN}')
  url.searchParams.set('opt', params.opt)
  if (params.targetId != null && params.targetId !== '') {
    url.searchParams.set('target_id', String(params.targetId))
  }
  if (params.environmentId != null) {
    url.searchParams.set('environment_id', String(params.environmentId))
  }
  return url.toString()
}

export function buildCurlSnippet(url: string) {
  return `curl -G '${url}'`
}

export function buildJenkinsSnippet(url: string, pollUrl?: string) {
  const lines = [
    'pipeline {',
    '  agent any',
    '  environment {',
    '    INVOKE_TOKEN = credentials("api-auto-invoke-token")',
    '  }',
    '  stages {',
    "    stage('Trigger API Test') {",
    '      steps {',
    '        script {',
    `          def resp = sh(script: """curl -s -G '${url.replace(/\$\{INVOKE_TOKEN\}/g, "' + INVOKE_TOKEN + '")}'""", returnStdout: true).trim()`,
    '          echo resp',
  ]
  if (pollUrl) {
    lines.push(
      '          // 解析 execution_id / run_log_id 后轮询直至完成',
      `          // sh(script: """curl -s -G '${pollUrl.replace(/\$\{INVOKE_TOKEN\}/g, "' + INVOKE_TOKEN + '")}'""", returnStdout: true)`,
    )
  }
  lines.push('        }', '      }', '    }', '  }', '}')
  return lines.join('\n')
}

export function buildGitlabSnippet(url: string) {
  return [
    'apitest_test:',
    '  stage: test',
    '  script:',
    `    - curl -s -G '${url}'`,
    '  rules:',
    '    - if: $CI_PIPELINE_SOURCE == "merge_request_event"',
  ].join('\n')
}
