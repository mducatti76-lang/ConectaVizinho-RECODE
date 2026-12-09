package com.conectavizinho.backend.dto;

import com.conectavizinho.backend.model.Condominio;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public final class CondominioDto {

	private CondominioDto() {
	}

	public record Entrada(
			@NotBlank(message = "Informe o nome.")
			@Size(max = 150, message = "O nome deve ter até 150 caracteres.") String nome,
			@NotBlank(message = "Informe o CEP.")
			@Pattern(regexp = "[0-9]{8}", message = "Informe o CEP com oito dígitos, sem hífen.") String cep,
			@NotBlank(message = "Informe o logradouro.")
			@Size(max = 150, message = "O logradouro deve ter até 150 caracteres.") String logradouro,
			@NotBlank(message = "Informe o número.")
			@Size(max = 20, message = "O número deve ter até 20 caracteres.") String numero,
			@NotBlank(message = "Informe o bairro.")
			@Size(max = 100, message = "O bairro deve ter até 100 caracteres.") String bairro,
			@NotBlank(message = "Informe a cidade.")
			@Size(max = 100, message = "A cidade deve ter até 100 caracteres.") String cidade,
			@NotBlank(message = "Informe a UF.")
			@Pattern(regexp = "[A-Za-z]{2}", message = "Informe a UF com duas letras.") String uf) {
	}

	public record Saida(Long id, String nome, String cep, String logradouro, String numero, String bairro, String cidade,
			String uf) {

		public static Saida de(Condominio condominio) {
			return new Saida(condominio.getId(), condominio.getNome(), condominio.getCep(), condominio.getLogradouro(),
					condominio.getNumero(), condominio.getBairro(), condominio.getCidade(), condominio.getUf());
		}
	}
}
