import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import pb from '@/lib/pocketbase/client'
import { useAuth } from '@/hooks/use-auth'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Checkbox } from '@/components/ui/checkbox'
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
import { CalendarDays, ClipboardList, Flag, Plus, User as UserIcon, Users } from 'lucide-react'
import CardDetailsSheet from '@/components/projetos/CardDetailsSheet'

const COLUNAS = [
  { id: 'aberta', label: 'A fazer' },
  { id: 'em_andamento', label: 'Em progresso' },
  { id: 'em_revisao', label: 'Em revisão' },
  { id: 'concluida', label: 'Concluída' },
  { id: 'encerrada', label: 'Encerrada' },
]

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
  responsavel_id: string
  prioridade: string
  data_vencimento_planejada: string
  data_conclusao_realizada: string
}

const FORM_VAZIO: FormTarefa = {
  titulo: '',
  descricao: '',
  premissas: '',
  responsavel_id: '',
  prioridade: 'media',
  data_vencimento_planejada: '',
  data_conclusao_realizada: '',
}

export default function ProjectKanban() {
  const { id: projetoId } = useParams()
  const { user } = useAuth() as any
  const [projetos, setProjetos] = useState<any[]>([])
  const [projetoAtivo, setProjetoAtivo] = useState<string>(projetoId || 'all')
  const [tarefas, setTarefas] = useState<any[]>([])
  const [usuarios, setUsuarios] = useState<any[]>([])
  const [carregando, setCarregando] = useState(true)
  const [somenteMinhas, setSomenteMinhas] = useState(false)
  const [arrastando, setArrastando] = useState<string | null>(null)
  const [formOpen, setFormOpen] = useState(false)
  const [form, setForm] = useState<FormTarefa>(FORM_VAZIO)
  const [editando, setEditando] = useState<any>(null)
  const [salvando, setSalvando] = useState(false)
  const [formProjetoId, setFormProjetoId] = useState('')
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
      const filtros: string[] = []
      if (projetoAtivo !== 'all') filtros.push(`projeto_id="${projetoAtivo}"`)
      if (somenteMinhas) filtros.push(`responsavel_id="${user.id}"`)
      const ts = await pb.collection('tarefas').getFullList({
        filter: filtros.join(' && ') || '',
        expand: 'responsavel_id',
        sort: 'data_vencimento_planejada,titulo',
      })
      setTarefas(ts)
    } catch (err) {
      console.error('Erro ao carregar o Kanban', err)
      toast.error('Não foi possível carregar o quadro de atividades.')
    } finally {
      setCarregando(false)
    }
  }, [user.empresa_id, user.id, projetoAtivo, somenteMinhas])

  useEffect(() => {
    fetchData()
  }, [fetchData])

  // Colegas da mesma empresa, para o seletor de responsável.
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

  const moveCard = async (tarefaId: string, novoStatus: string) => {
    const atual = tarefas.find((t) => t.id === tarefaId)
    if (!atual || atual.status === novoStatus) return
    // Atualização otimista: o card já se move enquanto o banco grava.
    setTarefas((prev) => prev.map((t) => (t.id === tarefaId ? { ...t, status: novoStatus } : t)))
    try {
      const dados: Record<string, any> = { status: novoStatus }
      if (novoStatus === 'concluida') {
        dados.data_conclusao_realizada = new Date().toISOString()
      }
      await pb.collection('tarefas').update(tarefaId, dados)
      fetchData()
    } catch (err: any) {
      console.error(err)
      toast.error('Não foi possível mover a atividade.')
      setTarefas((prev) =>
        prev.map((t) => (t.id === tarefaId ? { ...t, status: atual.status } : t)),
      )
    }
  }

  const salvarTarefa = async () => {
    if (!form.titulo.trim()) {
      toast.error('Informe o título da atividade.')
      return
    }
    setSalvando(true)
    try {
      const base: Record<string, any> = {
        titulo: form.titulo.trim(),
        descricao: form.descricao.trim(),
        premissas: form.premissas.trim(),
        prioridade: form.prioridade,
        responsavel_id: form.responsavel_id || null,
        data_vencimento_planejada: form.data_vencimento_planejada
          ? new Date(`${form.data_vencimento_planejada}T12:00:00`).toISOString()
          : null,
        data_conclusao_realizada: form.data_conclusao_realizada
          ? new Date(`${form.data_conclusao_realizada}T12:00:00`).toISOString()
          : null,
      }
      if (editando) {
        await pb.collection('tarefas').update(editando.id, base)
        toast.success('Atividade atualizada com sucesso!')
      } else {
        const projetoSel =
          projetos.find((p) => p.id === formProjetoId) ||
          (projetoAtivo !== 'all' ? projetos.find((p) => p.id === projetoAtivo) : projetos[0])
        if (!projetoSel) {
          toast.error('Crie um projeto antes de adicionar atividades.')
          setSalvando(false)
          return
        }
        await pb.collection('tarefas').create({
          ...base,
          status: 'aberta',
          empresa_id: projetoSel.empresa_id,
          cliente_id: projetoSel.cliente_id,
          projeto_id: projetoSel.id,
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

  const excluirTarefa = async (tarefaId: string) => {
    try {
      await pb.collection('tarefas').delete(tarefaId)
      toast.success('Atividade excluída.')
      await fetchData()
    } catch (err: any) {
      console.error(err)
      toast.error('Erro ao excluir a atividade.')
    }
  }

  const abrirEdicao = (t: any) => {
    setEditando(t)
    setForm({
      titulo: t.titulo || '',
      descricao: t.descricao || '',
      premissas: t.premissas || '',
      responsavel_id: t.responsavel_id || '',
      prioridade: t.prioridade || 'media',
      data_vencimento_planejada: t.data_vencimento_planejada
        ? format(parseISO(t.data_vencimento_planejada), 'yyyy-MM-dd')
        : '',
      data_conclusao_realizada: t.data_conclusao_realizada
        ? format(parseISO(t.data_conclusao_realizada), 'yyyy-MM-dd')
        : '',
    })
    setFormOpen(true)
  }

  const cardsFiltrados = useMemo(() => {
    if (!somenteMinhas) return tarefas
    return tarefas.filter((t) => t.responsavel_id === user.id)
  }, [tarefas, somenteMinhas, user.id])

  return (
    <div className="space-y-6 h-full flex flex-col">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div>
          <h2 className="text-3xl font-bold tracking-tight">Kanban de Atividades</h2>
          <p className="text-muted-foreground">
            Arraste os cards entre as colunas para atualizar o status — a mudança é salva
            automaticamente.
          </p>
        </div>
        <Button
          onClick={() => {
            setEditando(null)
            setForm(FORM_VAZIO)
            setFormProjetoId(projetoAtivo !== 'all' ? projetoAtivo : '')
            setFormOpen(true)
          }}
        >
          <Plus className="mr-2 h-4 w-4" /> Nova atividade
        </Button>
      </div>

      {/* Filtros */}
      <div className="flex flex-col md:flex-row gap-3">
        <div className="w-full md:w-80 space-y-1.5">
          <Label htmlFor="filtro-projeto">Projeto</Label>
          <Select value={projetoAtivo} onValueChange={setProjetoAtivo}>
            <SelectTrigger id="filtro-projeto">
              <SelectValue placeholder="Selecione um projeto" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos os projetos</SelectItem>
              {projetos.map((p) => (
                <SelectItem key={p.id} value={p.id}>
                  {p.nome}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <label className="flex items-end gap-2 pb-1 text-sm cursor-pointer select-none">
          <Checkbox
            checked={somenteMinhas}
            onCheckedChange={(v) => setSomenteMinhas(v === true)}
            aria-label="Filtrar apenas atividades minhas"
          />
          <span className="inline-flex items-center gap-1">
            <UserIcon className="h-3.5 w-3.5" aria-hidden="true" /> Somente minhas atividades
          </span>
        </label>
      </div>

      {/* Colunas */}
      <div className="flex flex-1 gap-4 overflow-x-auto pb-4">
        {COLUNAS.map((col) => {
          const colTarefas = cardsFiltrados.filter((t) => t.status === col.id)
          return (
            <div
              key={col.id}
              className="flex-shrink-0 w-80 bg-muted/30 rounded-lg p-4 flex flex-col"
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault()
                if (arrastando) moveCard(arrastando, col.id)
                setArrastando(null)
              }}
              aria-label={`Coluna ${col.label}`}
            >
              <div className="flex justify-between items-center mb-4">
                <h3 className="font-semibold">{col.label}</h3>
                <Badge variant="secondary">{colTarefas.length}</Badge>
              </div>
              <div className="flex-1 space-y-3 overflow-y-auto">
                {colTarefas.map((t) => {
                  const projeto = projetos.find((p) => p.id === t.projeto_id)
                  const atrasada =
                    t.status !== 'concluida' &&
                    t.data_vencimento_planejada &&
                    new Date(t.data_vencimento_planejada) < new Date()
                  return (
                    <div
                      key={t.id}
                      draggable
                      onDragStart={() => setArrastando(t.id)}
                      onDragEnd={() => setArrastando(null)}
                      className="bg-card border rounded-md p-3 cursor-grab active:cursor-grabbing hover:border-primary transition-colors"
                      aria-label={`Atividade ${t.titulo}`}
                    >
                      <button
                        type="button"
                        className="font-medium text-sm mb-1 text-left w-full hover:underline focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring rounded"
                        onClick={() => {
                          if (!t.projeto_id) return
                          setFichaCardId(t.projeto_id)
                          setFichaOpen(true)
                        }}
                        aria-label={`Abrir ficha do card de ${t.titulo}`}
                      >
                        {t.titulo}
                      </button>
                      {t.descricao && (
                        <p className="text-xs text-muted-foreground mb-2 line-clamp-2">
                          {t.descricao}
                        </p>
                      )}
                      <div className="flex flex-wrap gap-1.5 mb-2">
                        <Badge
                          variant="secondary"
                          className={`uppercase text-[10px] ${PRIORIDADE_BADGE[t.prioridade] || ''}`}
                        >
                          <Flag className="h-3 w-3 mr-1" aria-hidden="true" />
                          {t.prioridade || 'média'}
                        </Badge>
                        {projetoAtivo === 'all' && projeto && (
                          <Badge variant="outline" className="text-[10px]">
                            {projeto.nome}
                          </Badge>
                        )}
                      </div>
                      <div className="text-xs text-muted-foreground space-y-1">
                        <div className="inline-flex items-center gap-1">
                          <UserIcon className="h-3 w-3" aria-hidden="true" />
                          {t.expand?.responsavel_id?.nome_completo ||
                            t.expand?.responsavel_id?.name ||
                            'Sem responsável'}
                        </div>
                        <div className="inline-flex items-center gap-1 ml-3">
                          <CalendarDays className="h-3 w-3" aria-hidden="true" />
                          {t.data_vencimento_planejada
                            ? format(parseISO(t.data_vencimento_planejada), 'dd/MM/yyyy')
                            : 'sem data'}
                        </div>
                      </div>
                      {atrasada && (
                        <Badge
                          variant="secondary"
                          className="mt-2 text-[10px] uppercase bg-red-500/15 text-red-600 dark:text-red-400"
                        >
                          Atrasada
                        </Badge>
                      )}
                      <div className="flex gap-1.5 mt-3">
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-7 px-2 text-xs"
                          onClick={() => abrirEdicao(t)}
                          aria-label={`Editar atividade ${t.titulo}`}
                        >
                          Editar
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-7 px-2 text-xs text-destructive hover:text-destructive"
                          onClick={() => excluirTarefa(t.id)}
                          aria-label={`Excluir atividade ${t.titulo}`}
                        >
                          Excluir
                        </Button>
                        {t.status !== 'concluida' && (
                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-7 px-2 text-xs text-emerald-600 hover:text-emerald-700"
                            onClick={() => moveCard(t.id, 'concluida')}
                            aria-label={`Concluir atividade ${t.titulo}`}
                          >
                            ✓ Concluir
                          </Button>
                        )}
                      </div>
                    </div>
                  )
                })}
                {colTarefas.length === 0 && (
                  <p className="text-xs text-muted-foreground text-center py-6 border border-dashed rounded-md">
                    {carregando ? 'Carregando…' : 'Arraste cards para cá'}
                  </p>
                )}
              </div>
            </div>
          )
        })}
      </div>

      {/* FORM */}
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-w-lg max-h-[85dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editando ? 'Editar atividade' : 'Nova atividade'}</DialogTitle>
            <DialogDescription>
              Defina título, descrição, datas, responsável e prioridade.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label htmlFor="kanban-titulo">Título *</Label>
              <Input
                id="kanban-titulo"
                value={form.titulo}
                onChange={(e) => setForm({ ...form, titulo: e.target.value })}
                placeholder="Ex.: Preparar proposta técnica"
                autoComplete="off"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="kanban-descricao">Descrição</Label>
              <textarea
                id="kanban-descricao"
                value={form.descricao}
                onChange={(e) => setForm({ ...form, descricao: e.target.value })}
                className="flex w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring min-h-[70px] resize-y"
                placeholder="Detalhe o que precisa ser feito"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="kanban-premissas">Premissas</Label>
              <textarea
                id="kanban-premissas"
                value={form.premissas}
                onChange={(e) => setForm({ ...form, premissas: e.target.value })}
                className="flex w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring min-h-[60px] resize-y"
                placeholder="Condições assumidas para executar"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="kanban-dt-planejada">Data planejada</Label>
                <Input
                  id="kanban-dt-planejada"
                  type="date"
                  value={form.data_vencimento_planejada}
                  onChange={(e) => setForm({ ...form, data_vencimento_planejada: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="kanban-dt-realizada">Data realizada</Label>
                <Input
                  id="kanban-dt-realizada"
                  type="date"
                  value={form.data_conclusao_realizada}
                  onChange={(e) => setForm({ ...form, data_conclusao_realizada: e.target.value })}
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="kanban-responsavel">Responsável</Label>
                <Select
                  value={form.responsavel_id || undefined}
                  onValueChange={(v) => setForm({ ...form, responsavel_id: v })}
                >
                  <SelectTrigger id="kanban-responsavel" aria-label="Responsável">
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
                <Label htmlFor="kanban-prioridade">Prioridade</Label>
                <Select
                  value={form.prioridade}
                  onValueChange={(v) => setForm({ ...form, prioridade: v })}
                >
                  <SelectTrigger id="kanban-prioridade" aria-label="Prioridade">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="baixa">Baixa</SelectItem>
                    <SelectItem value="media">Média</SelectItem>
                    <SelectItem value="alta">Alta</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            {!editando && (
              <div className="space-y-2">
                <Label htmlFor="kanban-projeto">Projeto</Label>
                <Select
                  value={formProjetoId || undefined}
                  onValueChange={(v) => setFormProjetoId(v)}
                >
                  <SelectTrigger id="kanban-projeto" aria-label="Projeto da atividade">
                    <SelectValue placeholder="Selecione o projeto" />
                  </SelectTrigger>
                  <SelectContent>
                    {projetos.map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        {p.nome}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setFormOpen(false)} disabled={salvando}>
              Cancelar
            </Button>
            <Button onClick={salvarTarefa} disabled={salvando}>
              {salvando ? 'Salvando…' : editando ? 'Salvar alterações' : 'Criar atividade'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <CardDetailsSheet
        cardId={fichaCardId || ''}
        aberto={fichaOpen}
        onOpenChange={(v) => {
          setFichaOpen(v)
          if (!v) fetchData()
        }}
      />

      {projetos.length === 0 && !carregando && (
        <Card>
          <CardContent className="py-8 text-center space-y-3">
            <Users className="mx-auto h-8 w-8 text-muted-foreground" aria-hidden="true" />
            <p className="text-sm text-muted-foreground">
              Nenhum projeto cadastrado ainda. Crie um projeto no cadastro de clientes ou peça ao
              administrador.
            </p>
            <Button asChild variant="outline">
              <Link to="/projetos/dashboard">
                <ClipboardList className="mr-2 h-4 w-4" /> Criar projeto no dashboard
              </Link>
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
