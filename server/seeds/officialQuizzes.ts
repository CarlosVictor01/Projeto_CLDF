import type { Quiz } from '../model'

type Seed = Pick<Quiz, 'id' | 'title' | 'theme' | 'description' | 'modo' | 'questions'>
function question(id: string, text: string, options: string[], correct: number) {
  return { id, text, options, correct, explanation: '' }
}
export const officialQuizzes: Seed[] = [
  {
    id: 'quiz-conhecendo-o-parlamento', title: 'Conhecendo o Parlamento', theme: 'Conhecendo o Parlamento', modo: 'jornada',
    description: 'Descubra como funciona o Poder Legislativo do Distrito Federal, o papel da CLDF e a atuação dos deputados distritais.',
    questions: [
      question('q1', 'Qual é a principal função da Câmara Legislativa do Distrito Federal (CLDF)?', [
        'Elaborar leis distritais e fiscalizar os atos do Poder Executivo do DF',
        'Julgar processos criminais e aplicar penas judiciais',
        'Administrar diretamente os hospitais e escolas públicas do DF',
        'Emitir moeda e controlar a política econômica nacional',
      ], 0),
      question('q2', 'Como são chamados os parlamentares eleitos para representar a população na CLDF?', [
        'Vereadores Distritais', 'Deputados Distritais', 'Senadores do Distrito Federal', 'Secretários Legislativos',
      ], 1),
      question('q3', 'Por que o Distrito Federal possui características legislativas únicas no Brasil?', [
        'Porque não possui Constituição nem Lei Orgânica própria',
        'Porque acumula competências legislativas tanto de Estado quanto de Município',
        'Porque suas leis são votadas apenas pelo Congresso Nacional',
        'Porque os parlamentares são indicados pelo Governador',
      ], 1),
      question('q4', 'Qual é a lei fundamental que organiza os poderes e os direitos dos cidadãos no Distrito Federal?', [
        'Regimento Interno Federal', 'Código Civil Distrital', 'Lei Orgânica do Distrito Federal (LODF)', 'Estatuto das Regiões Administrativas',
      ], 2),
      question('q5', 'Onde ocorrem os debates e as votações finais dos projetos de lei na CLDF?', [
        'Na Biblioteca da Escola do Legislativo', 'No Plenário da Câmara Legislativa', 'Na Praça dos Três Poderes', 'No Gabinete da Presidência da República',
      ], 1),
    ],
  },
  {
    id: 'quiz-nosso-parlamento', title: 'Nosso Parlamento', theme: 'Nosso Parlamento', modo: 'jornada',
    description: 'Teste seus conhecimentos sobre o processo legislativo, a apresentação de propostas e a vivência parlamentar estudantil.',
    questions: [
      question('q1', 'Qual é o principal objetivo do programa Nosso Parlamento promovido pela Elegis/CLDF?', [
        'Substituir os deputados eleitos durante o recesso parlamentar',
        'Proporcionar aos estudantes a vivência prática do processo eleitoral e legislativo',
        'Realizar provas eliminatórias para concursos públicos',
        'Fiscalizar o cumprimento da carga horária das escolas particulares',
      ], 1),
      question('q2', 'Antes de um Projeto de Lei ir à votação final no Plenário, por onde ele precisa passar para análise técnica e temática?', [
        'Pelas Comissões Permanentes (como Constituição e Justiça, Economia, Educação)',
        'Pela aprovação direta dos prefeitos das Regiões Administrativas',
        'Pelo Tribunal de Contas da União', 'Pela Polícia Legislativa',
      ], 0),
      question('q3', "O que significa 'diplomação' no contexto do processo eleitoral e do programa Nosso Parlamento?", [
        'A entrega do certificado de conclusão do Ensino Médio',
        'O ato oficial que confirma que o candidato foi eleito e está apto a tomar posse',
        'A aprovação automática de todos os projetos apresentados pelo estudante',
        'O encerramento do mandato parlamentar após quatro anos',
      ], 1),
      question('q4', 'Quando um Projeto de Lei é aprovado pela CLDF, para quem ele é enviado em seguida para sanção ou veto?', [
        'Para o Presidente do Supremo Tribunal Federal', 'Para o Governador do Distrito Federal', 'Para o Administrador Regional de Brasília', 'Para o Ministro da Educação',
      ], 1),
      question('q5', 'O que acontece se o Governador vetar um Projeto de Lei aprovado pela Câmara Legislativa?', [
        'O projeto é arquivado definitivamente sem possibilidade de revisão',
        'O projeto retorna à CLDF, e os deputados podem manter ou derrubar o veto',
        'O projeto passa a valer automaticamente após 48 horas',
        'A população precisa votar novamente em plebiscito',
      ], 1),
    ],
  },
  {
    id: 'quiz-cidadania-em-movimento', title: 'Cidadania em Movimento', theme: 'Cidadania em Movimento', modo: 'jornada',
    description: 'Explore como a CLDF vai até as escolas e comunidades para ouvir demandas e fortalecer a participação social no DF.',
    questions: [
      question('q1', "Qual é a proposta central do programa Cidadania em Movimento (como na ação 'Câmara Legislativa vai à Escola')?", [
        'Levar a educação cidadã às escolas e ouvir diretamente as demandas dos estudantes',
        'Transferir a sede da CLDF para outra cidade a cada mês',
        'Organizar campeonatos esportivos entre as escolas do DF',
        'Realizar a matrícula escolar dos alunos da rede pública',
      ], 0),
      question('q2', 'De que forma um cidadão comum pode participar diretamente das decisões da CLDF além do voto?', [
        'Apenas se filiando a um partido político',
        'Participando de Audiências Públicas, enviando sugestões legislativas e usando a Ouvidoria',
        'Apenas sendo servidor concursado do Poder Legislativo',
        'Não existe forma de participação fora do período eleitoral',
      ], 1),
      question('q3', 'O que é uma Audiência Pública realizada pela Câmara Legislativa?', [
        'Uma reunião fechada apenas entre deputados e secretários de governo',
        'Um encontro aberto à comunidade para debater temas de interesse coletivo antes de decisões',
        'Um julgamento de contas de empresas privadas',
        'Uma cerimônia exclusiva para entrega de títulos honorários',
      ], 1),
      question('q4', 'Como os estudantes transformam problemas da sua escola ou Região Administrativa em ações durante o projeto?', [
        'Elaborando propostas legislativas e indicações para apresentar aos deputados distritais',
        'Aplicando multas diretamente aos órgãos públicos',
        'Alterando o orçamento do DF por conta própria', 'Substituindo o diretor da escola',
      ], 0),
      question('q5', 'Por que a participação juvenil é essencial para a democracia no Distrito Federal?', [
        'Porque jovens entre 16 e 18 anos são obrigados a se candidatar',
        'Porque aproxima as políticas públicas das necessidades reais da juventude e fortalece o controle social',
        'Porque apenas os jovens pagam impostos distritais',
        'Porque substitui a necessidade de fiscalização dos órgãos públicos',
      ], 1),
    ],
  },
  {
    id: 'quiz-projeto-polis', title: 'Projeto Polis', theme: 'Projeto Polis', modo: 'jornada',
    description: 'Reflita sobre política, vida em sociedade, espaço público e o exercício consciente da cidadania na cidade.',
    questions: [
      question('q1', "Qual é a origem e o significado da palavra grega 'Pólis', que dá nome ao projeto?", [
        "Significa 'poder militar' e se refere às forças de segurança",
        "Significa 'cidade' ou comunidade organizada onde os cidadãos debatem o bem comum",
        "Significa 'imposto' cobrado pelos governantes antigos",
        "Significa 'território isolado' sem regras coletivas",
      ], 1),
      question('q2', "No sentido original e cidadão, o que significa 'fazer política' no dia a dia?", [
        'Apenas disputar cargos em eleições a cada quatro anos',
        'Dialogar, propor soluções e tomar decisões coletivas sobre a vida em comunidade',
        'Defender interesses individuais acima das leis', 'Evitar qualquer discussão sobre problemas sociais',
      ], 1),
      question('q3', "O que caracteriza a chamada 'cidadania ativa' trabalhada nas oficinas de formação política?", [
        'Apenas possuir título de eleitor regularizado',
        'Conhecer seus direitos e deveres, acompanhar o poder público e agir pela melhoria da coletividade',
        'Aguardar que o Estado resolva tudo sem participação social',
        'Acompanhar notícias apenas em períodos de eleição',
      ], 1),
      question('q4', "Qual é a diferença entre 'Estado' e 'Governo' na organização democrática?", [
        'Não há diferença; ambos mudam completamente a cada eleição',
        'O Estado é a estrutura permanente da nação e suas instituições; o Governo é transitório e eleito por um período',
        'O Governo é permanente e o Estado dura apenas quatro anos',
        'O Estado existe apenas no nível federal e o Governo apenas nos municípios',
      ], 1),
      question('q5', 'Por que o respeito à pluralidade de ideias é fundamental em uma democracia?', [
        'Porque garante que apenas um grupo imponha sua opinião',
        'Porque permite o debate pacífico entre diferentes visões da sociedade na construção de consensos',
        'Porque elimina a necessidade de leis e regras',
        'Porque impede a fiscalização dos representantes eleitos',
      ], 1),
    ],
  },
  {
    id: 'quiz-projeto-interacao', title: 'Projeto Interação', theme: 'Interação', modo: 'jornada',
    description: 'Conheça a iniciativa de protagonismo estudantil, inclusão, pesquisa e integração entre a escola e o Parlamento.',
    questions: [
      question('q1', 'Qual é o foco principal do Projeto Interação desenvolvido pela Escola do Legislativo da CLDF?', [
        'Integrar estudantes da rede pública ao Legislativo por meio de pesquisa, protagonismo e inclusão',
        'Selecionar atletas para competições nacionais', 'Ensinar exclusivamente programação de computadores',
        'Substituir as aulas regulares das escolas públicas',
      ], 0),
      question('q2', 'Como os estudantes participam da construção das atividades no Projeto Interação?', [
        'Apenas assistindo a palestras sem direito a perguntas',
        'Escolhendo temas relevantes, pesquisando problemas reais e desenvolvendo trabalhos propositivos',
        'Copiando leis antigas sem debate', 'Votando apenas na escolha do uniforme do evento',
      ], 1),
      question('q3', 'De que maneira o Projeto Interação promove a inclusão educacional no Distrito Federal?', [
        'Restringindo a participação apenas a estudantes universitários',
        'Acolhendo diferentes perfis de estudantes, incluindo salas de recursos e altas habilidades/superdotação',
        'Realizando atividades apenas em formato impresso', 'Limitando o acesso apenas às escolas do Plano Piloto',
      ], 1),
      question('q4', 'O que acontece na etapa de culminância (encerramento) do Projeto Interação na CLDF?', [
        'Os estudantes apresentam seus trabalhos e propostas cidadãs no espaço do Parlamento',
        'Os trabalhos são descartados sem avaliação',
        'Os alunos realizam uma prova escrita de múltipla escolha', 'Apenas os professores têm direito à palavra',
      ], 0),
      question('q5', 'Qual é o principal ganho para o jovem ao participar de iniciativas educativas da Escola do Legislativo?', [
        'Compreender seu papel como sujeito de direitos e agente de transformação na sua comunidade',
        'Garantir isenção permanente de impostos', 'Obter cargo automático na Câmara Legislativa',
        'Dispensar a obrigatoriedade do voto',
      ], 0),
    ],
  },
]
