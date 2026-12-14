-- CreateEnum
CREATE TYPE "Modo" AS ENUM ('evento', 'jornada');

-- CreateEnum
CREATE TYPE "TipoJornada" AS ENUM ('padrao', 'restrita');

-- CreateEnum
CREATE TYPE "SituacaoTurma" AS ENUM ('ativa', 'encerrada');

-- CreateEnum
CREATE TYPE "Fase" AS ENUM ('enrolled', 'started', 'completed');

-- CreateTable
CREATE TABLE "Admin" (
    "id" TEXT NOT NULL,
    "login" TEXT NOT NULL,
    "senhaHash" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Admin_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Participante" (
    "id" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "senhaHash" TEXT NOT NULL,
    "xpTotal" INTEGER NOT NULL DEFAULT 0,
    "criadoEm" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP,
    "demo" BOOLEAN NOT NULL DEFAULT false,
    "sequencia" SERIAL NOT NULL,

    CONSTRAINT "Participante_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Quiz" (
    "id" TEXT NOT NULL,
    "titulo" TEXT NOT NULL,
    "tema" TEXT NOT NULL,
    "descricao" TEXT NOT NULL,
    "modo" "Modo" NOT NULL,
    "questoes" JSONB NOT NULL,
    "restrito" BOOLEAN NOT NULL DEFAULT false,
    "versao" INTEGER NOT NULL DEFAULT 1,
    "sequencia" SERIAL NOT NULL,
    "excluido" BOOLEAN NOT NULL DEFAULT false,
    "excluidoEm" TIMESTAMP(3),
    "criadoEm" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" TIMESTAMP(3),

    CONSTRAINT "Quiz_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Jornada" (
    "id" TEXT NOT NULL,
    "titulo" TEXT NOT NULL,
    "descricao" TEXT NOT NULL,
    "tipo" "TipoJornada" NOT NULL,
    "codigoAcesso" TEXT,
    "ativa" BOOLEAN NOT NULL DEFAULT true,
    "excluido" BOOLEAN NOT NULL DEFAULT false,
    "excluidoEm" TIMESTAMP(3),
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "sequencia" SERIAL NOT NULL,

    CONSTRAINT "Jornada_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "JornadaQuiz" (
    "id" TEXT NOT NULL,
    "jornadaId" TEXT NOT NULL,
    "quizId" TEXT NOT NULL,
    "ordem" INTEGER NOT NULL,

    CONSTRAINT "JornadaQuiz_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ParticipanteJornada" (
    "id" TEXT NOT NULL,
    "participanteId" TEXT NOT NULL,
    "jornadaId" TEXT NOT NULL,
    "desbloqueadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ParticipanteJornada_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Turma" (
    "id" TEXT NOT NULL,
    "quizId" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "codigo" TEXT NOT NULL,
    "status" "SituacaoTurma" NOT NULL,
    "criadoEm" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP,
    "encerradaEm" TIMESTAMP(3),
    "data" TIMESTAMP(3),
    "snapshot" JSONB NOT NULL,
    "demo" BOOLEAN NOT NULL DEFAULT false,
    "sequencia" SERIAL NOT NULL,

    CONSTRAINT "Turma_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Tentativa" (
    "id" TEXT NOT NULL,
    "participanteId" TEXT NOT NULL,
    "quizId" TEXT NOT NULL,
    "modo" "Modo" NOT NULL,
    "jornadaId" TEXT,
    "turmaId" TEXT,
    "turmaNome" TEXT,
    "nome" TEXT NOT NULL,
    "status" "Fase" NOT NULL,
    "inscritoEm" TIMESTAMP(3),
    "inicio" TIMESTAMP(3),
    "dataConclusao" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP,
    "acertos" INTEGER NOT NULL,
    "totalQuestoes" INTEGER NOT NULL,
    "xpGanho" INTEGER NOT NULL,
    "pontuacao" INTEGER NOT NULL,
    "tempoMs" INTEGER,
    "tempoSegundos" INTEGER,
    "primeiraTentativa" BOOLEAN NOT NULL DEFAULT true,
    "respostasDetalhadas" JSONB NOT NULL,
    "respostas" JSONB NOT NULL,
    "snapshot" JSONB,
    "melhorAcerto" INTEGER,
    "melhorPercentual" INTEGER,
    "parcial" BOOLEAN NOT NULL DEFAULT false,
    "demo" BOOLEAN NOT NULL DEFAULT false,
    "sequencia" SERIAL NOT NULL,

    CONSTRAINT "Tentativa_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Admin_login_key" ON "Admin"("login");

-- CreateIndex
CREATE UNIQUE INDEX "Participante_email_key" ON "Participante"("email");

-- CreateIndex
CREATE UNIQUE INDEX "Participante_sequencia_key" ON "Participante"("sequencia");

-- CreateIndex
CREATE UNIQUE INDEX "Quiz_sequencia_key" ON "Quiz"("sequencia");

-- CreateIndex
CREATE UNIQUE INDEX "Jornada_codigoAcesso_key" ON "Jornada"("codigoAcesso");

-- CreateIndex
CREATE UNIQUE INDEX "Jornada_sequencia_key" ON "Jornada"("sequencia");

-- CreateIndex
CREATE INDEX "JornadaQuiz_quizId_idx" ON "JornadaQuiz"("quizId");

-- CreateIndex
CREATE UNIQUE INDEX "JornadaQuiz_jornadaId_quizId_key" ON "JornadaQuiz"("jornadaId", "quizId");

-- CreateIndex
CREATE UNIQUE INDEX "JornadaQuiz_jornadaId_ordem_key" ON "JornadaQuiz"("jornadaId", "ordem");

-- CreateIndex
CREATE UNIQUE INDEX "ParticipanteJornada_participanteId_jornadaId_key" ON "ParticipanteJornada"("participanteId", "jornadaId");

-- CreateIndex
CREATE UNIQUE INDEX "Turma_codigo_key" ON "Turma"("codigo");

-- CreateIndex
CREATE UNIQUE INDEX "Turma_sequencia_key" ON "Turma"("sequencia");

-- CreateIndex
CREATE INDEX "Turma_quizId_idx" ON "Turma"("quizId");

-- CreateIndex
CREATE UNIQUE INDEX "Tentativa_sequencia_key" ON "Tentativa"("sequencia");

-- CreateIndex
CREATE INDEX "Tentativa_participanteId_quizId_idx" ON "Tentativa"("participanteId", "quizId");

-- CreateIndex
CREATE INDEX "Tentativa_turmaId_status_idx" ON "Tentativa"("turmaId", "status");

-- CreateIndex
CREATE INDEX "Tentativa_jornadaId_quizId_idx" ON "Tentativa"("jornadaId", "quizId");

-- CreateIndex
CREATE INDEX "Tentativa_quizId_primeiraTentativa_idx" ON "Tentativa"("quizId", "primeiraTentativa");

-- CreateIndex
CREATE UNIQUE INDEX "Tentativa_participanteId_turmaId_key" ON "Tentativa"("participanteId", "turmaId");

-- AddForeignKey
ALTER TABLE "JornadaQuiz" ADD CONSTRAINT "JornadaQuiz_jornadaId_fkey" FOREIGN KEY ("jornadaId") REFERENCES "Jornada"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JornadaQuiz" ADD CONSTRAINT "JornadaQuiz_quizId_fkey" FOREIGN KEY ("quizId") REFERENCES "Quiz"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ParticipanteJornada" ADD CONSTRAINT "ParticipanteJornada_participanteId_fkey" FOREIGN KEY ("participanteId") REFERENCES "Participante"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ParticipanteJornada" ADD CONSTRAINT "ParticipanteJornada_jornadaId_fkey" FOREIGN KEY ("jornadaId") REFERENCES "Jornada"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Turma" ADD CONSTRAINT "Turma_quizId_fkey" FOREIGN KEY ("quizId") REFERENCES "Quiz"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Tentativa" ADD CONSTRAINT "Tentativa_participanteId_fkey" FOREIGN KEY ("participanteId") REFERENCES "Participante"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Tentativa" ADD CONSTRAINT "Tentativa_quizId_fkey" FOREIGN KEY ("quizId") REFERENCES "Quiz"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Tentativa" ADD CONSTRAINT "Tentativa_jornadaId_fkey" FOREIGN KEY ("jornadaId") REFERENCES "Jornada"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Tentativa" ADD CONSTRAINT "Tentativa_turmaId_fkey" FOREIGN KEY ("turmaId") REFERENCES "Turma"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
