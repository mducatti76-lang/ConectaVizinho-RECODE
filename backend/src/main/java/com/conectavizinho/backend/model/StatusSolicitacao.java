package com.conectavizinho.backend.model;

import java.util.Set;

public enum StatusSolicitacao {
	PENDENTE,
	ACEITA,
	RECEBIDA,
	CONCLUIDA,
	RECUSADA;

	public static final Set<StatusSolicitacao> ABERTAS = Set.of(PENDENTE, ACEITA, RECEBIDA);
}
