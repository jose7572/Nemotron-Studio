import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios'
import { getAuthToken, clearAuth } from '../stores/authStore'

const api = axios.create({
  baseURL: '/api',
  adapter: (config) => (window as any).__localApi(config),
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 120000,
})

// Request interceptor to add auth token
api.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    const token = getAuthToken()
    if (token && config.headers) {
      config.headers.Authorization = `Bearer ${token}`
    }
    return config
  },
  (error) => Promise.reject(error)
)

// Response interceptor for error handling
api.interceptors.response.use(
  (response) => response,
  (error: AxiosError) => {
    if (error.response?.status === 401) {
      clearAuth()
      window.location.href = '/login'
    }
    return Promise.reject(error)
  }
)

export default api

// API endpoints
export const authApi = {
  login: (email: string, password: string) =>
    api.post('/auth/login', new URLSearchParams({ username: email, password }), {
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    }),
  register: (data: { email: string; password: string; full_name?: string }) =>
    api.post('/auth/register', data),
  me: () => api.get('/auth/me'),
  createApiKey: (data: { name: string; expires_days?: number }) =>
    api.post('/auth/api-keys', data),
  listApiKeys: () => api.get('/auth/api-keys'),
  revokeApiKey: (id: number) => api.delete(`/auth/api-keys/${id}`),
  verifyApiKey: (key: string) => api.post('/auth/verify-api-key', { api_key: key }),
}

export const projectsApi = {
  list: (params?: { status?: string; skip?: number; limit?: number }) =>
    api.get('/projects', { params }),
  create: (data: { name: string; description?: string; settings?: Record<string, unknown> }) =>
    api.post('/projects', data),
  get: (id: number) => api.get(`/projects/${id}`),
  update: (id: number, data: Partial<{ name: string; description: string; status: string; settings: Record<string, unknown> }>) =>
    api.patch(`/projects/${id}`, data),
  delete: (id: number, confirm = false) => api.delete(`/projects/${id}`, { params: { confirm } }),
  
  // Agents
  listAgents: (projectId: number) => api.get(`/projects/${projectId}/agents`),
  createAgent: (projectId: number, data: { name: string; agent_type: string; description?: string; system_prompt?: string; configuration?: Record<string, unknown> }) =>
    api.post(`/projects/${projectId}/agents`, data),
  updateAgent: (projectId: number, agentId: number, data: Partial<{ name: string; agent_type: string; description: string; system_prompt: string; configuration: Record<string, unknown> }>) =>
    api.patch(`/projects/${projectId}/agents/${agentId}`, data),
  
  // Tasks
  listTasks: (projectId: number, params?: { status?: string; agent_id?: number }) =>
    api.get(`/projects/${projectId}/tasks`, { params }),
  createTask: (projectId: number, data: { title: string; description?: string; agent_id?: number; priority?: number; input_data?: Record<string, unknown> }) =>
    api.post(`/projects/${projectId}/tasks`, data),
  updateTask: (projectId: number, taskId: number, data: Partial<{ title: string; description: string; agent_id: number; priority: number; input_data: Record<string, unknown> }>) =>
    api.patch(`/projects/${projectId}/tasks/${taskId}`, data),
}

export const chatApi = {
  completion: (data: { project_id: number; agent_id?: number; message: string; stream?: boolean; temperature?: number; max_tokens?: number }) =>
    api.post('/chat/completion', data),
  history: (projectId: number, params?: { limit?: number; offset?: number }) =>
    api.get(`/chat/${projectId}/history`, { params }),
  delegate: (projectId: number, agentId: number, taskDescription: string) =>
    api.post(`/chat/${projectId}/delegate`, { agent_id: agentId, task_description: taskDescription }),
  executeAgentTask: (projectId: number, agentId: number, taskId: number) =>
    api.post(`/chat/${projectId}/agents/${agentId}/execute`, { task_id: taskId }),
}

export const filesApi = {
  tree: (projectId: number, parentId?: number) =>
    api.get(`/files/${projectId}/tree`, { params: { parent_id: parentId } }),
  get: (projectId: number, fileId: number) =>
    api.get(`/files/${projectId}/${fileId}`),
  create: (projectId: number, data: { path: string; name: string; content?: string; mime_type?: string; is_directory?: boolean; parent_id?: number }) =>
    api.post(`/files/${projectId}`, data),
  update: (projectId: number, fileId: number, data: { content?: string; mime_type?: string }) =>
    api.patch(`/files/${projectId}/${fileId}`, data),
  delete: (projectId: number, fileId: number, confirm = false) =>
    api.delete(`/files/${projectId}/${fileId}`, { params: { confirm } }),
  upload: (projectId: number, file: File, parentId?: number) => {
    const formData = new FormData()
    formData.append('file', file)
    return api.post(`/files/${projectId}/upload`, formData, {
      params: { parent_id: parentId },
      headers: { 'Content-Type': 'multipart/form-data' },
    })
  },
  
  // Builds
  listBuilds: (projectId: number) => api.get(`/files/${projectId}/builds`),
  createBuild: (projectId: number, data: { name: string; version?: string; build_type: string; build_command: string }) =>
    api.post(`/files/${projectId}/builds`, data),
}

export const apiKeysApi = {
  list: () => api.get('/auth/api-keys'),
  create: (data: { name: string; expires_days?: number }) =>
    api.post('/auth/api-keys', data),
  revoke: (id: number) => api.delete(`/auth/api-keys/${id}`),
}

export const healthApi = {
  check: () => api.get('/health'),
}