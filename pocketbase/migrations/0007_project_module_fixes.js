migrate(
  (app) => {
    // users: listar colegas da mesma empresa é necessário para escolher
    // responsáveis de projetos e atividades (antes só o próprio usuário).
    const users = app.findCollectionByNameOrId('users')
    users.listRule =
      "@request.auth.id != '' && empresa_id = @request.auth.empresa_id && ativo = true"
    users.viewRule =
      "@request.auth.id != '' && empresa_id = @request.auth.empresa_id && ativo = true"
    app.save(users)

    // tarefas: excluir uma tarefa também limpa referências de bloqueio
    // (bloqueada_por aponta para tarefas; sem isso a exclusão falha).
    const tarefas = app.findCollectionByNameOrId('tarefas')
    const bloqueadaPor = tarefas.fields.getByName('bloqueada_por')
    if (bloqueadaPor) {
      bloqueadaPor.cascadeDelete = false
      bloqueadaPor.onDelete = 'SET_NULL'
      app.save(tarefas)
    }
  },
  (app) => {
    // Down: apenas desfaz a regra de users; tarefas permanece como está.
    const users = app.findCollectionByNameOrId('users')
    users.listRule = 'id = @request.auth.id'
    users.viewRule = 'id = @request.auth.id'
    app.save(users)
  },
)
