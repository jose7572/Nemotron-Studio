import { useEffect, useState, useRef } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useProjectStore } from '../stores/projectStore'
import { useAuthStore } from '../stores/authStore'
import {
  MessageCircle,
  Users,
  Check,
  File,
  Package,
  Settings,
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

setToastSetter((type, message) => {
  // Toasts handled by store or inline
})

type Tab = 'chat' | 'debate' | 'agents' | 'tasks' | 'files' | 'builds'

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
  const initializedRef = useRef(false)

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
    createTask,
    updateTask,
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

  const [newTaskTitle, setNewTaskTitle] = useState('')
  const [newTaskDesc, setNewTaskDesc] = useState('')
  const [chatInput, setChatInput] = useState('')
  const [newFileName, setNewFileName] = useState('')
  const [newFilePath, setNewFilePath] = useState('')
  const [newFileContent, setNewFileContent] = useState('')
  const [showFileForm, setShowFileForm] = useState(false)
  // Initialize once when projectId changes
  useEffect(() => {
    if (projectId && !initializedRef.current) {
      initializedRef.current = true
      onMount(projectId)
    }
  }, [projectId, onMount])

  // Tab configs
  const tabConfigs: Record<Tab, { label: string; icon: React.ComponentType<{ className?: string }> }> = {
    chat: { label: 'Chat', icon: MessageCircle },
    debate: { label: 'Debate', icon: Users },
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
    const formData = new FormData(e.target as HTMLFormElement)
    const name = formData.get('buildName') as string
    const type = formData.get('buildType') as string
    const command = formData.get('buildCommand') as string
    const version = formData.get('buildVersion') as string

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
            <MessageCircle className="w-6 h-6 text-primary-400" />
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
            <Archive className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Tabs */}
      <div className="flex border-b border-dark-700 flex-shrink-0 overflow-x-auto">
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
        {activeTab === 'debate' && <DebateTab projectId={projectId} />}
        {activeTab === 'agents' && (
          <AgentsTab projectId={projectId} agents={agents} />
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
              <div className="markdown-content whitespace-pre-wrap break-words [overflow-wrap:anywhere]">{msg.content}</div>
              {msg.image && <div ref={(el) => el && (window as any).__showImage(el, msg.image)} />}
              {msg.file && (
                <button onClick={() => (window as any).__download(msg.file)} className="btn-primary mt-2">
                  ⬇ {msg.label || 'Baixar relatório'}
                </button>
              )}
            </div>
            {msg.role === 'user' && (
              <div className="w-8 h-8 rounded-full bg-dark-700 flex items-center justify-center flex-shrink-0">
                <Eye className="w-4 h-4 text-dark-300" />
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
            type="button"
            aria-label="Gravar áudio"
            className="btn-ghost px-3"
            onClick={async () => {
              const cap = (window as any).Capacitor
              try {
                if (!cap?.isNativePlatform?.()) throw new Error('disponível só no app Android')
                const r = await cap.nativePromise('AgentService', 'listen', {})
                if (r.text) setChatInput((chatInput ? chatInput + ' ' : '') + r.text)
              } catch (e: any) {
                window.alert('Microfone: ' + e.message)
              }
            }}
          >
            🎤
          </button>
          <button
            type="submit"
            disabled={!chatInput.trim() || isStreaming}
            className="btn-primary px-4 disabled:opacity-60"
          >
            <MessageCircle className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  )
}

function DebateTab({ projectId }: { projectId: number }) {
  const [, setTick] = useState(0)
  useEffect(() => {
    const t = setInterval(() => setTick((n) => n + 1), 2000)
    return () => clearInterval(t)
  }, [])
  const messages: any[] = (window as any).__debate(projectId)
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs text-dark-500">Conversa entre os agentes. Somente leitura.</p>
        <button onClick={() => (window as any).__office(projectId)} className="btn-primary">3D</button>
      </div>
      {messages.length === 0 && <p className="text-dark-500 text-sm">Ninguém falou nada ainda.</p>}
      {messages.map((m) => (
        <div key={m.id} className="rounded-xl px-4 py-2 text-sm bg-dark-800 border border-dark-700 text-dark-200">
          <p className="text-xs text-dark-400 mb-1">{m.name} • {m.role}</p>
          <p className="whitespace-pre-wrap">{m.content}</p>
        </div>
      ))}
    </div>
  )
}

function LoopSwitch({ projectId }: { projectId: number }) {
  const [, setTick] = useState(0)
  const mode = (window as any).__mode(projectId)
  if (!mode.auto) return null
  return (
    <label className="card flex items-center justify-between gap-3">
      <span>
        <span className="block text-sm font-medium text-white">Trabalhar até ficar pronto</span>
        <span className="block text-xs text-dark-500">Revisa e corrige em rodadas (máximo 40)</span>
      </span>
      <input
        type="checkbox"
        role="switch"
        className="w-6 h-6"
        checked={mode.loop}
        onChange={(e) => { (window as any).__setLoop(projectId, e.target.checked); setTick((n) => n + 1) }}
      />
    </label>
  )
}

function AgentIcon({ type, className }: { type: string; className?: string }) {
  const icons: Record<string, React.ComponentType<{ className?: string }>> = {
    director: Users,
    designer: Users,
    modeler: Users,
    programmer: Users,
    organizer: Users,
  }
  const Icon = icons[type] || Users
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
}: any) {
  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-white">Tarefas</h2>
          <p className="text-dark-500">Delegue e acompanhe o progresso</p>
        </div>
      </div>

      <LoopSwitch projectId={projectId} />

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
                  <Badge variant={(taskStatusColors[task.status as keyof typeof taskStatusColors] || 'default') as any} className="text-[10px]">
                    {task.status}
                  </Badge>
                </div>
                <p className="text-xs text-dark-500 line-clamp-2">{task.description || 'Sem descrição'}</p>
                {task.agent_id && (
                  <p className="text-xs text-dark-400 mt-1">
                    Agentes: {(task.agent_ids || [task.agent_id]).map((i: number) => agents.find((a: any) => a.id === i)?.name).join(', ')}
                  </p>
                )}
              </div>
              <div className="flex items-center gap-2">
                {task.status === 'pending' && (
                  <button onClick={() => (window as any).__delegate(projectId, task)} className="btn-primary px-3 py-1.5 text-xs">
                    Delegar
                  </button>
                )}
                {task.status === 'in_progress' && (
                  <button className="text-dark-400 hover:text-primary-400 p-1.5">
                    <Play className="w-4 h-4 animate-spin" />
                  </button>
                )}
                {task.status === 'completed' && (
                  <button className="text-green-400 p-1.5">
                    <Check className="w-4 h-4" />
                  </button>
                )}
                {task.status === 'failed' && (
                  <button className="text-red-400 p-1.5">
                    <AlertCircle className="w-4 h-4" />
                  </button>
                )}
                <button onClick={() => (window as any).__delegate(projectId, task)} className="text-dark-400 hover:text-blue-400 p-1.5">
                  <Play className="w-4 h-4" />
                </button>
                {(task.status === 'pending' || task.status === 'failed') && (
                  <button
                    aria-label="Apagar tarefa"
                    onClick={() => (window as any).__del('tasks', task.id, projectId)}
                    className="text-dark-400 hover:text-red-400 p-1.5"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  )
}

type Node = { name: string; path: string; file?: any; children: Map<string, Node> }

// Pastas fechadas por padrão; pacotes BP e RP aparecem identificados
function FileTree({ files, onDelete }: { files: any[]; onDelete: (id: number) => void }) {
  const [open, setOpen] = useState<Record<string, boolean>>({})
  const root: Node = { name: '', path: '', children: new Map() }
  for (const file of files) {
    let node = root
    for (const part of String(file.path || file.name).split('/').filter(Boolean)) {
      if (!node.children.has(part)) node.children.set(part, { name: part, path: node.path + '/' + part, children: new Map() })
      node = node.children.get(part)!
    }
    node.file = file
  }
  const rows = (node: Node, depth: number): JSX.Element[] =>
    Array.from(node.children.values())
      .sort((a, b) => Number(!a.children.size) - Number(!b.children.size) || a.name.localeCompare(b.name))
      .flatMap((item) => {
        const folder = item.children.size > 0
        const kind = item.children.get('manifest.json')?.file?.kind
        const label = kind ? `${kind} · ${item.name}` : item.name
        const row = (
          <div key={item.path} className="flex items-center gap-2 p-2 rounded-lg hover:bg-dark-800" style={{ paddingLeft: 8 + depth * 16 }}>
            <button
              type="button"
              className="flex-1 min-w-0 text-left text-sm text-dark-200 truncate"
              onClick={() => folder && setOpen((o) => ({ ...o, [item.path]: !o[item.path] }))}
            >
              {folder ? (open[item.path] ? '📂 ' : '📁 ') : '📄 '}
              {label}
            </button>
            {item.file && (
              <>
                <button aria-label="Baixar arquivo" onClick={() => (window as any).__download(item.file.id)} className="text-dark-500 hover:text-white p-1">
                  ⬇
                </button>
                <button aria-label="Excluir arquivo" onClick={() => onDelete(item.file.id)} className="text-dark-500 hover:text-red-400 p-1">
                  <Trash2 className="w-4 h-4" />
                </button>
              </>
            )}
          </div>
        )
        return folder && open[item.path] ? [row, ...rows(item, depth + 1)] : [row]
      })
  return <div>{rows(root, 0)}</div>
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
      <button onClick={() => (window as any).__downloadAll(projectId)} className="btn-primary w-full">
        ⬇ Baixar tudo (.zip)
      </button>
      <button onClick={() => (window as any).__undo(projectId)} className="btn-ghost w-full">
        Desfazer alterações dos agentes
      </button>
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-xl font-bold text-white">Arquivos</h2>
        <button
          onClick={() => setShowFileForm(true)}
          className="btn-primary flex items-center gap-2"
        >
          <Plus className="w-4 h-4" /> Novo Arquivo
        </button>
        <button onClick={() => (window as any).__upload(projectId)} className="btn-primary">
          ⬆ Enviar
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
          <FileTree files={files} onDelete={handleDeleteFile} />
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
                <Badge variant={(taskStatusColors[build.status as keyof typeof taskStatusColors] || 'default') as any} className="text-[10px]">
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

function AgentsTab({ projectId, agents }: any) {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-white">Agentes</h2>
        <p className="text-dark-500">Monte a equipe do projeto</p>
      </div>

      <div
        key={agents.map((a: any) => a.id + a.name).join()}
        ref={(el) => el && (window as any).__team(el, projectId)}
      />

      <div className="space-y-2">
        {agents.map((agent: any) => (
          <div key={agent.id} className="flex items-center justify-between p-3 rounded-lg border bg-dark-800/50 border-dark-700">
            <div>
              <p className="text-sm font-medium text-white">{agent.name}</p>
              <p className="text-xs text-dark-500">{agent.agent_type}</p>
            </div>
            {agent.agent_type !== 'director' && (
              <button
                aria-label="Apagar agente"
                onClick={() => (window as any).__del('agents', agent.id, projectId)}
                className="text-dark-400 hover:text-red-400 p-1.5"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}
