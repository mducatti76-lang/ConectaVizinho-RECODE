package com.conectavizinho.backend;

import static org.mockito.BDDMockito.given;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.CannotGetJdbcConnectionException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.json.JsonCompareMode;
import org.springframework.test.web.servlet.MockMvc;

import com.conectavizinho.backend.repository.UsuarioRepository;
import com.conectavizinho.backend.security.SecurityConfig;
import com.conectavizinho.backend.security.UsuarioUserDetailsService;

@WebMvcTest(DatabaseHealthController.class)
@Import({ SecurityConfig.class, UsuarioUserDetailsService.class })
class DatabaseHealthControllerTest {

	@Autowired
	private MockMvc mockMvc;

	@MockitoBean
	private JdbcTemplate jdbcTemplate;

	@MockitoBean
	private UsuarioRepository usuarioRepository;

	@Test
	void shouldReportSuccessfulQuery() throws Exception {
		given(jdbcTemplate.queryForObject("SELECT 1", Integer.class)).willReturn(1);

		mockMvc.perform(get("/api/db-health"))
				.andExpect(status().isOk())
				.andExpect(content().json("{\"status\":\"ok\"}", JsonCompareMode.STRICT));
	}

	@Test
	void shouldReportUnavailableWithoutExposingErrorDetails() throws Exception {
		given(jdbcTemplate.queryForObject("SELECT 1", Integer.class))
				.willThrow(new CannotGetJdbcConnectionException("Internal connection error"));

		mockMvc.perform(get("/api/db-health"))
				.andExpect(status().isServiceUnavailable())
				.andExpect(content().json("{\"status\":\"unavailable\"}", JsonCompareMode.STRICT));
	}
}
