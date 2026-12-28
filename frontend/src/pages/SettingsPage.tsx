import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { LogOut } from 'lucide-react'
import { useAuthStore } from '../stores/authStore'
import { Card, CardTitle } from '../components/ui/Card'

const read = () => {
  let telegram: any = {}
  try { telegram = JSON.parse(localStorage.getItem('nemotron-telegram') || '{}') } catch { /* vazio */ }
  return { nvidia: !!localStorage.getItem('nemotron-nvidia-key'), telegram: !!telegram.on }
}

export function SettingsPage() {
  const { user, logout } = useAuthStore()
  const navigate = useNavigate()
  const [state, setState] = useState(read)
  useEffect(() => {
    const t = setInterval(() => setState(read()), 1000)
    return () => clearInterval(t)
  }, [])
  const app = window as any

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold text-white">Ajustes</h1>

      <Card className="space-y-3">
        <CardTitle>Conexões</CardTitle>
        <p className="text-sm text-dark-400">NVIDIA: {state.nvidia ? 'chave salva' : 'falta a chave'}</p>
        <button onClick={() => app.__nvidiaKey()} className="btn-primary w-full">Chave da NVIDIA</button>
        <p className="text-sm text-dark-400">Telegram: {state.telegram ? 'ligado' : 'desligado'}</p>
        <button onClick={() => app.__telegram()} className="btn-secondary w-full">Conectar ao Telegram</button>
      </Card>

      <Card className="space-y-3">
        <CardTitle>Backup</CardTitle>
        <p className="text-sm text-dark-400">Salva projetos, conversas e arquivos num .zip. As chaves não entram.</p>
        <button onClick={() => app.__backup()} className="btn-secondary w-full">Fazer backup</button>
        <button onClick={() => app.__restore(user?.id)} className="btn-secondary w-full">Restaurar backup</button>
      </Card>

      <Card className="space-y-3">
        <CardTitle>Conta</CardTitle>
        <p className="text-sm text-dark-400 break-all">{user?.email}</p>
        <button onClick={() => { logout(); navigate('/login') }} className="btn-danger w-full">
          <LogOut className="w-4 h-4" /> Sair
        </button>
      </Card>
    </div>
  )
}
