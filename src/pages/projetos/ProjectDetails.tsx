import { useEffect, useState, useCallback } from 'react'
import { useParams, Link } from 'react-router-dom'
import pb from '@/lib/pocketbase/client'
import { useAuth } from '@/hooks/use-auth'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { Separator } from '@/components/ui/separator'
import { Textarea } from '@/components/ui/textarea'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { toast } from 'sonner'
import { format, parseISO, differenceInCalendarDays } from 'date-fns'
import {
  Lock,
  Pencil,
  Trash2,
  CalendarDays,
  User as UserIcon,
  Flag,
  ArrowLeft,
  ClipboardList,
} from 'lucide-react'
import CardDetailsSheet from '@/components/projetos/CardDetailsSheet'

const STATUS_OPTIONS = [
  { value: 'aberta', label: 'Aberta' },
  { value: 'em_andamento', label: 'Em andamento' },
  { value: 'em_revisao', label: 'Em revisão' },
  { value: 'concluida', label: 'Concluída' },
  { value: 'encerrada', label: 'Encerrada' },
]

const PRIORIDADE_OPTIONS = [
  { value: 'baixa', label: 'Baixa' },
  { value: 'media', label: 'Média' },
  { value: 'alta', label: 'Alta' },
  { value: 'critica', label: 'Crítica' },
]

// Mapas cobrem status de PROJETOS e de TAREFAS (usados em badges mistos).
const STATUS_LABEL: Record<string, string> = {
  planejado: 'Planejado',
  em_andamento: 'Em andamento',
  concluido: 'Concluído',
  suspenso: 'Suspenso',
  cancelado: 'Cancelado',
  aberta: 'Aberta',
  em_revisao: 'Em revisão',
  concluida: 'Concluída',
  encerrada: 'Encerrada',
}

const STATUS_BADGE: Record<string, string> = {
  planejado: 'bg-muted text-muted-foreground',
  em_andamento: 'bg-blue-500/15 text-blue-600',
  concluido: 'bg-emerald-500/15 text-emerald-600',
  suspenso: 'bg-amber-500/15 text-amber-600',
  cancelado: 'bg-red-500/15 text-red-600',
  aberta: 'bg-sky-500/15 text-sky-600',
  em_revisao: 'bg-amber-500/15 text-amber-600',
  concluida: 'bg-emerald-500/15 text-emerald-600',
  encerrada: 'bg-muted text-muted-foreground',
}

const PRIORIDADE_BADGE: Record<string, string> = {
  baixa: 'bg-muted text-muted-foreground',
  media: 'bg-amber-500/15 text-amber-600',
  alta: 'bg-orange-500/15 text-orange-600',
  critica: 'bg-red-500/15 text-red-600',
}

type FormTarefa = {
  titulo: string
  descricao: string
  premissas: string
  status: string
  prioridade: string
  responsavel_id: string
  data_vencimento_planejada: string
  data_conclusao_realizada: string
}

const FORM_VAZIO: FormTarefa = {
  titulo: '',
  descricao: '',
  premissas: '',
  status: 'aberta',
  prioridade: 'media',
  responsavel_id: '',
  data_vencimento_planejada: '',
  data_conclusao_realizada: '',
}

export default function ProjectDetails() {
  const { id } = useParams()
  const { user } = useAuth() as any
  const [projeto, setProjeto] = useState<any>(null)
  const [tarefas, setTarefas] = useState<any[]>([])
  const [usuarios, setUsuarios] = useState<any[]>([])
  const [arquivos, setArquivos] = useState<any[]>([])
  const [carregando, setCarregando] = useState(true)
  const [formOpen, setFormOpen] = useState(false)
  const [editando, setEditando] = useState<any>(null)
  const [form, setForm] = useState<FormTarefa>(FORM_VAZIO)
  const [salvando, setSalvando] = useState(false)
  const [excluindoId, setExcluindoId] = useState<string | null>(null)
  const [premissasEdit, setPremissasEdit] = useState<string | null>(null)
  const [salvandoPremissas, setSalvandoPremissas] = useState(false)
  const [fichaOpen, setFichaOpen] = useState(false)

  const fetchData = useCallback(async () => {
    if (!id) return
    try {
      const p = await pb.collection('projetos').getOne(id, {
        expand: 'cliente_id,responsavel_id',
      })
      setProjeto(p)
      setPremissasEdit(p.premissas || '')
      const t = await pb.collection('tarefas').getFullList({
        filter: `projeto_id="${id}"`,
        expand: 'responsavel_id',
        sort: 'data_vencimento_planejada,titulo',
      })
      setTarefas(t)
      const a = await pb
        .collection('arquivos_projeto')
        .getFullList({ filter: `projeto_id="${id}"`, sort: '-created' })
      setArquivos(a)
    } catch (err) {
      console.error('Erro ao carregar projeto', err)
      toast.error('Não foi possível carregar o projeto.')
    } finally {
      setCarregando(false)
    }
  }, [id])

  useEffect(() => {
    fetchData()
  }, [fetchData])

  // Colegas da mesma empresa: para escolher o responsável da atividade.
  useEffect(() => {
    if (!projeto?.empresa_id) return
    pb.collection('users')
      .getFullList({
        filter: `empresa_id="${projeto.empresa_id}" && ativo=true`,
        sort: 'name',
      })
      .then((u) => setUsuarios(u))
      .catch(() => setUsuarios([]))
  }, [projeto?.empresa_id])

  const abrirNovaTarefa = () => {
    setEditando(null)
    setForm({ ...FORM_VAZIO, responsavel_id: projeto?.responsavel_id || user?.id || '' })
    setFormOpen(true)
  }

  const abrirEdicao = (t: any) => {
    setEditando(t)
    setForm({
      titulo: t.titulo || '',
      descricao: t.descricao || '',
      premissas: t.premissas || '',
      status: t.status || 'aberta',
      prioridade: t.prioridade || 'media',
      responsavel_id: t.responsavel_id || '',
      data_vencimento_planejada: t.data_vencimento_planejada
        ? format(parseISO(t.data_vencimento_planejada), 'yyyy-MM-dd')
        : '',
      data_conclusao_realizada: t.data_conclusao_realizada
        ? format(parseISO(t.data_conclusao_realizada), 'yyyy-MM-dd')
        : '',
    })
    setFormOpen(true)
  }

  const salvarTarefa = async () => {
    if (!form.titulo.trim()) {
      toast.error('Informe o título da atividade.')
      return
    }
    if (!id) return
    setSalvando(true)
    try {
      const payload: Record<string, any> = {
        titulo: form.titulo.trim(),
        descricao: form.descricao.trim(),
        premissas: form.premissas.trim(),
        status: form.status,
        prioridade: form.prioridade,
        responsavel_id: form.responsavel_id || null,
        data_vencimento_planejada: form.data_vencimento_planejada
          ? new Date(`${form.data_vencimento_planejada}T12:00:00`).toISOString()
          : null,
        data_conclusao_realizada:
          form.status === 'concluida' && form.data_conclusao_realizada
            ? new Date(`${form.data_conclusao_realizada}T12:00:00`).toISOString()
            : null,
      }
      if (editando) {
        await pb.collection('tarefas').update(editando.id, payload)
        toast.success('Atividade atualizada com sucesso!')
      } else {
        await pb.collection('tarefas').create({
          ...payload,
          empresa_id: projeto.empresa_id,
          cliente_id: projeto.cliente_id,
          projeto_id: id,
        })
        toast.success('Atividade criada com sucesso!')
      }
      setFormOpen(false)
      await fetchData()
    } catch (err: any) {
      console.error(err)
      toast.error(err?.message || 'Erro ao salvar a atividade.')
    } finally {
      setSalvando(false)
    }
  }

  const excluirTarefa = async () => {
    if (!excluindoId) return
    try {
      await pb.collection('tarefas').delete(excluindoId)
      toast.success('Atividade excluída.')
      setExcluindoId(null)
      await fetchData()
    } catch (err: any) {
      console.error(err)
      toast.error(err?.message || 'Erro ao excluir a atividade.')
    }
  }

  const salvarPremissas = async () => {
    if (!projeto) return
    setSalvandoPremissas(true)
    try {
      await pb.collection('projetos').update(projeto.id, { premissas: premissasEdit || '' })
      toast.success('Premissas salvas com sucesso!')
      setProjeto({ ...projeto, premissas: premissasEdit || '' })
      setPremissasEdit(null)
    } catch (err: any) {
      console.error(err)
      toast.error(err?.message || 'Erro ao salvar as premissas.')
    } finally {
      setSalvandoPremissas(false)
    }
  }

  if (carregando) return <div>Carregando...</div>
  if (!projeto)
    return (
      <div className="space-y-4">
        <Button asChild variant="outline">
          <Link to="/projetos/kanban">
            <ArrowLeft className="mr-2 h-4 w-4" /> Voltar ao Kanban
          </Link>
        </Button>
        <p className="text-muted-foreground">Projeto não encontrado.</p>
      </div>
    )

  const concluidas = tarefas.filter(
    (t) => t.status === 'concluida' || t.status === 'encerrada',
  ).length
  const progresso = tarefas.length > 0 ? Math.round((concluidas / tarefas.length) * 100) : 0
  const atrasadas = tarefas.filter((t) => {
    if (t.status === 'concluida' || t.status === 'encerrada') return false
    if (!t.data_vencimento_planejada) return false
    return new Date(t.data_vencimento_planejada) < new Date()
  }).length
  const atrasoProjeto =
    projeto.data_fim_planejada &&
    projeto.status !== 'concluido' &&
    projeto.status !== 'cancelado' &&
    new Date(projeto.data_fim_planejada) < new Date()

  const nomeResponsavel = (idResp?: string, expanded?: any) =>
    expanded?.nome_completo || expanded?.name || '—'

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <Button asChild variant="ghost" size="sm" className="mb-1 -ml-2">
            <Link to="/projetos/kanban">
              <ArrowLeft className="mr-1 h-4 w-4" /> Kanban de Projetos
            </Link>
          </Button>
          <h2 className="text-3xl font-bold tracking-tight">{projeto.nome}</h2>
          <p className="text-muted-foreground">
            {projeto.expand?.cliente_id?.razao_social || 'Sem cliente'}
          </p>
        </div>
        <div className="flex items-center gap-4">
          <div className="text-right">
            <div className="text-sm font-medium text-muted-foreground">Progresso</div>
            <div className="text-2xl font-bold">{progresso}%</div>
          </div>
          <Badge className={`text-sm py-1 px-3 ${STATUS_BADGE[projeto.status] || ''}`}>
            {STATUS_LABEL[projeto.status] || projeto.status}
          </Badge>
        </div>
      </div>

      <Tabs defaultValue="summary">
        <TabsList>
          <TabsTrigger value="summary">Cronograma</TabsTrigger>
          <TabsTrigger value="tasks">Atividades ({tarefas.length})</TabsTrigger>
          <TabsTrigger value="premissas">Premissas</TabsTrigger>
          <TabsTrigger value="docs">Documentos</TabsTrigger>
        </TabsList>

        {/* CRONOGRAMA / PROGRESSO */}
        <TabsContent value="summary" className="space-y-4 mt-4">
          <Card>
            <CardHeader>
              <CardTitle>
                <h3>Progresso do projeto</h3>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <div className="flex justify-between text-sm mb-1">
                  <span>
                    {concluidas} de {tarefas.length} atividades concluídas
                  </span>
                  <span className="font-semibold">{progresso}%</span>
                </div>
                <Progress value={progresso} aria-label={`Progresso: ${progresso}%`} />
              </div>
              {atrasoProjeto && (
                <p className="text-sm text-red-500 font-medium">
                  Projeto atrasado: a data planejada de término (
                  {format(parseISO(projeto.data_fim_planejada), 'dd/MM/yyyy')}) já passou.
                </p>
              )}
              {atrasadas > 0 && (
                <p className="text-sm text-red-500 font-medium">
                  {atrasadas} atividade{atrasadas > 1 ? 's' : ''} com data planejada vencida.
                </p>
              )}
            </CardContent>
          </Card>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">Valor</CardTitle>
              </CardHeader>
              <CardContent className="text-xl font-bold">
                {new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(
                  projeto.valor || 0,
                )}
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">Data Início</CardTitle>
              </CardHeader>
              <CardContent className="text-xl font-bold">
                {projeto.data_inicio ? format(parseISO(projeto.data_inicio), 'dd/MM/yyyy') : '—'}
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">Fim Planejado</CardTitle>
              </CardHeader>
              <CardContent className="text-xl font-bold">
                {projeto.data_fim_planejada
                  ? format(parseISO(projeto.data_fim_planejada), 'dd/MM/yyyy')
                  : '—'}
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">Responsável</CardTitle>
              </CardHeader>
              <CardContent className="text-xl font-bold">
                {nomeResponsavel(projeto.responsavel_id, projeto.expand?.responsavel_id) !== '—'
                  ? nomeResponsavel(projeto.responsavel_id, projeto.expand?.responsavel_id)
                  : '—'}
              </CardContent>
            </Card>
          </div>

          {/* Linha do tempo das atividades */}
          <Card>
            <CardHeader>
              <CardTitle>
                <h3>Cronograma das atividades</h3>
              </CardTitle>
            </CardHeader>
            <CardContent>
              {tarefas.length === 0 ? (
                <p className="text-sm text-muted-foreground">Nenhuma atividade cadastrada ainda.</p>
              ) : (
                <ul role="list" className="space-y-3">
                  {tarefas.map((t) => {
                    const atrasada =
                      t.status !== 'concluida' &&
                      t.status !== 'encerrada' &&
                      t.data_vencimento_planejada &&
                      new Date(t.data_vencimento_planejada) < new Date()
                    const diasAtraso = atrasada
                      ? differenceInCalendarDays(new Date(), parseISO(t.data_vencimento_planejada))
                      : 0
                    return (
                      <li
                        key={t.id}
                        className="flex flex-col sm:flex-row sm:items-center gap-2 justify-between p-3 border rounded-md"
                      >
                        <div className="min-w-0">
                          <div className="font-medium flex items-center gap-2 flex-wrap">
                            {t.titulo}
                            <Badge
                              variant="secondary"
                              className={`uppercase text-[10px] ${PRIORIDADE_BADGE[t.prioridade] || ''}`}
                            >
                              {t.prioridade || 'média'}
                            </Badge>
                            {atrasada && (
                              <Badge
                                variant="secondary"
                                className="uppercase text-[10px] bg-red-500/15 text-red-600 dark:text-red-400"
                              >
                                {diasAtraso}d de atraso
                              </Badge>
                            )}
                          </div>
                          <div className="text-xs text-muted-foreground flex flex-wrap gap-x-4">
                            <span className="inline-flex items-center gap-1">
                              <CalendarDays className="h-3 w-3" />
                              Planejada:{' '}
                              {t.data_vencimento_planejada
                                ? format(parseISO(t.data_vencimento_planejada), 'dd/MM/yyyy')
                                : '—'}
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <UserIcon className="h-3 w-3" />
                              {t.expand?.responsavel_id?.nome_completo ||
                                t.expand?.responsavel_id?.name ||
                                'Sem responsável'}
                            </span>
                          </div>
                        </div>
                        <Badge variant={t.status === 'concluida' ? 'default' : 'secondary'}>
                          {STATUS_LABEL[t.status] || t.status}
                        </Badge>
                      </li>
                    )
                  })}
                </ul>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ATIVIDADES */}
        <TabsContent value="tasks" className="mt-4 space-y-4">
          <div className="flex justify-end">
            <Button onClick={abrirNovaTarefa}>
              <ClipboardList className="mr-2 h-4 w-4" /> Nova atividade
            </Button>
          </div>
          {tarefas.length === 0 ? (
            <Card>
              <CardContent className="py-10 text-center text-muted-foreground">
                Nenhuma atividade cadastrada. Clique em “Nova atividade” para começar.
              </CardContent>
            </Card>
          ) : (
            <ul role="list" className="space-y-3">
              {tarefas.map((t) => {
                const hasBlocks = t.bloqueada_por && t.bloqueada_por.length > 0
                const atrasada =
                  t.status !== 'concluida' &&
                  t.status !== 'encerrada' &&
                  t.data_vencimento_planejada &&
                  new Date(t.data_vencimento_planejada) < new Date()
                return (
                  <li key={t.id} className="border rounded-md p-4 bg-card">
                    <div className="flex flex-col sm:flex-row justify-between gap-3">
                      <div className="min-w-0 space-y-1">
                        <div className="font-medium flex items-center gap-2 flex-wrap">
                          {hasBlocks && (
                            <Lock className="w-4 h-4 text-orange-500" aria-hidden="true" />
                          )}
                          <button
                            type="button"
                            className="text-left hover:underline focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring rounded"
                            onClick={() => setFichaOpen(true)}
                            aria-label={`Abrir ficha do card ${t.titulo}`}
                          >
                            {t.titulo}
                          </button>
                          <Badge
                            variant="secondary"
                            className={`uppercase text-[10px] ${PRIORIDADE_BADGE[t.prioridade] || ''}`}
                          >
                            <Flag className="h-3 w-3 mr-1" aria-hidden="true" />
                            {t.prioridade || 'média'}
                          </Badge>
                          <Badge
                            variant="secondary"
                            className={`uppercase text-[10px] ${PRIORIDADE_BADGE[t.prioridade] ? '' : 'bg-muted'}`}
                          >
                            {STATUS_LABEL[t.status] || t.status}
                          </Badge>
                        </div>
                        {t.descricao && (
                          <p className="text-sm text-muted-foreground whitespace-pre-wrap">
                            {t.descricao}
                          </p>
                        )}
                        {t.premissas && (
                          <p className="text-xs text-muted-foreground">
                            <span className="font-medium">Premissas:</span> {t.premissas}
                          </p>
                        )}
                        <div className="text-xs text-muted-foreground flex flex-wrap gap-x-4 gap-y-1">
                          <span className="inline-flex items-center gap-1">
                            <CalendarDays className="h-3 w-3" aria-hidden="true" />
                            Planejada:{' '}
                            {t.data_vencimento_planejada
                              ? format(parseISO(t.data_vencimento_planejada), 'dd/MM/yyyy')
                              : '—'}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <CalendarDays className="h-3 w-3" aria-hidden="true" />
                            Realizada:{' '}
                            {t.data_conclusao_realizada
                              ? format(parseISO(t.data_conclusao_realizada), 'dd/MM/yyyy')
                              : '—'}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <UserIcon className="h-3 w-3" aria-hidden="true" />
                            {t.expand?.responsavel_id?.nome_completo ||
                              t.expand?.responsavel_id?.name ||
                              'Sem responsável'}
                          </span>
                        </div>
                        {atrasada && (
                          <Badge
                            variant="secondary"
                            className="text-[10px] uppercase bg-red-500/15 text-red-600 dark:text-red-400 w-fit"
                          >
                            Atrasada
                          </Badge>
                        )}
                      </div>
                      <div className="flex items-start gap-2 shrink-0">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => abrirEdicao(t)}
                          aria-label={`Editar atividade ${t.titulo}`}
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          className="text-destructive hover:text-destructive"
                          onClick={() => setExcluindoId(t.id)}
                          aria-label={`Excluir atividade ${t.titulo}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </TabsContent>

        {/* PREMISSAS DO PROJETO */}
        <TabsContent value="premissas" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle>
                <h3>Premissas do projeto</h3>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-sm text-muted-foreground">
                Registre aqui as premissas acordadas para este projeto (escopo, condições,
                dependências do cliente etc.).
              </p>
              {premissasEdit === null ? (
                <div className="space-y-3">
                  <p className="whitespace-pre-wrap text-sm border rounded-md p-3 bg-muted/30 min-h-16">
                    {projeto.premissas || 'Nenhuma premissa registrada.'}
                  </p>
                  <Button onClick={() => setPremissasEdit(projeto.premissas || '')}>
                    <Pencil className="mr-2 h-4 w-4" /> Editar premissas
                  </Button>
                </div>
              ) : (
                <div className="space-y-3">
                  <Textarea
                    value={premissasEdit}
                    onChange={(e) => setPremissasEdit(e.target.value)}
                    className="min-h-[140px] resize-y"
                    aria-label="Texto das premissas do projeto"
                  />
                  <div className="flex gap-2">
                    <Button onClick={salvarPremissas} disabled={salvandoPremissas}>
                      {salvandoPremissas ? 'Salvando…' : 'Salvar premissas'}
                    </Button>
                    <Button
                      variant="outline"
                      onClick={() => setPremissasEdit(null)}
                      disabled={salvandoPremissas}
                    >
                      Cancelar
                    </Button>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* DOCUMENTOS */}
        <TabsContent value="docs" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle>
                <h3>Documentos</h3>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {arquivos.map((a) => (
                  <div key={a.id} className="p-4 border rounded-md">
                    <div className="font-medium">{a.nome}</div>
                    {a.resumo_ia && (
                      <div className="bg-muted p-3 rounded-md text-sm mt-2">
                        <strong>Resumo IA:</strong> {a.resumo_ia}
                      </div>
                    )}
                  </div>
                ))}
                {arquivos.length === 0 && (
                  <div className="text-sm text-muted-foreground">Nenhum documento anexado.</div>
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* FORM DE ATIVIDADE (criar/editar) */}
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-w-lg max-h-[85dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editando ? 'Editar atividade' : 'Nova atividade'}</DialogTitle>
            <DialogDescription>
              Defina título, descrição, datas, responsável e prioridade. As datas entram no
              cronograma do projeto.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label htmlFor="tarefa-titulo">Título *</Label>
              <Input
                id="tarefa-titulo"
                value={form.titulo}
                onChange={(e) => setForm({ ...form, titulo: e.target.value })}
                placeholder="Ex.: Levantar requisitos com o cliente"
                autoComplete="off"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="tarefa-descricao">Descrição</Label>
              <Textarea
                id="tarefa-descricao"
                value={form.descricao}
                onChange={(e) => setForm({ ...form, descricao: e.target.value })}
                className="resize-y min-h-[70px]"
                placeholder="Detalhe o que precisa ser feito"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="tarefa-premissas">Premissas da atividade</Label>
              <Textarea
                id="tarefa-premissas"
                value={form.premissas}
                onChange={(e) => setForm({ ...form, premissas: e.target.value })}
                className="resize-y min-h-[60px]"
                placeholder="Condições assumidas para executar esta atividade"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="tarefa-dt-planejada">Data planejada</Label>
                <Input
                  id="tarefa-dt-planejada"
                  type="date"
                  value={form.data_vencimento_planejada}
                  onChange={(e) => setForm({ ...form, data_vencimento_planejada: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="tarefa-dt-realizada">Data realizada</Label>
                <Input
                  id="tarefa-dt-realizada"
                  type="date"
                  value={form.data_conclusao_realizada}
                  onChange={(e) => setForm({ ...form, data_conclusao_realizada: e.target.value })}
                  disabled={form.status !== 'concluida' && form.status !== 'encerrada'}
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="tarefa-responsavel">Responsável</Label>
                <Select
                  value={form.responsavel_id || undefined}
                  onValueChange={(v) => setForm({ ...form, responsavel_id: v })}
                >
                  <SelectTrigger id="tarefa-responsavel" aria-label="Responsável pela atividade">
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
              <div className="space-y-2">
                <Label htmlFor="tarefa-prioridade">Prioridade</Label>
                <Select
                  value={form.prioridade}
                  onValueChange={(v) => setForm({ ...form, prioridade: v })}
                >
                  <SelectTrigger id="tarefa-prioridade" aria-label="Prioridade da atividade">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {PRIORIDADE_OPTIONS.map((o) => (
                      <SelectItem key={o.value} value={o.value}>
                        {o.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="tarefa-status">Status</Label>
              <Select value={form.status} onValueChange={(v) => setForm({ ...form, status: v })}>
                <SelectTrigger id="tarefa-status" aria-label="Status da atividade">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {STATUS_OPTIONS.map((o) => (
                    <SelectItem key={o.value} value={o.value}>
                      {o.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setFormOpen(false)} disabled={salvando}>
              Cancelar
            </Button>
            <Button onClick={salvarTarefa} disabled={salvando}>
              {salvando ? 'Salvando…' : editando ? 'Salvar alterações' : 'Criar atividade'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* CONFIRMAÇÃO DE EXCLUSÃO */}
      <AlertDialog open={!!excluindoId} onOpenChange={(o) => !o && setExcluindoId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir atividade?</AlertDialogTitle>
            <AlertDialogDescription>
              Esta ação não pode ser desfeita. A atividade será removida do cronograma do projeto.
            </AlertDialogDescription>
          </AlertDialogHeader>

          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={excluirTarefa}
              className="bg-destructive text-white hover:bg-destructive/90"
            >
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <CardDetailsSheet
        cardId={id || ''}
        aberto={fichaOpen}
        onOpenChange={setFichaOpen}
        atualizado={() => fetchData()}
      />
    </div>
  )
}
