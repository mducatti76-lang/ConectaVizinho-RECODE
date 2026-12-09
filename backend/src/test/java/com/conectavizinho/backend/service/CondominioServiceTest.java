package com.conectavizinho.backend.service;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.BDDMockito.given;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;

import java.sql.SQLIntegrityConstraintViolationException;
import java.util.Optional;

import org.junit.jupiter.api.Test;
import org.springframework.dao.DataIntegrityViolationException;

import com.conectavizinho.backend.model.Condominio;
import com.conectavizinho.backend.repository.CondominioRepository;
import com.conectavizinho.backend.repository.UsuarioRepository;

class CondominioServiceTest {

	@Test
	void trataConflitoDoMySqlQuandoVinculoSurgeEntreConsultaEExclusao() {
		CondominioRepository condominios = mock(CondominioRepository.class);
		UsuarioRepository usuarios = mock(UsuarioRepository.class);
		given(condominios.findById(1L)).willReturn(Optional.of(mock(Condominio.class)));
		given(usuarios.existsByCondominio_Id(1L)).willReturn(false);
		doThrow(new DataIntegrityViolationException("Chave estrangeira",
				new SQLIntegrityConstraintViolationException("Registro referenciado", "23000", 1451)))
				.when(condominios).flush();

		CondominioService servico = new CondominioService(condominios, usuarios);

		assertThatThrownBy(() -> servico.excluir(1L)).isInstanceOf(CondominioService.ComUsuariosVinculados.class);
	}
}
