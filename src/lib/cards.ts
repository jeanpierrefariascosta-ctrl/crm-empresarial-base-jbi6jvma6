import { useState, useEffect, useCallback } from 'react'
import pb from '@/lib/pocketbase/client'

export type Usuario = {
  id: string
  name?: string
  nome_completo?: string
  email?: string
  funcao?: string
  cargo?: string
  telefone?: string
  ativo?: boolean
}

/** Colegas da mesma empresa (para responsáveis, destinatários e listagem de usuários). */
export function useUsuarios(empresaId?: string, incluirInativos = false) {
  const [usuarios, setUsuarios] = useState<Usuario[]>([])
  const [carregando, setCarregando] = useState(true)

  const carregar = useCallback(async () => {
    if (!empresaId) {
      setUsuarios([])
      setCarregando(false)
      return
    }
    setCarregando(true)
    try {
      const filtro = incluirInativos
        ? `empresa_id="${empresaId}"`
        : `empresa_id="${empresaId}" && ativo=true`
      const lista = await pb.collection('users').getFullList({
        filter: filtro,
        sort: 'name',
      })
      setUsuarios(lista as unknown as Usuario[])
    } catch {
      setUsuarios([])
    } finally {
      setCarregando(false)
    }
  }, [empresaId, incluirInativos])

  useEffect(() => {
    carregar()
  }, [carregar])

  return { usuarios, carregando, recarregar: carregar }
}

export function nomeUsuario(u?: Usuario | null) {
  return u?.nome_completo || u?.name || u?.email || '—'
}

export const GRUPOS = [
  { value: 'vendas', label: 'Vendas' },
  { value: 'projetos', label: 'Projetos' },
] as const

export const TIPOS_CARD = [
  { value: 'projeto', label: 'Projeto' },
  { value: 'prospeccao', label: 'Prospecção' },
  { value: 'orcamento', label: 'Orçamento' },
  { value: 'outro', label: 'Outro' },
] as const

export const STATUS_CARD = [
  { value: 'planejado', label: 'Planejado' },
  { value: 'em_andamento', label: 'Em andamento' },
  { value: 'concluido', label: 'Concluído' },
  { value: 'suspenso', label: 'Suspenso' },
  { value: 'cancelado', label: 'Cancelado' },
] as const

export const LABEL_GRUPO: Record<string, string> = { vendas: 'Vendas', projetos: 'Projetos' }
export const LABEL_TIPO: Record<string, string> = {
  projeto: 'Projeto',
  prospeccao: 'Prospecção',
  orcamento: 'Orçamento',
  outro: 'Outro',
}
export const LABEL_STATUS_CARD: Record<string, string> = {
  planejado: 'Planejado',
  em_andamento: 'Em andamento',
  concluido: 'Concluído',
  suspenso: 'Suspenso',
  cancelado: 'Cancelado',
}

export const STATUS_BADGE_CARD: Record<string, string> = {
  planejado: 'bg-muted text-muted-foreground',
  em_andamento: 'bg-blue-500/15 text-blue-600',
  concluido: 'bg-emerald-500/15 text-emerald-600',
  suspenso: 'bg-amber-500/15 text-amber-600',
  cancelado: 'bg-red-500/15 text-red-600',
}

export function formatarMoeda(v?: number | null) {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(v || 0)
}

export function formatarData(v?: string | null) {
  if (!v) return '—'
  try {
    return new Intl.DateTimeFormat('pt-BR').format(new Date(v))
  } catch {
    return '—'
  }
}
