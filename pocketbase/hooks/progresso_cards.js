// ============================================================
// Hook de progresso: % do card e das tarefas-pai amarrados
//  - onRecordCreate/onRecordUpdate/onRecordDelete em tarefas:
//      * recalcula percentual_conclusao da tarefa-pai a partir das subtarefas
//      * recalcula percentual_conclusao do card (projetos) a partir das tarefas-pai
//      * conclui o card quando todas as tarefas-pai estiverem concluídas
//  - onRecordCreate em comentarios: notifica o destinatário (comentário endereçado)
//
// IMPORTANTE: toda a lógica vive DENTRO do corpo de cada callback.
// O JSVM do PocketBase executa callbacks em um pool separado de VM:
// funções/variáveis de nível superior NÃO são acessíveis em runtime.
// ============================================================

onRecordCreate(
  'tarefas',
  (e) => {
    const app = e.app
    const tarefa = e.record
    if (!tarefa.get('projeto_id')) return
    const paiId = tarefa.getString('tarefa_pai_id')

    if (paiId) {
      const subs = app
        .db()
        .newQuery('SELECT percentual_conclusao, status FROM tarefas WHERE tarefa_pai_id = {:id}')
        .bind({ id: paiId })
        .all()
      if (subs.length > 0) {
        let soma = 0
        let todasConcluidas = true
        for (const s of subs) {
          soma += s.percentual_conclusao || 0
          if (s.status !== 'concluida' && s.status !== 'encerrada') todasConcluidas = false
        }
        const pct = Math.round(soma / subs.length)
        const pai = app.findRecordById('tarefas', paiId)
        pai.set('percentual_conclusao', pct)
        if (todasConcluidas) {
          pai.set('status', 'concluida')
          if (!pai.getString('data_conclusao_realizada'))
            pai.set('data_conclusao_realizada', new Date())
        }
        app.save(pai)
      }
    }

    // Recalcula o card a partir das tarefas-pai
    const cardId = tarefa.getString('projeto_id')
    const pais = app
      .db()
      .newQuery(
        'SELECT percentual_conclusao, status FROM tarefas WHERE projeto_id = {:id} AND tarefa_pai_id IS NULL',
      )
      .bind({ id: cardId })
      .all()
    if (pais.length > 0) {
      let soma = 0
      let todasConcluidas = true
      for (const t of pais) {
        soma += t.percentual_conclusao || 0
        if (t.status !== 'concluida' && t.status !== 'encerrada') todasConcluidas = false
      }
      const pct = Math.round(soma / pais.length)
      const card = app.findRecordById('projetos', cardId)
      card.set('percentual_conclusao', pct)
      if (todasConcluidas) {
        if (card.getString('status') !== 'concluido') {
          card.set('status', 'concluido')
          card.set('data_conclusao', new Date())
        }
      } else if (card.getString('status') === 'concluido') {
        card.set('status', 'em_andamento')
        card.set('data_conclusao', null)
      }
      app.save(card)
    }
  },
  'recalc_apos_criar_tarefa',
)

onRecordUpdate(
  'tarefas',
  (e) => {
    const app = e.app
    const tarefa = e.record
    if (!tarefa.get('projeto_id')) return
    const paiId = tarefa.getString('tarefa_pai_id')

    if (paiId) {
      const subs = app
        .db()
        .newQuery('SELECT percentual_conclusao, status FROM tarefas WHERE tarefa_pai_id = {:id}')
        .bind({ id: paiId })
        .all()
      if (subs.length > 0) {
        let soma = 0
        let todasConcluidas = true
        for (const s of subs) {
          soma += s.percentual_conclusao || 0
          if (s.status !== 'concluida' && s.status !== 'encerrada') todasConcluidas = false
        }
        const pct = Math.round(soma / subs.length)
        const pai = app.findRecordById('tarefas', paiId)
        pai.set('percentual_conclusao', pct)
        if (todasConcluidas) {
          pai.set('status', 'concluida')
          if (!pai.getString('data_conclusao_realizada'))
            pai.set('data_conclusao_realizada', new Date())
        } else if (pai.getString('status') === 'concluida') {
          pai.set('status', 'em_andamento')
          pai.set('data_conclusao_realizada', null)
        }
        app.save(pai)
      }
    }

    // Recalcula o card a partir das tarefas-pai
    const cardId = tarefa.getString('projeto_id')
    const pais = app
      .db()
      .newQuery(
        'SELECT percentual_conclusao, status FROM tarefas WHERE projeto_id = {:id} AND tarefa_pai_id IS NULL',
      )
      .bind({ id: cardId })
      .all()
    if (pais.length > 0) {
      let soma = 0
      let todasConcluidas = true
      for (const t of pais) {
        soma += t.percentual_conclusao || 0
        if (t.status !== 'concluida' && t.status !== 'encerrada') todasConcluidas = false
      }
      const pct = Math.round(soma / pais.length)
      const card = app.findRecordById('projetos', cardId)
      card.set('percentual_conclusao', pct)
      if (todasConcluidas) {
        if (card.getString('status') !== 'concluido') {
          card.set('status', 'concluido')
          card.set('data_conclusao', new Date())
        }
      } else if (card.getString('status') === 'concluido') {
        card.set('status', 'em_andamento')
        card.set('data_conclusao', null)
      }
      app.save(card)
    }
  },
  'recalc_apos_atualizar_tarefa',
)

onRecordDelete(
  'tarefas',
  (e) => {
    const app = e.app
    const tarefa = e.record
    const paiId = tarefa.getString('tarefa_pai_id')
    const cardId = tarefa.getString('projeto_id')

    if (paiId) {
      const subs = app
        .db()
        .newQuery('SELECT percentual_conclusao, status FROM tarefas WHERE tarefa_pai_id = {:id}')
        .bind({ id: paiId })
        .all()
      if (subs.length > 0) {
        let soma = 0
        let todasConcluidas = true
        for (const s of subs) {
          soma += s.percentual_conclusao || 0
          if (s.status !== 'concluida' && s.status !== 'encerrada') todasConcluidas = false
        }
        const pct = Math.round(soma / subs.length)
        try {
          const pai = app.findRecordById('tarefas', paiId)
          pai.set('percentual_conclusao', pct)
          if (todasConcluidas) {
            pai.set('status', 'concluida')
          } else if (pai.getString('status') === 'concluida') {
            pai.set('status', 'em_andamento')
            pai.set('data_conclusao', null)
          }
          app.save(pai)
        } catch (err) {}
      }
    }

    if (!cardId) return
    const pais = app
      .db()
      .newQuery(
        'SELECT percentual_conclusao, status FROM tarefas WHERE projeto_id = {:id} AND tarefa_pai_id IS NULL',
      )
      .bind({ id: cardId })
      .all()
    const card = app.findRecordById('projetos', cardId)
    if (pais.length === 0) {
      // Sem tarefas restantes: zera o progresso do card (não conclui)
      if (card.getFloat('percentual_conclusao') !== 0 || card.getString('status') === 'concluido') {
        card.set('percentual_conclusao', 0)
        if (card.getString('status') === 'concluido') {
          card.set('status', 'em_andamento')
          card.set('data_conclusao', null)
        }
        app.save(card)
      }
      return
    }
    let soma = 0
    let todasConcluidas = true
    for (const t of pais) {
      soma += t.percentual_conclusao || 0
      if (t.status !== 'concluida' && t.status !== 'encerrada') todasConcluidas = false
    }
    const pct = Math.round(soma / pais.length)
    card.set('percentual_conclusao', pct)
    if (todasConcluidas) {
      if (card.getString('status') !== 'concluido') {
        card.set('status', 'concluido')
        card.set('data_conclusao', new Date())
      }
    } else if (card.getString('status') === 'concluido') {
      card.set('status', 'em_andamento')
      card.set('data_conclusao', null)
    }
    app.save(card)
  },
  'recalc_apos_excluir_tarefa',
)

onRecordCreate(
  'comentarios',
  (e) => {
    const app = e.app
    const coment = e.record
    const destinoId = coment.getString('destinatario_id')
    const cardId = coment.getString('card_id')
    if (!destinoId || !cardId) return

    let autorNome = 'Alguém'
    try {
      const autor = app.findRecordById('users', coment.getString('autor_id'))
      autorNome = autor.getString('nome_completo') || autor.getString('name') || autorNome
    } catch (err) {}

    let destinoEmail = ''
    try {
      const destino = app.findRecordById('users', destinoId)
      destinoEmail = destino.email()
    } catch (err) {}
    if (!destinoEmail) return

    let cardNome = ''
    try {
      const card = app.findRecordById('projetos', cardId)
      cardNome = card.getString('nome')
    } catch (err) {}
    if (!cardNome) return

    app.newMailClient().send((message) =>
      message
        .setFrom(app.settings().meta.senderAddress)
        .setTo([destinoEmail])
        .setSubject(autorNome + ' mencionou você no card ' + cardNome)
        .setHtml(
          '<p>Você foi endereçado em um comentário no card <strong>' +
            cardNome +
            '</strong>:</p><blockquote>' +
            coment.getString('texto') +
            '</blockquote>',
        ),
    )
  },
  'notifica_destinatario_comentario',
)
