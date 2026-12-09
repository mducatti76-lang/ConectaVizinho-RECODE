package com.conectavizinho.backend;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import com.conectavizinho.backend.repository.UsuarioRepository;
import com.conectavizinho.backend.security.SecurityConfig;
import com.conectavizinho.backend.security.UsuarioUserDetailsService;

@WebMvcTest(HealthController.class)
@Import({ SecurityConfig.class, UsuarioUserDetailsService.class })
class HealthControllerTest {

	@Autowired
	private MockMvc mockMvc;

	@MockitoBean
	private UsuarioRepository usuarioRepository;

	@Test
	void shouldReturnApplicationHealth() throws Exception {
		mockMvc.perform(get("/api/health"))
				.andExpect(status().isOk())
				.andExpect(content().contentTypeCompatibleWith("application/json"))
				.andExpect(jsonPath("$.status").value("ok"))
				.andExpect(jsonPath("$.app").value("ConectaVizinho"));
	}
}
