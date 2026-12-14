// TEMPORÁRIO (diagnóstico): reproduz a criação de usuário do form de /usuarios
// usando um Record do JSVM — o erro de validação que ele solta é o mesmo que a
// API devolve. GET com query params para poder ser chamado por ferramenta simples.
routerAdd('GET', '/backend/v1/diag/user-create', (e) => {
  const q = e.requestInfo().query

  const nome = q.nome_completo || 'Teste Diagnostico'
  const email = q.email || 'diag-teste@horus-empresarial.com'
  const senha = q.password || 'Diag@12345'

  const users = $app.findCollectionByNameOrId('users')
  const r = new Record(users)

  r.set('nome_completo', nome)
  r.set('name', nome)
  r.setEmail(email)
  r.setPassword(senha)
  r.set('passwordConfirm', senha)
  r.set('telefone', q.telefone || '')
  r.set('cargo', q.cargo || '')
  if (q.funcao) r.set('funcao', q.funcao)
  if (q.departamento) r.set('departamento', q.departamento)
  r.set('ativo', q.ativo !== 'false')
  if (q.empresa_id) r.set('empresa_id', q.empresa_id)
  if (q.sem_password_confirm) {
    r.set('passwordConfirm', '')
  }

  try {
    $app.save(r)
  } catch (err) {
    return e.json(400, { erro: String(err), validation: err?.validation || null })
  }

  const criado = {
    id: r.id,
    email: r.email(),
    nome_completo: r.getString('nome_completo'),
    funcao: r.getString('funcao'),
    departamento: r.getString('departamento'),
    empresa_id: r.getString('empresa_id'),
    ativo: r.getBool('ativo'),
  }

  // limpeza: remove o registro de teste para não poluir a base
  try {
    $app.delete(r)
  } catch (err) {}

  return e.json(200, { ok: true, criado })
})
