migrate(
  (app) => {
    // ============================================================
    // 0015 - Seed do módulo de Projetos: colegas da mesma empresa,
    // 2 projetos e 8 atividades com status/datas variados.
    // Idempotente: só cria o que ainda não existe.
    // ============================================================
    const empresa = app.findFirstRecordByData('empresas', 'cnpj', '00.000.000/0001-00')
    const empresaId = empresa.id
    const cliente = app.findFirstRecordByData('clientes', 'cnpj_cpf', '11.111.111/0001-11')
    const clienteId = cliente.id
    const usersCol = app.findCollectionByNameOrId('users')

    const agora = new Date()
    const emDias = (dias) => {
      const d = new Date(agora.getTime() + dias * 24 * 60 * 60 * 1000)
      return d.toISOString().replace('T', ' ').slice(0, 19) + '.000Z'
    }
    const inicioSemana = emDias(-7)

    // --- Colegas (para o seletor de responsável ter outros usuários) ---
    const colegas = [
      {
        email: 'marina@horus-empresarial.com',
        nome: 'Marina Alves Ribeiro',
        funcao: 'supervisor',
        departamento: 'projetos',
      },
      {
        email: 'rafael@horus-empresarial.com',
        nome: 'Rafael Souza Lima',
        funcao: 'analista',
        departamento: 'projetos',
      },
    ]
    const idsColegas = {}
    for (const c of colegas) {
      try {
        const existente = app.findAuthRecordByEmail('_pb_users_auth_', c.email)
        idsColegas[c.email] = existente.id
      } catch (_) {
        const u = new Record(usersCol)
        u.setEmail(c.email)
        u.setPassword('Skip@Pass')
        u.setVerified(true)
        u.set('name', c.nome)
        u.set('nome_completo', c.nome)
        u.set('funcao', c.funcao)
        u.set('departamento', c.departamento)
        u.set('empresa_id', empresaId)
        u.set('ativo', true)
        app.save(u)
        idsColegas[c.email] = u.id
      }
    }

    const admin = app.findAuthRecordByEmail('_pb_users_auth_', 'jpierre_costa@hotmail.com')

    // --- Projetos ---
    const projetosCol = app.findCollectionByNameOrId('projetos')

    const dadoProjetos = [
      {
        nome: 'Implantação do CRM — Globex Inc',
        status: 'em_andamento',
        data_inicio: inicioSemana,
        data_fim_planejada: emDias(30),
        valor: 45000,
        premissas:
          'Escopo: migração de dados do legado (2 planilhas), 3 perfis de usuário e 2 integrações de e-mail.\nCliente disponibiliza um ponto focal com 2h/semana.\nHomologação em ambiente de testes antes do go-live.',
      },
      {
        nome: 'Portal do Cliente — Hórus Web',
        status: 'em_andamento',
        data_inicio: emDias(-40),
        // data planejada no passado: projeto entra como "atrasado" no dashboard
        data_fim_planejada: emDias(-5),
        valor: 28000,
        premissas:
          'Cliente aprova o layout até o fim da 2ª semana.\nConteúdo (textos e imagens) enviado pelo cliente até a 3ª semana.\nCertificado SSL fornecido pela equipe de infraestrutura.',
      },
    ]

    const idsProjetos = {}
    for (const p of dadoProjetos) {
      try {
        const existente = app.findFirstRecordByData('projetos', 'nome', p.nome)
        idsProjetos[p.nome] = existente.id
      } catch (_) {
        const rec = new Record(projetosCol)
        rec.set('empresa_id', empresaId)
        rec.set('cliente_id', clienteId)
        rec.set('responsavel_id', idsColegas['marina@horus-empresarial.com'] || admin.id)
        rec.set('nome', p.nome)
        rec.set('status', p.status)
        rec.set('data_inicio', p.data_inicio)
        rec.set('data_fim_planejada', p.data_fim_planejada)
        rec.set('valor', p.valor)
        rec.set('premissas', p.premissas)
        app.save(rec)
        idsProjetos[p.nome] = rec.id
      }
    }

    const projA = idsProjetos['Implantação do CRM — Globex Inc']
    const projB = idsProjetos['Portal do Cliente — Hórus Web']

    // --- Atividades (status coerentes com o Kanban: aberta, em_andamento, em_revisao, concluida) ---
    const tarefasCol = app.findCollectionByNameOrId('tarefas')
    const marinaId = idsColegas['marina@horus-empresarial.com'] || admin.id
    const rafaelId = idsColegas['rafael@horus-empresarial.com'] || admin.id

    const dadoTarefas = [
      {
        projeto_id: projA,
        titulo: 'Levantar requisitos com os gestores da Globex',
        descricao: 'Reunião de kick-off e entrevistas com os 3 gestores de área.',
        premissas: 'Gestores disponíveis na semana combinada; sala virtual fornecida pelo cliente.',
        status: 'concluida',
        prioridade: 'alta',
        responsavel_id: marinaId,
        data_vencimento_planejada: emDias(-5),
        data_conclusao_realizada: emDias(-5),
      },
      {
        projeto_id: projA,
        titulo: 'Mapear processo comercial atual',
        descricao: 'Documentar o funil atual do cliente: etapas, ganhos e perdas.',
        premissas: 'Acesso ao CRM legado concedido pelo cliente na kick-off.',
        status: 'concluida',
        prioridade: 'media',
        responsavel_id: rafaelId,
        data_vencimento_planejada: emDias(-2),
        data_conclusao_realizada: emDias(-1),
      },
      {
        projeto_id: projA,
        titulo: 'Configurar pipeline de vendas no CRM',
        descricao: 'Criar etapas, campos personalizados e automações de e-mail.',
        premissas: 'Processo mapeado aprovado pelo cliente antes da configuração.',
        status: 'em_andamento',
        prioridade: 'alta',
        responsavel_id: rafaelId,
        data_vencimento_planejada: emDias(3),
      },
      {
        projeto_id: projA,
        titulo: 'Migração dos dados do legado',
        descricao: 'Importar clientes e histórico das 2 planilhas herdadas.',
        premissas:
          'Planilhas entregues sem inconsistências de CNPJ; cliente valida amostra de 10%.',
        status: 'em_revisao',
        prioridade: 'critica',
        responsavel_id: marinaId,
        data_vencimento_planejada: emDias(7),
      },
      {
        projeto_id: projA,
        titulo: 'Treinar usuários-chave',
        descricao: 'Duas turmas de 1h30 com o material de onboarding.',
        premissas: 'Pipeline configurado e homologado antes do treinamento.',
        status: 'aberta',
        prioridade: 'media',
        responsavel_id: marinaId,
        data_vencimento_planejada: emDias(20),
      },
      {
        projeto_id: projB,
        titulo: 'Aprovar layout do portal',
        descricao: 'Apresentar as 3 opções de layout e coletar aprovação formal.',
        premissas: 'Feedback consolidado em um único ciclo de revisão.',
        status: 'concluida',
        prioridade: 'alta',
        responsavel_id: rafaelId,
        data_vencimento_planejada: emDias(-30),
        data_conclusao_realizada: emDias(-28),
      },
      {
        projeto_id: projB,
        titulo: 'Integrar autenticação do portal',
        descricao: 'Login com e-mail/senha e recuperação de acesso.',
        premissas: 'Infra fornece certificado SSL antes do deploy de homologação.',
        status: 'em_andamento',
        prioridade: 'alta',
        responsavel_id: rafaelId,
        // planejada no passado e ainda em andamento: aparece como ATRASADA
        data_vencimento_planejada: emDias(-3),
      },
      {
        projeto_id: projB,
        titulo: 'Publicar versão final e go-live',
        descricao: 'Deploy em produção e acompanhamento por 48h.',
        premissas: 'Todas as atividades anteriores concluídas e aprovadas pelo cliente.',
        status: 'aberta',
        prioridade: 'critica',
        responsavel_id: marinaId,
        data_vencimento_planejada: emDias(10),
      },
    ]

    for (const t of dadoTarefas) {
      try {
        app.findFirstRecordByData('tarefas', 'titulo', t.titulo)
      } catch (_) {
        const rec = new Record(tarefasCol)
        rec.set('empresa_id', empresaId)
        rec.set('cliente_id', clienteId)
        rec.set('projeto_id', t.projeto_id)
        rec.set('titulo', t.titulo)
        rec.set('descricao', t.descricao)
        rec.set('premissas', t.premissas)
        rec.set('status', t.status)
        rec.set('prioridade', t.prioridade)
        rec.set('responsavel_id', t.responsavel_id)
        rec.set('data_vencimento_planejada', t.data_vencimento_planejada)
        if (t.data_conclusao_realizada) {
          rec.set('data_conclusao_realizada', t.data_conclusao_realizada)
        }
        app.save(rec)
      }
    }
  },
  (app) => {
    // Down: remove apenas os registros semeados por esta migration.
    const titulos = [
      'Levantar requisitos com os gestores da Globex',
      'Mapear processo comercial atual',
      'Configurar pipeline de vendas no CRM',
      'Migração dos dados do legado',
      'Treinar usuários-chave',
      'Aprovar layout do portal',
      'Integrar autenticação do portal',
      'Publicar versão final e go-live',
    ]
    for (const titulo of titulos) {
      try {
        const rec = app.findFirstRecordByData('tarefas', 'titulo', titulo)
        app.delete(rec)
      } catch (_) {}
    }
    for (const nome of ['Implantação do CRM — Globex Inc', 'Portal do Cliente — Hórus Web']) {
      try {
        const rec = app.findFirstRecordByData('projetos', 'nome', nome)
        app.delete(rec)
      } catch (_) {}
    }
    for (const email of ['marina@horus-empresarial.com', 'rafael@horus-empresarial.com']) {
      try {
        const rec = app.findAuthRecordByEmail('_pb_users_auth_', email)
        app.delete(rec)
      } catch (_) {}
    }
  },
)
