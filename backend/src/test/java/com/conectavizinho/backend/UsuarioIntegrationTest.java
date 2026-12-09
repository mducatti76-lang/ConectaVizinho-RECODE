package com.conectavizinho.backend;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.LocalDate;
import java.util.List;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;

@SpringBootTest(properties = {
		"spring.datasource.url=jdbc:h2:mem:usuarios_crud;MODE=MySQL;DB_CLOSE_DELAY=-1",
		"spring.datasource.driver-class-name=org.h2.Driver",
		"spring.datasource.username=sa",
		"spring.datasource.password=",
		"spring.jpa.database-platform=org.hibernate.dialect.H2Dialect",
		"spring.jpa.hibernate.ddl-auto=create-drop"
})
@AutoConfigureMockMvc
class UsuarioIntegrationTest {

	private static final String ROTA = "/api/admin/usuarios";
	private static final String DISPONIBILIDADE = "/api/recebedor/disponibilidade";
	private static final String SENHA = "senha-segura-123";

	@Autowired
	private MockMvc mockMvc;

	@Autowired
	private ObjectMapper json;

	@Autowired
	private JdbcTemplate jdbc;

	@Autowired
	private PasswordEncoder passwordEncoder;

	private long condominioId;

	@BeforeEach
	void limparBancoEmMemoria() {
		jdbc.execute("DROP TABLE IF EXISTS vinculos_usuario_teste");
		jdbc.update("DELETE FROM usuarios");
		jdbc.update("DELETE FROM condominios");
		jdbc.update("""
				INSERT INTO condominios (nome, cep, logradouro, numero, bairro, cidade, uf)
				VALUES ('Residencial Teste', '01234567', 'Rua Teste', '10', 'Centro', 'Sao Paulo', 'SP')
				""");
		condominioId = jdbc.queryForObject("SELECT MAX(id) FROM condominios", Long.class);
	}

	@Test
	void cadastraSolicitanteERecebedorComSenhaBCryptSemExporCredencial() throws Exception {
		MvcResult solicitante = cadastrar(dados("solicitante@example.test", "SOLICITANTE",
				LocalDate.now().minusYears(18), SENHA));
		MvcResult recebedor = cadastrar(dados("recebedor@example.test", "RECEBEDOR",
				LocalDate.now().minusYears(60), "outra-senha-segura"));

		long solicitanteId = idDaResposta(solicitante);
		long recebedorId = idDaResposta(recebedor);
		String hashSolicitante = jdbc.queryForObject("SELECT senha_hash FROM usuarios WHERE id = ?", String.class,
				solicitanteId);
		String hashRecebedor = jdbc.queryForObject("SELECT senha_hash FROM usuarios WHERE id = ?", String.class,
				recebedorId);
		assertThat(hashSolicitante).isNotEqualTo(SENHA).startsWith("$2");
		assertThat(passwordEncoder.matches(SENHA, hashSolicitante)).isTrue();
		assertThat(passwordEncoder.matches("outra-senha-segura", hashRecebedor)).isTrue();
		assertThat(solicitante.getResponse().getContentAsString()).doesNotContain("senha", "$2");
		assertThat(recebedor.getResponse().getContentAsString()).doesNotContain("senha", "$2");
	}

	@Test
	void rejeitaIdadeAbaixoDoMinimoDeCadaPerfil() throws Exception {
		mockMvc.perform(post(ROTA).with(admin()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
				.content(dados("jovem@example.test", "SOLICITANTE", LocalDate.now().minusYears(18).plusDays(1), SENHA).toString()))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.campos.dataNascimento").value("A idade mínima para este perfil é 18 anos."));
		mockMvc.perform(post(ROTA).with(admin()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
				.content(dados("recebedor-jovem@example.test", "RECEBEDOR", LocalDate.now().minusYears(60).plusDays(1), SENHA).toString()))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.campos.dataNascimento").value("A idade mínima para este perfil é 60 anos."));
		assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM usuarios", Integer.class)).isZero();
	}

	@Test
	void rejeitaSenhaInicialCurtaOuAcimaDoLimiteEmBytesDoBCrypt() throws Exception {
		mockMvc.perform(post(ROTA).with(admin()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
				.content(dados("senha-curta@example.test", "SOLICITANTE", LocalDate.now().minusYears(30), "1234567").toString()))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.campos.senha").exists());
		mockMvc.perform(post(ROTA).with(admin()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
				.content(dados("senha-longa@example.test", "SOLICITANTE", LocalDate.now().minusYears(30), "á".repeat(40)).toString()))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.campos.senha").exists());
		assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM usuarios", Integer.class)).isZero();
	}

	@Test
	void rejeitaCondominioInexistenteEEmailDuplicadoNormalizado() throws Exception {
		ObjectNode semCondominio = dados("sem-condominio@example.test", "SOLICITANTE",
				LocalDate.now().minusYears(30), SENHA).put("condominioId", 99999);
		mockMvc.perform(post(ROTA).with(admin()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
				.content(semCondominio.toString()))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.campos.condominioId").value("Condomínio não encontrado."));

		cadastrar(dados("duplicado@example.test", "SOLICITANTE", LocalDate.now().minusYears(30), SENHA));
		mockMvc.perform(post(ROTA).with(admin()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
				.content(dados("DUPLICADO@EXAMPLE.TEST", "RECEBEDOR", LocalDate.now().minusYears(65), SENHA).toString()))
				.andExpect(status().isConflict())
				.andExpect(jsonPath("$.erro").value("email_ja_cadastrado"));
		assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM usuarios", Integer.class)).isEqualTo(1);
	}

	@Test
	void listaConsultaEAtualizaTodosOsCamposSemTrocarSenhaVazia() throws Exception {
		long primeiro = idDaResposta(cadastrar(dados("primeiro@example.test", "SOLICITANTE",
				LocalDate.now().minusYears(30), SENHA)));
		long segundo = idDaResposta(cadastrar(dados("segundo@example.test", "RECEBEDOR",
				LocalDate.now().minusYears(70), SENHA)));
		String hashAnterior = jdbc.queryForObject("SELECT senha_hash FROM usuarios WHERE id = ?", String.class, primeiro);

		mockMvc.perform(get(ROTA).with(admin()))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.length()").value(2))
				.andExpect(jsonPath("$[0].id").value(primeiro))
				.andExpect(jsonPath("$[1].id").value(segundo));
		mockMvc.perform(get(ROTA + "/{id}", segundo).with(admin()))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.perfil").value("RECEBEDOR"))
				.andExpect(jsonPath("$.senha").doesNotExist())
				.andExpect(jsonPath("$.senhaHash").doesNotExist());

		ObjectNode atualizacao = dados("atualizado@example.test", "RECEBEDOR", LocalDate.now().minusYears(65), "")
				.put("nome", "Nome Atualizado").put("celular", "11999999999").put("apartamento", "42")
				.put("bloco", "B").put("disponivel", true).put("sugestaoHorarios", "Dias úteis após 18h")
				.put("ativo", false);
		mockMvc.perform(put(ROTA + "/{id}", primeiro).with(admin()).with(csrf())
				.contentType(MediaType.APPLICATION_JSON).content(atualizacao.toString()))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.nome").value("Nome Atualizado"))
				.andExpect(jsonPath("$.perfil").value("RECEBEDOR"))
				.andExpect(jsonPath("$.disponivel").value(true))
				.andExpect(jsonPath("$.sugestaoHorarios").value("Dias úteis após 18h"))
				.andExpect(jsonPath("$.ativo").value(false));
		assertThat(jdbc.queryForObject("SELECT senha_hash FROM usuarios WHERE id = ?", String.class, primeiro))
				.isEqualTo(hashAnterior);
		assertThat(jdbc.queryForObject("SELECT perfil FROM usuarios WHERE id = ?", String.class, primeiro))
				.isEqualTo("RECEBEDOR");
	}

	@Test
	void excluiSemVinculosEBloqueiaExclusaoQuandoChaveEstrangeiraReferenciaUsuario() throws Exception {
		long livre = idDaResposta(cadastrar(dados("livre@example.test", "SOLICITANTE",
				LocalDate.now().minusYears(30), SENHA)));
		mockMvc.perform(delete(ROTA + "/{id}", livre).with(admin()).with(csrf()))
				.andExpect(status().isNoContent()).andExpect(content().string(""));
		assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM usuarios WHERE id = ?", Integer.class, livre)).isZero();

		long vinculado = idDaResposta(cadastrar(dados("vinculado@example.test", "RECEBEDOR",
				LocalDate.now().minusYears(70), SENHA)));
		jdbc.execute("""
				CREATE TABLE vinculos_usuario_teste (
				    id BIGINT AUTO_INCREMENT PRIMARY KEY,
				    usuario_id BIGINT NOT NULL,
				    CONSTRAINT fk_vinculo_usuario_teste FOREIGN KEY (usuario_id) REFERENCES usuarios(id)
				)
				""");
		jdbc.update("INSERT INTO vinculos_usuario_teste (usuario_id) VALUES (?)", vinculado);
		try {
			mockMvc.perform(delete(ROTA + "/{id}", vinculado).with(admin()).with(csrf()))
					.andExpect(status().isConflict())
					.andExpect(jsonPath("$.erro").value("usuario_com_vinculos"));
			assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM usuarios WHERE id = ?", Integer.class, vinculado))
					.isEqualTo(1);
		} finally {
			jdbc.execute("DROP TABLE vinculos_usuario_teste");
		}
	}

	@Test
	void protegeContaAdministrativaContraListagemConsultaTransformacaoCriacaoEExclusao() throws Exception {
		long administrador = inserirAdministrador("admin@example.test", "senha-administrativa");

		mockMvc.perform(get(ROTA).with(admin()))
				.andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(0));
		mockMvc.perform(get(ROTA + "/{id}", administrador).with(admin()))
				.andExpect(status().isNotFound());
		mockMvc.perform(put(ROTA + "/{id}", administrador).with(admin()).with(csrf())
				.contentType(MediaType.APPLICATION_JSON)
				.content(dados("admin-alterado@example.test", "SOLICITANTE", LocalDate.now().minusYears(40), "").toString()))
				.andExpect(status().isForbidden())
				.andExpect(jsonPath("$.erro").value("conta_administrativa_protegida"));
		mockMvc.perform(delete(ROTA + "/{id}", administrador).with(admin()).with(csrf()))
				.andExpect(status().isForbidden());
		mockMvc.perform(post(ROTA).with(admin()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
				.content(dados("outro-admin@example.test", "ADMINISTRADOR", LocalDate.now().minusYears(40), SENHA).toString()))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.campos.perfil").value("Informe SOLICITANTE ou RECEBEDOR."));
		assertThat(jdbc.queryForObject("SELECT perfil FROM usuarios WHERE id = ?", String.class, administrador))
				.isEqualTo("ADMINISTRADOR");
	}

	@Test
	void exigeAdministradorEProtegeEscritasComCsrf() throws Exception {
		ObjectNode entrada = dados("seguranca@example.test", "SOLICITANTE", LocalDate.now().minusYears(30), SENHA);
		mockMvc.perform(get(ROTA)).andExpect(status().isUnauthorized());
		mockMvc.perform(get(ROTA).with(user("morador").roles("SOLICITANTE"))).andExpect(status().isForbidden());
		mockMvc.perform(post(ROTA).with(admin()).contentType(MediaType.APPLICATION_JSON).content(entrada.toString()))
				.andExpect(status().isForbidden());
		mockMvc.perform(put(ROTA + "/1").with(admin()).contentType(MediaType.APPLICATION_JSON).content(entrada.toString()))
				.andExpect(status().isForbidden());
		mockMvc.perform(delete(ROTA + "/1").with(admin())).andExpect(status().isForbidden());
	}

	@Test
	void desativaEReativaSemExcluirCadastroNemTrocarCredenciais() throws Exception {
		String email = "recebedor-status@example.test";
		ObjectNode entrada = dados(email, "RECEBEDOR", LocalDate.now().minusYears(65), SENHA)
				.put("disponivel", true);
		long id = idDaResposta(cadastrar(entrada));
		MockHttpSession sessaoOriginal = autenticar(email, SENHA);
		entrada.remove("senha");

		mockMvc.perform(put(ROTA + "/{id}", id).with(admin()).with(csrf())
				.contentType(MediaType.APPLICATION_JSON).content(entrada.put("ativo", false).toString()))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.id").value(id))
				.andExpect(jsonPath("$.ativo").value(false))
				.andExpect(jsonPath("$.disponivel").value(true));
		assertThat(jdbc.queryForObject("SELECT ativo FROM usuarios WHERE id = ?", Boolean.class, id)).isFalse();
		mockMvc.perform(get("/api/auth/me").session(sessaoOriginal))
				.andExpect(status().isUnauthorized())
				.andExpect(jsonPath("$.erro").value("sessao_invalida"));
		assertThat(sessaoOriginal.isInvalid()).isTrue();
		mockMvc.perform(post("/api/auth/login").with(csrf())
				.contentType(MediaType.APPLICATION_FORM_URLENCODED)
				.param("username", email).param("password", SENHA))
				.andExpect(status().isUnauthorized());

		mockMvc.perform(put(ROTA + "/{id}", id).with(admin()).with(csrf())
				.contentType(MediaType.APPLICATION_JSON).content(entrada.put("ativo", true).toString()))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.id").value(id))
				.andExpect(jsonPath("$.ativo").value(true))
				.andExpect(jsonPath("$.disponivel").value(true));
		assertThat(jdbc.queryForObject("SELECT ativo FROM usuarios WHERE id = ?", Boolean.class, id)).isTrue();
		mockMvc.perform(get("/api/auth/me").session(autenticar(email, SENHA)))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.id").value(id));
	}

	@Test
	void invalidaSessaoExistenteAoAlterarPerfilDoUsuario() throws Exception {
		long alterado = idDaResposta(cadastrar(dados("perfil@example.test", "SOLICITANTE",
				LocalDate.now().minusYears(65), SENHA)));
		MockHttpSession sessaoPerfil = autenticar("perfil@example.test", SENHA);
		ObjectNode trocaPerfil = dados("perfil@example.test", "RECEBEDOR", LocalDate.now().minusYears(65), "");
		mockMvc.perform(put(ROTA + "/{id}", alterado).with(admin()).with(csrf())
				.contentType(MediaType.APPLICATION_JSON).content(trocaPerfil.toString()))
				.andExpect(status().isOk());
		mockMvc.perform(get("/api/auth/me").session(sessaoPerfil))
				.andExpect(status().isUnauthorized())
				.andExpect(jsonPath("$.erro").value("sessao_invalida"));
		assertThat(sessaoPerfil.isInvalid()).isTrue();
	}

	@Test
	void recebedoresConsultamExclusivamenteOsPropriosDadosDeDisponibilidade() throws Exception {
		String primeiro = "primeiro-recebedor@example.test";
		String segundo = "segundo-recebedor@example.test";
		long primeiroId = idDaResposta(cadastrar(dados(primeiro, "RECEBEDOR", LocalDate.now().minusYears(70), SENHA)
				.put("disponivel", true).put("sugestaoHorarios", "Segunda das 9h às 12h")));
		long segundoId = idDaResposta(cadastrar(dados(segundo, "RECEBEDOR", LocalDate.now().minusYears(68), SENHA)
				.put("disponivel", false).putNull("sugestaoHorarios")));

		MvcResult primeiraConsulta = mockMvc.perform(get(DISPONIBILIDADE).session(autenticar(primeiro, SENHA))
				.param("id", Long.toString(segundoId)))
				.andExpect(status().isOk()).andReturn();
		assertThat(json.readTree(primeiraConsulta.getResponse().getContentAsByteArray()))
				.isEqualTo(json.createObjectNode().put("disponivel", true).put("sugestaoHorarios", "Segunda das 9h às 12h"));

		MvcResult segundaConsulta = mockMvc.perform(get(DISPONIBILIDADE).session(autenticar(segundo, SENHA))
				.param("id", Long.toString(primeiroId)))
				.andExpect(status().isOk()).andReturn();
		assertThat(json.readTree(segundaConsulta.getResponse().getContentAsByteArray()))
				.isEqualTo(json.createObjectNode().put("disponivel", false).putNull("sugestaoHorarios"));
	}

	@Test
	void rejeitaConsultaDeDisponibilidadeSemSessao() throws Exception {
		mockMvc.perform(get(DISPONIBILIDADE))
				.andExpect(status().isUnauthorized())
				.andExpect(jsonPath("$.erro").value("nao_autenticado"));
	}

	@Test
	void rejeitaConsultaDeDisponibilidadePorSolicitanteEAdministrador() throws Exception {
		String solicitante = "solicitante@example.test";
		String administrador = "administrador@example.test";
		cadastrar(dados(solicitante, "SOLICITANTE", LocalDate.now().minusYears(30), SENHA));
		inserirAdministrador(administrador, SENHA);

		for (String email : List.of(solicitante, administrador)) {
			mockMvc.perform(get(DISPONIBILIDADE).session(autenticar(email, SENHA)))
					.andExpect(status().isForbidden())
					.andExpect(jsonPath("$.erro").value("acesso_negado"));
		}
	}

	@Test
	void contaInativaNaoConsultaDisponibilidadeComSessaoAnterior() throws Exception {
		String email = "recebedor-inativo@example.test";
		ObjectNode entrada = dados(email, "RECEBEDOR", LocalDate.now().minusYears(65), SENHA)
				.put("disponivel", true);
		long id = idDaResposta(cadastrar(entrada));
		MockHttpSession sessao = autenticar(email, SENHA);
		entrada.remove("senha");

		mockMvc.perform(put(ROTA + "/{id}", id).with(admin()).with(csrf())
				.contentType(MediaType.APPLICATION_JSON).content(entrada.put("ativo", false).toString()))
				.andExpect(status().isOk());
		mockMvc.perform(get(DISPONIBILIDADE).session(sessao))
				.andExpect(status().isUnauthorized())
				.andExpect(jsonPath("$.erro").value("sessao_invalida"))
				.andExpect(jsonPath("$.disponivel").doesNotExist())
				.andExpect(jsonPath("$.sugestaoHorarios").doesNotExist());
		assertThat(sessao.isInvalid()).isTrue();
	}

	@Test
	void consultaRefleteAlteracaoAdministrativaNaMesmaSessao() throws Exception {
		String email = "recebedor-atualizado@example.test";
		String administrador = "administrador@example.test";
		ObjectNode entrada = dados(email, "RECEBEDOR", LocalDate.now().minusYears(65), SENHA)
				.put("disponivel", true).put("sugestaoHorarios", "Manhã");
		long id = idDaResposta(cadastrar(entrada));
		inserirAdministrador(administrador, SENHA);
		MockHttpSession sessao = autenticar(email, SENHA);

		mockMvc.perform(get(DISPONIBILIDADE).session(sessao))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.disponivel").value(true))
				.andExpect(jsonPath("$.sugestaoHorarios").value("Manhã"));

		entrada.remove("senha");
		entrada.put("disponivel", false).put("sugestaoHorarios", "Quinta após as 14h");
		mockMvc.perform(put(ROTA + "/{id}", id).session(autenticar(administrador, SENHA)).with(csrf())
				.contentType(MediaType.APPLICATION_JSON).content(entrada.toString()))
				.andExpect(status().isOk());

		mockMvc.perform(get(DISPONIBILIDADE).session(sessao))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.disponivel").value(false))
				.andExpect(jsonPath("$.sugestaoHorarios").value("Quinta após as 14h"));
	}

	@Test
	void consultaDeDisponibilidadeNaoAceitaMetodosDeEscrita() throws Exception {
		String email = "recebedor-leitura@example.test";
		cadastrar(dados(email, "RECEBEDOR", LocalDate.now().minusYears(65), SENHA)
				.put("disponivel", false).put("sugestaoHorarios", "Aos sábados"));
		MockHttpSession sessao = autenticar(email, SENHA);
		String alteracao = json.createObjectNode().put("disponivel", true).put("sugestaoHorarios", "Outro").toString();

		for (var requisicao : List.of(post(DISPONIBILIDADE), put(DISPONIBILIDADE),
				patch(DISPONIBILIDADE), delete(DISPONIBILIDADE))) {
			mockMvc.perform(requisicao.session(sessao).with(csrf())
					.contentType(MediaType.APPLICATION_JSON).content(alteracao))
					.andExpect(status().isMethodNotAllowed());
		}

		mockMvc.perform(get(DISPONIBILIDADE).session(sessao))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.disponivel").value(false))
				.andExpect(jsonPath("$.sugestaoHorarios").value("Aos sábados"));
	}

	private MvcResult cadastrar(ObjectNode dados) throws Exception {
		return mockMvc.perform(post(ROTA).with(admin()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
				.content(dados.toString()))
				.andExpect(status().isCreated())
				.andExpect(header().exists(HttpHeaders.LOCATION))
				.andExpect(jsonPath("$.senha").doesNotExist())
				.andExpect(jsonPath("$.senhaHash").doesNotExist())
				.andReturn();
	}

	private ObjectNode dados(String email, String perfil, LocalDate nascimento, String senha) {
		return json.createObjectNode()
				.put("condominioId", condominioId)
				.put("nome", "Morador de Teste")
				.put("email", email)
				.put("celular", "11988887777")
				.put("senha", senha)
				.put("dataNascimento", nascimento.toString())
				.put("perfil", perfil)
				.put("apartamento", "12")
				.put("bloco", "A")
				.put("disponivel", false)
				.put("sugestaoHorarios", "No período da noite")
				.put("ativo", true);
	}

	private long inserirAdministrador(String email, String senha) {
		jdbc.update("""
				INSERT INTO usuarios (nome, email, senha_hash, perfil, disponivel, ativo, criado_em)
				VALUES ('Administrador', ?, ?, 'ADMINISTRADOR', FALSE, TRUE, CURRENT_TIMESTAMP)
				""", email, passwordEncoder.encode(senha));
		return jdbc.queryForObject("SELECT id FROM usuarios WHERE email = ?", Long.class, email);
	}

	private MockHttpSession autenticar(String email, String senha) throws Exception {
		MvcResult login = mockMvc.perform(post("/api/auth/login").with(csrf())
				.contentType(MediaType.APPLICATION_FORM_URLENCODED)
				.param("username", email).param("password", senha))
				.andExpect(status().isOk()).andReturn();
		return (MockHttpSession) login.getRequest().getSession(false);
	}

	private long idDaResposta(MvcResult resultado) throws Exception {
		return json.readTree(resultado.getResponse().getContentAsByteArray()).get("id").asLong();
	}

	private static org.springframework.test.web.servlet.request.RequestPostProcessor admin() {
		return user("admin").roles("ADMINISTRADOR");
	}
}
