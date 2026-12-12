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
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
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
  const [novoOpen, setNovoOpen] = useState(false)
  const [salvando, setSalvando] = useState(false)
  const [novo, setNovo] = useState({
    nome: '',
    cliente_id: '',
    responsavel_id: '',
    data_inicio: '',
    data_fim_planejada: '',
    premissas: '',
  })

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

  const salvarNovoProjeto = async () => {
    if (!novo.nome.trim()) {
      toast.error('Informe o nome do projeto.')
      return
    }
    setSalvando(true)
    try {
      await pb.collection('projetos').create({
        empresa_id: user.empresa_id,
        nome: novo.nome.trim(),
        cliente_id: novo.cliente_id || null,
        responsavel_id: novo.responsavel_id || null,
        status: 'planejado',
        data_inicio: novo.data_inicio
          ? new Date(`${novo.data_inicio}T12:00:00`).toISOString()
          : null,
        data_fim_planejada: novo.data_fim_planejada
          ? new Date(`${novo.data_fim_planejada}T12:00:00`).toISOString()
          : null,
        premissas: novo.premissas.trim(),
        valor: 0,
      })
      toast.success('Projeto criado com sucesso!')
      setNovoOpen(false)
      setNovo({
        nome: '',
        cliente_id: '',
        responsavel_id: '',
        data_inicio: '',
        data_fim_planejada: '',
        premissas: '',
      })
      await fetchData()
    } catch (err: any) {
      console.error(err)
      toast.error(err?.message || 'Erro ao criar o projeto.')
    } finally {
      setSalvando(false)
    }
  }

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
        <Button onClick={() => setNovoOpen(true)}>
          <Plus className="mr-2 h-4 w-4" /> Novo projeto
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
                    <CardTitle className="text-base">{p.nome}</CardTitle>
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

      {/* NOVO PROJETO */}
      <Dialog open={novoOpen} onOpenChange={setNovoOpen}>
        <DialogContent className="max-w-lg max-h-[85dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Novo projeto</DialogTitle>
            <DialogDescription>
              Defina nome, cliente, responsável, datas e premissas iniciais.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label htmlFor="proj-nome">Nome *</Label>
              <Input
                id="proj-nome"
                value={novo.nome}
                onChange={(e) => setNovo({ ...novo, nome: e.target.value })}
                placeholder="Ex.: Implantação CRM — Cliente X"
                autoComplete="off"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="proj-cliente">Cliente</Label>
                <Select
                  value={novo.cliente_id || undefined}
                  onValueChange={(v) => setNovo({ ...novo, cliente_id: v })}
                >
                  <SelectTrigger id="proj-cliente" aria-label="Cliente do projeto">
                    <SelectValue placeholder="Selecione…" />
                  </SelectTrigger>
                  <SelectContent>
                    {clientes.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.razao_social || c.nome_fantasia || c.id}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="proj-responsavel">Responsável</Label>
                <Select
                  value={novo.responsavel_id || undefined}
                  onValueChange={(v) => setNovo({ ...novo, responsavel_id: v })}
                >
                  <SelectTrigger id="proj-responsavel" aria-label="Responsável pelo projeto">
                    <SelectValue placeholder="Selecione…" />
                  </SelectTrigger>
                  <SelectContent>
                    {usuarios.map((u) => (
                      <SelectItem key={u.id} value={u.id}>
                        {u.nome_completo || u.name || u.email}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="proj-inicio">Data de início</Label>
                <Input
                  id="proj-inicio"
                  type="date"
                  value={novo.data_inicio}
                  onChange={(e) => setNovo({ ...novo, data_inicio: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="proj-fim">Fim planejado</Label>
                <Input
                  id="proj-fim"
                  type="date"
                  value={novo.data_fim_planejada}
                  onChange={(e) => setNovo({ ...novo, data_fim_planejada: e.target.value })}
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="proj-premissas">Premissas do projeto</Label>
              <textarea
                id="proj-premissas"
                value={novo.premissas}
                onChange={(e) => setNovo({ ...novo, premissas: e.target.value })}
                className="flex w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring min-h-[80px] resize-y"
                placeholder="Escopo, condições assumidas, dependências do cliente…"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setNovoOpen(false)} disabled={salvando}>
              Cancelar
            </Button>
            <Button onClick={salvarNovoProjeto} disabled={salvando}>
              {salvando ? 'Criando…' : 'Criar projeto'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
