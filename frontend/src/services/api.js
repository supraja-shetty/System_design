
const BASE_URL = '/api';
const TOKEN_KEY = 'auth_token';

export const getToken = () => localStorage.getItem(TOKEN_KEY);

export const setToken = (token) => {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
};

async function apiRequest(path, options = {}) {
  const token = getToken();

  const response = await fetch(`${BASE_URL}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers
    }
  });

  if (response.status === 401 && token && path !== '/auth/login') {
    setToken(null);
    window.dispatchEvent(new Event('auth-logout'));
  }

  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new Error(error.detail || `Request failed (${response.status})`);
  }

  return response.status === 204 ? null : response.json();
}

export const api = {
  // Authentication
  login: (data) =>
    apiRequest('/auth/login', {
      method: 'POST',
      body: JSON.stringify(data)
    }),

  me: () => apiRequest('/auth/me'),

  changePassword: (data) =>
    apiRequest('/auth/change-password', {
      method: 'POST',
      body: JSON.stringify(data)
    }),

  logout: () =>
    apiRequest('/auth/logout', { method: 'POST' }),

  employeeLogins: () =>
    apiRequest('/auth/employee-logins'),

  saveEmployeeLogin: (id, data) =>
    apiRequest(`/auth/employee-logins/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data)
    }),

  removeEmployeeLogin: (id) =>
    apiRequest(`/auth/employee-logins/${id}`, {
      method: 'DELETE'
    }),

  // Dashboard
  dashboard: () => apiRequest('/dashboard'),

  // Projects
  projects: () => apiRequest('/projects'),

  createProject: (data) =>
    apiRequest('/projects', {
      method: 'POST',
      body: JSON.stringify(data)
    }),

  updateProject: (id, data) =>
    apiRequest(`/projects/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data)
    }),

  deleteProject: (id) =>
    apiRequest(`/projects/${id}`, {
      method: 'DELETE'
    }),

  // Employees
  employees: () => apiRequest('/employees'),

  createEmployee: (data) =>
    apiRequest('/employees', {
      method: 'POST',
      body: JSON.stringify(data)
    }),

  // Tasks
  tasks: (params = {}) =>
    apiRequest(`/tasks?${new URLSearchParams(params)}`),

  createTask: (data) =>
    apiRequest('/tasks', {
      method: 'POST',
      body: JSON.stringify(data)
    }),

  updateTask: (id, data) =>
    apiRequest(`/tasks/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data)
    }),

  deleteTask: (id) =>
    apiRequest(`/tasks/${id}`, {
      method: 'DELETE'
    }),

  // Notifications
  notifications: () =>
    apiRequest('/notifications'),

  unreadNotificationCount: () =>
    apiRequest('/notifications/unread-count'),

  markNotificationRead: (id) =>
    apiRequest(`/notifications/${id}/read`, {
      method: 'PUT'
    }),

  markAllNotificationsRead: () =>
    apiRequest('/notifications/read-all', {
      method: 'PUT'
    }),

  deleteNotification: (id) =>
    apiRequest(`/notifications/${id}`, {
      method: 'DELETE'
    }),

  // Issue Management
  issues: () =>
    apiRequest('/issues'),

  createIssue: (data) =>
    apiRequest('/issues', {
      method: 'POST',
      body: JSON.stringify(data)
    }),

  updateIssue: (id, data) =>
    apiRequest(`/issues/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data)
    }),

  deleteIssue: (id) =>
    apiRequest(`/issues/${id}`, {
      method: 'DELETE'
    })
};
