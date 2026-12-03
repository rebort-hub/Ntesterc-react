import { useCallback, useEffect, useState } from 'react'
import { ApiAutoToolAPI } from '@/api/apitest'

import { useForm } from 'react-hook-form'
import { Button } from '@ntestercui/Button'
import Input from '@ntestercui/Input'
import FormField from '@/components/business/FormField'
import toast from '@/utils/core/toast'
import {
  loadProjectIntegrationSettings,
  saveProjectIntegrationSettings,
} from '../../utils/projectSettings'

const SWAGGER_LS_PREFIX = 'apitest-swagger:'

function swaggerStorageKey(pid: number) {
  return `${SWAGGER_LS_PREFIX}${pid}`
}

function readLegacySwaggerStorage(projectId: number): { url: string; bearer: string } {
  try {
    const raw = localStorage.getItem(swaggerStorageKey(projectId))
    if (!raw) return { url: '', bearer: '' }
    const j = JSON.parse(raw) as { url?: string; bearer?: string }
    return {
      url: typeof j.url === 'string' ? j.url : '',
      bearer: typeof j.bearer === 'string' ? j.bearer : '',
    }
  } catch {
    return { url: '', bearer: '' }
  }
}

interface SwaggerForm {
  url: string
  bearer: string
}

export function SwaggerUrlPanel({
  projectId,
  reloadToken,
}: {
  projectId: number
  reloadToken?: number
}) {
  const [submitting, setSubmitting] = useState(false)
  const [loading, setLoading] = useState(true)
  const form = useForm<SwaggerForm>({ defaultValues: { url: '', bearer: '' } })

  const loadSettings = useCallback(async () => {
    setLoading(true)
    try {
      const integration = await loadProjectIntegrationSettings(projectId)
      let url = integration.swagger_url
      let bearer = integration.swagger_bearer
      if (!url) {
        const legacy = readLegacySwaggerStorage(projectId)
        url = legacy.url
        bearer = bearer || legacy.bearer
        if (url) {
          await saveProjectIntegrationSettings(projectId, { swagger_url: url, swagger_bearer: bearer })
        }
      }
      form.reset({ url, bearer })
    } catch {
      const legacy = readLegacySwaggerStorage(projectId)
      form.reset({ url: legacy.url, bearer: legacy.bearer })
    } finally {
      setLoading(false)
    }
  }, [form, projectId])

  useEffect(() => {
    void loadSettings()
  }, [loadSettings, reloadToken])

  const persist = async (values: SwaggerForm) => {
    try {
      await saveProjectIntegrationSettings(projectId, {
        swagger_url: values.url.trim(),
        swagger_bearer: values.bearer.trim(),
      })
      localStorage.setItem(
        swaggerStorageKey(projectId),
        JSON.stringify({ url: values.url || '', bearer: values.bearer || '' }),
      )
    } catch {
      /* ignore */
    }
  }

  const submit = form.handleSubmit(async (values) => {
    if (!values.url.trim()) {
      toast.error('请填写 Swagger / OpenAPI URL')
      return
    }
    await persist(values)
    setSubmitting(true)
    try {
      await ApiAutoToolAPI.importSwaggerUrl({
        project_id: projectId,
        url: values.url.trim(),
        bearer_token: values.bearer.trim() || undefined,
        environment_name: 'swagger-url',
      })
      toast.success('拉取并导入完成')
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '导入失败')
    } finally {
      setSubmitting(false)
    }
  })

  if (loading) {
    return <div className="api-swurl-page api-swurl-page--loading">加载配置…</div>
  }

  return (
    <div className="api-swurl-page">
      <p className="api-swurl-page__hint">
        地址保存在项目全局配置中，与「新建项目 / 项目设置」中的 Swagger 地址同步，无需每次填写。
      </p>
      <form className="api-swurl-form" onSubmit={(e) => void submit(e)}>
        <FormField name="URL" required>
          <Input
            {...form.register('url', { required: true })}
            placeholder="https://petstore.swagger.io/v2/swagger.json"
            onBlur={() => void persist(form.getValues())}
          />
        </FormField>
        <FormField name="Bearer">
          <Input
            {...form.register('bearer')}
            type="password"
            placeholder="可选 Bearer Token"
            onBlur={() => void persist(form.getValues())}
          />
        </FormField>
        <FormField name=" ">
          <Button type="submit" colors="primary" loading={submitting}>
            拉取并导入
          </Button>
        </FormField>
      </form>
    </div>
  )
}
