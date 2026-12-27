import { useEffect, useState, useRef, useCallback } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useProjectStore } from '../stores/projectStore'
import { useAuthStore } from '../stores/authStore'
import {
  Messages2,
  Users,
  Check,
  File,
  Package,
  Settings,
  MessageCircle,
  Play,
  StopCircle,
  RefreshCw,
  Plus,
  Trash2,
  Edit,
  Copy,
  Download,
  Upload,
  Eye,
  EyeOff,
  Archive,
  AlertCircle,
} from 'lucide-react'
import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  CardFooter,
} from '../components/ui/Card'
import { Badge } from '../components/ui/Badge'
import { toast, setToastSetter } from '../components/ToastContainer'
import { cn } from '../lib/utils'
import { projectsApi, chatApi, filesApi } from '../lib/api'

// Initialize toast setter
setToastSetter((type, message) => {
  // Toasts handled by store or inline
})

type Tab = 'chat' | 'agents' | 'tasks' | 'files' | 'builds'

const agentStatusColors: Record<string, string> = {
  idle: 'badge-gray',
  working: 'badge-primary',
  waiting: 'badge-warning',
  error: 'badge-danger',
}

const taskStatusColors: Record<string, string> = {
  pending: 'badge-gray',
  in_progress: 'badge-primary',
  completed: 'badge-success',
  failed: 'badge-danger',
  cancelled: 'badge-warning',
}

export function ProjectPage({ onMount }: { onMount: (id: number) => void }) {
  const { id } = useParams<{ id: string }>()
  const projectId = parseInt(id!, 10)
  const navigate = useNavigate()
  
  const {
    currentProject,
    agents,
    tasks,
    chatMessages,
    files,
    builds,
    isLoadingProject,
    isLoadingAgents,
    isLoadingTasks,
    isLoadingChat,
    isLoadingFiles,
    isLoadingBuilds,
    isStreaming,
    streamBuffer,
    activeTab,
    selectedAgent,
    selectedTask,
    selectedFile,
    fetchProject,
    fetchAgents,
    fetchTasks,
    fetchChatHistory,
    fetchFiles,
    fetchBuilds,
    createAgent,
    updateAgent,
    createTask,
    updateTask,
    delegateTask,
    executeAgentTask,
    createFile,
    updateFile,
    deleteFile,
    createBuild,
    setActiveTab,
    setSelectedAgent,
    setSelectedTask,
    setSelectedFile,
    addChatMessage,
  } = useProjectStore()

  const { user } = useAuthStore()

  const [newAgentName, setNewAgentName] = useState('')
  const [newAgentType, setNewAgentType] = useState('programmer')
  const [newTaskTitle, setNewTaskTitle] = useState('')
  const [newTaskDesc, setNewTaskDesc] = useState('')
  const [chatInput, setChatInput] = useState('')
  const [newFileName, setNewFileName] = useState('')
  const [newFilePath, setNewFilePath] = useState('')
  const [newFileContent, setNewFileContent] = useState('')
  const [showFileForm, setShowFileForm] = useState(false)
  const [agentTypes] = useState([
    { value: 'director', label: 'Diretor', icon: Users },
    { value: 'designer', label: 'Designer', icon: null },
    { value: 'modeler', label: 'Modelador', icon: null },
    { value: 'programmer', label: 'Programador', icon: null },
    { value: 'organizer', label: 'Organizador', icon: null },
  ])

  useEffect(() => {
    if (projectId) {
      onMount(projectId)
    }
  }, [projectId, onMount])

  // Tab configs
  const tabConfigs: Record<Tab, { label: string; icon: React.ComponentType<{ className?: string }> }> = {
    chat: { label: 'Chat', icon: MessageCircle },
    agents: { label: 'Agentes', icon: Users },
    tasks: { label: 'Tarefas', icon: Check },
    files: { label: 'Arquivos', icon: File },
    builds: { label: 'Builds', icon: Package },
  }

  const handleChatSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!chatInput.trim()) return

    const directorAgent = agents.find((a) => a.agent_type === 'director')
    const agentId = directorAgent?.id

    // Add user message optimistically
    const tempMessage = {
      id: Date.now(),
      role: 'user' as const,
      content: chatInput,
      metadata: {} as Record<string, unknown>,
      agent_id: agentId,
      created_at: new Date().toISOString(),
    }
    setChatInput('')
    addChatMessage(tempMessage)

    try {
      const response = await chatApi.completion({
        project_id: projectId,
        agent_id: agentId,
        message: chatInput,
        stream: false,
      })

      const assistantMessage = {
        id: response.data.message_id || Date.now() + 1,
        role: 'assistant' as const,
        content: response.data.content,
        metadata: { agent_type: directorAgent?.agent_type || 'director' },
        agent_id: agentId,
        created_at: new Date().toISOString(),
      }
      addChatMessage(assistantMessage)
      fetchChatHistory(projectId)
    } catch (err: unknown) {
      toast('error', err instanceof Error ? err.message : 'Erro ao enviar mensagem')
    }
  }

  const handleCreateAgent = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newAgentName.trim()) return
    try {
      await createAgent(projectId, {
        name: newAgentName,
        agent_type: newAgentType,
        description: `Agente ${newAgentType}`,
      })
      setNewAgentName('')
      await fetchAgents(projectId)
    } catch (err: unknown) {
      toast('error', err instanceof Error ? err.message : 'Erro ao criar agente')
    }
  }

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newTaskTitle.trim()) return
    try {
      await createTask(projectId, {
        title: newTaskTitle,
        description: newTaskDesc || undefined,
      })
      setNewTaskTitle('')
      setNewTaskDesc('')
      await fetchTasks(projectId)
    } catch (err: unknown) {
      toast('error', err instanceof Error ? err.message : 'Erro ao criar tarefa')
    }
  }

  const handleDelegateTask = async (agentId: number, description: string) => {
    if (!description.trim()) return
    try {
      await delegateTask(projectId, agentId, description)
      await fetchTasks(projectId)
    } catch (err: unknown) {
      toast('error', err instanceof Error ? err.message : 'Erro ao delegar tarefa')
    }
  }

  const handleExecuteTask = async (agentId: number, taskId: number) => {
    try {
      await executeAgentTask(projectId, agentId, taskId)
      await fetchTasks(projectId)
      await fetchAgents(projectId)
    } catch (err: unknown) {
      toast('error', err instanceof Error ? err.message : 'Erro ao executar tarefa')
    }
  }

  const handleCreateFile = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newFileName.trim()) return
    try {
      await createFile(projectId, {
        name: newFileName,
        path: newFilePath || newFileName,
        content: newFileContent || '',
        is_directory: false,
      })
      setNewFileName('')
      setNewFilePath('')
      setNewFileContent('')
      setShowFileForm(false)
      await fetchFiles(projectId)
    } catch (err: unknown) {
      toast('error', err instanceof Error ? err.message : 'Erro ao criar arquivo')
    }
  }

  const handleDeleteFile = async (fileId: number) => {
    if (!window.confirm('Tem certeza que deseja excluir este arquivo?')) return
    try {
      await deleteFile(projectId, fileId)
      await fetchFiles(projectId)
    } catch (err: unknown) {
      toast('error', err instanceof Error ? err.message : 'Erro ao excluir arquivo')
    }
  }

  const handleCreateBuild = async (e: React.FormEvent) => {
    e.preventDefault()
    const name = (e.target as any).elements['buildName'].value
    const type = (e.target as any).elements['buildType'].value
    const command = (e.target as any).elements['buildCommand'].value
    const version = (e.target as any).elements['buildVersion'].value

    if (!name.trim()) return
    try {
      await createBuild(projectId, {
        name,
        build_type: type,
        build_command: command,
        version: version || undefined,
      })
      await fetchBuilds(projectId)
    } catch (err: unknown) {
      toast('error', err instanceof Error ? err.message : 'Erro ao criar build')
    }
  }

  if (isLoadingProject) {
    return (
      <div className="flex flex-col items-center justify-center h-full">
        <div className="animate-pulse-slow text-primary-500">Carregando projeto...</div>
      </div>
    )
  }

  if (!currentProject) {
    return (
      <div className="flex flex-col items-center justify-center h-full">
        <div className="text-dark-500">Projeto não encontrado</div>
        <button onClick={() => navigate('/')} className="btn-primary mt-4">
          Voltar
        </button>
      </div>
    )
  }

  return (
    <div className="h-full flex flex-col">
      {/* Project Header */}
      <header className="flex items-center justify-between px-4 py-3 bg-dark-900/50 border-b border-dark-700 z-10 flex-shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-primary-500/20 flex items-center justify-center">
            <messages2 className="w-6 h-6 text-primary-400" />
          </div>
          <div>
            <h1 className="font-bold text-white">{currentProject.name}</h1>
            <p className="text-xs text-dark-500">
              {currentProject.description || 'Sem descrição'} • {agents.length} agentes
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="secondary">{currentProject.status}</Badge>
          <button
            onClick={() => navigate('/')}
            className="text-dark-400 hover:text-white p-2"
          >
            <archive className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Tabs */}
      <div className="flex border-b border-dark-700 flex-shrink-0">
        {Object.entries(tabConfigs).map(([tab, config]) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab as Tab)}
            className={cn(
              'tab px-4 py-3 text-sm flex items-center gap-2',
              activeTab === tab ? 'tab-active' : ''
            )}
          >
            <config.icon className="w-4 h-4" />
            <span>{config.label}</span>
          </button>
        ))}
      </div>

      {/* Tab Content */}
      <div className="flex-1 overflow-auto p-4">
        {activeTab === 'chat' && (
          <ChatTab
            projectId={projectId}
            chatMessages={chatMessages}
            isStreaming={isStreaming}
            streamBuffer={streamBuffer}
            agents={agents}
            handleChatSubmit={handleChatSubmit}
            setChatInput={setChatInput}
            chatInput={chatInput}
            fetchChatHistory={fetchChatHistory}
          />
        )}
        {activeTab === 'agents' && (
          <AgentsTab
            projectId={projectId}
            agents={agents}
            isLoading={isLoadingAgents}
            newAgentName={newAgentName}
            setNewAgentName={setNewAgentName}
            newAgentType={newAgentType}
            setNewAgentType={setNewAgentType}
            agentTypes={agentTypes}
            handleCreateAgent={handleCreateAgent}
            createAgent={createAgent}
            fetchAgents={fetchAgents}
            updateAgent={updateAgent}
          />
        )}
        {activeTab === 'tasks' && (
          <TasksTab
            projectId={projectId}
            tasks={tasks}
            agents={agents}
            isLoading={isLoadingTasks}
            newTaskTitle={newTaskTitle}
            setNewTaskTitle={setNewTaskTitle}
            newTaskDesc={newTaskDesc}
            setNewTaskDesc={setNewTaskDesc}
            handleCreateTask={handleCreateTask}
            createTask={createTask}
            updateTask={updateTask}
            fetchTasks={fetchTasks}
            handleDelegateTask={handleDelegateTask}
            handleExecuteTask={handleExecuteTask}
          />
        )}
        {activeTab === 'files' && (
          <FilesTab
            projectId={projectId}
            files={files}
            isLoading={isLoadingFiles}
            fetchFiles={fetchFiles}
            createFile={createFile}
            updateFile={updateFile}
            deleteFile={deleteFile}
            showFileForm={showFileForm}
            setShowFileForm={setShowFileForm}
            newFileName={newFileName}
            setNewFileName={setNewFileName}
            newFilePath={newFilePath}
            setNewFilePath={setNewFilePath}
            newFileContent={newFileContent}
            setNewFileContent={setNewFileContent}
            handleCreateFile={handleCreateFile}
            handleDeleteFile={handleDeleteFile}
          />
        )}
        {activeTab === 'builds' && (
          <BuildsTab
            projectId={projectId}
            builds={builds}
            isLoading={isLoadingBuilds}
            fetchBuilds={fetchBuilds}
            createBuild={createBuild}
            handleCreateBuild={handleCreateBuild}
          />
        )}
      </div>
    </div>
  )
}

function ChatTab({
  projectId,
  chatMessages,
  isStreaming,
  streamBuffer,
  agents,
  handleChatSubmit,
  setChatInput,
  chatInput,
  fetchChatHistory,
}: any) {
  const messagesEndRef = useRef<HTMLDivElement>(null)

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }

  useEffect(() => {
    scrollToBottom()
  }, [chatMessages, isStreaming, streamBuffer])

  const directorAgent = agents.find((a: any) => a.agent_type === 'director')

  return (
    <div className="h-full flex flex-col">
      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {chatMessages.map((msg: any) => (
          <div
            key={msg.id}
            className={cn(
              'flex gap-3 max-w-[85%] animate-fade-in',
              msg.role === 'user' ? 'ml-auto flex-col-reverse' : 'mr-auto'
            )}
          >
            {msg.role === 'assistant' && (
              <div className="w-8 h-8 rounded-full bg-primary-500/20 flex items-center justify-center flex-shrink-0">
                <Users className="w-4 h-4 text-primary-400" />
              </div>
            )}
            <div className={cn(
              'rounded-xl px-4 py-2 text-sm leading-relaxed shadow',
              msg.role === 'user'
                ? 'bg-primary-600 text-white rounded-tr-none'
                : 'bg-dark-800 text-dark-200 border border-dark-700 rounded-tl-none'
            )}>
              {msg.role === 'assistant' && (
                <div className="flex items-center gap-1 mb-1 text-xs text-dark-400">
                  <span className="font-medium">{agents.find((a: any) => a.id === msg.agent_id)?.name || 'Diretor'}</span>
                  <span>•</span>
                  <span>{new Date(msg.created_at).toLocaleTimeString('pt-BR')}</span>
                </div>
              )}
              <div className="markdown-content whitespace-pre-wrap">{msg.content}</div>
            </div>
            {msg.role === 'user' && (
              <div className="w-8 h-8 rounded-full bg-dark-700 flex items-center justify-center flex-shrink-0">
                <eye className="w-4 h-4 text-dark-300" />
              </div>
            )}
          </div>
        ))}
        {isStreaming && (
          <div className="ml-10 flex gap-3">
            <div className="w-8 h-8 rounded-full bg-primary-500/20 flex items-center justify-center">
              <Users className="w-4 h-4 text-primary-400 animate-pulse" />
            </div>
            <div className="bg-dark-800 border border-dark-700 rounded-xl px-4 py-2 text-sm text-dark-200 animate-pulse">
              {streamBuffer}<span className="animate-pulse">…</span>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Chat Input */}
      <div className="p-4 border-t border-dark-700 bg-dark-900/50">
        <form onSubmit={handleChatSubmit} className="flex gap-2">
          <input
            type="text"
            className="input flex-1"
            placeholder="Digite sua mensagem para o Diretor..."
            value={chatInput}
            onChange={(e) => setChatInput(e.target.value)}
            disabled={isStreaming}
          />
          <button
            type="submit"
            disabled={!chatInput.trim() || isStreaming}
            className="btn-primary px-4 disabled:opacity-60"
          >
            <messages2 className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  )
}

function AgentsTab({
  projectId,
  agents,
  isLoading,
  newAgentName,
  setNewAgentName,
  newAgentType,
  setNewAgentType,
  agentTypes,
  handleCreateAgent,
  createAgent,
  fetchAgents,
  updateAgent,
}: any) {
  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-white">Agentes</h2>
          <p className="text-dark-500">Gerencie os 7 agentes do projeto</p>
        </div>
        <button
          onClick={() => {
            // Open agent creation form
          }}
          className="btn-primary flex items-center gap-2"
        >
          <plus className="w-4 h-4" /> Novo Agente
        </button>
      </div>

      {/* Create Agent Form */}
      <Card className="animate-fade-in">
        <CardHeader>
          <CardTitle>Criar Agente</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
          <div className="space-y-2">
            <label className="label">Nome</label>
            <input
              type="text"
              className="input"
              placeholder="Nome do agente"
              value={newAgentName}
              onChange={(e) => setNewAgentName(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <label className="label">Tipo</label>
            <select
              className="input"
              value={newAgentType}
              onChange={(e) => setNewAgentType(e.target.value)}
            >
              {agentTypes.map((t: any) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>
          <button
            onClick={handleCreateAgent}
            className="btn-primary py-3 w-full"
          >
            Criar Agente
          </button>
        </CardContent>
      </Card>

      {/* Agents List */}
      <div className="space-y-3">
        {agents.length === 0 ? (
          <div className="text-center py-8 text-dark-500">
            <Users className="w-12 h-12 mx-auto mb-3 text-dark-600" />
            <p>Nenhum agente criado ainda</p>
          </div>
        ) : (
          agents.map((agent: any) => (
            <div
              key={agent.id}
              className={cn(
                'flex items-center justify-between p-3 rounded-lg border bg-dark-800/50',
                agent.status === 'working' ? 'border-primary-500/30' : 'border-dark-700'
              )}
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-dark-700 flex items-center justify-center">
                  <AgentIcon type={agent.agent_type} className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-sm font-medium text-white">{agent.name}</p>
                  <p className="text-xs text-dark-500 capitalize">{agent.agent_type}</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant={agentStatusColors[agent.status] || 'gray'} className="text-xs">
                  {agent.status}
                </Badge>
                {agent.status === 'working' && (
                  <button
                    className="text-dark-400 hover:text-primary-400 p-1.5"
                  >
                    <play className="w-4 h-4" />
                  </button>
                )}
                {agent.current_task_id && (
                  <button
                    className="text-dark-400 hover:text-blue-400 p-1.5"
                  >
                    <Check className="w-4 h-4" />
                  </button>
                )}
                <button
                  className="text-dark-400 hover:text-red-400 p-1.5"
                  onClick={() => {
                    // Edit agent
                  }}
                >
                  <edit className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Default Agents Info */}
      <Card>
        <CardHeader>
          <CardTitle>Agentes Padrão</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
            {[
              { name: 'Diretor', type: 'director', desc: 'Coordena o projeto' },
              { name: 'Designer UI', type: 'designer', desc: 'Interface e UX' },
              { name: 'Modelador', type: 'modeler', desc: 'Modelos de dados' },
              { name: 'Programador Backend', type: 'programmer', desc: 'Código backend' },
              { name: 'Programador Frontend', type: 'programmer', desc: 'Código frontend' },
              { name: 'Organizador', type: 'organizer', desc: 'Organização de tarefas' },
              { name: 'DevOps', type: 'organizer', desc: 'Builds e deploy' },
            ].map((a, i) => (
              <div key={i} className="p-3 rounded-lg bg-dark-800 border border-dark-700">
                <p className="text-sm font-medium text-white">{a.name}</p>
                <p className="text-xs text-dark-500">{a.desc}</p>
                <Badge variant="secondary" className="text-[10px] mt-1">
                  {a.type}
                </Badge>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

function AgentIcon({ type, className }: { type: string; className?: string }) {
  const icons: Record<string, React.ComponentType<{ className?: string }>> = {
    director: Users,
    designer: null,
    modeler: null,
    programmer: null,
    organizer: null,
  }
  const Icon = icons[type] || null
  if (!Icon) return <span className={className}>{type.charAt(0).toUpperCase()}</span>
  return <Icon className={className} />
}

function TasksTab({
  projectId,
  tasks,
  agents,
  isLoading,
  newTaskTitle,
  setNewTaskTitle,
  newTaskDesc,
  setNewTaskDesc,
  handleCreateTask,
  createTask,
  updateTask,
  fetchTasks,
  handleDelegateTask,
  handleExecuteTask,
}: any) {
  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-white">Tarefas</h2>
          <p className="text-dark-500">Delegue e acompanhe o progresso</p>
        </div>
      </div>

      {/* Create Task */}
      <Card className="animate-fade-in">
        <CardHeader>
          <CardTitle>Nova Tarefa</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleCreateTask} className="space-y-4">
            <div className="space-y-2">
              <label className="label">Título</label>
              <input
                type="text"
                className="input"
                placeholder="Ex: Criar tela de login"
                value={newTaskTitle}
                onChange={(e) => setNewTaskTitle(e.target.value)}
                required
              />
            </div>
            <div className="space-y-2">
              <label className="label">Descrição</label>
              <textarea
                className="input min-h-[80px]"
                placeholder="O que precisa ser feito?"
                value={newTaskDesc}
                onChange={(e) => setNewTaskDesc(e.target.value)}
              />
            </div>
            <button type="submit" className="btn-primary w-full">
              Criar Tarefa
            </button>
          </form>
        </CardContent>
      </Card>

      {/* Tasks List */}
      <div className="space-y-3">
        {tasks.length === 0 ? (
          <div className="text-center py-8 text-dark-500">
            <Check className="w-12 h-12 mx-auto mb-3 text-dark-600" />
            <p>Nenhuma tarefa criada ainda</p>
            <p className="text-xs text-dark-600 mt-2">Crie uma tarefa ou delegue para um agente</p>
          </div>
        ) : (
          tasks.map((task: any) => (
            <div
              key={task.id}
              className="flex items-center justify-between p-3 rounded-lg border bg-dark-800/50 border-dark-700"
            >
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <h4 className="text-sm font-medium text-white truncate">{task.title}</h4>
                  <Badge variant={taskStatusColors[task.status] || 'gray'} className="text-[10px]">
                    {task.status}
                  </Badge>
                </div>
                <p className="text-xs text-dark-500 line-clamp-2">{task.description || 'Sem descrição'}</p>
                {task.agent_id && (
                  <p className="text-xs text-dark-400 mt-1">
                    Agente: {agents.find((a: any) => a.id === task.agent_id)?.name || 'Não atribuído'}
                  </p>
                )}
              </div>
              <div className="flex items-center gap-2">
                {task.status === 'pending' && (
                  <button
                    onClick={() => {
                      const agent = agents.find((a: any) => a.agent_type === 'director')
                      if (agent) {
                        handleDelegateTask(agent.id, task.title || '')
                      }
                    }}
                    className="btn-primary px-3 py-1.5 text-xs"
                  >
                    Delegar
                  </button>
                )}
                {task.status === 'in_progress' && (
                  <button className="text-dark-400 hover:text-primary-400 p-1.5">
                    <play className="w-4 h-4 animate-spin" />
                  </button>
                )}
                {task.status === 'completed' && (
                  <button className="text-green-400 p-1.5">
                    <Check className="w-4 h-4" />
                  </button>
                )}
                {task.status === 'failed' && (
                  <button className="text-red-400 p-1.5">
                    <alertCircle className="w-4 h-4" />
                  </button>
                )}
                <button
                  onClick={() => {
                    const agent = agents.find((a: any) => a.agent_type === 'director')
                    if (agent && task.id) {
                      handleExecuteTask(agent.id, task.id)
                    }
                  }}
                  className="text-dark-400 hover:text-blue-400 p-1.5"
                >
                  <play className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  )
}

function FilesTab({
  projectId,
  files,
  isLoading,
  fetchFiles,
  createFile,
  updateFile,
  deleteFile,
  showFileForm,
  setShowFileForm,
  newFileName,
  setNewFileName,
  newFilePath,
  setNewFilePath,
  newFileContent,
  setNewFileContent,
  handleCreateFile,
  handleDeleteFile,
}: any) {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold text-white">Arquivos</h2>
        <button
          onClick={() => setShowFileForm(true)}
          className="btn-primary flex items-center gap-2"
        >
          <plus className="w-4 h-4" /> Novo Arquivo
        </button>
      </div>

      {showFileForm && (
        <Card className="animate-fade-in">
          <CardHeader>
            <CardTitle>Criar Arquivo</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreateFile} className="space-y-4">
              <div className="space-y-2">
                <label className="label">Nome</label>
                <input
                  type="text"
                  className="input"
                  placeholder="Ex: src/App.tsx"
                  value={newFileName}
                  onChange={(e) => setNewFileName(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-2">
                <label className="label">Caminho</label>
                <input
                  type="text"
                  className="input"
                  placeholder="src/"
                  value={newFilePath}
                  onChange={(e) => setNewFilePath(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <label className="label">Conteúdo</label>
                <textarea
                  className="input min-h-[120px] font-mono text-xs"
                  placeholder="// Conteúdo do arquivo..."
                  value={newFileContent}
                  onChange={(e) => setNewFileContent(e.target.value)}
                />
              </div>
              <div className="flex gap-2">
                <button type="submit" className="btn-primary w-1/2">
                  Criar
                </button>
                <button
                  type="button"
                  onClick={() => setShowFileForm(false)}
                  className="btn-ghost w-1/2"
                >
                  Cancelar
                </button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <div className="space-y-2">
        {files.length === 0 ? (
          <div className="text-center py-8 text-dark-500">
            <File className="w-12 h-12 mx-auto mb-3 text-dark-600" />
            <p>Nenhum arquivo ainda</p>
          </div>
        ) : (
          files.map((File: any) => (
            <div
              key={File.id}
              className="flex items-center justify-between p-2 rounded-lg hover:bg-dark-800 cursor-pointer"
            >
              <div className="flex items-center gap-3">
                {File.is_directory ? (
                  <div className="w-6 h-6 text-dark-400">
                    <svg className="w-full h-full" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" />
                    </svg>
                  </div>
                ) : (
                  <div className="w-6 h-6 text-dark-400">
                    <File className="w-full h-full" />
                  </div>
                )}
                <span className={cn('text-sm', File.is_directory ? 'text-dark-300' : 'text-dark-200')}>
                  {File.name}
                </span>
                <span className="text-xs text-dark-600">{File.mime_type}</span>
                <Badge variant="secondary" className="text-[10px] ml-2">
                  {File.is_directory ? 'Pasta' : 'Arquivo'}
                </Badge>
              </div>
              <button
                onClick={() => handleDeleteFile(File.id)}
                className="text-dark-500 hover:text-red-400 p-1"
              >
                <trash2 className="w-4 h-4" />
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  )
}

function BuildsTab({
  projectId,
  builds,
  isLoading,
  fetchBuilds,
  createBuild,
  handleCreateBuild,
}: any) {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold text-white">Builds</h2>
      </div>

      <Card className="animate-fade-in">
        <CardHeader>
          <CardTitle>Novo Build</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleCreateBuild} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="label">Nome do Build</label>
                <input
                  type="text"
                  name="buildName"
                  className="input"
                  placeholder="Ex: APK v1.0"
                  required
                />
              </div>
              <div className="space-y-2">
                <label className="label">Tipo</label>
                <select name="buildType" className="input">
                  <option value="apk">APK (Android)</option>
                  <option value="aab">AAB (Android)</option>
                  <option value="web">Web</option>
                  <option value="docker">Docker</option>
                </select>
              </div>
              <div className="space-y-2">
                <label className="label">Versão</label>
                <input
                  type="text"
                  name="buildVersion"
                  className="input"
                  placeholder="Ex: 1.0.0"
                />
              </div>
              <div className="md:col-span-2 space-y-2">
                <label className="label">Comando de Build</label>
                <input
                  type="text"
                  name="buildCommand"
                  className="input font-mono text-xs"
                  placeholder="Ex: cd android && ./gradlew assembleDebug"
                  required
                />
              </div>
            </div>
            <button type="submit" className="btn-primary w-full">
              Iniciar Build
            </button>
          </form>
        </CardContent>
      </Card>

      <div className="space-y-3">
        {builds.length === 0 ? (
          <div className="text-center py-8 text-dark-500">
            <Package className="w-12 h-12 mx-auto mb-3 text-dark-600" />
            <p>Nenhum build criado ainda</p>
          </div>
        ) : (
          builds.map((build: any) => (
            <div key={build.id} className="p-3 rounded-lg border bg-dark-800/50 border-dark-700">
              <div className="flex items-center justify-between mb-2">
                <h4 className="text-sm font-medium text-white">{build.name}</h4>
                <Badge variant={taskStatusColors[build.status] || 'gray'} className="text-[10px]">
                  {build.status}
                </Badge>
              </div>
              <p className="text-xs text-dark-500 mb-2">
                {build.build_type} • v{build.version || '1.0.0'}
              </p>
              {build.logs && (
                <div className="bg-dark-950 rounded p-2 overflow-x-auto font-mono text-xs text-dark-400 max-h-40 overflow-y-auto">
                  {build.logs.split('\n').slice(-10).join('\n')}
                </div>
              )}
              {build.error_message && (
                <p className="text-xs text-red-400 mt-2">{build.error_message}</p>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  )
}

