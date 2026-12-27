import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { projectsApi } from '../lib/api'
import { Plus, Folder } from 'lucide-react'
import { cn } from '../lib/utils'
import { Card, CardHeader, CardTitle, CardContent } from '../components/ui/Card'

export function DashboardPage() {
  const [projects, setProjects] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [isCreating, setIsCreating] = useState(false)
  const [newProjectName, setNewProjectName] = useState('')
  const navigate = useNavigate()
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
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Dashboard</h1>
          <p className="text-dark-400">Gerencie seus projetos e agentes de IA</p>
        </div>
        <button
          onClick={() => setIsCreating(true)}
          className="btn-primary flex items-center gap-2"
        >
          <Plus className="w-4 h-4" /> Novo Projeto
        </button>
      </div>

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

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <StatCard title="Projetos Ativos" value={loading ? '–' : projects.length} icon={Folder} color="text-primary-400" />
        <StatCard title="Agentes" value={loading ? '–' : projects.reduce((sum, p) => sum + (p.agent_count || 0), 0)} icon="👥" color="text-green-400" />
        <StatCard title="Tarefas Pendentes" value={loading ? '–' : projects.reduce((sum, p) => sum + (p.task_count || 0), 0)} icon="⏱️" color="text-yellow-400" />
        <StatCard title="Limite RPM" value="20" icon="⚡" color="text-blue-400" />
      </div>

      {/* Projects list */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-dark-200">Meus Projetos</h2>
        </div>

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
            <p className="text-dark-500 mb-6">Crie seu primeiro projeto para começar a trabalhar com os agentes de IA.</p>
            <button
              onClick={() => setIsCreating(true)}
              className="btn-primary"
            >
              <Plus className="w-4 h-4 mr-2" /> Criar Primeiro Projeto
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

function StatCard({ title, value, icon, color }: { title: string; value: number | string; icon: string | React.ComponentType<{ className?: string }>; color: string }) {
  const IconComponent = typeof icon === 'string' ? null : icon
  return (
    <Card>
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-dark-500">{title}</p>
          <p className="text-2xl font-bold text-white">{value}</p>
        </div>
        <div className="w-10 h-10 rounded-lg bg-dark-800 flex items-center justify-center">
          {typeof icon === 'string' ? (
            <span className="text-lg">{icon}</span>
          ) : IconComponent ? (
            <IconComponent className={cn('w-5 h-5', color)} />
          ) : (
            <span className="text-lg">📊</span>
          )}
        </div>
      </div>
    </Card>
  )
}

function ProjectCard({ project, onClick }: { project: any; onClick: () => void }) {
  return (
    <div onClick={onClick} className="cursor-pointer">
      <Card className="hover:border-dark-600 transition-colors group">
        <div className="flex items-center justify-between mb-4">
        <div className="w-10 h-10 rounded-lg bg-primary-500/20 flex items-center justify-center">
          <Folder className="w-5 h-5 text-primary-400" />
        </div>
        <div className="w-8 h-8 rounded-full bg-dark-700 flex items-center justify-center">
          <span className="text-[10px] text-dark-400">{project.name.charAt(0).toUpperCase()}</span>
        </div>
      </div>
      <h3 className="text-lg font-semibold text-white mb-1">{project.name}</h3>
      <p className="text-dark-500 text-sm mb-4">{project.description || 'Sem descrição'}</p>
      <div className="flex items-center gap-2 text-xs text-dark-400">
        <span className="flex items-center gap-1">
          <span className="w-1.5 h-1.5 rounded-full bg-green-500" />
          Agentes: {project.agent_count || 0}
        </span>
        <span className="flex items-center gap-1">
          <span className="w-1.5 h-1.5 rounded-full bg-yellow-500" />
          Tarefas: {project.task_count || 0}
        </span>
      </div>
      <button
        onClick={(e) => { e.stopPropagation(); (window as any).__delProject(project.id, project.name) }}
        className="text-dark-400 hover:text-red-400 text-sm mt-3"
      >
        🗑 Apagar projeto
      </button>
      </Card>
    </div>
  )
}