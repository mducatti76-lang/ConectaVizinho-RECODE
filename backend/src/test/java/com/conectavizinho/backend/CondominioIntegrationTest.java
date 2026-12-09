package com.conectavizinho.backend;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;

@SpringBootTest(properties = {
		"spring.datasource.url=jdbc:h2:mem:condominios_crud;MODE=MySQL;DB_CLOSE_DELAY=-1",
		"spring.datasource.driver-class-name=org.h2.Driver",
		"spring.datasource.username=sa",
		"spring.datasource.password=",
		"spring.jpa.database-platform=org.hibernate.dialect.H2Dialect",
		"spring.jpa.hibernate.ddl-auto=create-drop"
})
@AutoConfigureMockMvc
class CondominioIntegrationTest {

	private static final String ROTA = "/api/admin/condominios";
	private static final String DADOS = """
			{
				"nome": "Residencial Ipê",
				"cep": "01234567",
				"logradouro": "Rua das Flores",
				"numero": "20-B",
				"bairro": "Centro",
				"cidade": "São Paulo",
				"uf": "sp"
			}
			""";

	@Autowired
	private MockMvc mockMvc;

	@Autowired
	private ObjectMapper json;

	@Autowired
	private JdbcTemplate jdbc;

	@BeforeEach
	void limparBancoEmMemoria() {
		jdbc.update("DELETE FROM usuarios");
		jdbc.update("DELETE FROM condominios");
	}

	@Test
	void cadastraERetornaLocalizacaoDoCondominio() throws Exception {
		MvcResult resultado = mockMvc.perform(post(ROTA).with(user("admin").roles("ADMINISTRADOR")).with(csrf())
						.contentType(MediaType.APPLICATION_JSON).content(DADOS))
				.andExpect(status().isCreated())
				.andExpect(header().exists(HttpHeaders.LOCATION))
				.andExpect(jsonPath("$.id").isNumber())
				.andExpect(jsonPath("$.nome").value("Residencial Ipê"))
				.andExpect(jsonPath("$.cep").value("01234567"))
				.andExpect(jsonPath("$.logradouro").value("Rua das Flores"))
				.andExpect(jsonPath("$.numero").value("20-B"))
				.andExpect(jsonPath("$.bairro").value("Centro"))
				.andExpect(jsonPath("$.cidade").value("São Paulo"))
				.andExpect(jsonPath("$.uf").value("SP"))
				.andReturn();

		long id = idDaResposta(resultado);
		assertThat(resultado.getResponse().getHeader(HttpHeaders.LOCATION)).isEqualTo(ROTA + "/" + id);
		assertThat(jdbc.queryForObject("SELECT cep FROM condominios WHERE id = ?", String.class, id))
				.isEqualTo("01234567");
	}

	@Test
	void listaEConsultaCondominios() throws Exception {
		long primeiro = cadastrarCondominio(DADOS);
		long segundo = cadastrarCondominio(DADOS.replace("Residencial Ipê", "Residencial Cedro"));

		mockMvc.perform(get(ROTA).with(user("admin").roles("ADMINISTRADOR")))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.length()").value(2))
				.andExpect(jsonPath("$[0].id").value(primeiro))
				.andExpect(jsonPath("$[1].id").value(segundo));
		mockMvc.perform(get(ROTA + "/{id}", segundo).with(user("admin").roles("ADMINISTRADOR")))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.nome").value("Residencial Cedro"));
	}

	@Test
	void atualizaInformacoesNoBanco() throws Exception {
		long id = cadastrarCondominio(DADOS);
		ObjectNode alterados = json.readValue(DADOS, ObjectNode.class)
				.put("nome", "Residencial Atualizado").put("cep", "87654321").put("uf", "rj");

		mockMvc.perform(put(ROTA + "/{id}", id).with(user("admin").roles("ADMINISTRADOR")).with(csrf())
						.contentType(MediaType.APPLICATION_JSON).content(alterados.toString()))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.id").value(id))
				.andExpect(jsonPath("$.cep").value("87654321"))
				.andExpect(jsonPath("$.uf").value("RJ"));
		assertThat(jdbc.queryForObject("SELECT nome FROM condominios WHERE id = ?", String.class, id))
				.isEqualTo("Residencial Atualizado");
		assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM condominios", Integer.class)).isEqualTo(1);
	}

	@Test
	void excluiCondominioSemVinculos() throws Exception {
		long id = cadastrarCondominio(DADOS);

		mockMvc.perform(delete(ROTA + "/{id}", id).with(user("admin").roles("ADMINISTRADOR")).with(csrf()))
				.andExpect(status().isNoContent())
				.andExpect(content().string(""));
		assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM condominios WHERE id = ?", Integer.class, id)).isZero();
	}

	@Test
	void bloqueiaExclusaoComUsuarioVinculadoMesmoInativo() throws Exception {
		long id = cadastrarCondominio(DADOS);
		jdbc.update("""
				INSERT INTO usuarios (condominio_id, nome, email, senha_hash, perfil, data_nascimento,
				    disponivel, ativo, criado_em)
				VALUES (?, 'Morador de teste', 'morador@example.test', 'hash-ficticio',
				    'SOLICITANTE', DATE '1980-01-01', FALSE, FALSE, CURRENT_TIMESTAMP)
				""", id);

		mockMvc.perform(delete(ROTA + "/{id}", id).with(user("admin").roles("ADMINISTRADOR")).with(csrf()))
				.andExpect(status().isConflict())
				.andExpect(jsonPath("$.erro").value("condominio_com_usuarios_vinculados"))
				.andExpect(jsonPath("$.mensagem").value("Não é possível excluir um condomínio com usuários vinculados."));
		assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM condominios WHERE id = ?", Integer.class, id))
				.isEqualTo(1);
		assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM usuarios WHERE condominio_id = ?", Integer.class, id))
				.isEqualTo(1);
	}

	@Test
	void retorna404AoConsultarAtualizarOuExcluirIdInexistente() throws Exception {
		mockMvc.perform(get(ROTA + "/{id}", 9999).with(user("admin").roles("ADMINISTRADOR")))
				.andExpect(status().isNotFound())
				.andExpect(jsonPath("$.erro").value("condominio_nao_encontrado"));
		mockMvc.perform(put(ROTA + "/{id}", 9999).with(user("admin").roles("ADMINISTRADOR")).with(csrf())
						.contentType(MediaType.APPLICATION_JSON).content(DADOS))
				.andExpect(status().isNotFound());
		mockMvc.perform(delete(ROTA + "/{id}", 9999).with(user("admin").roles("ADMINISTRADOR")).with(csrf()))
				.andExpect(status().isNotFound());
	}

	@Test
	void rejeitaCamposObrigatoriosAusentes() throws Exception {
		mockMvc.perform(post(ROTA).with(user("admin").roles("ADMINISTRADOR")).with(csrf())
						.contentType(MediaType.APPLICATION_JSON).content("{}"))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.erro").value("dados_invalidos"))
				.andExpect(jsonPath("$.campos.nome").exists())
				.andExpect(jsonPath("$.campos.cep").exists())
				.andExpect(jsonPath("$.campos.logradouro").exists())
				.andExpect(jsonPath("$.campos.numero").exists())
				.andExpect(jsonPath("$.campos.bairro").exists())
				.andExpect(jsonPath("$.campos.cidade").exists())
				.andExpect(jsonPath("$.campos.uf").exists());
		assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM condominios", Integer.class)).isZero();
	}

	@Test
	void rejeitaCepEUfInvalidosETextoAcimaDoLimiteNoPut() throws Exception {
		long id = cadastrarCondominio(DADOS);
		ObjectNode invalidos = json.readValue(DADOS, ObjectNode.class)
				.put("cep", "12345-678").put("uf", "S1").put("nome", "A".repeat(151));

		mockMvc.perform(put(ROTA + "/{id}", id).with(user("admin").roles("ADMINISTRADOR")).with(csrf())
						.contentType(MediaType.APPLICATION_JSON).content(invalidos.toString()))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.campos.cep").exists())
				.andExpect(jsonPath("$.campos.uf").exists())
				.andExpect(jsonPath("$.campos.nome").exists());
		assertThat(jdbc.queryForObject("SELECT cep FROM condominios WHERE id = ?", String.class, id))
				.isEqualTo("01234567");
	}

	@Test
	void rejeitaJsonInvalidoComMensagemDaApi() throws Exception {
		mockMvc.perform(post(ROTA).with(user("admin").roles("ADMINISTRADOR")).with(csrf())
						.contentType(MediaType.APPLICATION_JSON).content("{"))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.erro").value("dados_invalidos"));
	}

	@Test
	void exigeAutenticacaoEPerfilAdministrador() throws Exception {
		mockMvc.perform(get(ROTA))
				.andExpect(status().isUnauthorized())
				.andExpect(jsonPath("$.erro").value("nao_autenticado"));
		mockMvc.perform(post(ROTA).with(csrf()).contentType(MediaType.APPLICATION_JSON).content(DADOS))
				.andExpect(status().isUnauthorized());
		mockMvc.perform(get(ROTA).with(user("morador").roles("SOLICITANTE")))
				.andExpect(status().isForbidden())
				.andExpect(jsonPath("$.erro").value("acesso_negado"));
		mockMvc.perform(delete(ROTA + "/{id}", 1).with(user("morador").roles("RECEBEDOR")).with(csrf()))
				.andExpect(status().isForbidden());
	}

	@Test
	void mantemCsrfObrigatorioNasOperacoesDeEscrita() throws Exception {
		mockMvc.perform(post(ROTA).with(user("admin").roles("ADMINISTRADOR"))
						.contentType(MediaType.APPLICATION_JSON).content(DADOS))
				.andExpect(status().isForbidden());
		mockMvc.perform(put(ROTA + "/{id}", 1).with(user("admin").roles("ADMINISTRADOR"))
						.contentType(MediaType.APPLICATION_JSON).content(DADOS))
				.andExpect(status().isForbidden());
		mockMvc.perform(delete(ROTA + "/{id}", 1).with(user("admin").roles("ADMINISTRADOR")))
				.andExpect(status().isForbidden());
	}

	private long cadastrarCondominio(String dados) throws Exception {
		MvcResult resultado = mockMvc.perform(post(ROTA).with(user("admin").roles("ADMINISTRADOR")).with(csrf())
						.contentType(MediaType.APPLICATION_JSON).content(dados))
				.andExpect(status().isCreated())
				.andReturn();
		return idDaResposta(resultado);
	}

	private long idDaResposta(MvcResult resultado) throws Exception {
		return json.readTree(resultado.getResponse().getContentAsByteArray()).get("id").asLong();
	}
}
