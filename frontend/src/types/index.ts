export interface User {
  id: number
  email: string
  full_name: string | null
  role: 'admin' | 'user'
  is_active: boolean
  created_at: string
  updated_at: string | null
}

export interface Project {
  id: number
  name: string
  description: string | null
  status: 'active' | 'archived' | 'deleted'
  settings: Record<string, unknown>
  created_at: string
  updated_at: string | null
  agent_count?: number
  task_count?: number
}

export type AgentType = 'director' | 'designer' | 'modeler' | 'programmer' | 'organizer'

export interface Agent {
  id: number
  name: string
  agent_type: AgentType
  description: string | null
  system_prompt: string | null
  status: 'idle' | 'working' | 'waiting' | 'error'
  current_task_id: number | null
  configuration: Record<string, unknown>
  created_at: string
  updated_at: string | null
}

export type TaskStatus = 'pending' | 'in_progress' | 'completed' | 'failed' | 'cancelled'

export interface Task {
  id: number
  title: string
  description: string | null
  status: TaskStatus
  priority: number
  agent_id?: number | undefined
  input_data: Record<string, unknown>
  output_data: Record<string, unknown>
  error_message: string | null
  started_at: string | null
  completed_at: string | null
  created_at: string
  updated_at: string | null
}

export interface ChatMessage {
  id: number
  role: 'user' | 'assistant' | 'system'
  content: string
  metadata: Record<string, unknown>
  agent_id?: number | undefined
  created_at: string
}

export interface ProjectFile {
  id: number
  path: string
  name: string
  content: string | null
  mime_type: string
  size: number
  is_directory: boolean
  parent_id: number | null
  created_at: string
  updated_at: string | null
}

export type BuildStatus = 'pending' | 'building' | 'success' | 'failed'

export interface Build {
  id: number
  name: string
  version: string | null
  status: BuildStatus
  build_type: string
  output_path: string | null
  logs: string | null
  error_message: string | null
  started_at: string | null
  completed_at: string | null
  created_at: string
}

export interface APIKey {
  id: number
  name: string
  key_prefix: string
  is_active: boolean
  created_at: string
  expires_at: string | null
  key?: string
}

export interface Toast {
  id: string
  type: 'success' | 'error' | 'warning' | 'info'
  title: string
  message?: string
  duration?: number
}