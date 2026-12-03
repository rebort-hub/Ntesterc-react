type BackendRole = {
  code?: string
  menus?: BackendMenu[]
}

type BackendMenu = {
  children?: BackendMenu[]
  permission?: string | null
}

export type BackendCurrentUser = {
  id?: number
  is_superuser?: boolean
  menus?: BackendMenu[]
  name?: string
  roles?: BackendRole[]
  username?: string
}

export type BackendLoginToken = {
  access_token: string
  refresh_token: string
}

export type BackendCaptcha = {
  enable: boolean
  img_base: string
  key: string
}

function collectPermissions(menus: BackendMenu[]): string[] {
  const set = new Set<string>()

  function walk(items: BackendMenu[]) {
    items.forEach((item) => {
      if (item.permission) set.add(item.permission)
      if (item.children?.length) walk(item.children)
    })
  }

  walk(menus)
  return [...set]
}

function collectRoleMenuPermissions(roles: BackendRole[] | undefined): string[] {
  const menus = (roles ?? []).flatMap((role) => role.menus ?? [])
  return collectPermissions(menus)
}

export function mapBackendLoginToken(data: BackendLoginToken) {
  return {
    access_token: data.access_token,
    refresh_token: data.refresh_token,
  }
}

export function mapBackendCaptcha(data: BackendCaptcha) {
  return {
    enable: data.enable,
    img_base: data.img_base,
    key: data.key,
  }
}

export function mapBackendUserToAuthInfo(data: BackendCurrentUser) {
  const menus = data.menus ?? []
  const roleMenus = collectRoleMenuPermissions(data.roles)
  const permissions = [...new Set([...collectPermissions(menus), ...roleMenus])]

  return {
    id: data.id,
    username: data.username ?? '',
    name: data.name ?? data.username ?? '',
    is_superuser: data.is_superuser,
    roles: data.roles,
    menus: data.menus,
    permissions,
  }
}
