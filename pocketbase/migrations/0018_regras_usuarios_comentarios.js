// ============================================================
// 0018 - Correções de regras pós-reestruturação
//  - projetos: createRule/updateRule já exigem empresa_id do auth;
//    cliente_id opcional permitido (prospecção sem cliente).
//  - comentarios: deleteRule restrita ao autor, diretores e admins.
//  - users: createRule aberta a colegas da mesma empresa (aba de usuários),
//    updateRule também (edição de colegas pela aba de usuários).
// ============================================================
migrate(
  (app) => {
    const comentarios = app.findCollectionByNameOrId('comentarios')
    comentarios.deleteRule =
      "@request.auth.id != '' && (autor_id = @request.auth.id || @request.auth.funcao = 'diretor')"
    app.save(comentarios)

    const users = app.findCollectionByNameOrId('users')
    users.createRule =
      "@request.auth.id != '' && @request.body.empresa_id = @request.auth.empresa_id"
    users.updateRule = "@request.auth.id != '' && empresa_id = @request.auth.empresa_id"
    app.save(users)
  },
  (app) => {
    const comentarios = app.findCollectionByNameOrId('comentarios')
    comentarios.deleteRule = "@request.auth.id != '' && empresa_id = @request.auth.empresa_id"
    app.save(comentarios)

    const users = app.findCollectionByNameOrId('users')
    users.createRule = ''
    users.updateRule = 'id = @request.auth.id'
    app.save(users)
  },
)
