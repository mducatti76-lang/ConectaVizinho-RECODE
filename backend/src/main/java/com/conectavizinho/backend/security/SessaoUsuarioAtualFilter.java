package com.conectavizinho.backend.security;

import java.io.IOException;
import java.nio.charset.StandardCharsets;

import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.filter.OncePerRequestFilter;

import com.conectavizinho.backend.model.Usuario;
import com.conectavizinho.backend.repository.UsuarioRepository;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpSession;

public class SessaoUsuarioAtualFilter extends OncePerRequestFilter {

	private final UsuarioRepository usuarios;

	public SessaoUsuarioAtualFilter(UsuarioRepository usuarios) {
		this.usuarios = usuarios;
	}

	@Override
	protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain filterChain)
			throws ServletException, IOException {
		Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
		if (authentication == null || !(authentication.getPrincipal() instanceof UsuarioAutenticado autenticado)) {
			filterChain.doFilter(request, response);
			return;
		}

		Usuario atual = usuarios.findById(autenticado.id()).orElse(null);
		if (atual == null || !sessaoContinuaValida(autenticado, atual)) {
			HttpSession session = request.getSession(false);
			if (session != null) {
				session.invalidate();
			}
			SecurityContextHolder.clearContext();
			response.setStatus(HttpStatus.UNAUTHORIZED.value());
			response.setCharacterEncoding(StandardCharsets.UTF_8.name());
			response.setContentType(MediaType.APPLICATION_JSON_VALUE);
			response.getWriter().write("{\"erro\":\"sessao_invalida\"}");
			return;
		}

		filterChain.doFilter(request, response);
	}

	private static boolean sessaoContinuaValida(UsuarioAutenticado autenticado, Usuario atual) {
		return atual.isAtivo()
				&& atual.getPerfil() == autenticado.perfil()
				&& atual.getEmail().equals(autenticado.email())
				&& atual.getSenhaHash().equals(autenticado.senhaHash());
	}
}
