// ============================================================
// 0017 - Hook de progresso: % do card e das tarefas-pai amarrados
//  - onRecordCreate/onRecordUpdate em tarefas:
//      * recalcula percentual_conclusao da tarefa-pai a partir das subtarefas
//      * recalcula percentual_conclusao do card (projetos) a partir das tarefas-pai
//      * conclui o card quando todas as tarefas-pai estiverem concluídas
//  - onRecordCreate em comentarios: notifica o destinatário (comentário endereçado)
// ============================================================

function recalcularSubtarevas(app, tarefaPaiId) {
  const subs = app
    .db()
    .newQuery('SELECT percentual_conclusao, status FROM tarefas WHERE tarefa_pai_id = {:id}')
    .bind({ id: tarefaPaiId })
    .all()
  if (subs.length === 0) return null
  let soma = 0
  let todasConcluidas = true
  for (const s of subs) {
    soma += s.percentual_conclusao || 0
    if (s.status !== 'concluida' && s.status !== 'encerrada') todasConcluidas = false
  }
  return { pct: Math.round(soma / subs.length), todasConcluidas }
}

function recalcularCard(app, cardId) {
  const pais = app
    .db()
    .newQuery(
      'SELECT percentual_conclusao, status FROM tarefas WHERE projeto_id = {:id} AND tarefa_pai_id IS NULL',
    )
    .bind({ id: cardId })
    .all()
  if (pais.length === 0) return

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
    // Uma tarefa voltou a ficar pendente: card reabre
    card.set('status', 'em_andamento')
    card.set('data_conclusao', null)
  }
  app.save(card)
}

onRecordCreate(
  'tarefas',
  (e) => {
    const tarefa = e.record
    if (!tarefa.get('projeto_id')) return
    if (tarefa.get('tarefa_pai_id')) {
      const res = recalcularSubtarevas($app, tarefa.getString('tarefa_pai_id'))
      if (res) {
        const pai = $app.findRecordById('tarefas', tarefa.getString('tarefa_pai_id'))
        pai.set('percentual_conclusao', res.pct)
        if (res.todasConcluidas) pai.set('status', 'concluida')
        $app.save(pai)
      }
    }
    recalcularCard($app, tarefa.getString('projeto_id'))
  },
  'recalc_apos_criar_tarefa',
)

onRecordUpdate(
  'tarefas',
  (e) => {
    const tarefa = e.record
    if (!tarefa.get('projeto_id')) return
    if (tarefa.get('tarefa_pai_id')) {
      const res = recalcularSubtarevas($app, tarefa.getString('tarefa_pai_id'))
      if (res) {
        const pai = $app.findRecordById('tarefas', tarefa.getString('tarefa_pai_id'))
        pai.set('percentual_conclusao', res.pct)
        if (res.todasConcluidas) pai.set('status', 'concluida')
        $app.save(pai)
      }
    }
    recalcularCard($app, tarefa.getString('projeto_id'))
  },
  'recalc_apos_atualizar_tarefa',
)

onRecordDelete(
  'tarefas',
  (e) => {
    const tarefa = e.record
    const paiId = tarefa.getString('tarefa_pai_id')
    const cardId = tarefa.getString('projeto_id')
    if (paiId) {
      const res = recalcularSubtarevas($app, paiId)
      if (res) {
        const pai = $app.findRecordById('tarefas', paiId)
        pai.set('percentual_conclusao', res.pct)
        if (res.todasConcluidas) pai.set('status', 'concluida')
        $app.save(pai)
      }
    }
    if (cardId) recalcularCard($app, cardId)
  },
  'recalc_apos_excluir_tarefa',
)

onRecordCreate(
  'comentarios',
  (e) => {
    const coment = e.record
    const destino = coment.getString('destinatario_id')
    const cardId = coment.getString('card_id')
    if (!destino || !cardId) return
    const autor = $app.findRecordById('users', coment.getString('autor_id'))
    const card = $app.findRecordById('projetos', cardId)
    $app.newMailClient().send((message) =>
      message
        .setFrom($app.settings().meta.senderAddress)
        .setTo([destino])
        .setSubject(
          `${autor.getString('nome_completo')} mencionou você no card ${card.getString('nome')}`,
        )
        .setHtml(
          `<p>Você foi endereçado em um comentário no card <strong>${card.getString('nome')}</strong>:</p>` +
            `<blockquote>${coment.getString('texto')}</blockquote>`,
        ),
    )
  },
  'notifica_destinatario_comentario',
)
