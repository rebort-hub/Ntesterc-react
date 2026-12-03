import type { UseFormReturn } from 'react-hook-form'
import Input from '@ntestercui/Input'
import Textarea from '@ntestercui/Textarea'
import FormField from '@/components/business/FormField'
import type { ProjectFormWithIntegration } from '../../utils/projectSettings'

interface ProjectIntegrationFieldsProps {
  form: UseFormReturn<ProjectFormWithIntegration>
  showDescription?: boolean
}

export function ProjectIntegrationFields({
  form,
  showDescription = true,
}: ProjectIntegrationFieldsProps) {
  const { register } = form

  return (
    <>
      <FormField name="项目名称" required>
        <Input {...register('name', { required: true })} placeholder="如：订单中心" />
      </FormField>
      {showDescription ? (
        <FormField name="描述">
          <Textarea {...register('description')} rows={2} placeholder="项目说明（可选）" />
        </FormField>
      ) : null}
      <FormField name="本地项目路径">
        <Input
          {...register('local_project_path')}
          placeholder="如：D:\workspace\my-api 或 /data/projects/my-api"
        />
      </FormField>
      <FormField name="Swagger / OpenAPI 地址">
        <Input
          {...register('swagger_url')}
          placeholder="https://petstore.swagger.io/v2/swagger.json"
        />
      </FormField>
      <FormField name="代码仓库地址">
        <Input
          {...register('repo_path')}
          placeholder="如：https://github.com/org/repo.git"
        />
      </FormField>
    </>
  )
}
