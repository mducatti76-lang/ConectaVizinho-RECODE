package com.conectavizinho.backend;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.not;
import static org.mockito.BDDMockito.given;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.Optional;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.security.web.csrf.HttpSessionCsrfTokenRepository;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.mock.web.MockHttpSession;

import com.conectavizinho.backend.model.PerfilUsuario;
import com.conectavizinho.backend.model.Usuario;
import com.conectavizinho.backend.repository.UsuarioRepository;
import com.conectavizinho.backend.security.SecurityConfig;
import com.conectavizinho.backend.security.UsuarioUserDetailsService;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;

@WebMvcTest({ AuthController.class, HealthController.class, DatabaseHealthController.class })
@Import({ SecurityConfig.class, UsuarioUserDetailsService.class })
class SecurityIntegrationTest {

	private static final String EMAIL = "morador@example.com";
	private static final String SENHA = "senha-segura-de-teste";

	@Autowired
	private MockMvc mockMvc;

	@Autowired
	private ObjectMapper objectMapper;

	@Autowired
	private PasswordEncoder passwordEncoder;

	@MockitoBean
	private UsuarioRepository usuarioRepository;

	@MockitoBean
	private JdbcTemplate jdbcTemplate;

	@Test
	void endpointsDeSaudeContinuamPublicos() throws Exception {
		given(jdbcTemplate.queryForObject("SELECT 1", Integer.class)).willReturn(1);

		mockMvc.perform(get("/api/health"))
				.andExpect(status().isOk());
		mockMvc.perform(get("/api/db-health"))
				.andExpect(status().isOk());
	}

	@Test
	void usuarioNaoAutenticadoNaoAcessaRotaProtegida() throws Exception {
		mockMvc.perform(get("/api/auth/me"))
				.andExpect(status().isUnauthorized())
				.andExpect(content().json("{\"erro\":\"nao_autenticado\"}"));
	}

	@Test
	void usuarioSemPerfilAdministrativoRecebeForbidden() throws Exception {
		mockMvc.perform(get("/api/admin/futura").with(user("morador").roles("SOLICITANTE")))
				.andExpect(status().isForbidden())
				.andExpect(content().json("{\"erro\":\"acesso_negado\"}"));
	}

	@Test
	void requisicoesPostSemCsrfSaoRejeitadas() throws Exception {
		mockMvc.perform(post("/api/auth/login")
					.contentType(MediaType.APPLICATION_FORM_URLENCODED)
					.param("username", EMAIL)
					.param("password", SENHA))
				.andExpect(status().isForbidden())
				.andExpect(content().json("{\"erro\":\"acesso_negado\"}"));

		mockMvc.perform(post("/api/auth/logout").with(user("morador")))
				.andExpect(status().isForbidden());
	}

	@Test
	void credenciaisInvalidasSaoRejeitadasSemExporDetalhes() throws Exception {
		CsrfContext csrf = obterCsrf(null);
		Usuario usuario = usuario(true);
		given(usuarioRepository.findByEmail(EMAIL)).willReturn(Optional.of(usuario));

		mockMvc.perform(post("/api/auth/login")
					.session(csrf.session())
					.header(csrf.headerName(), csrf.token())
					.contentType(MediaType.APPLICATION_FORM_URLENCODED)
					.param("username", EMAIL)
					.param("password", "senha-incorreta"))
				.andExpect(status().isUnauthorized())
				.andExpect(content().json("{\"erro\":\"credenciais_invalidas\"}"))
				.andExpect(content().string(not(containsString("senha_hash"))))
				.andExpect(content().string(not(containsString("$2"))));
	}

	@Test
	void usuarioInativoNaoPodeAutenticar() throws Exception {
		CsrfContext csrf = obterCsrf(null);
		Usuario usuario = usuario(false);
		given(usuarioRepository.findByEmail(EMAIL)).willReturn(Optional.of(usuario));

		mockMvc.perform(post("/api/auth/login")
					.session(csrf.session())
					.header(csrf.headerName(), csrf.token())
					.contentType(MediaType.APPLICATION_FORM_URLENCODED)
					.param("username", EMAIL)
					.param("password", SENHA))
				.andExpect(status().isUnauthorized())
				.andExpect(content().json("{\"erro\":\"credenciais_invalidas\"}"));
	}

	@Test
	void fluxoLoginMeRenovacaoCsrfELogoutFunciona() throws Exception {
		CsrfContext csrfAntesLogin = obterCsrf(null);
		String sessionIdAntesLogin = csrfAntesLogin.session().getId();
		Usuario usuario = usuario(true);
		given(usuarioRepository.findByEmail(EMAIL)).willReturn(Optional.of(usuario));
		given(usuarioRepository.findById(42L)).willReturn(Optional.of(usuario));

		MvcResult login = mockMvc.perform(post("/api/auth/login")
					.session(csrfAntesLogin.session())
					.header(csrfAntesLogin.headerName(), csrfAntesLogin.token())
					.contentType(MediaType.APPLICATION_FORM_URLENCODED)
					.param("username", "  MORADOR@EXAMPLE.COM ")
					.param("password", SENHA))
				.andExpect(status().isOk())
				.andExpect(content().json("{\"autenticado\":true}"))
				.andExpect(content().string(not(containsString("senha"))))
				.andReturn();

		MockHttpSession sessaoAutenticada = (MockHttpSession) login.getRequest().getSession(false);
		assertThat(sessaoAutenticada.getId()).isNotEqualTo(sessionIdAntesLogin);
		SecurityContext contexto = (SecurityContext) sessaoAutenticada.getAttribute("SPRING_SECURITY_CONTEXT");
		assertThat(contexto.getAuthentication().getPrincipal().toString()).doesNotContain("senhaHash", "$2");
		verify(usuarioRepository).findByEmail(EMAIL);

		mockMvc.perform(get("/api/auth/me").session(sessaoAutenticada))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.id").value(42))
				.andExpect(jsonPath("$.nome").value("Morador de Teste"))
				.andExpect(jsonPath("$.perfil").value("SOLICITANTE"))
				.andExpect(jsonPath("$.email").doesNotExist())
				.andExpect(jsonPath("$.senhaHash").doesNotExist());

		CsrfContext csrfDepoisLogin = obterCsrf(sessaoAutenticada);
		assertThat(csrfDepoisLogin.repositoryToken()).isNotEqualTo(csrfAntesLogin.repositoryToken());

		mockMvc.perform(post("/api/auth/logout")
					.session(sessaoAutenticada)
					.header(csrfDepoisLogin.headerName(), csrfDepoisLogin.token()))
				.andExpect(status().isOk())
				.andExpect(content().json("{\"autenticado\":false}"));

		assertThat(sessaoAutenticada.isInvalid()).isTrue();
		CsrfContext csrfDepoisLogout = obterCsrf(null);
		assertThat(csrfDepoisLogout.repositoryToken()).isNotEqualTo(csrfDepoisLogin.repositoryToken());
		mockMvc.perform(get("/api/auth/me"))
				.andExpect(status().isUnauthorized());
	}

	private CsrfContext obterCsrf(MockHttpSession session) throws Exception {
		var request = get("/api/auth/csrf");
		if (session != null) {
			request.session(session);
		}

		MvcResult result = mockMvc.perform(request)
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.token").isNotEmpty())
				.andExpect(jsonPath("$.headerName").value("X-CSRF-TOKEN"))
				.andReturn();

		JsonNode body = objectMapper.readTree(result.getResponse().getContentAsString());
		MockHttpSession csrfSession = (MockHttpSession) result.getRequest().getSession(false);
		String csrfAttributeName = HttpSessionCsrfTokenRepository.class.getName() + ".CSRF_TOKEN";
		CsrfToken repositoryToken = (CsrfToken) csrfSession.getAttribute(csrfAttributeName);
		return new CsrfContext(
				csrfSession,
				body.get("token").asText(),
				body.get("headerName").asText(),
				repositoryToken.getToken());
	}

	private Usuario usuario(boolean ativo) {
		Usuario usuario = mock(Usuario.class);
		given(usuario.getId()).willReturn(42L);
		given(usuario.getNome()).willReturn("Morador de Teste");
		given(usuario.getEmail()).willReturn(EMAIL);
		given(usuario.getSenhaHash()).willReturn(passwordEncoder.encode(SENHA));
		given(usuario.getPerfil()).willReturn(PerfilUsuario.SOLICITANTE);
		given(usuario.isAtivo()).willReturn(ativo);
		return usuario;
	}

	private record CsrfContext(
			MockHttpSession session,
			String token,
			String headerName,
			String repositoryToken) {
	}
}
