interface Option {
  label: string
  value: string | boolean
}

interface MenuForm {
  name: string
  title: string
  type: number
  icon: string
  order: number
  permission: string
  route_name: string
  route_path: string
  component_path: string
  redirect: string
  parent_id?: number
  keep_alive: boolean
  hidden: boolean
  always_show: boolean
  params: any[]
  affix: boolean
  status: string
  description: string
  client: string
}

/** 菜单类型 */
export const MenuTypeEnum = {
  CATALOG: 1,
  MENU: 2,
  BUTTON: 3,
  EXTLINK: 4,
} as const

export const MenuClientEnum = {
  PC: 'pc',
  APP: 'app',
} as const

export const MENU_TYPE_LABELS: Record<number, string> = {
  [MenuTypeEnum.CATALOG]: '目录',
  [MenuTypeEnum.MENU]: '菜单',
  [MenuTypeEnum.BUTTON]: '按钮',
  [MenuTypeEnum.EXTLINK]: '外链',
}

export const MENU_TYPE_TAG_COLORS: Record<number, string> = {
  [MenuTypeEnum.CATALOG]: 'orange',
  [MenuTypeEnum.MENU]: 'green',
  [MenuTypeEnum.BUTTON]: 'red',
  [MenuTypeEnum.EXTLINK]: 'blue',
}

export const MENU_STATUS_OPTIONS: Option[] = [
  { label: '启用', value: '0' },
  { label: '停用', value: '1' },
]

export const DEFAULT_MENU_FORM: MenuForm = {
  name: '',
  title: '',
  type: MenuTypeEnum.CATALOG,
  icon: '',
  order: 1,
  permission: '',
  route_name: '',
  route_path: '',
  component_path: '',
  redirect: '',
  parent_id: undefined,
  keep_alive: false,
  hidden: false,
  always_show: false,
  params: [],
  affix: false,
  status: '0',
  description: '',
  client: MenuClientEnum.PC,
}

export function typesAllowedUnderParent(parentType: number): number[] {
  switch (parentType) {
    case MenuTypeEnum.CATALOG:
      return [MenuTypeEnum.CATALOG, MenuTypeEnum.MENU, MenuTypeEnum.EXTLINK]
    case MenuTypeEnum.MENU:
      return [MenuTypeEnum.BUTTON]
    case MenuTypeEnum.BUTTON:
    case MenuTypeEnum.EXTLINK:
      return []
    default:
      return [MenuTypeEnum.CATALOG, MenuTypeEnum.MENU, MenuTypeEnum.EXTLINK]
  }
}
