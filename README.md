# CLDF — Quizzes gamificados

## Carga dos quizzes oficiais

Após o seed inicial, execute `pnpm.cmd seed:oficiais` para carregar os cinco quizzes oficiais no PostgreSQL. O comando preserva os IDs e as versões aplicadas, sem reativar quizzes excluídos.

Plataforma React + TypeScript + Tailwind CSS, com API Node.js/Express e PostgreSQL via Prisma 6. Quizzes são modelos reutilizáveis; cada turma possui um link, perguntas congeladas na versão aplicada e ranking próprio.

## Executar no VS Code

Requisitos: Node.js 22.12+, pnpm e PostgreSQL. Execute os comandos na raiz do projeto. Em uma nova instalação, copie `.env.example` para `.env` e defina DATABASE_URL, JWT_SECRET e CLDF_ADMIN_PASSWORD. Gere o segredo com `node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"`. Nunca use segredos de desenvolvimento em produção.

```powershell
pnpm.cmd install --frozen-lockfile
npx.cmd prisma migrate deploy
npx.cmd prisma db seed
pnpm.cmd dev
```

Depois da primeira configuração, mantenha o PostgreSQL ativo e execute apenas `pnpm.cmd dev`. Abra http://localhost:8443 ou http://localhost:8443/admin/login. O Vite encaminha as chamadas para a API na porta 3001.

Nesta instalação Windows, `LOCAL_POSTGRES_BIN` aponta para a pasta bin do PostgreSQL 19. Com essa variável, o comando de desenvolvimento tenta iniciar o banco local em 127.0.0.1 na porta 55439 quando necessário. A pasta `data/postgres-local` contém o banco atual. Preserve essa pasta e use pg_dump para backups. Para usar o PostgreSQL gerenciado, defina DATABASE_URL para o novo banco e remova LOCAL_POSTGRES_BIN. O arquivo de configuração e os dados ficam fora do Git.

O login usa JWT HS256 com validade de 8 horas por cookie HttpOnly SameSite=Lax. A API também aceita Authorization Bearer. As instâncias devem compartilhar o mesmo JWT_SECRET de pelo menos 32 caracteres. Logout limpa o cookie e tokens já copiados continuam válidos até expirar. Use HTTPS e COOKIE_SECURE=true em produção. Senhas usam scrypt e salt individual.

## Cadastro administrativo

Em **Portal administrativo → Criar conta**, informe usuário, senha e confirmação. O administrador principal deve autorizar o cadastro digitando a senha da conta `admin` no próprio dispositivo. O seed cria ou atualiza a senha de `admin` com `CLDF_ADMIN_PASSWORD`, preservando os demais administradores. Use uma senha forte. A mudança entra em vigor ao executar o seed.

## Vercel e PostgreSQL remoto

Na Vercel, configure o projeto como Vite na raiz do repositório. Defina `DATABASE_URL` e um `JWT_SECRET` exclusivo de produção nas variáveis do servidor. Evite o prefixo `VITE_` para segredos. Use um banco separado para previews. Reserve `CLDF_ADMIN_PASSWORD` para o ambiente onde executar o seed.

O comando de instalação gera o Prisma Client via `postinstall`. O build executa `pnpm build`. A função `api/index.ts` atende a API e a Vercel serve `dist` com fallback para a SPA. O processo local do PostgreSQL fica desativado na Vercel e em produção.

Para sincronizar uma base nova, execute os comandos abaixo na máquina com os JSON originais, depois de conferir o destino de `DATABASE_URL`. O deploy não executa o seed. Antes de novas versões com alterações de schema, aplique apenas as migrations pendentes.

```powershell
pnpm.cmd prisma migrate deploy
pnpm.cmd prisma db seed
```

Após publicar, verifique `/api/health`, recarregue `/admin/login` e teste o login administrativo. Com `DATABASE_URL` remota, o comando de desenvolvimento também usa o banco remoto. Para testes automatizados, configure `TEST_DATABASE_URL` para outro banco.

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
- Editar quiz cria nova versão. Turmas existentes preservam o conteúdo aplicado. Excluir um quiz ou uma jornada preserva os dados de relatório e desativa o acesso.

Níveis: Explorador da Cidadania (0–79 XP), Aprendiz Cívico (80–239), Cidadão Participativo (240–479), Embaixador da Cidadania (480+). Conquistas: primeira conclusão, todas corretas, três temas distintos. O avatar e a barra evoluem com o XP real.

## Dados e migração

O schema está em prisma/schema.prisma. A migração inicial cria oito tabelas. O seed lê os JSONs em DATA_DIR (padrão ./data) somente para importação. Pare o servidor legado antes da importação final. Guarde uma cópia dos arquivos. Reexecutar o seed adiciona IDs ausentes e não substitui edições no banco. Não reimporte uma cópia antiga após exclusões físicas de turmas. Sem dados de origem são criados o administrador e a jornada padrão.

Os registros preservam as datas desconhecidas como nulas, os hashes, as perguntas aplicadas, a sequência e os códigos legados. Novas turmas usam seis caracteres. A API utiliza transações PostgreSQL e serializa alterações compostas com um bloqueio transacional. Planeje os backups com as ferramentas do PostgreSQL.

## Estrutura

```text
server/
  app.ts           rotas REST, autorização e regras de negócio
  auth.ts          login, cookies e hashes
  model.ts         tipos do domínio
  storage.ts       leituras e transações Prisma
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
$env:COOKIE_SECURE='true'     # somente com HTTPS
```

Inclua dist, server, os módulos compartilhados de src, o cliente Prisma gerado e o executor tsx na implantação. Execute prisma migrate deploy no banco de destino antes da publicação. O GitHub Pages não executa esta API.

## Verificação

```sh
pnpm typecheck
pnpm build
pnpm test
```

Execute `npm test`. Os testes criam schemas PostgreSQL isolados com prefixo test_ e os removem ao final. Por padrão usam um banco local. Para um banco de teste separado defina TEST_DATABASE_URL. Para a suíte visual use Edge, PLAYWRIGHT_PATH e `npm run test:ui` após o build.

## Modos Evento e Jornada

O editor permite classificar o quiz como Evento ou Jornada. Registros antigos sem `modo` assumem Jornada na leitura; valores são normalizados com `toLowerCase().trim()`. Somente quizzes de Jornada aparecem na página geral do participante. Qualquer quiz ativo pode ser vinculado a uma turma pelo botão **Nova Turma / Vincular Quiz**.

A aba Evento agrupa quizzes e turmas em acordeões. A aba Jornada apresenta participações gerais e ranking exclusivo de respostas com `turmaId: null`. A vinculação de turmas ocorre exclusivamente na aba Evento. Exportações ficam centralizadas em Ações rápidas; ambos os formatos aplicam os mesmos filtros no servidor.

`POST /api/jornada/:quizId/inscricao` inicia/retoma uma participação livre com snapshot do conteúdo. `GET /api/jornada/:quizId/ranking` é exclusivo do administrador. A Jornada segue a ordem de criação dos quizzes. A primeira etapa sem 100% é a etapa atual; as seguintes ficam bloqueadas também na API. Resultados inferiores a 100% permitem nova tentativa. Ao atingir 100%, o link abre o resultado para revisão, sem criar outra participação. Acertos obtidos em Evento também contam para o melhor resultado da Jornada; o ranking de cada turma continua independente.

## Administração e validação

`GET /api/relatorios?modo=todos|evento|jornada&quizId=...&turmaId=...&formato=csv|pdf|json` usa uma única seleção de registros para prévia e exportações. IDs vazios significam Todos. Turma incompatível com quiz ou modo Jornada retorna erro 400. Médias consideram somente conclusões.

O editor exige título, enunciado, pelo menos duas alternativas preenchidas e uma correta dentre elas. Slots vazios de alternativas, descrição e explicação são opcionais. A alternativa de índice zero é válida. O formulário informa a questão que precisa de correção.

Turmas podem ser renomeadas/excluídas na aba Evento; excluir exige confirmação e remove as respostas daquela turma. A remoção de uma turma e de suas respostas ocorre em uma única transação.

Na limpeza de dezembro de 2026, o quiz Teste e seus vínculos foram removidos dos dados ativos, assim como as turmas automáticas Jornada e a turma demonstrativa. Respostas legítimas das antigas turmas Jornada foram preservadas com turmaId nulo e snapshot. Novas instalações não criam essas turmas fictícias.

## Trilha de progresso do participante

O Início reúne nível, XP, etapas concluídas com 100%, atalho para a etapa atual e acesso por código de turma. A Jornada apresenta o mapa com etapas concluídas, atual e bloqueadas; Progresso mantém o histórico de tentativas.

Na tabela Tentativa, pontuacao registra o resultado integral e xpGanho o incremento do perfil. Participante.xpTotal consolida os créditos.

Para testar: execute `pnpm.cmd dev`, entre como participante e abra Jornada. Responda parcialmente à primeira etapa; ela deve continuar marcada como atual. Tente novamente com 100% e confira o avanço e apenas o XP adicional. O teste automatizado `pnpm.cmd test` cobre essa sequência e a persistência após reinicializar o armazenamento.

Para validar a jornada isoladamente execute `node --import tsx tests/journey-browser.mjs`.

## Jornadas restritas

Em **Central do administrador → Criar nova jornada**, selecione os quizzes, ajuste a ordem e salve. Compartilhe o código ou projete o QR Code. Para celulares, selecione o endereço da mesma rede. O QR abre `/jornada?codigo=...` e o login preserva o destino. Qualquer participante com o código pode ingressar. Desativar a trilha suspende o acesso sem remover os vínculos.

Em **Criar novo quiz → Jornada**, escolha a trilha de destino. A opção inicial é Nenhuma. Selecione Jornada (padrão) para publicar para todos. Escolher uma restrita adiciona o quiz ao fim dela sem publicá-lo na padrão. Vincular um quiz público existente a outra jornada preserva seu acesso público. Cada trilha tem ordem própria, com 100% exigidos por etapa. O avanço é independente por jornada e o teto de XP é compartilhado por quiz.

JornadaQuiz define a ordem das etapas e ParticipanteJornada registra os desbloqueios. Os administradores listam e criam trilhas em `/api/jornadas` e editam com `PUT /api/jornadas/:id`. O participante consulta `GET /api/participante/jornadas` e envia `codigoAcesso` para `POST /api/participante/jornadas/desbloquear`.

Para validar com Edge e Playwright, execute `pnpm.cmd build` e `node --import tsx tests/restricted-journeys.mjs`. O teste usa uma base temporária isolada e aceita `PLAYWRIGHT_PATH`.
