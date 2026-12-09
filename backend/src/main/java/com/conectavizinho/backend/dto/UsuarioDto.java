package com.conectavizinho.backend.dto;

import java.time.LocalDate;
import java.time.LocalDateTime;

import com.conectavizinho.backend.model.PerfilUsuario;
import com.conectavizinho.backend.model.Usuario;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Past;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

public final class UsuarioDto {

	private UsuarioDto() {
	}

	public record Criacao(
			@NotNull(message = "Informe o condomínio.") @Positive(message = "Informe um condomínio válido.") Long condominioId,
			@NotBlank(message = "Informe o nome.") @Size(max = 150, message = "O nome deve ter até 150 caracteres.") String nome,
			@NotBlank(message = "Informe o e-mail.") @Email(message = "Informe um e-mail válido.") @Size(max = 254, message = "O e-mail deve ter até 254 caracteres.") String email,
			@Size(max = 20, message = "O celular deve ter até 20 caracteres.") String celular,
			@NotBlank(message = "Informe a senha inicial.") String senha,
			@NotNull(message = "Informe a data de nascimento.") @Past(message = "Informe uma data de nascimento passada.") LocalDate dataNascimento,
			@NotNull(message = "Informe o perfil.") PerfilUsuario perfil,
			@Size(max = 20, message = "O apartamento deve ter até 20 caracteres.") String apartamento,
			@Size(max = 20, message = "O bloco deve ter até 20 caracteres.") String bloco,
			@NotNull(message = "Informe a disponibilidade.") Boolean disponivel,
			@Size(max = 255, message = "A sugestão de horários deve ter até 255 caracteres.") String sugestaoHorarios,
			@NotNull(message = "Informe se o usuário está ativo.") Boolean ativo) {
	}

	public record Atualizacao(
			@NotNull(message = "Informe o condomínio.") @Positive(message = "Informe um condomínio válido.") Long condominioId,
			@NotBlank(message = "Informe o nome.") @Size(max = 150, message = "O nome deve ter até 150 caracteres.") String nome,
			@NotBlank(message = "Informe o e-mail.") @Email(message = "Informe um e-mail válido.") @Size(max = 254, message = "O e-mail deve ter até 254 caracteres.") String email,
			@Size(max = 20, message = "O celular deve ter até 20 caracteres.") String celular,
			String senha,
			@NotNull(message = "Informe a data de nascimento.") @Past(message = "Informe uma data de nascimento passada.") LocalDate dataNascimento,
			@NotNull(message = "Informe o perfil.") PerfilUsuario perfil,
			@Size(max = 20, message = "O apartamento deve ter até 20 caracteres.") String apartamento,
			@Size(max = 20, message = "O bloco deve ter até 20 caracteres.") String bloco,
			@NotNull(message = "Informe a disponibilidade.") Boolean disponivel,
			@Size(max = 255, message = "A sugestão de horários deve ter até 255 caracteres.") String sugestaoHorarios,
			@NotNull(message = "Informe se o usuário está ativo.") Boolean ativo) {
	}

	public record Saida(Long id, Long condominioId, String nome, String email, String celular,
			LocalDate dataNascimento, PerfilUsuario perfil, String apartamento, String bloco, boolean disponivel,
			String sugestaoHorarios, boolean ativo, LocalDateTime criadoEm) {

		public static Saida de(Usuario usuario) {
			return new Saida(usuario.getId(), usuario.getCondominio().getId(), usuario.getNome(), usuario.getEmail(),
					usuario.getCelular(), usuario.getDataNascimento(), usuario.getPerfil(), usuario.getApartamento(),
					usuario.getBloco(), usuario.isDisponivel(), usuario.getSugestaoHorarios(), usuario.isAtivo(),
					usuario.getCriadoEm());
		}
	}
}
