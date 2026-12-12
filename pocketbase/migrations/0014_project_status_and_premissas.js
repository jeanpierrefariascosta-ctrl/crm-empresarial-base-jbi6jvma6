migrate(
  (app) => {
    // ============================================================
    // 0014 - Alinhamento do módulo de Projetos
    //  - tarefas: campo premissas (texto), status em_andamento/em_revisao
    //  - projetos: campo premissas (texto)
    //  - status divergentes do front normalizados (backlog->aberta etc.)
    // ============================================================

    // --- tarefas ---
    const tarefas = app.findCollectionByNameOrId('tarefas')

    if (!tarefas.fields.getByName('premissas')) {
      tarefas.fields.add(new TextField({ name: 'premissas', max: 5000 }))
    }

    const statusTarefas = tarefas.fields.getByName('status')
    if (statusTarefas) {
      const novos = ['aberta', 'em_andamento', 'em_revisao', 'concluida', 'encerrada']
      // migra registros com status antigos (backlog/to_do/in_progress/review/done/suspended/em_progresso)
      const antigos = statusTarefas.values.filter(function (v) {
        return !novos.includes(v)
      })
      if (antigos.length > 0) {
        const mapa = {
          backlog: 'aberta',
          to_do: 'aberta',
          in_progress: 'em_andamento',
          em_progresso: 'em_andamento',
          review: 'em_revisao',
          done: 'concluida',
          suspended: 'encerrada',
        }
        for (const antigo of antigos) {
          const destino = mapa[antigo]
          if (!destino) continue
          app
            .db()
            .newQuery('UPDATE tarefas SET status = {:destino} WHERE status = {:antigo}')
            .bind({ destino, antigo })
            .execute()
        }
      }
      statusTarefas.values = novos
      statusTarefas.maxSelect = 1
      app.save(tarefas)
    }

    // --- projetos ---
    const projetos = app.findCollectionByNameOrId('projetos')

    if (!projetos.fields.getByName('premissas')) {
      projetos.fields.add(new TextField({ name: 'premissas', max: 10000 }))
    }

    const statusProjetos = projetos.fields.getByName('status')
    if (statusProjetos) {
      const novos = ['planejado', 'em_andamento', 'concluido', 'suspenso', 'cancelado']
      const antigos = statusProjetos.values.filter(function (v) {
        return !novos.includes(v)
      })
      if (antigos.length > 0) {
        const mapa = {
          backlog: 'planejado',
          to_do: 'planejado',
          in_progress: 'em_andamento',
          review: 'em_andamento',
          done: 'concluido',
          suspended: 'suspenso',
        }
        for (const antigo of antigos) {
          const destino = mapa[antigo]
          if (!destino) continue
          app
            .db()
            .newQuery('UPDATE projetos SET status = {:destino} WHERE status = {:antigo}')
            .bind({ destino, antigo })
            .execute()
        }
      }
      statusProjetos.values = novos
      statusProjetos.maxSelect = 1
      app.save(projetos)
    }
  },
  (app) => {
    // Down: devolve os valores antigos de status; campos premissas permanecem.
    const mapaProjetos = {
      planejado: 'to_do',
      em_andamento: 'in_progress',
      concluido: 'done',
      suspenso: 'suspended',
      cancelado: 'done',
    }
    const statusProjetos = app.findCollectionByNameOrId('projetos').fields.getByName('status')
    for (const de of Object.keys(mapaProjetos)) {
      app
        .db()
        .newQuery('UPDATE projetos SET status = {:para} WHERE status = {:de}')
        .bind({ para: mapaProjetos[de], de })
        .execute()
    }
    statusProjetos.values = ['backlog', 'to_do', 'in_progress', 'review', 'done', 'suspended']

    const mapaTarefas = {
      aberta: 'to_do',
      em_andamento: 'in_progress',
      em_revisao: 'review',
      concluida: 'done',
      encerrada: 'done',
    }
    const statusTarefas = app.findCollectionByNameOrId('tarefas').fields.getByName('status')
    for (const de of Object.keys(mapaTarefas)) {
      app
        .db()
        .newQuery('UPDATE tarefas SET status = {:para} WHERE status = {:de}')
        .bind({ para: mapaTarefas[de], de })
        .execute()
    }
    statusTarefas.values = ['aberta', 'em_progresso', 'concluida', 'encerrada']

    app.save(app.findCollectionByNameOrId('projetos'))
    app.save(app.findCollectionByNameOrId('tarefas'))
  },
)
