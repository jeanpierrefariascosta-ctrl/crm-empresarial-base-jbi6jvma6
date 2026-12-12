import { useEffect, useState, useCallback } from 'react'
import { Link } from 'react-router-dom'
import pb from '@/lib/pocketbase/client'
import { useAuth } from '@/hooks/use-auth'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { Bar, BarChart, CartesianGrid, XAxis, ResponsiveContainer } from 'recharts'
import { Tooltip as RechartsTooltip } from 'recharts'
import { ChartContainer, ChartTooltipContent } from '@/components/ui/chart'
import { toast } from 'sonner'
import { formatarMoeda } from '@/lib/cards'

type CardVendas = {
  id: string
  nome: string
  status: string
  valor: number
  percentual_conclusao: number
  data_fim_planejada: string
}

export default function SalesDashboard() {
  const { selectedEmpresaId } = useAuth() as any
  const [metrics, setMetrics] = useState<any>(null)
  const [funnelData, setFunnelData] = useState<any[]>([])
  const [cardsVendas, setCardsVendas] = useState<CardVendas[]>([])
  const [erroMetrics, setErroMetrics] = useState(false)

  useEffect(() => {
    if (!selectedEmpresaId) return
    pb.send('/backend/v1/sales/metrics', { method: 'GET' })
      .then(setMetrics)
      .catch((err) => {
        console.error(err)
        setErroMetrics(true)
      })

    pb.collection('leads')
      .getFullList({ filter: `empresa_id="${selectedEmpresaId}"` })
      .then((leads) => {
        const stages = [
          'prospecção',
          'qualificação',
          'proposta',
          'negociação',
          'fechamento',
          'fechado',
        ]
        const data = stages.map((s) => ({
          stage: s.charAt(0).toUpperCase() + s.slice(1),
          count: leads.filter((l: any) => l.etapa_kanban === s).length,
        }))
        setFunnelData(data)
      })
      .catch(console.error)
  }, [selectedEmpresaId])

  const carregarCards = useCallback(async () => {
    if (!selectedEmpresaId) return
    try {
      const cards = await pb.collection('projetos').getFullList({
        filter: `empresa_id="${selectedEmpresaId}" && grupo="vendas"`,
        sort: '-created',
      })
      setCardsVendas(cards as unknown as CardVendas[])
    } catch (err) {
      console.error(err)
      toast.error('Erro ao carregar os cards de Vendas.')
    }
  }, [selectedEmpresaId])

  useEffect(() => {
    carregarCards()
  }, [carregarCards])

  const formatBRL = (val: number) =>
    new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(val || 0)

  const valorCards = cardsVendas
    .filter((c) => !['concluido', 'cancelado'].includes(c.status))
    .reduce((acc, c) => acc + (c.valor || 0), 0)
  const pctMedio =
    cardsVendas.length === 0
      ? 0
      : Math.round(
          cardsVendas.reduce((acc, c) => acc + (c.percentual_conclusao || 0), 0) /
            cardsVendas.length,
        )

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-3xl font-bold tracking-tight">Dashboard de Vendas</h2>
        <p className="text-muted-foreground">Acompanhe seus principais indicadores e pipeline.</p>
      </div>

      {erroMetrics && (
        <Card className="border-amber-300 bg-amber-50 dark:bg-amber-950/20">
          <CardContent className="py-3 text-sm text-amber-700 dark:text-amber-300">
            Não foi possível carregar os indicadores do servidor. O funil e os cards de Vendas
            continuam disponíveis abaixo.
          </CardContent>
        </Card>
      )}

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Oportunidades Abertas</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{metrics?.totalOpportunities ?? '—'}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Valor em Pipeline</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {metrics ? formatBRL(metrics.pipelineValue) : '—'}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Receita Prevista (Ponderada)</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {metrics ? formatBRL(metrics.predictedRevenue) : '—'}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Taxa de Conversão</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {metrics ? `${metrics.conversionRate.toFixed(1)}%` : '—'}
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-7">
        <Card className="col-span-4">
          <CardHeader>
            <CardTitle>Funil de Vendas</CardTitle>
          </CardHeader>
          <CardContent className="pl-2">
            <ChartContainer
              config={{ count: { label: 'Leads', color: 'hsl(var(--primary))' } }}
              className="h-[300px] w-full"
            >
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={funnelData}>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    stroke="hsl(var(--border))"
                  />
                  <XAxis
                    dataKey="stage"
                    stroke="hsl(var(--muted-foreground))"
                    fontSize={12}
                    tickLine={false}
                    axisLine={false}
                  />
                  <RechartsTooltip content={(props: any) => <ChartTooltipContent {...props} />} />
                  <Bar dataKey="count" fill="var(--color-count)" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </ChartContainer>
          </CardContent>
        </Card>
        <Card className="col-span-3">
          <CardHeader>
            <CardTitle>Performance de Fechamento</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-4xl font-bold text-emerald-500 mb-4 tracking-tight">
              {metrics ? formatBRL(metrics.confirmedRevenue) : '—'}
            </div>
            <p className="text-sm text-muted-foreground font-medium uppercase tracking-widest">
              Receita Confirmada
            </p>
            <div className="mt-8 space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Ciclo Médio de Vendas</span>
                <span className="font-semibold">{metrics?.averageCycleTime ?? '—'} dias</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Taxa de Sucesso (Win Rate)</span>
                <span className="font-semibold">
                  {metrics ? `${metrics.winRate.toFixed(1)}%` : '—'}
                </span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Cards do grupo Vendas (coleção projetos, grupo="vendas") */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle>Cards de Vendas</CardTitle>
          <Badge variant="secondary">{cardsVendas.length} cards</Badge>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-md border p-3">
              <p className="text-sm text-muted-foreground">Valor em aberto (cards)</p>
              <p className="text-xl font-semibold">{formatBRL(valorCards)}</p>
            </div>
            <div className="rounded-md border p-3">
              <p className="text-sm text-muted-foreground">Progresso médio</p>
              <div className="flex items-center gap-2">
                <Progress
                  value={pctMedio}
                  className="h-2"
                  aria-label={`Progresso médio: ${pctMedio}%`}
                />
                <span className="text-xl font-semibold">{pctMedio}%</span>
              </div>
            </div>
          </div>
          {cardsVendas.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Nenhum card no grupo Vendas ainda. Crie cards em “Novo card” no Painel Executivo ou no
              Kanban de Projetos.
            </p>
          ) : (
            <ul role="list" className="space-y-2">
              {cardsVendas.map((c) => {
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
                          {formatBRL(c.valor)} · {c.percentual_conclusao || 0}%
                        </div>
                      </div>
                      {atrasado ? (
                        <Badge className="bg-red-500/15 text-red-600 shrink-0">Atrasado</Badge>
                      ) : (
                        <Badge variant="secondary" className="shrink-0">
                          {c.percentual_conclusao || 0}%
                        </Badge>
                      )}
                    </Link>
                  </li>
                )
              })}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
