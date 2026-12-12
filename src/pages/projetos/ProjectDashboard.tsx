import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import pb from '@/lib/pocketbase/client'
import { useAuth } from '@/hooks/use-auth'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Progress } from '@/components/ui/progress'

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { toast } from 'sonner'
import { format, parseISO } from 'date-fns'
import { ClipboardList, Flag, Plus, User as UserIcon, Users } from 'lucide-react'
import { CardFormDialog } from '@/components/projetos/CardFormDialog'
import CardDetailsSheet from '@/components/projetos/CardDetailsSheet'

const STATUS_LABEL: Record<string, string> = {
  planejado: 'Planejado',
  em_andamento: 'Em andamento',
  concluido: 'Concluído',
  suspenso: 'Suspenso',
  cancelado: 'Cancelado',
}

const STATUS_BADGE: Record<string, string> = {
  planejado: 'bg-muted text-muted-foreground',
  em_andamento: 'bg-blue-500/15 text-blue-600 dark:text-blue-400',
  concluido: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400',
  suspenso: 'bg-amber-500/15 text-amber-600 dark:text-amber-400',
  cancelado: 'bg-red-500/15 text-red-600 dark:text-red-400',
}

export default function ProjectDashboard() {
  const { user } = useAuth() as any
  const [projetos, setProjetos] = useState<any[]>([])
  const [tarefas, setTarefas] = useState<any[]>([])
  const [usuarios, setUsuarios] = useState<any[]>([])
  const [carregando, setCarregando] = useState(true)
  const [formCardOpen, setFormCardOpen] = useState(false)
  const [fichaCardId, setFichaCardId] = useState<string | null>(null)
  const [fichaOpen, setFichaOpen] = useState(false)

  const fetchData = useCallback(async () => {
    try {
      const ps = await pb.collection('projetos').getFullList({
        filter: `empresa_id="${user.empresa_id}"`,
        expand: 'cliente_id,responsavel_id',
        sort: '-created',
      })
      setProjetos(ps)
      const ts = await pb.collection('tarefas').getFullList({
        filter: `empresa_id="${user.empresa_id}"`,
        expand: 'responsavel_id',
        sort: 'data_vencimento_planejada,titulo',
      })
      setTarefas(ts)
    } catch (err) {
      console.error('Erro ao carregar o dashboard de projetos', err)
      toast.error('Não foi possível carregar o dashboard de projetos.')
    } finally {
      setCarregando(false)
    }
  }, [user.empresa_id])

  useEffect(() => {
    fetchData()
  }, [fetchData])

  // Colegas da mesma empresa (responsáveis possíveis).
  useEffect(() => {
    if (!user?.empresa_id) return
    pb.collection('users')
      .getFullList({
        filter: `empresa_id="${user.empresa_id}" && ativo=true`,
        sort: 'name',
      })
      .then((u) => setUsuarios(u))
      .catch(() => setUsuarios([]))
  }, [user?.empresa_id])

  // Clientes da empresa, para vincular ao novo projeto.
  const [clientes, setClientes] = useState<any[]>([])
  useEffect(() => {
    if (!user?.empresa_id) return
    pb.collection('clientes')
      .getFullList({ filter: `empresa_id="${user.empresa_id}"`, sort: 'razao_social' })
      .then((cs) => setClientes(cs))
      .catch(() => setClientes([]))
  }, [user?.empresa_id])

  const metricas = useMemo(() => {
    const ativos = projetos.filter((p) => p.status !== 'concluido' && p.status !== 'cancelado')
    const atrasados = ativos.filter((p) => {
      if (!p.data_fim_planejada) return false
      return new Date(p.data_fim_planejada) < new Date()
    })
    const idsAtrasados = new Set(atrasados.map((p) => p.id))
    const tarefasAtrasadas = tarefas.filter(
      (t) =>
        t.status !== 'concluida' &&
        t.status !== 'encerrada' &&
        t.data_vencimento_planejada &&
        new Date(t.data_vencimento_planejada) < new Date(),
    )
    const concluidas = tarefas.filter((t) => t.status === 'concluida').length
    const progressoMedio = tarefas.length > 0 ? Math.round((concluidas / tarefas.length) * 100) : 0
    return {
      totalProjetos: projetos.length,
      ativos: ativos.length,
      atrasados,
      tarefasAtrasadas,
      progressoMedio,
      idsAtrasados,
    }
  }, [projetos, tarefas])

  const progressoProjeto = (pid: string) => {
    const ts = tarefas.filter((t) => t.projeto_id === pid)
    if (ts.length === 0) return { pct: 0, total: 0, concluidas: 0, atrasadas: 0 }
    const concluidas = ts.filter((t) => t.status === 'concluida').length
    const atrasadas = ts.filter(
      (t) =>
        t.status !== 'concluida' &&
        t.status !== 'encerrada' &&
        t.data_vencimento_planejada &&
        new Date(t.data_vencimento_planejada) < new Date(),
    ).length
    return {
      pct: Math.round((concluidas / ts.length) * 100),
      total: ts.length,
      concluidas,
      atrasadas,
    }
  }

  if (carregando) {
    return (
      <div className="flex items-center justify-center h-dvh text-muted-foreground">
        Carregando dashboard de projetos…
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div>
          <h2 className="text-3xl font-bold tracking-tight">Dashboard de Projetos</h2>
          <p className="text-muted-foreground">
            Visão geral de projetos, atividades, prazos e responsáveis.
          </p>
        </div>
        <Button onClick={() => setFormCardOpen(true)}>
          <Plus className="mr-2 h-4 w-4" /> Novo card
        </Button>
      </div>

      {/* Métricas */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Projetos ativos</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold">{metricas.ativos}</p>
            <p className="text-xs text-muted-foreground">de {metricas.totalProjetos} no total</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Atividades</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold">{tarefas.length}</p>
            <p className="text-xs text-muted-foreground">
              {metricas.tarefasAtrasadas.length} atrasada
              {metricas.tarefasAtrasadas.length === 1 ? '' : 's'}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Progresso geral</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold">{metricas.progressoMedio}%</p>
            <Progress
              value={metricas.progressoMedio}
              className="mt-2"
              aria-label="Progresso geral"
            />
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Projetos atrasados</CardDescription>
          </CardHeader>
          <CardContent>
            <p
              className={`text-3xl font-bold ${metricas.atrasados.length > 0 ? 'text-red-500' : ''}`}
            >
              {metricas.atrasados.length}
            </p>
            <p className="text-xs text-muted-foreground">data planejada vencida</p>
          </CardContent>
        </Card>
      </div>

      {/* Lista de projetos */}
      {projetos.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center space-y-3">
            <Users className="mx-auto h-10 w-10 text-muted-foreground" aria-hidden="true" />
            <p className="text-sm text-muted-foreground">
              Nenhum projeto cadastrado ainda. Crie o primeiro projeto para começar a acompanhar
              premissas, atividades e cronograma.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {projetos.map((p) => {
            const prog = progressoProjeto(p.id)
            const resp = p.expand?.responsavel_id
            const cliente = p.expand?.cliente_id
            const atrasado = metricas.idsAtrasados.has(p.id)
            return (
              <Card key={p.id} className="flex flex-col">
                <CardHeader className="pb-2">
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      className="text-left focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring rounded"
                      onClick={() => {
                        setFichaCardId(p.id)
                        setFichaOpen(true)
                      }}
                      aria-label={`Abrir ficha do card ${p.nome}`}
                    >
                      <CardTitle className="text-base hover:underline">{p.nome}</CardTitle>
                    </button>
                    <Badge
                      variant="secondary"
                      className={`shrink-0 uppercase text-[10px] ${STATUS_BADGE[p.status] || ''}`}
                    >
                      {STATUS_LABEL[p.status] || p.status}
                    </Badge>
                  </div>
                  <CardDescription>
                    {cliente ? cliente.razao_social || cliente.nome_fantasia : 'Sem cliente'}
                    {atrasado && ' • Atrasado'}
                  </CardDescription>
                </CardHeader>
                <CardContent className="flex-1 space-y-3">
                  <div>
                    <div className="flex justify-between text-xs mb-1">
                      <span>
                        {prog.concluidas} de {prog.total} atividades
                      </span>
                      <span className="font-semibold">{prog.pct}%</span>
                    </div>
                    <Progress
                      value={prog.pct}
                      aria-label={`Progresso de ${p.nome}: ${prog.pct}%`}
                    />
                  </div>
                  <div className="text-xs text-muted-foreground flex flex-wrap gap-x-4 gap-y-1">
                    <span className="inline-flex items-center gap-1">
                      <UserIcon className="h-3 w-3" aria-hidden="true" />
                      {resp?.nome_completo || resp?.name || 'Sem responsável'}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Flag className="h-3 w-3" aria-hidden="true" />
                      {prog.atrasadas} atividade{prog.atrasadas === 1 ? '' : 's'} atrasada
                      {prog.atrasadas === 1 ? '' : 's'}
                    </span>
                  </div>
                  <div className="text-xs text-muted-foreground flex flex-wrap gap-x-4 gap-y-1">
                    <span>
                      Início: {p.data_inicio ? format(parseISO(p.data_inicio), 'dd/MM/yyyy') : '—'}
                    </span>
                    <span>
                      Fim planejado:{' '}
                      {p.data_fim_planejada
                        ? format(parseISO(p.data_fim_planejada), 'dd/MM/yyyy')
                        : '—'}
                    </span>
                  </div>
                </CardContent>
                <CardFooter className="gap-2 pt-0">
                  <Button asChild size="sm" variant="outline" className="flex-1">
                    <Link to={`/projetos/${p.id}`}>Detalhes</Link>
                  </Button>
                  <Button asChild size="sm" className="flex-1">
                    <Link to={`/projetos/kanban/${p.id}`}>Kanban</Link>
                  </Button>
                </CardFooter>
              </Card>
            )
          })}
        </div>
      )}

      <CardFormDialog
        aberto={formCardOpen}
        onOpenChange={setFormCardOpen}
        empresaId={user.empresa_id}
        clientes={clientes}
        usuarios={usuarios}
        card={null}
        salvo={() => fetchData()}
      />

      <CardDetailsSheet
        cardId={fichaOpen && fichaCardId ? fichaCardId : ''}
        aberto={fichaOpen}
        onOpenChange={(v) => {
          setFichaOpen(v)
          if (!v) fetchData()
        }}
      />
    </div>
  )
}
