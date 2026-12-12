import { useEffect, useState, useCallback } from 'react'
import { Link } from 'react-router-dom'
import pb from '@/lib/pocketbase/client'
import { useAuth } from '@/hooks/use-auth'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { toast } from 'sonner'
import {
  Briefcase,
  FolderKanban,
  TrendingUp,
  AlertTriangle,
  Users,
  CheckCircle2,
  Plus,
} from 'lucide-react'
import { formatarMoeda } from '@/lib/cards'
import { CardFormDialog } from '@/components/projetos/CardFormDialog'

type Resumo = {
  cards: any[]
  leads: any[]
}

export default function ExecutiveDashboard() {
  const { user } = useAuth() as any
  const [dados, setDados] = useState<Resumo>({ cards: [], leads: [] })
  const [carregando, setCarregando] = useState(true)
  const [formCardOpen, setFormCardOpen] = useState(false)
  const [clientes, setClientes] = useState<any[]>([])
  const [usuarios, setUsuarios] = useState<any[]>([])

  const carregar = useCallback(async () => {
    if (!user?.empresa_id) return
    try {
      const [cards, leads] = await Promise.all([
        pb.collection('projetos').getFullList({
          filter: `empresa_id="${user.empresa_id}"`,
          sort: '-created',
        }),
        pb.collection('leads').getFullList({
          filter: `empresa_id="${user.empresa_id}"`,
        }),
      ])
      setDados({ cards, leads })
    } catch (err) {
      console.error(err)
      toast.error('Erro ao carregar o painel executivo.')
    } finally {
      setCarregando(false)
    }
  }, [user?.empresa_id])

  useEffect(() => {
    carregar()
  }, [carregar])

  useEffect(() => {
    if (!user?.empresa_id) return
    Promise.all([
      pb
        .collection('clientes')
        .getFullList({ filter: `empresa_id="${user.empresa_id}"`, sort: 'razao_social' }),
      pb
        .collection('users')
        .getFullList({ filter: `empresa_id="${user.empresa_id}" && ativo=true`, sort: 'name' }),
    ])
      .then(([cs, us]) => {
        setClientes(cs)
        setUsuarios(us)
      })
      .catch(() => {})
  }, [user?.empresa_id])

  const cards = dados.cards
  const vendas = cards.filter((c) => c.grupo === 'vendas')
  const projetos = cards.filter((c) => c.grupo !== 'vendas')
  const ativos = cards.filter((c) => ['planejado', 'em_andamento'].includes(c.status))
  const atrasados = ativos.filter(
    (c) => c.data_fim_planejada && new Date(c.data_fim_planejada) < new Date(),
  )
  const concluidos = cards.filter((c) => c.status === 'concluido')
  const valorPipeline = cards
    .filter((c) => !['concluido', 'cancelado'].includes(c.status))
    .reduce((acc, c) => acc + (c.valor || 0), 0)

  const pctGrupo = (lista: any[]) =>
    lista.length === 0
      ? 0
      : Math.round(lista.reduce((acc, c) => acc + (c.percentual_conclusao || 0), 0) / lista.length)

  const leadsAbertos = dados.leads.filter(
    (l) => !['fechado', 'perdido'].includes(l.etapa_kanban),
  ).length

  if (carregando) {
    return <div className="py-20 text-center text-muted-foreground">Carregando painel…</div>
  }

  return (
    <div className="space-y-8">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Painel Executivo</h1>
          <p className="text-muted-foreground">
            Visão geral consolidada de Vendas e Projetos da empresa.
          </p>
        </div>
        <Button onClick={() => setFormCardOpen(true)}>
          <Plus className="mr-2 h-4 w-4" /> Novo card
        </Button>
      </div>

      {/* Indicadores gerais */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Cards ativos</CardTitle>
            <FolderKanban className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{ativos.length}</div>
            <p className="text-xs text-muted-foreground">de {cards.length} cards no total</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Valor em aberto</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatarMoeda(valorPipeline)}</div>
            <p className="text-xs text-muted-foreground">cards em planejamento ou andamento</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Atrasados</CardTitle>
            <AlertTriangle className="h-4 w-4 text-amber-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-amber-600">{atrasados.length}</div>
            <p className="text-xs text-muted-foreground">cards com prazo vencido</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Leads em aberto</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{leadsAbertos}</div>
            <p className="text-xs text-muted-foreground">no pipeline de vendas</p>
          </CardContent>
        </Card>
      </div>

      {/* Grupos: Vendas e Projetos */}
      <div className="grid gap-6 lg:grid-cols-2">
        {(
          [
            {
              grupo: 'vendas',
              titulo: 'Vendas',
              icone: Briefcase,
              lista: vendas,
              cor: 'text-sky-600',
            },
            {
              grupo: 'projetos',
              titulo: 'Projetos',
              icone: FolderKanban,
              lista: projetos,
              cor: 'text-violet-600',
            },
          ] as const
        ).map((g) => {
          const Icone = g.icone
          const pct = pctGrupo(g.lista)
          return (
            <Card key={g.grupo} className="flex flex-col">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="flex items-center gap-2 text-lg">
                  <Icone className={`h-5 w-5 ${g.cor}`} aria-hidden="true" />
                  {g.titulo}
                </CardTitle>
                <Badge variant="secondary">{g.lista.length} cards</Badge>
              </CardHeader>
              <CardContent className="flex-1 space-y-4">
                <div>
                  <div className="flex justify-between text-sm mb-1">
                    <span className="text-muted-foreground">Progresso médio</span>
                    <span className="font-semibold">{pct}%</span>
                  </div>
                  <Progress value={pct} aria-label={`Progresso de ${g.titulo}: ${pct}%`} />
                </div>
                {g.lista.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Nenhum card neste grupo ainda.</p>
                ) : (
                  <ul role="list" className="space-y-2">
                    {g.lista.slice(0, 5).map((c) => {
                      const atrasado =
                        c.data_fim_planejada &&
                        !['concluido', 'cancelado'].includes(c.status) &&
                        new Date(c.data_fim_planejada) < new Date()
                      return (
                        <li key={c.id}>
                          <Link
                            to={`/projetos/${c.id}`}
                            className="flex items-center justify-between gap-3 rounded-md border p-3 hover:bg-muted/50 transition-colors"
                          >
                            <div className="min-w-0">
                              <div className="font-medium truncate">{c.nome}</div>
                              <div className="text-xs text-muted-foreground truncate">
                                {formatarMoeda(c.valor)} · {c.percentual_conclusao || 0}%
                              </div>
                            </div>
                            {atrasado ? (
                              <Badge className="bg-red-500/15 text-red-600 shrink-0">
                                Atrasado
                              </Badge>
                            ) : (
                              <Badge variant="secondary" className="shrink-0">
                                {c.status === 'concluido' ? (
                                  <>
                                    <CheckCircle2 className="h-3 w-3 mr-1" aria-hidden="true" />
                                    Concluído
                                  </>
                                ) : (
                                  `${c.percentual_conclusao || 0}%`
                                )}
                              </Badge>
                            )}
                          </Link>
                        </li>
                      )
                    })}
                  </ul>
                )}
                <Button asChild variant="outline" className="w-full">
                  <Link to="/projetos/dashboard">
                    <Plus className="mr-2 h-4 w-4" /> Abrir {g.titulo}
                  </Link>
                </Button>
              </CardContent>
            </Card>
          )
        })}
      </div>

      <div className="flex flex-wrap gap-3">
        <Button asChild>
          <Link to="/projetos/kanban">Ver Kanban de Projetos</Link>
        </Button>
        <Button asChild variant="outline">
          <Link to="/vendas/leads">Ver pipeline de vendas</Link>
        </Button>
        <Button asChild variant="outline">
          <Link to="/usuarios">Gerenciar usuários</Link>
        </Button>
      </div>

      <CardFormDialog
        aberto={formCardOpen}
        onOpenChange={setFormCardOpen}
        empresaId={user.empresa_id}
        clientes={clientes}
        usuarios={usuarios}
        card={null}
        salvo={() => carregar()}
      />
    </div>
  )
}
