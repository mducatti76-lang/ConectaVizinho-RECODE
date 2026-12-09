-- MySQL 8.0.16 ou superior. O banco conectavizinho deve existir.
-- Migração inicial: tabelas preexistentes provocam erro e devem ser revisadas.

CREATE TABLE conectavizinho.condominios (
    id BIGINT NOT NULL AUTO_INCREMENT,
    nome VARCHAR(150) NOT NULL,
    cep CHAR(8) NOT NULL,
    logradouro VARCHAR(150) NOT NULL,
    numero VARCHAR(20) NOT NULL,
    bairro VARCHAR(100) NOT NULL,
    cidade VARCHAR(100) NOT NULL,
    uf CHAR(2) NOT NULL,

    PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARACTER SET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE conectavizinho.usuarios (
    id BIGINT NOT NULL AUTO_INCREMENT,
    condominio_id BIGINT NULL,
    nome VARCHAR(150) NOT NULL,
    email VARCHAR(254) NOT NULL,
    celular VARCHAR(20) NULL,
    senha_hash VARCHAR(255) NOT NULL,
    data_nascimento DATE NULL,
    perfil VARCHAR(20) NOT NULL,
    apartamento VARCHAR(20) NULL,
    bloco VARCHAR(20) NULL,
    disponivel BOOLEAN NOT NULL DEFAULT FALSE,
    sugestao_horarios VARCHAR(255) NULL,
    ativo BOOLEAN NOT NULL DEFAULT TRUE,
    criado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,

    PRIMARY KEY (id),
    UNIQUE KEY uq_usuarios_email (email),
    KEY idx_usuarios_condominio_perfil (condominio_id, perfil),
    CONSTRAINT chk_usuarios_perfil
        CHECK (CAST(perfil AS BINARY) IN ('SOLICITANTE', 'RECEBEDOR', 'ADMINISTRADOR')),
    CONSTRAINT chk_usuarios_condominio
        CHECK (
            (perfil IN ('SOLICITANTE', 'RECEBEDOR') AND condominio_id IS NOT NULL)
            OR (perfil = 'ADMINISTRADOR' AND condominio_id IS NULL)
        ),
    CONSTRAINT chk_usuarios_nascimento_morador
        CHECK (perfil = 'ADMINISTRADOR' OR data_nascimento IS NOT NULL),
    CONSTRAINT chk_usuarios_disponivel CHECK (disponivel IN (0, 1)),
    CONSTRAINT chk_usuarios_ativo CHECK (ativo IN (0, 1)),
    -- Ação padrão do InnoDB: bloquear exclusão e alteração do ID referenciado.
    CONSTRAINT fk_usuarios_condominio
        FOREIGN KEY (condominio_id) REFERENCES conectavizinho.condominios (id)
) ENGINE=InnoDB DEFAULT CHARACTER SET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
