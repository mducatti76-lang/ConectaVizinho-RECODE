-- MySQL 8.0.16 ou superior. Execute após 01_schema_core.sql.
-- O backend Java preencherá criado_em e atualizado_em.
--
-- Regras para a próxima etapa do backend:
-- - Validar os perfis, o condomínio em comum e a disponibilidade do recebedor.
-- - PENDENTE, ACEITA e RECEBIDA são solicitações abertas.
-- - Bloquear mudanças de perfil ou condomínio de usuários com solicitações abertas.
-- - Usar transações e controle de concorrência nas transições de status.
-- - Manter uma ordem consistente de bloqueio nos serviços de usuários e
--   solicitações para reduzir a ocorrência de deadlocks.
-- - RECUSADA e CONCLUIDA são estados finais.
-- - Permitir que o solicitante edite ou exclua apenas suas solicitações PENDENTE.

CREATE TABLE conectavizinho.solicitacoes (
    id BIGINT NOT NULL AUTO_INCREMENT,
    solicitante_id BIGINT NOT NULL,
    recebedor_id BIGINT NOT NULL,
    descricao VARCHAR(500) NOT NULL,
    data_prevista DATE NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'PENDENTE',
    criado_em DATETIME(6) NOT NULL,
    atualizado_em DATETIME(6) NOT NULL,

    PRIMARY KEY (id),
    KEY idx_solicitacoes_solicitante (solicitante_id, id),
    KEY idx_solicitacoes_recebedor (recebedor_id, id),
    -- A ação padrão do InnoDB bloqueia exclusão e mudança dos IDs referenciados.
    CONSTRAINT fk_solicitacoes_solicitante
        FOREIGN KEY (solicitante_id) REFERENCES conectavizinho.usuarios (id),
    CONSTRAINT fk_solicitacoes_recebedor
        FOREIGN KEY (recebedor_id) REFERENCES conectavizinho.usuarios (id),
    CONSTRAINT chk_solicitacoes_participantes
        CHECK (solicitante_id <> recebedor_id),
    CONSTRAINT chk_solicitacoes_descricao
        CHECK (CHAR_LENGTH(TRIM(descricao)) > 0),
    CONSTRAINT chk_solicitacoes_status
        CHECK (CAST(status AS BINARY) IN
            ('PENDENTE', 'ACEITA', 'RECEBIDA', 'CONCLUIDA', 'RECUSADA'))
) ENGINE=InnoDB DEFAULT CHARACTER SET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
