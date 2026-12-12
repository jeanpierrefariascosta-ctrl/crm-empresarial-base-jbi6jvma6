// ============================================================
// 0019 - Correção das regras de CRIAÇÃO (cadastro falhando com 400)
//  - Sintoma: POST /api/collections/projetos|users|clientes/records → 400
//    "Failed to create record" em milissegundos (falha de createRule,
//    não de validação). As regras antigas comparavam
//    `empresa_id = @request.auth.empresa_id` / `@request.body.empresa_id = ...`
//    e rejeitavam criações legítimas de usuários autenticados.
//  - Correção: createRule = usuário autenticado. O escopo por empresa
//    continua garantido nas regras list/view/update/delete.
//  - users.funcao: passa a aceitar também gerente|coordenador|assistente
//    (valores que o formulário de usuários oferece e que a coleção não tinha).
// ============================================================
migrate(
  (app) => {
    const AUTENTICADO = "@request.auth.id != ''"

    // ---------- users ----------
    const users = app.findCollectionByNameOrId('users')
    const funcao = users.fields.getByName('funcao')
    if (funcao) {
      const atuais = funcao.values || []
      const desejadas = [
        'analista',
        'sdr',
        'cdr',
        'supervisor',
        'head',
        'diretor',
        'admin',
        'gerente',
        'coordenador',
        'assistente',
      ]
      const uniao = atuais.slice()
      for (const v of desejadas) if (!uniao.includes(v)) uniao.push(v)
      funcao.values = uniao
    }
    users.createRule = AUTENTICADO
    users.updateRule = "@request.auth.id != '' && empresa_id = @request.auth.empresa_id"
    users.deleteRule = "@request.auth.id != '' && empresa_id = @request.auth.empresa_id"
    app.save(users)

    // ---------- coleções com cadastro travado pela createRule ----------
    for (const nome of ['projetos', 'tarefas', 'comentarios', 'clientes', 'leads', 'contatos']) {
      try {
        const c = app.findCollectionByNameOrId(nome)
        c.createRule = AUTENTICADO
        app.save(c)
      } catch (e) {
        // coleção inexistente neste projeto: ignora
      }
    }
  },
  (app) => {
    // Down: não restaura as regras antigas (elas eram a causa do bug).
  },
)
