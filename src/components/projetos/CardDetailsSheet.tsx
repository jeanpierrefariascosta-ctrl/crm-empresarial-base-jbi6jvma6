import { useCallback, useEffect, useState } from 'react'
import pb from '@/lib/pocketbase/client'
import { useAuth } from '@/hooks/use-auth'
import { useRealtime } from '@/hooks/use-realtime'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Progress } from '@/components/ui/progress'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { toast } from 'sonner'
import { Loader2, Plus } from 'lucide-react'
import { formatarMoeda, formatarData, LABEL_TIPO, LABEL_GRUPO } from '@/lib/cards'
import ComentariosCard from '@/components/projetos/ComentariosCard'
import SubtarefasTarefa from '@/components/projetos/SubtarefasTarefa'
import { TarefaFormDialog } from '@/components/projetos/CardFormDialog'

/** Ficha do card: resumo, tarefas (com subtarefas 1.1) e comentários com anexos. */
export default function CardDetailsSheet({
  cardId,
  aberto,
  onOpenChange,
  atualizado,
}: {
  cardId: string
  aberto: boolean
  onOpenChange: (v: boolean) => void
  atualizado?: (c: any) => void
}) {
  const { user } = useAuth() as any
  const [card, setCard] = useState<any>(null)
  const [tarefas, setTarefas] = useState<any[]>([])
  const [usuarios, setUsuarios] = useState<any[]>([])
  const [carregando, setCarregando] = useState(true)
  const [novoTarefaOpen, setNovoTarefaOpen] = useState(false)

  const carregarCard = useCallback(async () => {
    if (!cardId) return
    try {
      const c = await pb.collection('projetos').getOne(cardId, {
        expand: 'cliente_id,responsavel_id',
      })
      setCard(c)
      atualizado?.(c)
    } catch (err) {
      console.error('Erro ao carregar o card', err)
      toast.error('Não foi possível carregar o card.')
    }
  }, [cardId])

  const carregarTarefas = useCallback(async () => {
    if (!cardId) return
    try {
      const ts = await pb.collection('tarefas').getFullList({
        filter: `projeto_id="${cardId}" && tarefa_pai_id=""`,
        expand: 'responsavel_id',
        sort: 'created',
      })
      setTarefas(ts)
    } catch (err) {
      console.error('Erro ao carregar as tarefas do card', err)
    } finally {
      setCarregando(false)
    }
  }, [cardId])

  useEffect(() => {
    if (aberto && cardId) {
      setCarregando(true)
      carregarCard()
      carregarTarefas()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aberto, cardId])

  useEffect(() => {
    if (!user?.empresa_id) return
    pb.collection('users')
      .getFullList({ filter: `empresa_id="${user.empresa_id}" && ativo=true`, sort: 'name' })
      .then((u) => setUsuarios(u))
      .catch(() => setUsuarios([]))
  }, [user?.empresa_id])

  // Realtime: recarrega o card (o hook recalcula o % no servidor) e as tarefas
  useRealtime('projetos', (e) => {
    if (e.record.id === cardId && aberto) carregarCard()
  })
  useRealtime('tarefas', (e) => {
    if (!aberto || e.record.projeto_id !== cardId) return
    if (['create', 'update', 'delete'].includes(e.action)) carregarTarefas()
  })

  const alternarTarefa = async (t: any) => {
    const concluida = t.status === 'concluida' || t.status === 'encerrada'
    try {
      await pb.collection('tarefas').update(t.id, {
        status: concluida ? 'em_andamento' : 'concluida',
        percentual_conclusao: concluida ? 0 : 100,
        data_conclusao_realizada: concluida ? null : new Date().toISOString(),
      })
      toast.success(concluida ? 'Tarefa reaberta.' : 'Tarefa concluída — % do card recalculado.')
    } catch (err: any) {
      console.error(err)
      toast.error(err?.message || 'Erro ao atualizar a tarefa.')
    }
  }

  if (!cardId) return null

  return (
    <Sheet open={aberto} onOpenChange={onOpenChange}>
      <SheetContent className="w-full sm:max-w-xl overflow-y-auto p-0 flex flex-col">
        {carregando && !card ? (
          <div className="flex items-center justify-center h-dvh gap-2 text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Carregando card…
          </div>
        ) : !card ? (
          <div className="p-6 text-sm text-muted-foreground">Card não encontrado.</div>
        ) : (
          <>
            <SheetHeader className="p-4 pb-2 space-y-1">
              <div className="flex items-start justify-between gap-2">
                <SheetTitle className="text-lg">{card.nome}</SheetTitle>
                <Badge variant="secondary" className="shrink-0 text-[10px] uppercase">
                  {LABEL_TIPO[card.tipo] || 'Card'}
                </Badge>
              </div>
              <SheetDescription>
                {LABEL_GRUPO[card.grupo] || 'Grupo —'} ·{' '}
                {card.expand?.cliente_id?.razao_social ||
                  card.expand?.cliente_id?.nome_fantasia ||
                  'Sem cliente'}{' '}
                ·{' '}
                {card.expand?.responsavel_id?.nome_completo ||
                  card.expand?.responsavel_id?.name ||
                  'Sem responsável'}
              </SheetDescription>
            </SheetHeader>

            <div className="px-4 pb-2 grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-md border p-2">
                <p className="text-muted-foreground">Valor</p>
                <p className="font-semibold">{formatarMoeda(card.valor || 0)}</p>
              </div>
              <div className="rounded-md border p-2">
                <p className="text-muted-foreground">% de conclusão (recalculado)</p>
                <div className="flex items-center gap-2">
                  <Progress value={card.percentual_conclusao || 0} className="h-2" />
                  <span className="font-semibold">{card.percentual_conclusao || 0}%</span>
                </div>
              </div>
              <div className="rounded-md border p-2">
                <p className="text-muted-foreground">Início</p>
                <p>{card.data_inicio ? formatarData(card.data_inicio) : '—'}</p>
              </div>
              <div className="rounded-md border p-2">
                <p className="text-muted-foreground">Fim planejado</p>
                <p>{card.data_fim_planejada ? formatarData(card.data_fim_planejada) : '—'}</p>
              </div>
            </div>

            {(card.descricao || card.premissas) && (
              <div className="px-4 pb-3 space-y-2 text-xs">
                {card.descricao && (
                  <div>
                    <p className="font-medium text-muted-foreground">Descrição</p>
                    <p className="whitespace-pre-wrap">{card.descricao}</p>
                  </div>
                )}
                {card.premissas && (
                  <div>
                    <p className="font-medium text-muted-foreground">Premissas</p>
                    <p className="whitespace-pre-wrap">{card.premissas}</p>
                  </div>
                )}
              </div>
            )}

            <Tabs defaultValue="tarefas" className="flex-1 flex flex-col px-4 pb-4 min-h-0">
              <TabsList>
                <TabsTrigger value="tarefas">Tarefas</TabsTrigger>
                <TabsTrigger value="comentarios">Comentários</TabsTrigger>
              </TabsList>

              <TabsContent value="tarefas" className="flex-1 overflow-y-auto mt-2 space-y-3">
                <div className="flex justify-end">
                  <Button size="sm" onClick={() => setNovoTarefaOpen(true)}>
                    <Plus className="mr-1 h-3 w-3" aria-hidden="true" /> Nova tarefa
                  </Button>
                </div>
                {tarefas.length === 0 ? (
                  <p className="text-xs text-muted-foreground">Nenhuma tarefa de 1º nível ainda.</p>
                ) : (
                  <div className="space-y-3">
                    {tarefas.map((t) => {
                      const concluida = t.status === 'concluida' || t.status === 'encerrada'
                      return (
                        <div key={t.id} className="rounded-md border p-3 space-y-2">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p
                                className={`text-sm font-medium truncate ${concluida ? 'line-through text-muted-foreground' : ''}`}
                              >
                                {t.titulo}
                              </p>
                              <p className="text-[10px] text-muted-foreground">
                                {t.expand?.responsavel_id?.nome_completo ||
                                  t.expand?.responsavel_id?.name ||
                                  'Sem responsável'}
                                {t.data_vencimento_planejada &&
                                  ` · vence ${formatarData(t.data_vencimento_planejada)}`}
                              </p>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
                                {t.percentual_conclusao ?? 0}%
                              </Badge>
                              <Button
                                size="sm"
                                variant="ghost"
                                className="h-7 px-2 text-xs"
                                onClick={() => alternarTarefa(t)}
                                aria-label={
                                  concluida ? `Reabrir ${t.titulo}` : `Concluir ${t.titulo}`
                                }
                              >
                                {concluida ? 'Reabrir' : 'Concluir'}
                              </Button>
                            </div>
                          </div>
                          <Progress value={t.percentual_conclusao || 0} className="h-1.5" />
                          {/* Subtarefas (nível 1.1): o hook recalcula o % do pai e do card */}
                          <SubtarefasTarefa
                            tarefa={t}
                            cardId={cardId}
                            empresaId={user.empresa_id}
                            responsaveis={usuarios}
                            atualizada={() => carregarTarefas()}
                          />
                        </div>
                      )
                    })}
                  </div>
                )}
              </TabsContent>

              <TabsContent value="comentarios" className="flex-1 overflow-y-auto mt-2">
                <ComentariosCard cardId={cardId} />
              </TabsContent>
            </Tabs>
          </>
        )}
      </SheetContent>

      <TarefaFormDialog
        aberto={novoTarefaOpen}
        onOpenChange={setNovoTarefaOpen}
        cardId={cardId}
        empresaId={user?.empresa_id}
        usuarios={usuarios}
        criada={() => carregarTarefas()}
      />
    </Sheet>
  )
}
