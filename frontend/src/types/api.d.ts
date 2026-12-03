declare namespace Api {
  namespace Common {
    type CommonSearchParams = {
      current?: number | null
      size?: number | null
      page_no?: number | null
      page_size?: number | null
    }
  }

  namespace SystemModule {
    type UserStatus = '0' | '1'
    type UserGender = '0' | '1' | '2'
    type MenuType = 1 | 2 | 3 | 4

    type IdNameItem = {
      id: number
      name: string
      code?: string
    }

    type BatchSetAvailable = {
      ids: number[]
      status: UserStatus | string
    }

    type ChangePasswordForm = {
      old_password: string
      new_password: string
      confirm_password?: string
    }

    type BackendMenu = {
      affix?: boolean
      always_show?: boolean
      children?: BackendMenu[]
      client?: string
      component_path?: string | null
      hidden?: boolean
      icon?: string | null
      id?: number
      keep_alive?: boolean
      name: string
      order?: number
      parent_id?: number | null
      permission?: string | null
      redirect?: string | null
      route_name?: string | null
      route_path?: string | null
      status?: string
      title?: string | null
      type: MenuType
    }

    type CurrentUserProfile = User & {
      menus?: BackendMenu[]
    }

    type CurrentUserProfileForm = {
      avatar?: string
      email?: string
      gender?: UserGender
      mobile?: string
      name?: string
    }

    type UserSearchParams = Common.CommonSearchParams & {
      username?: string
      name?: string
      mobile?: string
      email?: string
      gender?: UserGender
      dept_id?: number
      status?: UserStatus | string
    }

    type User = {
      id: number
      username: string
      name: string
      mobile?: string | null
      email?: string | null
      gender?: UserGender | null
      status?: UserStatus | string | null
      avatar?: string | null
      dept_id?: number | null
      dept_name?: string | null
      dept?: IdNameItem | null
      roles?: IdNameItem[]
      positions?: IdNameItem[]
      description?: string | null
      is_superuser?: boolean
      last_login?: string | null
      created_time?: string
      updated_time?: string
    }

    type UserForm = {
      username: string
      name: string
      mobile?: string
      email?: string
      gender?: UserGender
      status?: UserStatus | string
      dept_id?: number | null
      role_ids?: number[]
      position_ids?: number[]
      password?: string
      description?: string
    }

    type Menu = {
      id: number
      name: string
      type: MenuType
      permission?: string | null
      parent_id?: number | null
      order?: number
      status?: string
      children?: Menu[]
      icon?: string | null
      route_name?: string | null
      route_path?: string | null
      component_path?: string | null
      redirect?: string | null
      keep_alive?: boolean
      hidden?: boolean
      always_show?: boolean
      affix?: boolean
      title?: string | null
      client?: string | null
      params?: unknown
      description?: string | null
      created_time?: string | null
      updated_time?: string | null
    }

    type RoleSearchParams = Common.CommonSearchParams & {
      name?: string
      status?: UserStatus | string
    }

    type Role = {
      id: number
      name: string
      code: string
      order?: number
      data_scope?: number
      status?: UserStatus | string | null
      description?: string | null
      menus?: Menu[]
      depts?: IdNameItem[]
      created_time?: string
      updated_time?: string
    }

    type RoleForm = {
      name: string
      code: string
      order?: number
      data_scope?: number
      status?: UserStatus | string
      description?: string
    }

    type RolePermissionSetting = {
      data_scope: number
      role_ids: number[]
      menu_ids: number[]
      dept_ids?: number[]
    }

    type PositionSearchParams = Common.CommonSearchParams & {
      name?: string
      status?: UserStatus | string
    }

    type Position = {
      id: number
      name: string
      order?: number
      status?: UserStatus | string | null
      description?: string | null
      created_time?: string
      updated_time?: string
    }

    type PositionForm = {
      name: string
      order?: number
      status?: UserStatus | string
      description?: string
    }

    type DeptSearchParams = {
      name?: string
      status?: UserStatus | string
    }

    type Dept = {
      id: number
      name: string
      code?: string
      order?: number
      leader?: string | null
      phone?: string | null
      email?: string | null
      parent_id?: number | null
      parent_name?: string | null
      status?: UserStatus | string | null
      description?: string | null
      created_time?: string
      updated_time?: string
      children?: Dept[]
    }

    type DeptForm = {
      name: string
      code: string
      order?: number
      leader?: string
      phone?: string
      email?: string
      parent_id?: number | null
      status?: UserStatus | string
      description?: string
    }

    type DictType = {
      id: number
      dict_name: string
      dict_type: string
      status?: UserStatus | string | null
      description?: string | null
      created_time?: string
      updated_time?: string
    }

    type DictTypeSearchParams = Common.CommonSearchParams & {
      dict_name?: string
      dict_type?: string
      status?: UserStatus | string
    }

    type DictTypeForm = {
      dict_name: string
      dict_type: string
      status?: UserStatus | string
      description?: string
    }

    type DictData = {
      id: number
      dict_sort?: number
      dict_label: string
      dict_value: string
      dict_type: string
      dict_type_id: number
      css_class?: string | null
      list_class?: string | null
      is_default?: boolean
      status?: UserStatus | string | null
      description?: string | null
      created_time?: string
      updated_time?: string
    }

    type DictDataSearchParams = Common.CommonSearchParams & {
      dict_label?: string
      dict_type?: string
      dict_type_id?: number
      status?: UserStatus | string
    }

    type DictDataForm = {
      dict_sort: number
      dict_label: string
      dict_value: string
      dict_type: string
      dict_type_id: number
      css_class?: string
      list_class?: string
      is_default?: boolean
      status?: UserStatus | string
      description?: string
    }

    type ParamSearchParams = Common.CommonSearchParams & {
      config_name?: string
      config_key?: string
      config_type?: boolean
      status?: UserStatus | string
    }

    type Param = {
      id: number
      config_name: string
      config_key: string
      config_value?: string | null
      config_type?: boolean
      status?: UserStatus | string | null
      description?: string | null
      created_time?: string
      updated_time?: string
    }

    type ParamForm = {
      config_name: string
      config_key: string
      config_value?: string
      config_type?: boolean
      status?: UserStatus | string
      description?: string
    }

    type Log = {
      id: number
      type?: number
      request_path?: string | null
      request_method?: string | null
      request_ip?: string | null
      login_location?: string | null
      request_browser?: string | null
      request_os?: string | null
      response_code?: number | null
      request_payload?: string | null
      response_json?: string | null
      process_time?: string | null
      status?: string | null
      description?: string | null
      created_time?: string
      updated_time?: string
    }

    type LogSearchParams = Common.CommonSearchParams & {
      type?: number
      request_path?: string
      request_method?: string
      request_ip?: string
      response_code?: number
      created_time?: string[]
      created_id?: number
    }

    type NoticeSearchParams = Common.CommonSearchParams & {
      notice_title?: string
      notice_type?: string
      status?: UserStatus | string
      created_time?: string[]
    }

    type Notice = {
      id: number
      notice_title: string
      notice_type?: string
      notice_content?: string | null
      status?: UserStatus | string | null
      description?: string | null
      created_time?: string
      updated_time?: string
    }

    type NoticeForm = {
      notice_title: string
      notice_type: string
      notice_content: string
      status?: UserStatus | string
      description?: string
    }

    type CacheMonitor = {
      command_stats?: { name: string; value: string }[]
      db_size?: number
      info?: Record<string, unknown>
    }

    type CacheInfo = {
      cache_key: string
      cache_name: string
      cache_value?: unknown
      remark?: string | null
    }

    type ServerCpu = {
      cpu_num: number
      used: number
      sys: number
      free: number
    }

    type ServerMemory = {
      total: string
      used: string
      free: string
      usage: number
    }

    type ServerSys = {
      computer_ip: string
      computer_name: string
      os_arch: string
      os_name: string
      user_dir: string
    }

    type ServerPython = {
      name: string
      version: string
      start_time: string
      run_time: string
      home: string
      memory_used: string
      memory_usage: number
      memory_total: string
      memory_free: string
    }

    type ServerDisk = {
      dir_name: string
      sys_type_name: string
      type_name: string
      total: string
      used: string
      free: string
      usage: number
    }

    type ServerMonitor = {
      cpu: ServerCpu
      mem: ServerMemory
      py: ServerPython
      sys: ServerSys
      disks: ServerDisk[]
    }

    type OnlineUser = {
      session_id: string
      user_id?: number
      name?: string
      user_name?: string
      ipaddr?: string | null
      login_location?: string | null
      browser?: string | null
      os?: string | null
      login_time?: string | null
      login_type?: string | null
    }

    type OnlineSearchParams = Common.CommonSearchParams & {
      name?: string
      ipaddr?: string
      login_location?: string
    }

    type ResourceSearchParams = Common.CommonSearchParams & {
      name?: string
      path?: string
    }

    type Resource = {
      name: string
      file_url: string
      relative_path?: string
      is_file?: boolean
      is_dir?: boolean
      size?: number | null
      created_time?: string | null
      modified_time?: string | null
      is_hidden?: boolean
    }

    type ResourceMoveForm = {
      source_path: string
      target_path: string
      overwrite?: boolean
    }

    type ResourceRenameForm = {
      old_path: string
      new_name: string
    }

    type ResourceCreateDirForm = {
      parent_path: string
      dir_name: string
    }

    type FileSearchParams = Common.CommonSearchParams & {
      name?: string
      file_type?: string
      storage_type?: string
      folder?: string
    }

    type FileItem = {
      id: number
      name: string
      file_url?: string
      file_type?: string
      storage_type?: string
      size?: number
      folder?: string
      created_time?: string
      [key: string]: unknown
    }
  }

  namespace ProjectModule {
    type EntityBase = {
      id: number
      status?: string
      description?: string | null
      created_time?: string
      updated_time?: string
    }

    type Project = EntityBase & {
      name: string
      code: string
      project_status?: string
      owner_id?: number | null
      start_date?: string | null
      end_date?: string | null
      sort_order?: number
    }

    type Requirement = EntityBase & {
      project_id: number
      iteration_id?: number | null
      parent_id?: number | null
      title: string
      code: string
      requirement_type?: string
      priority?: string
      requirement_status?: string
      assignee_id?: number | null
      content?: string | null
      acceptance_criteria?: string | null
      sort_order?: number
    }

    type Iteration = EntityBase & {
      project_id: number
      version_id?: number | null
      name: string
      code: string
      iteration_status?: string
      start_date?: string | null
      end_date?: string | null
      goal?: string | null
    }

    type Task = EntityBase & {
      project_id: number
      requirement_id?: number | null
      iteration_id?: number | null
      title: string
      code: string
      task_status?: string
      priority?: string
      assignee_id?: number | null
      due_date?: string | null
      estimate_hours?: number | null
      actual_hours?: number | null
    }

    type Version = EntityBase & {
      project_id: number
      name: string
      code: string
      version_status?: string
      release_date?: string | null
      change_log?: string | null
      is_current?: boolean
    }

    type Defect = EntityBase & {
      project_id: number
      requirement_id?: number | null
      test_case_id?: number | null
      iteration_id?: number | null
      test_plan_id?: number | null
      title: string
      code: string
      severity?: string
      priority?: string
      defect_status?: string
      reporter_id?: number | null
      assignee_id?: number | null
      cc_ids?: number[] | null
      environment?: string | null
      steps_to_reproduce?: string | null
      resolution?: string | null
      found_version_id?: number | null
      fixed_version_id?: number | null
    }

    type TestCase = EntityBase & {
      project_id: number
      requirement_id?: number | null
      module_id?: number | null
      title: string
      code: string
      case_type?: string
      priority?: string
      precondition?: string | null
      steps?: unknown
      expected_result?: string | null
      case_status?: string
      automation_status?: string
      execution_result?: string | null
      executor_id?: number | null
    }

    type TestPlan = EntityBase & {
      project_id: number
      iteration_id?: number | null
      version_id?: number | null
      name: string
      code: string
      plan_status?: string
      owner_id?: number | null
      start_date?: string | null
      end_date?: string | null
      scope_description?: string | null
      test_cases?: TestCase[]
      defects?: Defect[]
    }

    type DashboardChartItem = {
      name: string
      value: number
    }

    type DashboardOverview = {
      kpis: {
        total_cases: number
        reviewed_cases: number
        exec_count: number
        pass_rate: number
        total_defects: number
        trends: {
          cases: number
          reviewed: number
          exec: number
          pass: number
          defects: number
        }
      }
      exec_dist: DashboardChartItem[]
      priority_dist: DashboardChartItem[]
      defect_dist: DashboardChartItem[]
      pass_trend: {
        dates: string[]
        rates: number[]
      }
      project_rows: {
        id: number
        name: string
        case_count: number
        exec_count: number
        pass_rate: number
        defect_count: number
        owner_name: string
      }[]
      todos: {
        review: number
        pending: number
        defect: number
        plan: number
      }
      activities: {
        id: string
        user_name: string
        avatar?: string | null
        action: string
        module: string
        time: string
        time_label: string
      }[]
    }
  }

  /** 平台通用评论 */
  namespace CommentModule {
    type Attachment = {
      name: string
      origin_name: string
      url: string
      path?: string | null
      size?: number | null
      content_type?: string | null
    }

    type Author = {
      id?: number | null
      name?: string | null
      username?: string | null
      avatar?: string | null
    }

    type Comment = {
      id: number
      entity_type: string
      entity_id: number
      parent_id?: number | null
      root_id?: number | null
      content: string
      attachments?: Attachment[]
      author?: Author | null
      reply_to?: Author | null
      replies?: Comment[]
      can_edit?: boolean
      can_delete?: boolean
      created_time?: string
      updated_time?: string
      created_id?: number | null
    }

    type CommentTree = {
      entity_type: string
      entity_id: number
      total: number
      items: Comment[]
    }
  }
}
