import { useState } from 'react'
import pb from '@/lib/pocketbase/client'
import { useAuth } from '@/hooks/use-auth'
import { useUsuarios, nomeUsuario } from '@/lib/cards'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import {
  Dialog,
  DialogContent,
  DialogDescription,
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
import { UserPlus, Mail, Phone, Briefcase, Pencil } from 'lucide-react'

const FUNCOES = [
  { value: 'diretor', label: 'Diretor' },
  { value: 'gerente', label: 'Gerente' },
  { value: 'coordenador', label: 'Coordenador' },
  { value: 'supervisor', label: 'Supervisor' },
  { value: 'head', label: 'Head' },
  { value: 'analista', label: 'Analista' },
  { value: 'sdr', label: 'SDR' },
  { value: 'cdr', label: 'CDR' },
  { value: 'assistente', label: 'Assistente' },
  { value: 'admin', label: 'Admin' },
]

type FormUsuario = {
  nome_completo: string
  email: string
  senha: string
  telefone: string
  cargo: string
  funcao: string
  departamento: string
  ativo: boolean
}

const DEPARTAMENTOS = [
  { value: 'vendas', label: 'Vendas' },
  { value: 'projetos', label: 'Projetos' },
  { value: 'marketing', label: 'Marketing' },
]

const FORM_VAZIO: FormUsuario = {
  nome_completo: '',
  email: '',
  senha: '',
  telefone: '',
  cargo: '',
  funcao: 'analista',
  departamento: 'vendas',
  ativo: true,
}

export default function Usuarios() {
  const { user } = useAuth() as any
  const { usuarios, recarregar, carregando } = useUsuarios(user?.empresa_id, true)
  const [formOpen, setFormOpen] = useState(false)
  const [editando, setEditando] = useState<any>(null)
  const [form, setForm] = useState<FormUsuario>(FORM_VAZIO)
  const [salvando, setSalvando] = useState(false)

  const abrirNovo = () => {
    setEditando(null)
    setForm(FORM_VAZIO)
    setFormOpen(true)
  }

  const abrirEdicao = (u: any) => {
    setEditando(u)
    setForm({
      nome_completo: u.nome_completo || u.name || '',
      email: u.email || '',
      senha: '',
      telefone: u.telefone || '',
      cargo: u.cargo || '',
      funcao: u.funcao || 'analista',
      departamento: u.departamento || 'vendas',
      ativo: u.ativo !== false,
    })
    setFormOpen(true)
  }

  const salvar = async () => {
    if (!form.nome_completo.trim()) {
      toast.error('Informe o nome do usuário.')
      return
    }
    if (!editando && (!form.email.trim() || form.senha.length < 8)) {
      toast.error('Para um novo usuário, informe e-mail e senha (mínimo 8 caracteres).')
      return
    }
    setSalvando(true)
    try {
      if (editando) {
        const payload: Record<string, any> = {
          nome_completo: form.nome_completo.trim(),
          name: form.nome_completo.trim(),
          telefone: form.telefone.trim(),
          cargo: form.cargo.trim(),
          funcao: form.funcao,
          departamento: form.departamento,
          ativo: form.ativo,
        }
        if (form.senha.length >= 8) {
          payload.password = form.senha
          payload.passwordConfirm = form.senha
        }
        await pb.collection('users').update(editando.id, payload, { requestKey: null })
        toast.success('Usuário atualizado!')
      } else {
        await pb.collection('users').create(
          {
            nome_completo: form.nome_completo.trim(),
            name: form.nome_completo.trim(),
            email: form.email.trim(),
            password: form.senha,
            passwordConfirm: form.senha,
            telefone: form.telefone.trim(),
            cargo: form.cargo.trim(),
            funcao: form.funcao,
            departamento: form.departamento,
            ativo: true,
            empresa_id: user.empresa_id,
          },
          { requestKey: null },
        )
        toast.success('Usuário cadastrado! Já pode acessar com e-mail e senha.')
      }
      setFormOpen(false)
      await recarregar()
    } catch (err: any) {
      console.error(err)
      const detalhe =
        err?.response?.data && typeof err.response.data === 'object'
          ? Object.entries(err.response.data)
              .map(([campo, msg]) => `${campo}: ${msg}`)
              .join(' · ')
          : ''
      toast.error(
        detalhe ? `Erro de validação — ${detalhe}` : err?.message || 'Erro ao salvar o usuário.',
      )
    } finally {
      setSalvando(false)
    }
  }

  const iniciais = (u: any) => {
    const nome = nomeUsuario(u)
    return nome
      .split(' ')
      .map((p: string) => p[0])
      .slice(0, 2)
      .join('')
      .toUpperCase()
  }

  const isDiretor = user?.funcao === 'diretor'

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Usuários</h1>
          <p className="text-muted-foreground">
            Pessoas com acesso à plataforma: nome, função, e-mail e telefone.
          </p>
        </div>
        <Button onClick={abrirNovo}>
          <UserPlus className="mr-2 h-4 w-4" /> Novo usuário
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Equipe ({usuarios.length})</CardTitle>
          <CardDescription>
            Cada usuário acessa com login (e-mail) e senha. Apenas colegas da mesma empresa aparecem
            aqui.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {carregando ? (
            <p className="text-sm text-muted-foreground">Carregando…</p>
          ) : usuarios.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nenhum usuário encontrado.</p>
          ) : (
            <ul role="list" className="divide-y">
              {usuarios.map((u: any) => (
                <li key={u.id} className="flex items-center gap-4 py-3">
                  <Avatar>
                    <AvatarFallback>{iniciais(u)}</AvatarFallback>
                  </Avatar>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-medium">{nomeUsuario(u)}</span>
                      {u.funcao && <Badge variant="secondary">{u.funcao}</Badge>}
                      {u.ativo === false && (
                        <Badge className="bg-red-500/15 text-red-600">Inativo</Badge>
                      )}
                    </div>
                    <div className="text-sm text-muted-foreground flex flex-wrap gap-x-4">
                      <span className="inline-flex items-center gap-1">
                        <Mail className="h-3 w-3" aria-hidden="true" /> {u.email}
                      </span>
                      {u.telefone && (
                        <span className="inline-flex items-center gap-1">
                          <Phone className="h-3 w-3" aria-hidden="true" /> {u.telefone}
                        </span>
                      )}
                      {u.cargo && (
                        <span className="inline-flex items-center gap-1">
                          <Briefcase className="h-3 w-3" aria-hidden="true" /> {u.cargo}
                        </span>
                      )}
                    </div>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => abrirEdicao(u)}
                    aria-label={`Editar usuário ${nomeUsuario(u)}`}
                  >
                    <Pencil className="h-4 w-4" />
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{editando ? 'Editar usuário' : 'Novo usuário'}</DialogTitle>
            <DialogDescription>
              {editando
                ? 'Deixe a senha em branco para manter a atual.'
                : 'O usuário já pode entrar na plataforma com o e-mail e a senha definidos aqui.'}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label htmlFor="usu-nome">Nome completo *</Label>
              <Input
                id="usu-nome"
                value={form.nome_completo}
                onChange={(e) => setForm({ ...form, nome_completo: e.target.value })}
                autoComplete="off"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="usu-email">E-mail (login) *</Label>
                <Input
                  id="usu-email"
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  disabled={!!editando}
                  autoComplete="off"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="usu-senha">{editando ? 'Nova senha (opcional)' : 'Senha *'}</Label>
                <Input
                  id="usu-senha"
                  type="password"
                  value={form.senha}
                  onChange={(e) => setForm({ ...form, senha: e.target.value })}
                  autoComplete={editando ? 'new-password' : 'new-password'}
                  placeholder={editando ? 'Deixe em branco p/ manter' : 'Mínimo 8 caracteres'}
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="usu-telefone">Telefone</Label>
                <Input
                  id="usu-telefone"
                  type="tel"
                  value={form.telefone}
                  onChange={(e) => setForm({ ...form, telefone: e.target.value })}
                  autoComplete="tel"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="usu-cargo">Função / denominação</Label>
                <Input
                  id="usu-cargo"
                  value={form.cargo}
                  onChange={(e) => setForm({ ...form, cargo: e.target.value })}
                  placeholder="Ex.: Coordenadora de Obras"
                  autoComplete="off"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="usu-funcao">Papel de acesso</Label>
                <Select value={form.funcao} onValueChange={(v) => setForm({ ...form, funcao: v })}>
                  <SelectTrigger id="usu-funcao" aria-label="Papel de acesso">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {FUNCOES.map((f) => (
                      <SelectItem key={f.value} value={f.value}>
                        {f.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="usu-departamento">Departamento</Label>
                <Select
                  value={form.departamento}
                  onValueChange={(v) => setForm({ ...form, departamento: v })}
                >
                  <SelectTrigger id="usu-departamento" aria-label="Departamento">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {DEPARTAMENTOS.map((d) => (
                      <SelectItem key={d.value} value={d.value}>
                        {d.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            {editando && (
              <div className="space-y-2">
                <Label htmlFor="usu-ativo">Situação</Label>
                <Select
                  value={form.ativo ? 'ativo' : 'inativo'}
                  onValueChange={(v) => setForm({ ...form, ativo: v === 'ativo' })}
                >
                  <SelectTrigger id="usu-ativo" aria-label="Situação do usuário">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ativo">Ativo</SelectItem>
                    <SelectItem value="inativo">Inativo</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setFormOpen(false)} disabled={salvando}>
              Cancelar
            </Button>
            <Button onClick={salvar} disabled={salvando}>
              {salvando ? 'Salvando…' : editando ? 'Salvar alterações' : 'Cadastrar usuário'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
