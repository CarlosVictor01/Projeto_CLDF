# CLDF — Quizzes gamificados

## Carga dos quizzes oficiais

Com a API parada, execute `pnpm.cmd seed:oficiais` para carregar Conhecendo o Parlamento, Nosso Parlamento, Cidadania em Movimento, Projeto Polis e Projeto Interação. O comando usa `DATA_DIR` (padrão `./data`), adapta o conteúdo para o modelo atual e mantém todos em modo Jornada. Reexecuções não duplicam títulos nem incrementam versões quando o conteúdo já é igual. Títulos existentes preservam seus IDs; alterações incrementam a versão do modelo sem modificar snapshots de turmas ou participações. A pontuação continua em 16 XP por acerto, definida pela API.

Plataforma React + TypeScript + Tailwind CSS, com API Node.js/Express e persistência JSON no servidor. Quizzes são modelos reutilizáveis; cada turma possui um link, perguntas congeladas na versão aplicada e ranking próprio.

## Executar no VS Code

Requisitos: Node.js 22.12+ e pnpm. Abra o terminal na pasta deste projeto:

No Windows (PowerShell), se aparecer **“pnpm não é reconhecido”**, instale o pnpm uma vez:

```powershell
npm.cmd install -g pnpm
```

Depois, no terminal aberto dentro de **Projeto_CLDF** (a pasta que contém `package.json`), execute:

```powershell
pnpm.cmd install --frozen-lockfile
pnpm.cmd dev
```

Se o comando continuar não sendo reconhecido após a instalação, feche e reabra o VS Code para atualizar o PATH. Se `npm.cmd` também não for reconhecido, instale/configure o Node.js e reabra o VS Code antes de continuar.

Com o pnpm já disponível, os comandos equivalentes são:

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Abra http://localhost:8443. O mesmo comando inicia o frontend Vite e a API na porta 3001. Use Ctrl+C para encerrar. Não é necessário iniciar dois terminais. `pnpm dev:api` inicia somente a API.

Administrador: http://localhost:8443/admin/login — usuário `admin`, senha inicial `admin`. Defina `CLDF_ADMIN_PASSWORD` antes de disponibilizar o sistema publicamente. Participantes usam nome, e-mail e senha (mínimo 6 caracteres). A validação de e-mail é sintática, sem confirmação por mensagem. Senhas são armazenadas com scrypt e salt; cookies de sessão são HttpOnly/SameSite=Lax. Sessões expiram em 8 horas e são encerradas quando a API reinicia.

## Cadastro administrativo

Em **Portal administrativo → Criar conta**, informe usuário, senha e confirmação. O administrador principal deve autorizar o cadastro digitando a senha da conta `admin` no próprio dispositivo. Configure `CLDF_ADMIN_PASSWORD` antes de abrir o acesso a terceiros, pois a senha padrão também autoriza cadastros. O sistema inicia a sessão da nova conta e salva o usuário, salt e hash em `DATA_DIR/administradores.json`. Inclua esse arquivo no backup.

## Demonstrar

1. Entre como administrador, abra **Criar novo quiz**, escolha um tema, preencha perguntas e marque as respostas corretas.
2. Em **Quizzes publicados**, use **Criar nova turma**, informe o nome e, opcionalmente, a data. Cada turma usa a versão do quiz vigente naquele momento.
3. Clique em **Gerar QR Code**. Copie o link ou baixe o SVG para projetar/imprimir. Para celulares na mesma rede, substitua `localhost` no endereço por seu IP de rede (o Vite mostra esse endereço). A rede/firewall precisa permitir o acesso à porta do frontend.
4. Abra o link em outro navegador, janela anônima ou celular. Cadastre o participante. O login preserva o destino da turma. Confirme cada resposta; ao final, clique em **Concluir quiz**.
5. O painel **Inscritos e ranking** atualiza a cada 5 segundos. Cada participante possui uma participação oficial por turma. Reabrir o link retoma a participação ou mostra o resultado salvo.
6. Na **Central do administrador → Ações rápidas → Relatórios**, combine Modo, Quiz e Turma/Sessão e exporte CSV ou PDF. Os filtros usam o contexto da participação, não o modo original do quiz: respostas de um quiz da Jornada via turma entram em Evento. Registros demonstrativos são excluídos.

É necessário sair do participante para entrar como administrador no mesmo navegador. Para acompanhamento simultâneo, use perfis/janelas anônimas separados.

## Regras de pontuação e relatórios

- Cada acerto vale exatamente 16 pontos/XP, sem bônus. O servidor calcula o resultado.
- Respostas confirmadas não podem ser alteradas. Só as questões já respondidas expõem o gabarito ao participante.
- Nos quizzes da Jornada, o XP do perfil considera somente a evolução do melhor resultado por quiz, inclusive quando respondido em Evento. Exemplo: 3/5 = 48 XP; depois 5/5 = mais 32 XP; teto de 80 XP. Quizzes exclusivos de Evento mantêm a pontuação por turma.
- Ranking por turma e Jornada: mais acertos, menor tempo em milissegundos e conclusão mais antiga. Empates nos três critérios compartilham posição. Registros sem tempo ficam depois dos cronometrados com os mesmos acertos. Pendentes ficam sem posição.
- O servidor mede o tempo da abertura da tentativa até a última resposta confirmada ou a saída parcial. Recarregar a página não reinicia o relógio. Uma nova tentativa começa do zero. Melhorar apenas o tempo não concede XP adicional.
- CSV: UTF-8 com BOM, separador `;`, campos escapados e proteção contra fórmulas de planilha. Inclui identificação, turma, conclusão, acertos, total, percentual e XP.
- PDF: cabeçalho CLDF, indicadores, tabela completa com paginação. Médias usam somente participações concluídas. Datas usam horário de Brasília; datas antigas desconhecidas aparecem como “Não registrada”.
- Consolidado: uma linha por participação de Evento e uma linha pelo melhor resultado livre de cada pessoa/quiz da Jornada. Retentativas continuam disponíveis no histórico; não duplicam pessoas no ranking da Jornada.
- Encerrar turma impede novas inscrições e respostas. A interface solicita confirmação; é possível reabrir.
- Editar quiz cria nova versão. Turmas existentes preservam o conteúdo aplicado. Excluir um quiz com turmas arquiva o modelo e preserva os dados; sem turmas, exclui definitivamente.

Níveis: Explorador da Cidadania (0–79 XP), Aprendiz Cívico (80–239), Cidadão Participativo (240–479), Embaixador da Cidadania (480+). Conquistas: primeira conclusão, todas corretas, três temas distintos. O avatar e a barra evoluem com o XP real.

## Dados e migração

`DATA_DIR` define o diretório de persistência, com padrão `./data` relativo à raiz de execução. A pasta é criada automaticamente. Arquivos com envelope `{schemaVersion: 2, items: [...]}`:

- `quizzes.json`: título, tema, descrição, versão, questões e gabaritos, datas e arquivamento.
- `turmas.json`: quizId, código, nome, data, estado e snapshot do quiz aplicado.
- `participantes.json`: nome, e-mail normalizado, hash/salt e data de cadastro.
- `respostas.json`: participanteId, quizId, turmaId, respostas confirmadas, situação, datas, acertos e XP.

No primeiro início, o formato antigo de `data/quizzes.json` é migrado automaticamente. O original fica em `quizzes.legacy-backup.json`; `schema-v2.json` marca a conclusão. Links/IDs e hashes antigos são preservados. A primeira tentativa antiga vira a participação oficial; as demais ficam preservadas no backup original. Dados demonstrativos são marcados e excluídos do XP institucional e das exportações. O conteúdo legado é mantido; os cinco temas institucionais estão disponíveis no editor, sem inventar conteúdos curriculares.

Escritas são serializadas numa fila por processo, gravadas em arquivo temporário e substituídas por rename. Uma resposta altera apenas `respostas.json`. Use **um único processo Node por DATA_DIR**, em disco local. Esta solução não suporta múltiplas réplicas escrevendo no mesmo diretório. Não edite JSON manualmente com a API em execução. Para backup consistente, pare a API e copie todo o DATA_DIR. Não exclua o backup de migração antes de conferir os dados. Erros de leitura não provocam descarte silencioso do arquivo.

Os dados são ignorados pelo Git. Se usar outro DATA_DIR dentro do projeto, adicione esse diretório ao `.gitignore`; nunca use `public` ou `dist` para dados privados. `QUIZ_DATA_FILE` foi substituído por `DATA_DIR`.

## Estrutura

```text
server/
  app.ts           rotas REST, autorização e regras de negócio
  auth.ts          login, cookies e hashes
  model.ts         tipos do domínio
  storage.ts       persistência serializada e migração
  reports.ts       ranking e exportações CSV/PDF
  events.ts        compatibilidade de migração do legado
  dev.mjs          inicia API e Vite juntos
  index.ts         servidor HTTP
  production.ts    entrada de produção
src/
  App.tsx          rotas e proteção de acesso
  features/admin/  painel, editor e gestão de turmas
  features/auth/   login e logout
  features/quiz/   cliente API e participação
  features/learning/ perfil, jornada e progresso reais
  components/     componentes visuais compartilhados
  index.css        tema Tailwind e estilos globais
```

As telas antigas que usavam estado fictício e o adaptador localStorage foram removidos do aplicativo. `/desafio` redireciona para Jornada e `/resultado` para Progresso. A pasta `demo/` é um artefato histórico do GitHub Pages; não representa esta implementação e não é usada pelo servidor.

## API principal

| Método | Rota | Acesso / finalidade |
| --- | --- | --- |
| POST | /api/auth/admin, /register, /login, /logout | Autenticação (prefixo /api/auth em todas) |
| GET | /api/auth/session | Estado da sessão |
| GET, POST | /api/quizzes | Admin: listar/criar |
| GET, PATCH, DELETE | /api/quizzes/:id | Admin: consultar/editar/excluir; PATCH exige version atual |
| GET, POST | /api/quizzes/:id/turmas | Admin: listar/criar turmas |
| GET, PATCH | /api/turmas/:id | Admin: consultar/encerrar/reabrir |
| GET | /api/turmas/:id/participantes, /ranking | Admin: inscritos e classificação |
| GET | /api/acesso/:codigo | Participante: dados de acesso |
| POST | /api/acesso/:codigo/inscricao | Participante: inscrição idempotente |
| GET | /api/participacoes/:id | Titular: retomar |
| PUT | /api/participacoes/:id/respostas/:perguntaId | Titular: confirmar alternativa com selected |
| POST | /api/participacoes/:id/conclusao | Titular: concluir e contabilizar XP |
| GET | /api/me, /api/me/progresso, /api/me/participacoes, /api/me/quizzes | Perfil e dados consolidados do titular |
| GET | /api/relatorios/turmas/:id?formato=csv ou pdf | Admin: relatório da turma |
| GET | /api/relatorios/quizzes/:id?formato=csv ou pdf | Admin: consolidado |
| GET | /api/health | Disponibilidade |

## Produção e Docker futuro

```sh
pnpm build
pnpm start
```

`pnpm start` define NODE_ENV=production. A API serve `dist` e faz fallback das rotas React na mesma porta, padrão **3001**. Não use `vite preview` como servidor de produção: ele requer a API separada para seu proxy.

Variáveis no PowerShell, antes de iniciar:

```powershell
$env:PORT='3001'              # API e servidor de produção
$env:VITE_PORT='8443'         # somente frontend em desenvolvimento
$env:DATA_DIR='./data'        # persistência; futuro volume Docker
$env:CLDF_ADMIN_PASSWORD='defina-uma-senha-forte'
pnpm dev
```

Todas as chamadas do frontend usam `/api/...`; o Vite encaminha para a porta da API. Em produção, frontend e API compartilham a origem. Para um futuro container, execute a partir da raiz, inclua `dist`, `server`, `src/features/quiz/questions.ts` (semente de migração), dependências e monte um volume persistente em DATA_DIR. `tsx` é necessário também para iniciar em produção.

**GitHub Pages não executa esta API Node e não permite gravar os JSON compartilhados.** Esta versão deve ser hospedada em um ambiente com Node e disco persistente. O antigo comando `build:pages` foi removido para evitar publicar uma interface desconectada da API. Este trabalho não publica nem altera o repositório remoto.

## Verificação

```sh
pnpm typecheck
pnpm build
pnpm test
```

Os testes usam diretórios isolados em `.cache`, sem alterar os dados reais. Cobrem autorização, inscrições concorrentes, retomada, bloqueio de respostas, snapshots, turmas isoladas, XP idempotente, CSV/PDF, migração e fallback SPA. `tests/browser.mjs` é uma verificação opcional com Playwright/Edge: inicie o sistema com DATA_DIR de teste, informe TEST_URL e PLAYWRIGHT_PATH e execute `node tests/browser.mjs`.

## Modos Evento e Jornada

O editor permite classificar o quiz como Evento ou Jornada. Registros antigos sem `modo` assumem Jornada na leitura; valores são normalizados com `toLowerCase().trim()`. Somente quizzes de Jornada aparecem na página geral do participante. Qualquer quiz ativo pode ser vinculado a uma turma pelo botão **Nova Turma / Vincular Quiz**.

A aba Evento agrupa quizzes e turmas em acordeões. A aba Jornada apresenta participações gerais e ranking exclusivo de respostas com `turmaId: null`. A vinculação de turmas ocorre exclusivamente na aba Evento. Exportações ficam centralizadas em Ações rápidas; ambos os formatos aplicam os mesmos filtros no servidor.

`POST /api/jornada/:quizId/inscricao` inicia/retoma uma participação livre com snapshot do conteúdo. `GET /api/jornada/:quizId/ranking` é exclusivo do administrador. A Jornada segue a ordem original dos quizzes no JSON. A primeira etapa sem 100% é a etapa atual; as seguintes ficam bloqueadas também na API. Resultados inferiores a 100% permitem nova tentativa. Ao atingir 100%, o link abre o resultado para revisão, sem criar outra participação. Acertos obtidos em Evento também contam para o melhor resultado da Jornada; o ranking de cada turma continua independente.

## Administração e validação

`GET /api/relatorios?modo=todos|evento|jornada&quizId=...&turmaId=...&formato=csv|pdf|json` usa uma única seleção de registros para prévia e exportações. IDs vazios significam Todos. Turma incompatível com quiz ou modo Jornada retorna erro 400. Médias consideram somente conclusões.

O editor exige título, enunciado, pelo menos duas alternativas preenchidas e uma correta dentre elas. Slots vazios de alternativas, descrição e explicação são opcionais. A alternativa de índice zero é válida. O formulário informa a questão que precisa de correção.

Turmas podem ser renomeadas/excluídas na aba Evento; excluir exige confirmação e remove as respostas daquela turma. A gravação em mais de um JSON usa um registro de transação recuperado na inicialização após interrupções.

Na limpeza de dezembro de 2026, o quiz Teste e seus vínculos foram removidos dos dados ativos, assim como as turmas automáticas Jornada e a turma demonstrativa. Respostas legítimas das antigas turmas Jornada foram preservadas com turmaId nulo e snapshot. Novas instalações não criam essas turmas fictícias.

## Trilha de progresso do participante

O Início reúne nível, XP, etapas concluídas com 100%, atalho para a etapa atual e acesso por código de turma. A Jornada apresenta o mapa com etapas concluídas, atual e bloqueadas; Progresso mantém o histórico de tentativas.

Em `respostas.json`, `xp` permanece a pontuação integral da participação usada nos relatórios. `xpEarned` registra o XP incremental do perfil e `melhorAcerto` registra o melhor número de acertos até aquela conclusão. A API recalcula esses campos a partir das conclusões históricas na inicialização e os persiste automaticamente; registros demonstrativos não geram XP. Datas desconhecidas preservam a ordem do arquivo. Não é necessário apagar os dados existentes.

Para testar: execute `pnpm.cmd dev`, entre como participante e abra Jornada. Responda parcialmente à primeira etapa; ela deve continuar marcada como atual. Tente novamente com 100% e confira o avanço e apenas o XP adicional. O teste automatizado `pnpm.cmd test` cobre essa sequência e a persistência após reinicializar o armazenamento.

Validação visual opcional com Playwright/Edge: usando um `DATA_DIR` de teste e o servidor ativo, execute `node tests/journey-browser.mjs` com `TEST_URL` (padrão http://localhost:8450) e `PLAYWRIGHT_PATH` configurados. Os testes usam contas e diretórios isolados, sem alterar as participações reais.

## Jornadas restritas

Em **Central do administrador → Criar nova jornada**, selecione os quizzes, ajuste a ordem e salve. Compartilhe o código ou projete o QR Code. Para celulares, selecione o endereço da mesma rede. O QR abre `/jornada?codigo=...` e o login preserva o destino. Qualquer participante com o código pode ingressar. Desativar a trilha suspende o acesso sem remover os vínculos.

Em **Criar novo quiz → Jornada**, escolha a trilha de destino. A opção padrão publica para todos. Escolher uma restrita adiciona o quiz ao fim dela sem publicá-lo na padrão. Vincular um quiz público existente a outra jornada preserva seu acesso público. Cada trilha tem ordem própria, com 100% exigidos por etapa. O melhor resultado e o XP são compartilhados por quiz.

O servidor inicializa `jornadas.json` e o campo `jornadasDesbloqueadas` em `participantes.json` ao iniciar. Inclua ambos nos backups. Os administradores listam e criam trilhas em `/api/jornadas` e editam com `PUT /api/jornadas/:id`. O participante consulta `GET /api/participante/jornadas` e envia `codigoAcesso` para `POST /api/participante/jornadas/desbloquear`.

Para validar com Edge e Playwright, execute `pnpm.cmd build` e `node --import tsx tests/restricted-journeys.mjs`. O teste usa uma base temporária isolada e aceita `PLAYWRIGHT_PATH`.
