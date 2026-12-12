import { useEffect, useState } from 'react'
import pb from '@/lib/pocketbase/client'
import { useAuth } from '@/hooks/use-auth'
import { useRealtime } from '@/hooks/use-realtime'
import { Card, CardContent } from '@/components/ui/card'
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
import { File as FileIcon, FileText, Image as ImageIcon, Loader2, Paperclip, X } from 'lucide-react'
import { formatarData } from '@/lib/cards'

const iconeAnexo = (nome: string) =>
  nome.match(/\.(png|jpe?g|gif|webp|svg)$/i) ? (
    <ImageIcon className="h-4 w-4 text-blue-500" aria-hidden="true" />
  ) : nome.match(/\.pdf$/i) ? (
    <FileText className="h-4 w-4 text-red-500" aria-hidden="true" />
  ) : (
    <FileIcon className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
  )

/** Thread de comentários de um card, com autosave, autor, destinatário e anexos. */
export default function ComentariosCard({ cardId }: { cardId: string }) {
  const { user } = useAuth() as any
  const [comentarios, setComentarios] = useState<any[]>([])
  const [rascunho, setRascunho] = useState('')
  const [destinatario, setDestinatario] = useState('')
  const [anexos, setAnexos] = useState<File[]>([])
  const [usuarios, setUsuarios] = useState<any[]>([])
  const [salvando, setSalvando] = useState(false)
  const [salvo, setSalvo] = useState(false)

  useEffect(() => {
    if (!user?.empresa_id) return
    pb.collection('users')
      .getFullList({ filter: `empresa_id="${user.empresa_id}" && ativo=true`, sort: 'name' })
      .then((u) => setUsuarios(u))
      .catch(() => setUsuarios([]))
  }, [user?.empresa_id])

  useEffect(() => {
    if (!cardId) return
    pb.collection('comentarios')
      .getFullList({
        filter: `card_id="${cardId}"`,
        expand: 'autor_id,destinatario_id',
        sort: 'created',
      })
      .then(setComentarios)
      .catch((err) => console.error('Erro ao carregar comentários', err))
  }, [cardId])

  useRealtime('comentarios', (e) => {
    if (e.record.card_id !== cardId) return
    if (e.action === 'create') {
      setComentarios((prev) => [...prev.filter((c) => c.id !== e.record.id), e.record])
    } else if (e.action === 'update') {
      setComentarios((prev) => prev.map((c) => (c.id === e.record.id ? e.record : c)))
    } else if (e.action === 'delete') {
      setComentarios((prev) => prev.filter((c) => c.id !== e.record.id))
    }
  })

  // Autosave: a cada pausa de digitação (900 ms) o rascunho é gravado como comentário.
  useEffect(() => {
    if (!rascunho.trim() || !cardId) return
    const t = setTimeout(async () => {
      setSalvando(true)
      try {
        const fd = new FormData()
        fd.append('empresa_id', user.empresa_id)
        fd.append('card_id', cardId)
        fd.append('autor_id', user.id)
        if (destinatario) fd.append('destinatario_id', destinatario)
        fd.append('texto', rascunho.trim())
        for (const f of anexos) fd.append('anexos', f, f.name)
        await pb.collection('comentarios').create(fd)
        setRascunho('')
        setAnexos([])
        setDestinatario('')
        setSalvo(true)
        setTimeout(() => setSalvo(false), 2000)
      } catch (err: any) {
        console.error(err)
        toast.error(err?.message || 'Erro ao salvar o comentário.')
      } finally {
        setSalvando(false)
      }
    }, 900)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rascunho])

  return (
    <div className="space-y-4">
      {/* Formulário de novo comentário (autosave) */}
      <div className="space-y-3 rounded-md border p-3">
        <Label htmlFor="comentario-texto" className="text-xs font-medium">
          Novo comentário <span className="text-muted-foreground">(salva automaticamente)</span>
        </Label>
        <textarea
          id="comentario-texto"
          value={rascunho}
          onChange={(e) => setRascunho(e.target.value)}
          placeholder="Escreva um comentário… ele é salvo automaticamente."
          className="flex w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring min-h-[70px] resize-y"
        />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-2">
            <Label htmlFor="comentario-dest" className="text-xs">
              Destinatário (opcional — recebe e-mail)
            </Label>
            <Select value={destinatario || undefined} onValueChange={setDestinatario}>
              <SelectTrigger id="comentario-dest" aria-label="Destinatário do comentário">
                <SelectValue placeholder="Nenhum" />
              </SelectTrigger>
              <SelectContent>
                {usuarios
                  .filter((u) => u.id !== user?.id)
                  .map((u) => (
                    <SelectItem key={u.id} value={u.id}>
                      {u.nome_completo || u.name || u.email}
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="comentario-anexos" className="text-xs">
              Anexos (imagens e PDFs)
            </Label>
            <Input
              id="comentario-anexos"
              type="file"
              accept="image/*,application/pdf"
              multiple
              onChange={(e) => setAnexos(Array.from(e.target.files || []))}
              className="text-xs"
              aria-label="Anexar imagens ou PDFs"
            />
          </div>
        </div>
        {anexos.length > 0 && (
          <div className="flex flex-wrap gap-2 text-xs text-muted-foreground">
            {anexos.map((f) => (
              <span
                key={f.name + f.size}
                className="inline-flex items-center gap-1 rounded border px-2 py-1"
              >
                {iconeAnexo(f.name)} {f.name}
                <button
                  type="button"
                  aria-label={`Remover anexo ${f.name}`}
                  className="hover:text-destructive"
                  onClick={() => setAnexos((prev) => prev.filter((x) => x !== f))}
                >
                  <X className="h-3 w-3" aria-hidden="true" />
                </button>
              </span>
            ))}
          </div>
        )}
        {salvando ? (
          <p className="flex items-center gap-2 text-xs text-muted-foreground">
            <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" /> Salvando comentário…
          </p>
        ) : salvo ? (
          <p className="flex items-center gap-2 text-xs text-emerald-600">
            <Paperclip className="h-3 w-3" aria-hidden="true" /> Comentário salvo.
          </p>
        ) : null}
      </div>

      {/* Thread */}
      {comentarios.length === 0 ? (
        <p className="text-xs text-muted-foreground">Nenhum comentário ainda.</p>
      ) : (
        <div className="space-y-3">
          {comentarios.map((c) => {
            const autor = c.expand?.autor_id
            const destino = c.expand?.destinatario_id
            const nomes = c.anexos || []
            return (
              <Card key={c.id}>
                <CardContent className="p-3 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-semibold">
                      {autor?.nome_completo || autor?.name || 'Usuário'}
                      {destino && (
                        <span className="font-normal text-muted-foreground">
                          {' '}
                          → {destino.nome_completo || destino.name || destino.email}
                        </span>
                      )}
                    </p>
                    <p className="text-[10px] text-muted-foreground">{formatarData(c.created)}</p>
                  </div>
                  <p className="text-sm whitespace-pre-wrap">{c.texto}</p>
                  {nomes.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {nomes.map((nome: string) => (
                        <a
                          key={nome}
                          href={pb.files.getUrl(c, nome)}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 rounded border px-2 py-1 text-xs hover:bg-muted"
                        >
                          {iconeAnexo(nome)} {nome}
                        </a>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}
