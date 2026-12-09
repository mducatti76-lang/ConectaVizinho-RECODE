package com.conectavizinho.backend.provisionamento;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.BDDMockito.given;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verifyNoInteractions;

import java.io.Console;

import org.junit.jupiter.api.Test;

class ComandoProvisionarAdministradorTest {

	private static final String OPCAO = "--provisionar-admin";

	@Test
	void reconheceSomenteAOpcaoExplicita() {
		assertThat(ComandoProvisionarAdministrador.solicitado(new String[0])).isFalse();
		assertThat(ComandoProvisionarAdministrador.solicitado(new String[] { OPCAO + "=true" })).isFalse();
		assertThat(ComandoProvisionarAdministrador.solicitado(new String[] { OPCAO })).isTrue();
	}

	@Test
	void recusaArgumentosExtrasAntesDeLerQualquerEntrada() {
		Console console = mock(Console.class);

		assertThat(ComandoProvisionarAdministrador.executar(new String[] { OPCAO, "extra" }, console))
				.isNotZero();
		verifyNoInteractions(console);
	}

	@Test
	void recusaExecucaoSemTerminalInterativo() {
		assertThat(ComandoProvisionarAdministrador.executar(new String[] { OPCAO }, null)).isNotZero();
	}

	@Test
	void recusaConfirmacaoDiferenteELimpaAsSenhasDaEntrada() {
		Console console = mock(Console.class);
		char[] senha = "entrada-ficticia".toCharArray();
		char[] confirmacao = "entrada-diferente".toCharArray();
		given(console.readLine("Nome: ")).willReturn("Administrador de Teste");
		given(console.readLine("E-mail: ")).willReturn("admin@example.test");
		given(console.readPassword("Senha: ")).willReturn(senha);
		given(console.readPassword("Confirme a senha: ")).willReturn(confirmacao);

		assertThat(ComandoProvisionarAdministrador.executar(new String[] { OPCAO }, console)).isNotZero();
		assertThat(senha).containsOnly('\0');
		assertThat(confirmacao).containsOnly('\0');
	}
}
