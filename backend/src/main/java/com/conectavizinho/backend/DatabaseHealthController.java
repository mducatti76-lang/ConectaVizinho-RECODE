package com.conectavizinho.backend;

import java.util.Map;

import org.springframework.dao.DataAccessException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class DatabaseHealthController {

	private final JdbcTemplate jdbcTemplate;

	public DatabaseHealthController(JdbcTemplate jdbcTemplate) {
		this.jdbcTemplate = jdbcTemplate;
	}

	@GetMapping("/api/db-health")
	public ResponseEntity<Map<String, String>> databaseHealth() {
		try {
			Integer result = jdbcTemplate.queryForObject("SELECT 1", Integer.class);
			if (Integer.valueOf(1).equals(result)) {
				return ResponseEntity.ok(Map.of("status", "ok"));
			}
		} catch (DataAccessException exception) {
			// A resposta pública contém somente o estado da conexão.
		}
		return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
				.body(Map.of("status", "unavailable"));
	}
}
