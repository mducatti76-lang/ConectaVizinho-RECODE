package com.conectavizinho.backend.dto;

import java.time.LocalDate;
import java.time.LocalDateTime;

import com.conectavizinho.backend.model.Solicitacao;
import com.conectavizinho.backend.model.StatusSolicitacao;
import com.conectavizinho.backend.model.Usuario;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

public final class SolicitacaoDto {

	private SolicitacaoDto() {
	}

	public record Entrada(
			@NotNull(message = "Informe o recebedor.") @Positive(message = "Informe um recebedor válido.") Long recebedorId,
			@NotBlank(message = "Informe a descrição.")
			@Size(max = 500, message = "A descrição deve ter até 500 caracteres.") String descricao,
			LocalDate dataPrevista) {
	}

	public record Participante(Long id, String nome) {
		public static Participante de(Usuario usuario) {
			return new Participante(usuario.getId(), usuario.getNome());
		}
	}

	public record Saida(Long id, Participante solicitante, Participante recebedor, String descricao,
			LocalDate dataPrevista, StatusSolicitacao status, LocalDateTime criadoEm, LocalDateTime atualizadoEm) {

		public static Saida de(Solicitacao solicitacao) {
			return new Saida(solicitacao.getId(), Participante.de(solicitacao.getSolicitante()),
					Participante.de(solicitacao.getRecebedor()), solicitacao.getDescricao(), solicitacao.getDataPrevista(),
					solicitacao.getStatus(), solicitacao.getCriadoEm(), solicitacao.getAtualizadoEm());
		}
	}
}
