package com.conectavizinho.backend;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfSystemProperty;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.json.JsonCompareMode;
import org.springframework.test.web.servlet.MockMvc;

@SpringBootTest
@AutoConfigureMockMvc
@EnabledIfSystemProperty(named = "mysql.integration", matches = "true")
class MySqlConnectivityTest {

	@Autowired
	private JdbcTemplate jdbcTemplate;

	@Autowired
	private MockMvc mockMvc;

	@Test
	void shouldConnectToConectaVizinhoDatabase() throws Exception {
		assertThat(jdbcTemplate.queryForObject("SELECT DATABASE()", String.class))
				.isEqualTo("conectavizinho");

		mockMvc.perform(get("/api/db-health"))
				.andExpect(status().isOk())
				.andExpect(content().json("{\"status\":\"ok\"}", JsonCompareMode.STRICT));
	}
}
