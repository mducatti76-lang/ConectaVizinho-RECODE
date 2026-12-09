package com.conectavizinho.backend.provisionamento;

import java.io.Console;
import java.util.Arrays;

import org.springframework.boot.WebApplicationType;
import org.springframework.boot.builder.SpringApplicationBuilder;
import org.springframework.context.ConfigurableApplicationContext;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.dao.PessimisticLockingFailureException;

import com.conectavizinho.backend.BackendApplication;

public final class ComandoProvisionarAdministrador {

	private static final String OPCAO = "--provisionar-admin";

	private ComandoProvisionarAdministrador() {
	}

	public static boolean solicitado(String[] args) {
		return Arrays.asList(args).contains(OPCAO);
	}

	public static int executar(String[] args, Console console) {
		if (args.length != 1 || !OPCAO.equals(args[0])) {
			return falha("Execute o provisionamento apenas com a opção " + OPCAO + ".");
		}
		if (console == null) {
			return falha("Console interativo indisponível. Execute o comando no PowerShell do Windows Terminal.");
		}

		char[] senha = null;
		char[] confirmacao = null;
		try {
			String nome = console.readLine("Nome: ");
			String email = console.readLine("E-mail: ");
			senha = console.readPassword("Senha: ");
			confirmacao = console.readPassword("Confirme a senha: ");
			if (nome == null || email == null || senha == null || confirmacao == null) {
				return falha("Entrada cancelada.");
			}
			if (!Arrays.equals(senha, confirmacao)) {
				return falha("As senhas digitadas não coincidem.");
			}

			Long id;
			try (ConfigurableApplicationContext contexto = new SpringApplicationBuilder(BackendApplication.class)
					.web(WebApplicationType.NONE)
					.run("--spring.main.web-application-type=none",
							"--spring.jpa.hibernate.ddl-auto=none",
							"--spring.sql.init.mode=never",
							"--logging.level.org.hibernate.orm.jdbc.bind=OFF")) {
				id = contexto.getBean(ProvisionamentoAdministrador.class).criar(nome, email, senha);
			}
			console.printf("Administrador criado. ID: %d%n", id);
			return 0;
		} catch (ProvisionamentoAdministrador.Recusado excecao) {
			return falha(excecao.getMessage());
		} catch (DataIntegrityViolationException | PessimisticLockingFailureException excecao) {
			return falha("O banco recusou a inserção. Verifique se a conta já existe antes de tentar novamente.");
		} catch (RuntimeException excecao) {
			return falha("Falha no provisionamento. Confira a conexão e a existência da conta antes de tentar novamente.");
		} finally {
			if (senha != null) {
				Arrays.fill(senha, '\0');
			}
			if (confirmacao != null) {
				Arrays.fill(confirmacao, '\0');
			}
		}
	}

	private static int falha(String mensagem) {
		System.err.println(mensagem);
		return 1;
	}
}
