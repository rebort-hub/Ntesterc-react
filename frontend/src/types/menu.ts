export interface BackendMenu {
  id?: number | string;
  name?: string;
  title?: string;
  type?: number;
  route_path?: string;
  component_path?: string;
  route_name?: string;
  icon?: string;
  redirect?: string;
  hidden?: boolean;
  keep_alive?: boolean;
  children?: BackendMenu[] | null;
}
