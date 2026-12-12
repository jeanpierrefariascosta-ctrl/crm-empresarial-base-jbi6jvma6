import { useEffect, useState } from 'react'
import pb from '@/lib/pocketbase/client'
import { useAuth } from '@/hooks/use-auth'
import { useRealtime } from '@/hooks/use-realtime'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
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
import { ListPlus, Loader2, Trash2 } from 'lucide-react'
import { formatarData } from '@/lib/cards'

/** Formulário inline de subtarefa (nível 1.1) ligada a uma tarefa-pai de um card. */
function SubtarefaForm({
  tarefaPaiId,
  cardId,
  empresaId,
  responsaveis,
  responsavelPadrao,
  criada,
}: {
  tarefaPaiId: string
  cardId: string
  empresaId: string
  responsaveis: any[]
  responsavelPadrao: string
  criada: (tarefa: any) => void
}) {
  const [titulo, setTitulo] = useState('')
  const [responsavel, setResponsavel] = useState('')
  const [dataVenc, setDataVenc] = useState('')
  const [salvando, setSalvando] = useState(false)

  useEffect(() => {
    setResponsavel(responsavelPadrao)
  }, [responsavelPadrao])

  const criarSubtarefa = async () => {
    if (!titulo.trim()) {
      toast.error('Informe o título da subtarefa.')
      return
    }
    setSalvando(true)
    try {
      const rec = await pb.collection('tarefas').create({
        empresa_id: empresaId,
        card_id: cardId,
        projeto_id: cardId,
        tarefa_pai_id: tarefaPaiId,
        titulo: titulo.trim(),
        status: 'aberta',
        prioridade: 'media',
        responsavel_id: responsavel || null,
        data_vencimento_planejada: dataVenc ? new Date(`${dataVenc}T12:00:00`).toISOString() : null,
        percentual_conclusao: 0,
      })
      toast.success('Subtarefa criada — o % do pai e do card recalculam sozinho.')
      criada(rec)
      setTitulo('')
      setDataVenc('')
    } catch (err: any) {
      console.error(err)
      toast.error(err?.message || 'Erro ao criar a subtarefa.')
    } finally {
      setSalvando(false)
    }
  }

  return (
    <div className="space-y-3 rounded-md border bg-muted/40 p-3">
      <p className="text-xs font-medium text-muted-foreground">Nova subtarefa (nível 1.1)</p>
      <div className="space-y-2">
        <Label htmlFor={`sub-titulo-${tarefaPaiId}`} className="text-xs">
          Título *
        </Label>
        <Input
          id={`sub-titulo-${tarefaPaiId}`}
          value={titulo}
          onChange={(e) => setTitulo(e.target.value)}
          placeholder="Ex.: Levantar requisitos"
          autoComplete="off"
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              criarSubtarefa()
            }
          }}
        />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-2">
          <Label htmlFor={`sub-resp-${tarefaPaiId}`} className="text-xs">
            Responsável
          </Label>
          <Select value={responsavel || undefined} onValueChange={setResponsavel}>
            <SelectTrigger id={`sub-resp-${tarefaPaiId}`} aria-label="Responsável pela subtarefa">
              <SelectValue placeholder="Selecione…" />
            </SelectTrigger>
            <SelectContent>
              {responsaveis.map((u) => (
                <SelectItem key={u.id} value={u.id}>
                  {u.nome_completo || u.name || u.email}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label htmlFor={`sub-venc-${tarefaPaiId}`} className="text-xs">
            Vencimento
          </Label>
          <Input
            id={`sub-venc-${tarefaPaiId}`}
            type="date"
            value={dataVenc}
            onChange={(e) => setDataVenc(e.target.value)}
          />
        </div>
      </div>
      <Button size="sm" onClick={criarSubtarefa} disabled={salvando}>
        {salvando ? (
          <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
        ) : (
          <ListPlus className="mr-2 h-4 w-4" aria-hidden="true" />
        )}
        {salvando ? 'Criando…' : 'Criar subtarefa'}
      </Button>
    </div>
  )
}

/** Lista de subtarefas (nível 1.1) de uma tarefa, com criação e conclusão. */
export default function SubtarefasTarefa({
  tarefa,
  cardId,
  empresaId,
  responsaveis,
  atualizada,
}: {
  tarefa: any
  cardId: string
  empresaId: string
  responsaveis: any[]
  atualizada: (t: any) => void
}) {
  const [formAberto, setFormAberto] = useState(false)
  const [subtarefas, setSubtarefas] = useState<any[]>([])
  const [carregando, setCarregando] = useState(true)

  const carregar = async () => {
    try {
      const subs = await pb.collection('tarefas').getFullList({
        filter: `tarefa_pai_id="${tarefa.id}"`,
        sort: 'created',
      })
      setSubtarefas(subs)
    } catch (err) {
      console.error('Erro ao carregar subtarefas', err)
    } finally {
      setCarregando(false)
    }
  }

  useEffect(() => {
    carregar()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tarefa.id])

  useRealtime('tarefas', (e) => {
    if (e.record.tarefa_pai_id !== tarefa.id) return
    if (e.action === 'create') {
      setSubtarefas((prev) => [...prev.filter((s) => s.id !== e.record.id), e.record])
    } else if (e.action === 'update') {
      setSubtarefas((prev) => prev.map((s) => (s.id === e.record.id ? e.record : s)))
    } else if (e.action === 'delete') {
      setSubtarefas((prev) => prev.filter((s) => s.id !== e.record.id))
    }
  })

  const alternarConclusao = async (sub: any) => {
    const concluida = sub.status === 'concluida' || sub.status === 'encerrada'
    try {
      const rec = await pb.collection('tarefas').update(sub.id, {
        status: concluida ? 'em_andamento' : 'concluida',
        percentual_conclusao: concluida ? 0 : 100,
        data_conclusao_realizada: concluida ? null : new Date().toISOString(),
      })
      atualizada(rec)
      toast.success(concluida ? 'Subtarefa reaberta.' : 'Subtarefa concluída — % recalculado.')
    } catch (err: any) {
      console.error(err)
      toast.error(err?.message || 'Erro ao atualizar a subtarefa.')
    }
  }

  const excluirSubtarefa = async (sub: any) => {
    try {
      await pb.collection('tarefas').delete(sub.id)
      toast.success('Subtarefa excluída.')
    } catch (err: any) {
      console.error(err)
      toast.error(err?.message || 'Erro ao excluir a subtarefa.')
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-xs font-semibold text-muted-foreground">
          Subtarefas (1.1) {subtarefas.length > 0 && `· ${subtarefas.length}`}
        </p>
        <Button size="sm" variant="outline" onClick={() => setFormAberto((v) => !v)}>
          <ListPlus className="mr-1 h-3 w-3" aria-hidden="true" />
          {formAberto ? 'Fechar' : 'Nova subtarefa'}
        </Button>
      </div>

      {formAberto && (
        <SubtarefaForm
          tarefaPaiId={tarefa.id}
          cardId={cardId}
          empresaId={empresaId}
          responsaveis={responsaveis}
          responsavelPadrao={tarefa.responsavel_id || ''}
          criada={() => setFormAberto(false)}
        />
      )}

      {carregando ? (
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" /> Carregando subtarefas…
        </div>
      ) : subtarefas.length === 0 ? (
        <p className="text-xs text-muted-foreground">Nenhuma subtarefa ainda.</p>
      ) : (
        <div className="space-y-2">
          {subtarefas.map((s, i) => {
            const concluida = s.status === 'concluida' || s.status === 'encerrada'
            return (
              <div
                key={s.id}
                className="flex items-center justify-between gap-2 rounded-md border px-3 py-2"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-xs font-mono text-muted-foreground">1.{i + 1}</span>
                  <span
                    className={`text-sm truncate ${concluida ? 'line-through text-muted-foreground' : ''}`}
                  >
                    {s.titulo}
                  </span>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <Badge variant="secondary" className="text-[10px] px-1.5 py-0 font-normal">
                    {s.percentual_conclusao ?? 0}%
                  </Badge>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-7 px-2 text-xs"
                    onClick={() => alternarConclusao(s)}
                    aria-label={concluida ? `Reabrir ${s.titulo}` : `Concluir ${s.titulo}`}
                  >
                    {concluida ? 'Reabrir' : 'Concluir'}
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-7 px-2 text-muted-foreground hover:text-destructive"
                    onClick={() => excluirSubtarefa(s)}
                    aria-label={`Excluir ${s.titulo}`}
                  >
                    <Trash2 className="h-3 w-3" aria-hidden="true" />
                  </Button>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
