import { useEffect, useState } from 'react'
import pb from '@/lib/pocketbase/client'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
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
import { Loader2, Save } from 'lucide-react'
import { GRUPOS, TIPOS_CARD, LABEL_GRUPO, LABEL_TIPO } from '@/lib/cards'

/** Formulário de criação/edição de CARD (coleção projetos) com os campos aprovados:
 *  nome, cliente, responsável, grupo, tipo, valor, % de conclusão, datas, descrição. */
export function CardFormDialog({
  aberto,
  onOpenChange,
  empresaId,
  clientes,
  usuarios,
  card,
  salvo,
}: {
  aberto: boolean
  onOpenChange: (v: boolean) => void
  empresaId: string
  clientes: any[]
  usuarios: any[]
  card?: any | null
  salvo: (c: any) => void
}) {
  const editando = Boolean(card?.id)
  const [form, setForm] = useState({
    nome: '',
    cliente_id: '',
    responsavel_id: '',
    grupo: 'projetos',
    tipo: 'projeto',
    valor: '',
    percentual: '',
    data_inicio: '',
    data_fim_planejada: '',
    descricao: '',
    premissas: '',
  })
  const [salvando, setSalvando] = useState(false)

  useEffect(() => {
    if (!aberto) return
    if (card) {
      setForm({
        nome: card.nome || '',
        cliente_id: card.cliente_id || '',
        responsavel_id: card.responsavel_id || '',
        grupo: card.grupo || 'projetos',
        tipo: card.tipo || 'projeto',
        valor: card.valor ? String(card.valor) : '',
        percentual: card.percentual_conclusao != null ? String(card.percentual_conclusao) : '',
        data_inicio: card.data_inicio ? card.data_inicio.slice(0, 10) : '',
        data_fim_planejada: card.data_fim_planejada ? card.data_fim_planejada.slice(0, 10) : '',
        descricao: card.descricao || '',
        premissas: card.premissas || '',
      })
    } else {
      setForm({
        nome: '',
        cliente_id: '',
        responsavel_id: '',
        grupo: 'projetos',
        tipo: 'projeto',
        valor: '',
        percentual: '',
        data_inicio: '',
        data_fim_planejada: '',
        descricao: '',
        premissas: '',
      })
    }
  }, [aberto, card])

  const salvar = async () => {
    if (!form.nome.trim()) {
      toast.error('Informe o nome do card.')
      return
    }
    setSalvando(true)
    const dados: Record<string, any> = {
      empresa_id: empresaId,
      nome: form.nome.trim(),
      cliente_id: form.cliente_id || null,
      responsavel_id: form.responsavel_id || null,
      grupo: form.grupo,
      tipo: form.tipo,
      valor: form.valor === '' ? 0 : Number(form.valor),
      percentual_conclusao: form.percentual === '' ? null : Number(form.percentual),
      data_inicio: form.data_inicio ? new Date(`${form.data_inicio}T12:00:00`).toISOString() : null,
      data_fim_planejada: form.data_fim_planejada
        ? new Date(`${form.data_fim_planejada}T12:00:00`).toISOString()
        : null,
      descricao: form.descricao.trim(),
      premissas: form.premissas.trim(),
    }
    if (!editando) dados.status = 'planejado'
    try {
      const rec = editando
        ? await pb.collection('projetos').update(card.id, dados)
        : await pb.collection('projetos').create(dados)
      toast.success(editando ? 'Card atualizado!' : 'Card criado com sucesso!')
      onOpenChange(false)
      salvo(rec)
    } catch (err: any) {
      console.error(err)
      toast.error(err?.message || 'Erro ao salvar o card.')
    } finally {
      setSalvando(false)
    }
  }

  return (
    <Dialog open={aberto} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[85dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{editando ? 'Editar card' : 'Novo card'}</DialogTitle>
          <DialogDescription>
            Cards são itens da pipeline (coleção projetos). O % de conclusão é recalculado
            automaticamente a partir das tarefas quando elas existem.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-2">
          <div className="space-y-2">
            <Label htmlFor="card-nome">Nome *</Label>
            <Input
              id="card-nome"
              value={form.nome}
              onChange={(e) => setForm({ ...form, nome: e.target.value })}
              placeholder="Ex.: Implantação CRM — Cliente X"
              autoComplete="off"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="card-grupo">Grupo</Label>
              <Select value={form.grupo} onValueChange={(v) => setForm({ ...form, grupo: v })}>
                <SelectTrigger id="card-grupo" aria-label="Grupo do card">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {GRUPOS.map((g) => (
                    <SelectItem key={g.value} value={g.value}>
                      {g.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="card-tipo">Tipo</Label>
              <Select value={form.tipo} onValueChange={(v) => setForm({ ...form, tipo: v })}>
                <SelectTrigger id="card-tipo" aria-label="Tipo do card">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {TIPOS_CARD.map((t) => (
                    <SelectItem key={t.value} value={t.value}>
                      {t.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="card-cliente">Cliente</Label>
              <Select
                value={form.cliente_id || undefined}
                onValueChange={(v) => setForm({ ...form, cliente_id: v })}
              >
                <SelectTrigger id="card-cliente" aria-label="Cliente do card">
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
              <Label htmlFor="card-responsavel">Responsável</Label>
              <Select
                value={form.responsavel_id || undefined}
                onValueChange={(v) => setForm({ ...form, responsavel_id: v })}
              >
                <SelectTrigger id="card-responsavel" aria-label="Responsável pelo card">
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
              <Label htmlFor="card-valor">Valor (R$)</Label>
              <Input
                id="card-valor"
                type="number"
                min="0"
                step="0.01"
                inputMode="decimal"
                value={form.valor}
                onChange={(e) => setForm({ ...form, valor: e.target.value })}
                placeholder="0,00"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="card-percentual">% de conclusão</Label>
              <Input
                id="card-percentual"
                type="number"
                min="0"
                max="100"
                inputMode="numeric"
                value={form.percentual}
                onChange={(e) => setForm({ ...form, percentual: e.target.value })}
                placeholder="0–100 (recalculado com tarefas)"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="card-inicio">Data de início</Label>
              <Input
                id="card-inicio"
                type="date"
                value={form.data_inicio}
                onChange={(e) => setForm({ ...form, data_inicio: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="card-fim">Fim planejado</Label>
              <Input
                id="card-fim"
                type="date"
                value={form.data_fim_planejada}
                onChange={(e) => setForm({ ...form, data_fim_planejada: e.target.value })}
              />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="card-descricao">Descrição</Label>
            <textarea
              id="card-descricao"
              value={form.descricao}
              onChange={(e) => setForm({ ...form, descricao: e.target.value })}
              className="flex w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring min-h-[60px] resize-y"
              placeholder="Resumo do escopo deste card…"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="card-premissas">Premissas</Label>
            <textarea
              id="card-premissas"
              value={form.premissas}
              onChange={(e) => setForm({ ...form, premissas: e.target.value })}
              className="flex w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring min-h-[60px] resize-y"
              placeholder="Escopo, condições assumidas, dependências…"
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={salvando}>
            Cancelar
          </Button>
          <Button onClick={salvar} disabled={salvando}>
            {salvando ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Save className="mr-2 h-4 w-4" aria-hidden="true" />
            )}
            {salvando ? 'Salvando…' : editando ? 'Salvar alterações' : 'Criar card'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/** Criação rápida de tarefa de 1º nível (pai) dentro de um card. */
export function TarefaFormDialog({
  aberto,
  onOpenChange,
  cardId,
  empresaId,
  usuarios,
  criada,
}: {
  aberto: boolean
  onOpenChange: (v: boolean) => void
  cardId: string
  empresaId: string
  usuarios: any[]
  criada: (t: any) => void
}) {
  const [titulo, setTitulo] = useState('')
  const [responsavel, setResponsavel] = useState('')
  const [prioridade, setPrioridade] = useState('media')
  const [vencimento, setVencimento] = useState('')
  const [salvando, setSalvando] = useState(false)

  const salvar = async () => {
    if (!titulo.trim()) {
      toast.error('Informe o título da tarefa.')
      return
    }
    setSalvando(true)
    try {
      const rec = await pb.collection('tarefas').create({
        empresa_id: empresaId,
        projeto_id: cardId,
        card_id: cardId,
        titulo: titulo.trim(),
        status: 'aberta',
        prioridade,
        responsavel_id: responsavel || null,
        data_vencimento_planejada: vencimento
          ? new Date(`${vencimento}T12:00:00`).toISOString()
          : null,
        percentual_conclusao: 0,
      })
      toast.success('Tarefa criada — o % do card recalcula sozinho.')
      onOpenChange(false)
      setTitulo('')
      setVencimento('')
      criada(rec)
    } catch (err: any) {
      console.error(err)
      toast.error(err?.message || 'Erro ao criar a tarefa.')
    } finally {
      setSalvando(false)
    }
  }

  return (
    <Dialog open={aberto} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Nova tarefa</DialogTitle>
          <DialogDescription>
            Tarefa de 1º nível do card. Use subtarefas (1.1) na ficha da tarefa quando precisar
            detalhar.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-2">
          <div className="space-y-2">
            <Label htmlFor="tarefa-titulo">Título *</Label>
            <Input
              id="tarefa-titulo"
              value={titulo}
              onChange={(e) => setTitulo(e.target.value)}
              placeholder="Ex.: Kick-off com o cliente"
              autoComplete="off"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="tarefa-responsavel">Responsável</Label>
            <Select value={responsavel || undefined} onValueChange={setResponsavel}>
              <SelectTrigger id="tarefa-responsavel" aria-label="Responsável pela tarefa">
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
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="tarefa-prioridade">Prioridade</Label>
              <Select value={prioridade} onValueChange={setPrioridade}>
                <SelectTrigger id="tarefa-prioridade" aria-label="Prioridade da tarefa">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="baixa">Baixa</SelectItem>
                  <SelectItem value="media">Média</SelectItem>
                  <SelectItem value="alta">Alta</SelectItem>
                  <SelectItem value="critica">Crítica</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="tarefa-venc">Vencimento</Label>
              <Input
                id="tarefa-venc"
                type="date"
                value={vencimento}
                onChange={(e) => setVencimento(e.target.value)}
              />
            </div>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={salvando}>
            Cancelar
          </Button>
          <Button onClick={salvar} disabled={salvando}>
            {salvando ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Save className="mr-2 h-4 w-4" aria-hidden="true" />
            )}
            {salvando ? 'Criando…' : 'Criar tarefa'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
