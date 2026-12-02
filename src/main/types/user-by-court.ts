export interface FlatAppAccess {
  court_id: string;
  last_access: string;
  role_name: string;
  active: boolean;
}

export interface UserBasicAccessInfo {
  access: FlatAppAccess;
  first_name: string;
  last_name: string;
  email: string;
  user_id: string;
}
