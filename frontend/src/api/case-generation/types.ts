export interface CaseGenerationTestType {
  value: string
  label: string
  framework: string
}

export interface CaseGenerationAdoptTarget {
  value: string
  label: string
}

export interface CaseGenerationKnowledgeDataset {
  dataset_id: string
  name: string
  description?: string | null
  document_count?: number | null
}

export interface CaseGenerationBootstrap {
  test_types: CaseGenerationTestType[]
  adopt_targets: CaseGenerationAdoptTarget[]
  max_upload_mb: number
  supported_extensions: string[]
  ai_model_ready: boolean
  default_ai_model?: string | null
  knowledge_datasets: CaseGenerationKnowledgeDataset[]
}

export interface CaseGenerationUploadResult {
  file_name: string
  file_path: string
  text_preview: string
  char_count: number
}

export interface CaseGenerationTask {
  id: number
  project_id: number
  requirement_id?: number | null
  module_id?: number | null
  title: string
  test_type: string
  source_type: string
  source_text?: string | null
  source_file_name?: string | null
  source_file_path?: string | null
  knowledge_dataset_ids?: string[] | null
  task_status: string
  error_message?: string | null
  ai_model?: string | null
  case_count: number
  adopted_count: number
  created_time?: string
  updated_time?: string
}

export interface CaseGenerationDraft {
  id: number
  task_id: number
  project_id: number
  title: string
  code_suggestion?: string | null
  priority: string
  category: string
  test_type: string
  preconditions?: string[] | null
  steps?: Array<{
    step_number?: number
    action?: string
    expected_result?: string
    test_data?: string
  }> | null
  expected_result?: string | null
  tags?: string[] | null
  content?: {
    generation_mode?: 'automation' | 'manual'
    automation_steps?: Array<Record<string, unknown>>
    base_url?: string
    method?: string
    path?: string
    [key: string]: unknown
  } | null
  draft_status: string
  adopted_case_id?: number | null
  adopted_target?: string | null
  adopted_ref_id?: number | null
}
