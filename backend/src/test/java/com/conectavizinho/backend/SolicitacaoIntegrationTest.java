package com.conectavizinho.backend;

import static org.assertj.core.api.Assertions.assertThat;
import static org.junit.jupiter.api.Assertions.fail;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.head;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestInstance;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.json.JsonCompareMode;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.test.web.servlet.request.RequestPostProcessor;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.DefaultTransactionDefinition;

import com.conectavizinho.backend.model.PerfilUsuario;
import com.conectavizinho.backend.security.UsuarioAutenticado;
import com.conectavizinho.backend.service.SolicitacaoService;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;

@SpringBootTest(properties = {
		"spring.datasource.url=jdbc:h2:mem:solicitacoes_crud;MODE=MySQL;DB_CLOSE_DELAY=-1;LOCK_TIMEOUT=5000",
		"spring.datasource.driver-class-name=org.h2.Driver",
		"spring.datasource.username=sa",
		"spring.datasource.password=",
		"spring.jpa.database-platform=org.hibernate.dialect.H2Dialect",
		"spring.jpa.hibernate.ddl-auto=create-drop"
})
@AutoConfigureMockMvc
@TestInstance(TestInstance.Lifecycle.PER_CLASS)
class SolicitacaoIntegrationTest {

	private static final String ROTA = "/api/solicitacoes";
	private static final String ROTA_USUARIOS = "/api/admin/usuarios";
	private static final String SENHA = "credencial-ficticia-de-teste";
	private static final long SOLICITANTE = 101;
	private static final long TERCEIRO = 102;
	private static final long RECEBEDOR = 201;
	private static final long OUTRO_RECEBEDOR = 202;
	private static final long ADMIN = 901;

	@Autowired
	private MockMvc mvc;
	@Autowired
	private ObjectMapper json;
	@Autowired
	private JdbcTemplate jdbc;
	@Autowired
	private PasswordEncoder encoder;
	@Autowired
	private SolicitacaoService service;
	@Autowired
	private PlatformTransactionManager transacoes;

	private String hash;

	@BeforeEach
	void prepararBancoEmMemoria() {
		if (hash == null) {
			hash = encoder.encode(SENHA);
		}
		jdbc.update("DELETE FROM solicitacoes");
		jdbc.update("DELETE FROM usuarios");
		jdbc.update("DELETE FROM condominios");
		jdbc.update("""
				INSERT INTO condominios (id, nome, cep, logradouro, numero, bairro, cidade, uf)
				VALUES (1, 'Ipê', '01234567', 'Rua A', '10', 'Centro', 'São Paulo', 'SP'),
				       (2, 'Cedro', '01234568', 'Rua B', '20', 'Centro', 'São Paulo', 'SP')
				""");
		criarUsuario(SOLICITANTE, "SOLICITANTE", 1, true, false);
		criarUsuario(TERCEIRO, "SOLICITANTE", 1, true, false);
		criarUsuario(RECEBEDOR, "RECEBEDOR", 1, true, true);
		criarUsuario(OUTRO_RECEBEDOR, "RECEBEDOR", 1, true, true);
		criarUsuario(203, "RECEBEDOR", 1, false, true);
		criarUsuario(204, "RECEBEDOR", 1, true, false);
		criarUsuario(205, "RECEBEDOR", 2, true, true);
		criarUsuario(ADMIN, "ADMINISTRADOR", null, true, false);
	}

	@Test
	void criaPendenteComIdentidadeDaSessaoEPreencheTimestamps() throws Exception {
		ObjectNode entrada = dados(RECEBEDOR).put("descricao", "  Caixa de livros  ")
				.put("dataPrevista", "2027-01-20").put("solicitanteId", TERCEIRO).put("status", "CONCLUIDA");
		var resultado = mvc.perform(comDados(post(ROTA), entrada).with(solicitante()).with(csrf()))
				.andExpect(status().isCreated())
				.andExpect(jsonPath("$.solicitante.id").value(SOLICITANTE))
				.andExpect(jsonPath("$.recebedor.id").value(RECEBEDOR))
				.andExpect(jsonPath("$.solicitante.senhaHash").doesNotExist())
				.andExpect(jsonPath("$.recebedor.email").doesNotExist())
				.andExpect(jsonPath("$.status").value("PENDENTE"))
				.andExpect(jsonPath("$.descricao").value("Caixa de livros"))
				.andExpect(jsonPath("$.dataPrevista").value("2027-01-20"))
				.andExpect(jsonPath("$.criadoEm").isString())
				.andExpect(jsonPath("$.atualizadoEm").isString()).andReturn();
		long id = json.readTree(resultado.getResponse().getContentAsByteArray()).get("id").asLong();
		assertThat(resultado.getResponse().getHeader("Location")).isEqualTo(ROTA + "/" + id);
		assertThat(jdbc.queryForObject("SELECT status FROM solicitacoes WHERE id = ?", String.class, id))
				.isEqualTo("PENDENTE");
	}

	@Test
	void rejeitaCamposObrigatoriosDescricaoLongaEDataInvalida() throws Exception {
		mvc.perform(comDados(post(ROTA), json.createObjectNode()).with(solicitante()).with(csrf()))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.campos.recebedorId").exists())
				.andExpect(jsonPath("$.campos.descricao").exists());
		mvc.perform(comDados(post(ROTA), dados(RECEBEDOR).put("descricao", " ")).with(solicitante()).with(csrf()))
				.andExpect(status().isBadRequest()).andExpect(jsonPath("$.campos.descricao").exists());
		mvc.perform(comDados(post(ROTA), dados(RECEBEDOR).put("descricao", "a".repeat(501)))
				.with(solicitante()).with(csrf())).andExpect(status().isBadRequest());
		mvc.perform(comDados(post(ROTA), dados(RECEBEDOR).put("dataPrevista", "2027-02-30"))
				.with(solicitante()).with(csrf())).andExpect(status().isBadRequest());
		mvc.perform(comDados(post(ROTA), dados(RECEBEDOR).put("dataPrevista", "0999-12-31"))
				.with(solicitante()).with(csrf())).andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.campos.dataPrevista").exists());
		assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM solicitacoes", Integer.class)).isZero();
	}

	@ParameterizedTest
	@ValueSource(longs = { 203, 204, 205, TERCEIRO, ADMIN, SOLICITANTE, 999 })
	void rejeitaRecebedorInelegivel(long candidato) throws Exception {
		mvc.perform(comDados(post(ROTA), dados(candidato)).with(solicitante()).with(csrf()))
				.andExpect(status().isConflict())
				.andExpect(jsonPath("$.erro").value("participantes_inelegiveis"));
	}

	@Test
	void ofereceApenasRecebedoresElegiveisComIdENome() throws Exception {
		mvc.perform(get(ROTA + "/recebedores-disponiveis").with(solicitante()))
				.andExpect(status().isOk())
				.andExpect(content().json("""
						[{"id":201,"nome":"Pessoa 201"},{"id":202,"nome":"Pessoa 202"}]
						""", JsonCompareMode.STRICT));
	}

	@Test
	void limitaLeituraEAcoesAosParticipantesCorretos() throws Exception {
		long id = cadastrar(RECEBEDOR);
		var terceiro = pessoa(TERCEIRO, PerfilUsuario.SOLICITANTE);
		mvc.perform(comDados(post(ROTA), dados(OUTRO_RECEBEDOR)).with(terceiro).with(csrf()))
				.andExpect(status().isCreated());
		for (var participante : new RequestPostProcessor[] { solicitante(), recebedor() }) {
			mvc.perform(get(ROTA).with(participante)).andExpect(status().isOk())
					.andExpect(jsonPath("$.length()").value(1)).andExpect(jsonPath("$[0].id").value(id));
			mvc.perform(get(ROTA + "/{id}", id).with(participante)).andExpect(status().isOk());
		}
		mvc.perform(get(ROTA + "/{id}", id).with(terceiro)).andExpect(status().isNotFound());
		mvc.perform(comDados(put(ROTA + "/{id}", id), dados(RECEBEDOR)).with(terceiro).with(csrf()))
				.andExpect(status().isNotFound());
		mvc.perform(delete(ROTA + "/{id}", id).with(terceiro).with(csrf())).andExpect(status().isNotFound());
		mvc.perform(post(ROTA + "/{id}/aceitar", id).with(pessoa(OUTRO_RECEBEDOR, PerfilUsuario.RECEBEDOR)).with(csrf()))
				.andExpect(status().isNotFound());
	}

	@Test
	void trocaRecebedorValidaNovoVinculoEExcluiPendente() throws Exception {
		long id = cadastrar(RECEBEDOR);
		mvc.perform(comDados(put(ROTA + "/{id}", id), dados(205)).with(solicitante()).with(csrf()))
				.andExpect(status().isConflict());
		mvc.perform(comDados(put(ROTA + "/{id}", id), dados(OUTRO_RECEBEDOR).put("descricao", "Alterada")
				.put("status", "ACEITA").put("solicitanteId", TERCEIRO)).with(solicitante()).with(csrf()))
				.andExpect(status().isOk()).andExpect(jsonPath("$.recebedor.id").value(OUTRO_RECEBEDOR))
				.andExpect(jsonPath("$.solicitante.id").value(SOLICITANTE))
				.andExpect(jsonPath("$.status").value("PENDENTE"))
				.andExpect(jsonPath("$.descricao").value("Alterada"));
		mvc.perform(get(ROTA + "/{id}", id).with(recebedor())).andExpect(status().isNotFound());
		mvc.perform(get(ROTA + "/{id}", id).with(pessoa(OUTRO_RECEBEDOR, PerfilUsuario.RECEBEDOR)))
				.andExpect(status().isOk());
		mvc.perform(delete(ROTA + "/{id}", id).with(solicitante()).with(csrf()))
				.andExpect(status().isNoContent());
		assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM solicitacoes WHERE id = ?", Integer.class, id)).isZero();
	}

	@ParameterizedTest(name = "{0}")
	@ValueSource(strings = { "RECEBIDA", "CONCLUIDA", "RECUSADA" })
	void bloqueiaExclusaoPeloSolicitanteEPreservaRegistro(String estado) throws Exception {
		long id = cadastrar(RECEBEDOR);
		assertThat(jdbc.update("UPDATE solicitacoes SET status = ? WHERE id = ?", estado, id)).isEqualTo(1);

		mvc.perform(delete(ROTA + "/{id}", id).with(solicitante()).with(csrf()))
				.andExpect(status().isConflict())
				.andExpect(jsonPath("$.erro").value("estado_invalido"));

		assertThat(jdbc.queryForMap("SELECT id, descricao, status FROM solicitacoes WHERE id = ?", id))
				.containsEntry("ID", id)
				.containsEntry("DESCRICAO", "Uma encomenda")
				.containsEntry("STATUS", estado);
	}

	@Test
	void aceiteRevalidaDisponibilidadeEConclusaoPreservaFluxoAposMudancaDeDisponibilidade() throws Exception {
		long id = cadastrar(RECEBEDOR);
		mvc.perform(acao(id, "confirmar-recebimento").with(recebedor())).andExpect(status().isConflict());
		mvc.perform(acao(id, "confirmar-retirada").with(solicitante())).andExpect(status().isConflict());
		jdbc.update("UPDATE usuarios SET disponivel = FALSE WHERE id = ?", RECEBEDOR);
		mvc.perform(acao(id, "aceitar").with(recebedor())).andExpect(status().isConflict())
				.andExpect(jsonPath("$.erro").value("participantes_inelegiveis"));
		jdbc.update("UPDATE usuarios SET disponivel = TRUE WHERE id = ?", RECEBEDOR);
		mvc.perform(acao(id, "aceitar").with(recebedor())).andExpect(status().isOk())
				.andExpect(jsonPath("$.status").value("ACEITA"));
		mvc.perform(comDados(put(ROTA + "/{id}", id), dados(RECEBEDOR)).with(solicitante()).with(csrf()))
				.andExpect(status().isConflict());
		mvc.perform(delete(ROTA + "/{id}", id).with(solicitante()).with(csrf())).andExpect(status().isConflict());
		jdbc.update("UPDATE usuarios SET disponivel = FALSE WHERE id = ?", RECEBEDOR);
		mvc.perform(acao(id, "confirmar-recebimento").with(recebedor())).andExpect(status().isOk())
				.andExpect(jsonPath("$.status").value("RECEBIDA"));
		mvc.perform(acao(id, "confirmar-retirada").with(solicitante())).andExpect(status().isOk())
				.andExpect(jsonPath("$.status").value("CONCLUIDA"));
		mvc.perform(acao(id, "aceitar").with(recebedor())).andExpect(status().isConflict());
		mvc.perform(acao(id, "confirmar-retirada").with(solicitante())).andExpect(status().isConflict());
	}

	@Test
	void recusaEhFinalMesmoQuandoRecebedorEstaIndisponivel() throws Exception {
		long id = cadastrar(RECEBEDOR);
		jdbc.update("UPDATE usuarios SET disponivel = FALSE WHERE id = ?", RECEBEDOR);
		mvc.perform(acao(id, "recusar").with(recebedor())).andExpect(status().isOk())
				.andExpect(jsonPath("$.status").value("RECUSADA"));
		mvc.perform(acao(id, "aceitar").with(recebedor())).andExpect(status().isConflict());
		mvc.perform(delete(ROTA + "/{id}", id).with(solicitante()).with(csrf())).andExpect(status().isConflict());
	}

	@ParameterizedTest
	@ValueSource(strings = { "PENDENTE", "ACEITA", "RECEBIDA" })
	void bloqueiaMudancasDePerfilECondominioEmAbertoSemBloquearDemaisCampos(String estado) throws Exception {
		long id = cadastrar(RECEBEDOR);
		jdbc.update("UPDATE solicitacoes SET status = ? WHERE id = ?", estado, id);
		var solicitante = dadosUsuario(SOLICITANTE, "SOLICITANTE", 1);
		var recebedor = dadosUsuario(RECEBEDOR, "RECEBEDOR", 1);
		alterarCadastral(SOLICITANTE, solicitante.deepCopy().put("condominioId", 2), 409);
		alterarCadastral(SOLICITANTE, solicitante.deepCopy().put("perfil", "RECEBEDOR"), 409);
		alterarCadastral(RECEBEDOR, recebedor.deepCopy().put("condominioId", 2), 409);
		alterarCadastral(RECEBEDOR, recebedor.deepCopy().put("perfil", "SOLICITANTE"), 409);
		alterarCadastral(RECEBEDOR, recebedor.put("nome", "Recebedor atualizado").put("disponivel", false), 200);
		assertThat(jdbc.queryForObject("SELECT nome FROM usuarios WHERE id = ?", String.class, RECEBEDOR))
				.isEqualTo("Recebedor atualizado");
	}

	@ParameterizedTest
	@ValueSource(strings = { "RECUSADA", "CONCLUIDA" })
	void historicoPermiteMudancaCadastralMasImpedeExcluirAmbosOsParticipantes(String estado) throws Exception {
		long id = cadastrar(RECEBEDOR);
		jdbc.update("UPDATE solicitacoes SET status = ? WHERE id = ?", estado, id);
		alterarCadastral(RECEBEDOR, dadosUsuario(RECEBEDOR, "SOLICITANTE", 2), 200);
		mvc.perform(get(ROTA + "/{id}", id).with(pessoa(RECEBEDOR, PerfilUsuario.SOLICITANTE)))
				.andExpect(status().isOk());
		for (long participante : new long[] { SOLICITANTE, RECEBEDOR }) {
			mvc.perform(delete(ROTA_USUARIOS + "/{id}", participante).with(admin()).with(csrf()))
					.andExpect(status().isConflict()).andExpect(jsonPath("$.erro").value("usuario_com_vinculos"));
		}
		assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM solicitacoes WHERE id = ?", Integer.class, id))
				.isEqualTo(1);
	}

	@Test
	void restringePapeisPreservaCsrfETrataSessaoExpirada() throws Exception {
		long id = cadastrar(RECEBEDOR);
		mvc.perform(get(ROTA)).andExpect(status().isUnauthorized());
		mvc.perform(get(ROTA).with(admin())).andExpect(status().isForbidden());
		mvc.perform(get(ROTA + "/recebedores-disponiveis").with(recebedor())).andExpect(status().isForbidden());
		mvc.perform(head(ROTA + "/recebedores-disponiveis").with(recebedor())).andExpect(status().isForbidden());
		mvc.perform(comDados(post(ROTA), dados(RECEBEDOR)).with(recebedor()).with(csrf()))
				.andExpect(status().isForbidden());
		mvc.perform(acao(id, "aceitar").with(solicitante())).andExpect(status().isForbidden());
		mvc.perform(acao(id, "confirmar-retirada").with(recebedor())).andExpect(status().isForbidden());
		for (var escrita : new MockHttpServletRequestBuilder[] {
				comDados(post(ROTA), dados(RECEBEDOR)), comDados(put(ROTA + "/{id}", id), dados(RECEBEDOR)),
				delete(ROTA + "/{id}", id) }) {
			mvc.perform(escrita.with(solicitante())).andExpect(status().isForbidden());
		}
		mvc.perform(post(ROTA + "/{id}/aceitar", id).with(recebedor())).andExpect(status().isForbidden());
		var login = mvc.perform(post("/api/auth/login").with(csrf()).contentType(MediaType.APPLICATION_FORM_URLENCODED)
				.param("username", email(SOLICITANTE)).param("password", SENHA))
				.andExpect(status().isOk()).andReturn();
		var sessao = (MockHttpSession) login.getRequest().getSession(false);
		mvc.perform(get(ROTA).session(sessao)).andExpect(status().isOk());
		jdbc.update("UPDATE usuarios SET ativo = FALSE WHERE id = ?", SOLICITANTE);
		mvc.perform(get(ROTA).session(sessao)).andExpect(status().isUnauthorized())
				.andExpect(jsonPath("$.erro").value("sessao_invalida"));
		assertThat(sessao.isInvalid()).isTrue();
		mvc.perform(comDados(post(ROTA), dados(RECEBEDOR)).with(solicitante()).with(csrf()))
				.andExpect(status().isUnauthorized());
	}

	@ParameterizedTest
	@ValueSource(strings = { "recusar", "editar", "excluir" })
	void concorrenteAguardaAceiteEReavaliaEstadoAposCommit(String operacao) throws Exception {
		long id = cadastrar(RECEBEDOR);
		var executor = Executors.newSingleThreadExecutor();
		var transacao = transacoes.getTransaction(new DefaultTransactionDefinition());
		try {
			service.aceitar(RECEBEDOR, id);
			var concorrente = executor.submit(() -> {
				var pedido = switch (operacao) {
					case "recusar" -> acao(id, "recusar").with(recebedor());
					case "editar" -> comDados(put(ROTA + "/{id}", id), dados(RECEBEDOR)
							.put("descricao", "Edição concorrente")).with(solicitante()).with(csrf());
					default -> delete(ROTA + "/{id}", id).with(solicitante()).with(csrf());
				};
				return mvc.perform(pedido).andReturn().getResponse();
			});
			aguardarBloqueioConcorrente();
			transacoes.commit(transacao);
			var resposta = concorrente.get(5, TimeUnit.SECONDS);
			assertThat(resposta.getStatus()).isEqualTo(409);
			assertThat(json.readTree(resposta.getContentAsByteArray()).get("erro").asText()).isEqualTo("estado_invalido");
			assertThat(jdbc.queryForMap("SELECT status, descricao FROM solicitacoes WHERE id = ?", id))
					.containsEntry("STATUS", "ACEITA").containsEntry("DESCRICAO", "Uma encomenda");
		} finally {
			if (!transacao.isCompleted()) {
				transacoes.rollback(transacao);
			}
			executor.shutdownNow();
		}
	}

	private void aguardarBloqueioConcorrente() throws InterruptedException {
		long limite = System.nanoTime() + TimeUnit.SECONDS.toNanos(3);
		do {
			Integer aguardando = jdbc.queryForObject("""
					SELECT COUNT(*) FROM INFORMATION_SCHEMA.SESSIONS
					WHERE BLOCKER_ID = SESSION_ID()
					""", Integer.class);
			if (aguardando != null && aguardando > 0) {
				return;
			}
			TimeUnit.MILLISECONDS.sleep(10);
		} while (System.nanoTime() < limite);
		fail("A operação concorrente não chegou ao bloqueio mantido pelo aceite.");
	}

	private long cadastrar(long recebedorId) throws Exception {
		var resposta = mvc.perform(comDados(post(ROTA), dados(recebedorId)).with(solicitante()).with(csrf()))
				.andExpect(status().isCreated()).andExpect(header().exists("Location")).andReturn().getResponse();
		return json.readTree(resposta.getContentAsByteArray()).get("id").asLong();
	}

	private void criarUsuario(long id, String perfil, Integer condominio, boolean ativo, boolean disponivel) {
		jdbc.update("""
				INSERT INTO usuarios (id, nome, email, senha_hash, perfil, condominio_id, data_nascimento,
				     ativo, disponivel, criado_em)
				VALUES (?, ?, ?, ?, ?, ?, DATE '1950-01-01', ?, ?, CURRENT_TIMESTAMP)
				""", id, nome(id), email(id), hash, perfil, condominio, ativo, disponivel);
	}

	private void alterarCadastral(long id, ObjectNode dados, int codigo) throws Exception {
		var retorno = mvc.perform(comDados(put(ROTA_USUARIOS + "/{id}", id), dados).with(admin()).with(csrf()))
				.andExpect(status().is(codigo));
		if (codigo == 409) {
			retorno.andExpect(jsonPath("$.erro").value("usuario_com_solicitacoes_abertas"));
		}
	}

	private ObjectNode dados(long recebedorId) {
		return json.createObjectNode().put("recebedorId", recebedorId).put("descricao", "Uma encomenda");
	}

	private ObjectNode dadosUsuario(long id, String perfil, int condominio) {
		return json.createObjectNode().put("nome", nome(id)).put("email", email(id)).put("perfil", perfil)
				.put("condominioId", condominio).put("dataNascimento", "1950-01-01")
				.put("disponivel", true).put("ativo", true);
	}

	private static MockHttpServletRequestBuilder comDados(MockHttpServletRequestBuilder pedido, ObjectNode dados) {
		return pedido.contentType(MediaType.APPLICATION_JSON).content(dados.toString());
	}

	private static MockHttpServletRequestBuilder acao(long id, String acao) {
		return post(ROTA + "/{id}/" + acao, id).with(csrf());
	}

	private RequestPostProcessor solicitante() {
		return pessoa(SOLICITANTE, PerfilUsuario.SOLICITANTE);
	}

	private RequestPostProcessor recebedor() {
		return pessoa(RECEBEDOR, PerfilUsuario.RECEBEDOR);
	}

	private RequestPostProcessor admin() {
		return pessoa(ADMIN, PerfilUsuario.ADMINISTRADOR);
	}

	private RequestPostProcessor pessoa(long id, PerfilUsuario perfil) {
		return user(new UsuarioAutenticado(id, nome(id), email(id), hash, perfil, true));
	}

	private static String nome(long id) {
		return "Pessoa " + id;
	}

	private static String email(long id) {
		return "pessoa" + id + "@example.test";
	}
}
