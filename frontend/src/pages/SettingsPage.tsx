import { useState, useEffect } from 'react'
import { useAuthStore } from '../stores/authStore'
import { apiKeysApi } from '../lib/api'
import { Key, Plus, Trash2, Shield, Copy, LogOut } from 'lucide-react'
import { Card, CardHeader, CardTitle, CardContent } from '../components/ui/Card'
import { Badge } from '../components/ui/Badge'
import { Toast } from '../components/Toast'
import { useNavigate } from 'react-router-dom'

export function SettingsPage() {
  const { user, logout } = useAuthStore()
  const navigate = useNavigate()
  const [apiKeys, setApiKeys] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [newKeyName, setNewKeyName] = useState('')
  const [creating, setCreating] = useState(false)
  const [showKey, setShowKey] = useState<string | null>(null)
  const [toasts, setToasts] = useState<{ type: string; message: string }[]>([])

  useEffect(() => {
    fetchApiKeys()
  }, [])

  const fetchApiKeys = async () => {
    try {
      const response = await apiKeysApi.list()
      setApiKeys(response.data)
    } catch (err: unknown) {
      console.error('Failed to fetch API keys', err)
    } finally {
      setLoading(false)
    }
  }

  const createApiKey = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newKeyName.trim()) return
    setCreating(true)
    try {
      const response = await apiKeysApi.create({ name: newKeyName })
      setShowKey(response.data.key)
      setApiKeys([...apiKeys, response.data])
      setNewKeyName('')
      addToast('success', 'API Key criada com sucesso!')
    } catch (err: unknown) {
      addToast('error', err instanceof Error ? err.message : 'Failed to create API key')
    } finally {
      setCreating(false)
    }
  }

  const revokeApiKey = async (id: number) => {
    if (!window.confirm('Tem certeza que deseja revogar esta API Key?')) return
    try {
      await apiKeysApi.revoke(id)
      setApiKeys(apiKeys.filter((k) => k.id !== id))
      addToast('success', 'API Key revogada')
    } catch (err: unknown) {
      addToast('error', 'Failed to revoke API key')
    }
  }

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text)
    addToast('success', 'Copiado para área de transferência')
  }

  const addToast = (type: string, message: string) => {
    const id = Date.now()
    setToasts([...toasts, { type, message }])
    setTimeout(() => setToasts(toasts.filter((t) => Date.now() !== id)), 5000)
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-white">Configurações</h1>
        <p className="text-dark-400">Gerencie sua conta e chaves de API</p>
      </div>

      {/* User Profile */}
      <Card>
        <CardHeader>
          <CardTitle>Perfil do Usuário</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-full bg-primary-500/20 flex items-center justify-center">
              <Shield className="w-6 h-6 text-primary-400" />
            </div>
            <div>
              <h3 className="font-medium text-white">{user?.full_name || user?.email}</h3>
              <p className="text-dark-500 text-sm">{user?.email}</p>
              <Badge variant="secondary">{user?.role}</Badge>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* API Keys */}
      <Card>
        <CardHeader className="flex items-center justify-between">
          <CardTitle>Chaves de API</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Create form */}
          <form onSubmit={createApiKey} className="space-y-4">
            <div className="space-y-2">
              <label className="label">Nome da Chave</label>
              <input
                type="text"
                className="input"
                placeholder="Ex: Chave para Android"
                value={newKeyName}
                onChange={(e) => setNewKeyName(e.target.value)}
                required
              />
            </div>
            <button
              type="submit"
              disabled={creating}
              className="btn-primary flex items-center gap-2 w-full disabled:opacity-60"
            >
              {creating ? (
                <>
                  <Plus className="w-4 h-4 animate-spin" />
                  Criando...
                </>
              ) : (
                <>
                  <Plus className="w-4 h-4" />
                  Gerar Nova Chave
                </>
              )}
            </button>
          </form>

          {/* Show key if created */}
          {showKey && (
            <div className="bg-primary-500/10 border border-primary-500/30 rounded-lg p-4">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-medium text-primary-400 uppercase">Sua nova API Key</span>
                <button
                  onClick={() => { copyToClipboard(showKey || ''); setShowKey(null) }}
                  className="text-xs text-primary-400 hover:text-primary-300"
                >
                  <Copy className="w-3 h-3 mr-1" /> Copiar
                </button>
              </div>
              <div className="flex items-center gap-2">
                <span className="font-mono text-sm text-primary-300 bg-primary-900/50 px-3 py-2 rounded break-all">
                  {showKey}
                </span>
                <p className="text-xs text-dark-500 flex-1">
                  ⚠️ Esta chave será mostrada apenas uma vez. Guarde-a em local seguro.
                </p>
              </div>
            </div>
          )}

          {/* API Keys list */}
          <div className="space-y-2">
            {loading ? (
              <div className="text-center py-4 text-dark-500">Carregando...</div>
            ) : apiKeys.length === 0 ? (
              <div className="text-center py-8 text-dark-500">
                <Key className="w-8 h-8 mx-auto mb-2 text-dark-600" />
                <p>Nenhuma chave de API criada</p>
              </div>
            ) : (
              apiKeys.map((key) => (
                <div key={key.id} className="flex items-center justify-between p-3 bg-dark-800 rounded-lg border border-dark-700">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-dark-700 flex items-center justify-center">
                      <Key className="w-5 h-5 text-dark-400" />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-dark-200">{key.name}</p>
                      <p className="text-xs text-dark-500">
                        {key.key_prefix}... • Criado em {new Date(key.created_at).toLocaleDateString('pt-BR')}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant={key.is_active ? 'success' : 'danger'}>
                      {key.is_active ? 'Ativa' : 'Revogada'}
                    </Badge>
                    <button
                      onClick={() => revokeApiKey(key.id)}
                      className="text-dark-400 hover:text-red-400 p-1"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-4">
          <button onClick={() => (window as any).__nvidiaKey()} className="btn-primary w-full">
            API Key da NVIDIA (Nemotron 3.5 Super VL)
          </button>
          <button onClick={() => (window as any).__telegram()} className="btn-primary w-full mt-2">
            Conectar ao Telegram
          </button>
        </CardContent>
      </Card>

      {/* Logout */}
      <Card>
        <CardContent className="p-4">
          <button
            onClick={() => { logout(); navigate('/login') }}
            className="btn-danger w-full flex items-center justify-center gap-2"
          >
            <LogOut className="w-4 h-4" /> Sair da Conta
          </button>
        </CardContent>
      </Card>

      {/* Toasts */}
      <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2">
        {toasts.map((toast, i) => (
          <Toast key={i} type={toast.type as any} message={toast.message} />
        ))}
      </div>
    </div>
  )
}