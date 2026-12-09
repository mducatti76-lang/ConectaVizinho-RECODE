package com.conectavizinho.backend.security;

import java.io.IOException;

import org.springframework.boot.autoconfigure.condition.ConditionalOnWebApplication;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.config.annotation.ObjectPostProcessor;
import org.springframework.security.authentication.dao.DaoAuthenticationProvider;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.access.AccessDeniedHandler;
import org.springframework.security.web.csrf.CsrfFilter;
import org.springframework.security.web.csrf.HttpSessionCsrfTokenRepository;
import org.springframework.security.web.context.SecurityContextHolderFilter;

import com.conectavizinho.backend.RecebedorDisponibilidadeController;
import com.conectavizinho.backend.repository.UsuarioRepository;

import jakarta.servlet.http.HttpServletResponse;

@Configuration
public class SecurityConfig {

	private static final String SOLICITACOES = "/api/solicitacoes";

	@Bean
	PasswordEncoder passwordEncoder() {
		return new BCryptPasswordEncoder();
	}

	@Bean
	@ConditionalOnWebApplication(type = ConditionalOnWebApplication.Type.SERVLET)
	SecurityFilterChain securityFilterChain(
			HttpSecurity http,
			UserDetailsService userDetailsService,
			PasswordEncoder passwordEncoder,
			UsuarioRepository usuarioRepository) throws Exception {
		HttpSessionCsrfTokenRepository csrfTokenRepository = new HttpSessionCsrfTokenRepository();
		AccessDeniedHandler jsonAccessDeniedHandler = (request, response, exception) ->
				writeJson(response, HttpStatus.FORBIDDEN, "{\"erro\":\"acesso_negado\"}");
		DaoAuthenticationProvider authenticationProvider = new DaoAuthenticationProvider(userDetailsService);
		authenticationProvider.setPasswordEncoder(passwordEncoder);

		http
				.authenticationProvider(authenticationProvider)
				.addFilterAfter(new SessaoUsuarioAtualFilter(usuarioRepository), SecurityContextHolderFilter.class)
				.csrf(csrf -> csrf
						.csrfTokenRepository(csrfTokenRepository)
						.withObjectPostProcessor(new ObjectPostProcessor<CsrfFilter>() {
							@Override
							public <O extends CsrfFilter> O postProcess(O filter) {
								filter.setAccessDeniedHandler(jsonAccessDeniedHandler);
								return filter;
							}
						}))
				.sessionManagement(session -> session
						.sessionCreationPolicy(SessionCreationPolicy.IF_REQUIRED)
						.sessionFixation(fixation -> fixation.changeSessionId()))
				.authorizeHttpRequests(authorize -> authorize
						.requestMatchers("/api/health", "/api/db-health", "/api/auth/csrf").permitAll()
						.requestMatchers("/api/auth/login").permitAll()
						.requestMatchers("/api/admin/**").hasRole("ADMINISTRADOR")
						.requestMatchers(RecebedorDisponibilidadeController.ROTA).hasRole("RECEBEDOR")
						.requestMatchers(SOLICITACOES + "/recebedores-disponiveis").hasRole("SOLICITANTE")
						.requestMatchers(HttpMethod.POST, SOLICITACOES, SOLICITACOES + "/*/confirmar-retirada")
								.hasRole("SOLICITANTE")
						.requestMatchers(HttpMethod.PUT, SOLICITACOES + "/*").hasRole("SOLICITANTE")
						.requestMatchers(HttpMethod.DELETE, SOLICITACOES + "/*").hasRole("SOLICITANTE")
						.requestMatchers(HttpMethod.POST, SOLICITACOES + "/*/aceitar", SOLICITACOES + "/*/recusar",
								SOLICITACOES + "/*/confirmar-recebimento").hasRole("RECEBEDOR")
						.requestMatchers(SOLICITACOES, SOLICITACOES + "/**").hasAnyRole("SOLICITANTE", "RECEBEDOR")
						.anyRequest().authenticated())
				.exceptionHandling(exceptions -> exceptions
						.authenticationEntryPoint((request, response, exception) ->
								writeJson(response, HttpStatus.UNAUTHORIZED, "{\"erro\":\"nao_autenticado\"}"))
						.accessDeniedHandler(jsonAccessDeniedHandler))
				.formLogin(form -> form
						.loginProcessingUrl("/api/auth/login")
						.successHandler((request, response, authentication) ->
								writeJson(response, HttpStatus.OK, "{\"autenticado\":true}"))
						.failureHandler((request, response, exception) ->
								writeJson(response, HttpStatus.UNAUTHORIZED, "{\"erro\":\"credenciais_invalidas\"}"))
						.permitAll())
				.logout(logout -> logout
						.logoutUrl("/api/auth/logout")
						.invalidateHttpSession(true)
						.clearAuthentication(true)
						.deleteCookies("JSESSIONID")
						.logoutSuccessHandler((request, response, authentication) ->
								writeJson(response, HttpStatus.OK, "{\"autenticado\":false}")));

		return http.build();
	}

	private static void writeJson(HttpServletResponse response, HttpStatus status, String body)
			throws IOException {
		response.setStatus(status.value());
		response.setCharacterEncoding("UTF-8");
		response.setContentType(MediaType.APPLICATION_JSON_VALUE);
		response.getWriter().write(body);
	}
}
