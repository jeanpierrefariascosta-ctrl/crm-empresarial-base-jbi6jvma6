// ============================================================
// 0016 - Reestruturação do CRM em Grupos (Vendas/Projetos) + Cards
//  - projetos (cards): grupo, tipo, descricao, percentual_conclusao, data_conclusao
//    e cliente_id deixa de ser obrigatório (card pode ser prospecção sem cliente)
//  - tarefas: tarefa_pai_id (nível 1 / 1.1), percentual_conclusao, data_inicio
//  - comentarios: thread por card, autor, destinatário e anexos (imagens/PDF)
//  - users: telefone e cargo (denominação livre); regras para gestão de usuários
// ============================================================
migrate(
  (app) => {
    // ---------- users ----------
    const users = app.findCollectionByNameOrId('users')
    if (!users.fields.getByName('telefone')) {
      users.fields.add(new TextField({ name: 'telefone', max: 40 }))
    }
    if (!users.fields.getByName('cargo')) {
      users.fields.add(new TextField({ name: 'cargo', max: 120 }))
    }
    users.listRule = "@request.auth.id != '' && empresa_id = @request.auth.empresa_id"
    users.viewRule = "@request.auth.id != '' && empresa_id = @request.auth.empresa_id"
    users.createRule =
      "@request.auth.id != '' && @request.body.empresa_id = @request.auth.empresa_id"
    users.updateRule = "@request.auth.id != '' && empresa_id = @request.auth.empresa_id"
    app.save(users)

    // ---------- projetos (cards) ----------
    const projetos = app.findCollectionByNameOrId('projetos')
    if (!projetos.fields.getByName('grupo')) {
      projetos.fields.add(
        new SelectField({ name: 'grupo', values: ['vendas', 'projetos'], maxSelect: 1 }),
      )
    }
    if (!projetos.fields.getByName('tipo')) {
      projetos.fields.add(
        new SelectField({
          name: 'tipo',
          values: ['projeto', 'prospeccao', 'orcamento', 'outro'],
          maxSelect: 1,
        }),
      )
    }
    if (!projetos.fields.getByName('descricao')) {
      projetos.fields.add(new TextField({ name: 'descricao', max: 5000 }))
    }
    if (!projetos.fields.getByName('percentual_conclusao')) {
      projetos.fields.add(new NumberField({ name: 'percentual_conclusao', onlyInt: false }))
    }
    if (!projetos.fields.getByName('data_conclusao')) {
      projetos.fields.add(new DateField({ name: 'data_conclusao' }))
    }
    const clienteField = projetos.fields.getByName('cliente_id')
    if (clienteField) clienteField.required = false
    app.save(projetos)

    // Backfill dos cards existentes
    app
      .db()
      .newQuery(
        "UPDATE projetos SET grupo = 'projetos', tipo = 'projeto' WHERE grupo IS NULL OR grupo = ''",
      )
      .execute()
    app
      .db()
      .newQuery(
        "UPDATE projetos SET percentual_conclusao = 100 WHERE status = 'concluido' AND (percentual_conclusao IS NULL OR percentual_conclusao = 0)",
      )
      .execute()

    // ---------- tarefas (dois níveis) ----------
    const tarefas = app.findCollectionByNameOrId('tarefas')
    if (!tarefas.fields.getByName('tarefa_pai_id')) {
      tarefas.fields.add(
        new RelationField({ name: 'tarefa_pai_id', collectionId: tarefas.id, maxSelect: 1 }),
      )
    }
    if (!tarefas.fields.getByName('percentual_conclusao')) {
      tarefas.fields.add(new NumberField({ name: 'percentual_conclusao', onlyInt: false }))
    }
    if (!tarefas.fields.getByName('data_inicio')) {
      tarefas.fields.add(new DateField({ name: 'data_inicio' }))
    }
    app.save(tarefas)

    app
      .db()
      .newQuery(
        "UPDATE tarefas SET percentual_conclusao = 100 WHERE status IN ('concluida','encerrada') AND (percentual_conclusao IS NULL OR percentual_conclusao = 0)",
      )
      .execute()

    // ---------- comentarios ----------
    let comentarios = null
    try {
      comentarios = app.findCollectionByNameOrId('comentarios')
    } catch (e) {
      comentarios = null
    }
    if (!comentarios) {
      comentarios = new Collection({
        name: 'comentarios',
        type: 'base',
        listRule: "@request.auth.id != '' && empresa_id = @request.auth.empresa_id",
        viewRule: "@request.auth.id != '' && empresa_id = @request.auth.empresa_id",
        createRule: "@request.auth.id != '' && empresa_id = @request.auth.empresa_id",
        updateRule: "@request.auth.id != '' && empresa_id = @request.auth.empresa_id",
        deleteRule: "@request.auth.id != '' && empresa_id = @request.auth.empresa_id",
        fields: [
          {
            name: 'empresa_id',
            type: 'relation',
            required: true,
            collectionId: app.findCollectionByNameOrId('empresas').id,
            maxSelect: 1,
          },
          {
            name: 'card_id',
            type: 'relation',
            required: true,
            collectionId: projetos.id,
            maxSelect: 1,
          },
          {
            name: 'tarefa_id',
            type: 'relation',
            collectionId: tarefas.id,
            maxSelect: 1,
          },
          {
            name: 'autor_id',
            type: 'relation',
            collectionId: '_pb_users_auth_',
            maxSelect: 1,
          },
          {
            name: 'destinatario_id',
            type: 'relation',
            collectionId: '_pb_users_auth_',
            maxSelect: 1,
          },
          { name: 'texto', type: 'text', required: true, max: 5000 },
          {
            name: 'anexos',
            type: 'file',
            maxSelect: 5,
            maxSize: 10485760,
            mimeTypes: ['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'application/pdf'],
          },
          { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
          { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
        ],
      })
      app.save(comentarios)
    }
  },
  (app) => {
    try {
      app.delete(app.findCollectionByNameOrId('comentarios'))
    } catch (e) {}
    try {
      const tarefas = app.findCollectionByNameOrId('tarefas')
      tarefas.fields.removeByName('tarefa_pai_id')
      tarefas.fields.removeByName('percentual_conclusao')
      tarefas.fields.removeByName('data_inicio')
      app.save(tarefas)
    } catch (e) {}
    try {
      const projetos = app.findCollectionByNameOrId('projetos')
      projetos.fields.removeByName('grupo')
      projetos.fields.removeByName('tipo')
      projetos.fields.removeByName('descricao')
      projetos.fields.removeByName('percentual_conclusao')
      projetos.fields.removeByName('data_conclusao')
      app.save(projetos)
    } catch (e) {}
    try {
      const users = app.findCollectionByNameOrId('users')
      users.fields.removeByName('telefone')
      users.fields.removeByName('cargo')
      users.listRule =
        "@request.auth.id != '' && empresa_id = @request.auth.empresa_id && ativo = true"
      users.viewRule =
        "@request.auth.id != '' && empresa_id = @request.auth.empresa_id && ativo = true"
      users.createRule = ''
      users.updateRule = 'id = @request.auth.id'
      app.save(users)
    } catch (e) {}
  },
)
