import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { projectsApi } from '../lib/api'
import { Plus, Folder, Trash2 } from 'lucide-react'
import { Card, CardHeader, CardTitle, CardContent } from '../components/ui/Card'

export function DashboardPage() {
  const [projects, setProjects] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [isCreating, setIsCreating] = useState(false)
  const [newProjectName, setNewProjectName] = useState('')
  const navigate = useNavigate()
  const hasKey = () => !!(localStorage.getItem('nemotron-nvidia-key') || '').trim()
  const [keyReady, setKeyReady] = useState(hasKey)
  useEffect(() => {
    const t = setInterval(() => setKeyReady(hasKey()), 1000)
    return () => clearInterval(t)
  }, [])
  const [initialized, setInitialized] = useState(false)

  const fetchProjects = async () => {
    try {
      const response = await projectsApi.list()
      setProjects(response.data)
    } catch (err: unknown) {
      console.error('Failed to fetch projects', err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (!initialized) {
      setInitialized(true)
      fetchProjects()
    }
  }, [initialized])

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newProjectName.trim()) return
    setIsCreating(true)
    try {
      await projectsApi.create({ name: newProjectName })
      await fetchProjects()
      setNewProjectName('')
      setIsCreating(false)
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : 'Failed to create project')
      setIsCreating(false)
    }
  }

  const handleOpenProject = (id: number) => {
    navigate(`/project/${id}`)
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-xl font-bold text-white">Meus Projetos</h1>
        {projects.length > 0 && (
          <button onClick={() => setIsCreating(true)} className="btn-primary whitespace-nowrap">
            <Plus className="w-5 h-5" /> Novo projeto
          </button>
        )}
      </div>

      {!keyReady && (
        <Card>
          <h2 className="font-semibold text-white mb-1">Antes de começar</h2>
          <p className="text-sm text-dark-400 mb-3">Os agentes precisam da sua chave da NVIDIA, criada em build.nvidia.com.</p>
          <button onClick={() => (window as any).__nvidiaKey()} className="btn-primary w-full">Colar chave da NVIDIA</button>
        </Card>
      )}

      {/* Create project form */}
      {isCreating && (
        <Card className="animate-fade-in">
          <CardHeader>
            <CardTitle>Criar Novo Projeto</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <form onSubmit={handleCreateProject} className="space-y-4">
              <div className="space-y-2">
                <label className="label">Nome do Projeto</label>
                <input
                  type="text"
                  className="input"
                  placeholder="Ex: Meu App Mobile"
                  value={newProjectName}
                  onChange={(e) => setNewProjectName(e.target.value)}
                  required
                  autoFocus
                />
              </div>
              <div className="flex gap-2">
                <button
                  type="submit"
                  className="btn-primary flex-1"
                  disabled={!newProjectName.trim()}
                >
                  Criar
                </button>
                <button
                  type="button"
                  onClick={() => setIsCreating(false)}
                  className="btn-ghost flex-1"
                >
                  Cancelar
                </button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <div className="space-y-4">
        {loading ? (
          <div className="card flex items-center justify-center py-12">
            <div className="animate-pulse-slow text-primary-500">Carregando...</div>
          </div>
        ) : projects.length === 0 ? (
          <div className="card text-center py-12">
            <div className="w-16 h-16 mx-auto rounded-full bg-dark-800 flex items-center justify-center mb-4">
              <Folder className="w-8 h-8 text-dark-500" />
            </div>
            <h3 className="text-lg font-medium text-dark-200 mb-2">Nenhum projeto ainda</h3>
            <p className="text-dark-500 mb-6">Um projeto guarda a equipe, as conversas e os arquivos.</p>
            <button
              onClick={() => setIsCreating(true)}
              className="btn-primary"
            >
              <Plus className="w-5 h-5" /> Novo projeto
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {projects.map((project: any) => (
              <ProjectCard key={project.id} project={project} onClick={() => handleOpenProject(project.id)} />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

function ProjectCard({ project, onClick }: { project: any; onClick: () => void }) {
  return (
    <div onClick={onClick} className="cursor-pointer">
      <Card className="flex items-center gap-3">
        <div className="flex-1 min-w-0">
          <h3 className="text-lg font-semibold text-white truncate">{project.name}</h3>
          <p className="text-sm text-dark-400">{project.agent_count || 0} {project.agent_count === 1 ? 'agente' : 'agentes'} · {project.task_count || 0} {project.task_count === 1 ? 'tarefa' : 'tarefas'}</p>
        </div>
        <button
          aria-label="Apagar projeto"
          onClick={(e) => { e.stopPropagation(); (window as any).__delProject(project.id, project.name) }}
          className="btn-ghost px-3"
        >
          <Trash2 className="w-5 h-5" />
        </button>
      </Card>
    </div>
  )
}
