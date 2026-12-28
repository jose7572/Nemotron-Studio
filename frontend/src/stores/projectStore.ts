import { create } from 'zustand'
import { projectsApi, chatApi, filesApi } from '../lib/api'
import type { Project, Agent, Task, ChatMessage, ProjectFile, Build } from '../types'

interface ProjectState {
  // Projects list
  projects: Project[]
  // Current project
  currentProject: Project | null
  agents: Agent[]
  tasks: Task[]
  chatMessages: ChatMessage[]
  files: ProjectFile[]
  builds: Build[]

  // UI State
  sidebarOpen: boolean
  activeTab: 'chat' | 'debate' | 'agents' | 'tasks' | 'files' | 'builds' | 'settings'
  selectedAgent: Agent | null
  selectedTask: Task | null
  selectedFile: ProjectFile | null
  
  // Loading states
  isLoadingProject: boolean
  isLoadingAgents: boolean
  isLoadingTasks: boolean
  isLoadingChat: boolean
  isLoadingFiles: boolean
  isLoadingBuilds: boolean
  
  // Chat streaming
  isStreaming: boolean
  streamBuffer: string
  
  // Actions
  setCurrentProject: (project: Project | null) => void
  fetchProjects: () => Promise<void>
  fetchProject: (id: number) => Promise<void>
  fetchAgents: (projectId: number) => Promise<void>
  fetchTasks: (projectId: number) => Promise<void>
  fetchChatHistory: (projectId: number) => Promise<void>
  fetchFiles: (projectId: number, parentId?: number) => Promise<void>
  fetchBuilds: (projectId: number) => Promise<void>
  
  createAgent: (projectId: number, data: { name: string; agent_type: string; description?: string }) => Promise<Agent>
  updateAgent: (projectId: number, agentId: number, data: any) => Promise<void>
  
  createTask: (projectId: number, data: { title: string; description?: string; agent_id?: number; priority?: number }) => Promise<Task>
  updateTask: (projectId: number, taskId: number, data: any) => Promise<void>
  
  sendChatMessage: (projectId: number, agentId: number | undefined, message: string) => Promise<void>
  streamChatMessage: (projectId: number, agentId: number | undefined, message: string) => AsyncGenerator<string>
  
  delegateTask: (projectId: number, agentId: number, description: string) => Promise<void>
  executeAgentTask: (projectId: number, agentId: number, taskId: number) => Promise<void>
  
  createFile: (projectId: number, data: { path: string; name: string; content?: string; is_directory?: boolean; parent_id?: number }) => Promise<ProjectFile>
  updateFile: (projectId: number, fileId: number, content: string) => Promise<void>
  deleteFile: (projectId: number, fileId: number) => Promise<void>
  
  createBuild: (projectId: number, data: { name: string; build_type: string; build_command: string; version?: string }) => Promise<Build>
  
  // UI Actions
  toggleSidebar: () => void
  setActiveTab: (tab: ProjectState['activeTab']) => void
  setSelectedAgent: (agent: Agent | null) => void
  setSelectedTask: (task: Task | null) => void
  setSelectedFile: (file: ProjectFile | null) => void
  
  // Real-time updates
  addChatMessage: (message: ChatMessage) => void
  updateTaskStatus: (taskId: number, status: Task['status'], output?: Record<string, unknown>) => void
  updateAgentStatus: (agentId: number, status: Agent['status'], currentTaskId?: number) => void
}

export const useProjectStore = create<ProjectState>((set, get) => ({
  projects: [],
  currentProject: null,
  agents: [],
  tasks: [],
  chatMessages: [],
  files: [],
  builds: [],
  
  sidebarOpen: true,
  activeTab: 'chat',
  selectedAgent: null,
  selectedTask: null,
  selectedFile: null,
  
  isLoadingProject: false,
  isLoadingAgents: false,
  isLoadingTasks: false,
  isLoadingChat: false,
  isLoadingFiles: false,
  isLoadingBuilds: false,
  
  isStreaming: false,
  streamBuffer: '',
  
  setCurrentProject: (project) => set({ currentProject: project }),
  
  fetchProjects: async () => {
    try {
      const response = await projectsApi.list()
      set({ projects: response.data })
    } catch {
      // Error handled by component
    }
  },
  
  fetchProject: async (id) => {
    set({ isLoadingProject: true })
    try {
      const response = await projectsApi.get(id)
      set({ currentProject: response.data, isLoadingProject: false })
    } catch {
      set({ isLoadingProject: false })
    }
  },
  
  fetchAgents: async (projectId) => {
    set({ isLoadingAgents: true })
    try {
      const response = await projectsApi.listAgents(projectId)
      set({ agents: response.data, isLoadingAgents: false })
    } catch {
      set({ isLoadingAgents: false })
    }
  },
  
  fetchTasks: async (projectId) => {
    set({ isLoadingTasks: true })
    try {
      const response = await projectsApi.listTasks(projectId)
      set({ tasks: response.data, isLoadingTasks: false })
    } catch {
      set({ isLoadingTasks: false })
    }
  },
  
  fetchChatHistory: async (projectId) => {
    set({ isLoadingChat: true })
    try {
      const response = await chatApi.history(projectId)
      set({ chatMessages: response.data.reverse(), isLoadingChat: false })
    } catch {
      set({ isLoadingChat: false })
    }
  },
  
  fetchFiles: async (projectId, parentId) => {
    set({ isLoadingFiles: true })
    try {
      const response = await filesApi.tree(projectId, parentId)
      set({ files: response.data, isLoadingFiles: false })
    } catch {
      set({ isLoadingFiles: false })
    }
  },
  
  fetchBuilds: async (projectId) => {
    set({ isLoadingBuilds: true })
    try {
      const response = await filesApi.listBuilds(projectId)
      set({ builds: response.data, isLoadingBuilds: false })
    } catch {
      set({ isLoadingBuilds: false })
    }
  },
  
  createAgent: async (projectId, data) => {
    const response = await projectsApi.createAgent(projectId, data)
    set((state) => ({ agents: [...state.agents, response.data] }))
    return response.data
  },
  
  updateAgent: async (projectId, agentId, data) => {
    await projectsApi.updateAgent(projectId, agentId, data)
    set((state) => ({
      agents: state.agents.map((a) => (a.id === agentId ? { ...a, ...data } : a)),
    }))
  },
  
  createTask: async (projectId, data) => {
    const response = await projectsApi.createTask(projectId, data)
    set((state) => ({ tasks: [response.data, ...state.tasks] }))
    return response.data
  },
  
  updateTask: async (projectId, taskId, data) => {
    await projectsApi.updateTask(projectId, taskId, data)
    set((state) => ({
      tasks: state.tasks.map((t) => (t.id === taskId ? { ...t, ...data } : t)),
    }))
  },
  
  sendChatMessage: async (projectId, agentId, message) => {
    const { chatMessages } = get()
    const userMessage: ChatMessage = {
      id: Date.now(),
      role: 'user',
      content: message,
      metadata: {},
      agent_id: agentId,
      created_at: new Date().toISOString(),
    }
    set({ chatMessages: [...chatMessages, userMessage] })
    
    try {
      await chatApi.completion({ project_id: projectId, agent_id: agentId, message, stream: false })
    } catch {
      // Error handled by stream version
    }
  },
  
  streamChatMessage: async function* (projectId, agentId, message) {
    set({ isStreaming: true, streamBuffer: '' })
    
    const { chatMessages } = get()
    const userMessage: ChatMessage = {
      id: Date.now(),
      role: 'user',
      content: message,
      metadata: {},
      agent_id: agentId,
      created_at: new Date().toISOString(),
    }
    set({ chatMessages: [...chatMessages, userMessage] })
    
    try {
      const response = await chatApi.completion({
        project_id: projectId,
        agent_id: agentId,
        message,
        stream: true,
      })
      
      // Handle streaming response
      const reader = response.data.getReader()
      const decoder = new TextDecoder()
      let buffer = ''
      
      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        
        buffer += decoder.decode(value, { stream: true })
        const lines = buffer.split('\n')
        buffer = lines.pop() || ''
        
        for (const line of lines) {
          if (line.startsWith('data: ')) {
            const data = line.slice(6)
            if (data === '[DONE]') continue
            
            try {
              const parsed = JSON.parse(data)
              if (parsed.content) {
                set((state) => ({
                  streamBuffer: state.streamBuffer + parsed.content,
                }))
                yield parsed.content
              }
              if (parsed.done) {
                // Create assistant message
                const assistantMessage: ChatMessage = {
                  id: parsed.message_id || Date.now() + 1,
                  role: 'assistant',
                  content: get().streamBuffer,
                  metadata: { agent_type: agentId ? 'agent' : 'director' },
                  agent_id: agentId,
                  created_at: new Date().toISOString(),
                }
                set((state) => ({
                  chatMessages: [...state.chatMessages, assistantMessage],
                  isStreaming: false,
                  streamBuffer: '',
                }))
              }
            } catch {
              // Ignore parse errors
            }
          }
        }
      }
    } catch (error) {
      set({ isStreaming: false, streamBuffer: '' })
      throw error
    }
  },
  
  delegateTask: async (projectId, agentId, description) => {
    await chatApi.delegate(projectId, agentId, description)
    await get().fetchTasks(projectId)
  },
  
  executeAgentTask: async (projectId, agentId, taskId) => {
    await chatApi.executeAgentTask(projectId, agentId, taskId)
    await get().fetchTasks(projectId)
  },
  
  createFile: async (projectId, data) => {
    const response = await filesApi.create(projectId, data)
    set((state) => ({ files: [...state.files, response.data] }))
    return response.data
  },
  
  updateFile: async (projectId, fileId, content) => {
    await filesApi.update(projectId, fileId, { content })
    set((state) => ({
      files: state.files.map((f) => (f.id === fileId ? { ...f, content } : f)),
    }))
  },
  
  deleteFile: async (projectId, fileId) => {
    await filesApi.delete(projectId, fileId, true)
    set((state) => ({
      files: state.files.filter((f) => f.id !== fileId),
    }))
  },
  
  createBuild: async (projectId, data) => {
    const response = await filesApi.createBuild(projectId, data)
    set((state) => ({ builds: [response.data, ...state.builds] }))
    return response.data
  },
  
  // UI Actions
  toggleSidebar: () => set((state) => ({ sidebarOpen: !state.sidebarOpen })),
  setActiveTab: (tab) => set({ activeTab: tab }),
  setSelectedAgent: (agent) => set({ selectedAgent: agent }),
  setSelectedTask: (task) => set({ selectedTask: task }),
  setSelectedFile: (file) => set({ selectedFile: file }),
  
  // Real-time updates
  addChatMessage: (message) =>
    set((state) => ({ chatMessages: [...state.chatMessages, message] })),
  
  updateTaskStatus: (taskId, status, output) =>
    set((state) => ({
      tasks: state.tasks.map((t) =>
        t.id === taskId ? { ...t, status, output_data: output || t.output_data } : t
      ),
    })),
  
  updateAgentStatus: (agentId: number, status: Agent['status'], currentTaskId?: number) =>
    set((state) => ({
      agents: state.agents.map((a) =>
        a.id === agentId ? { ...a, status, current_task_id: currentTaskId ?? null } : a
      ),
    })),
}))
// usado pelos agentes para atualizar a tela
;(window as any).__store = useProjectStore
