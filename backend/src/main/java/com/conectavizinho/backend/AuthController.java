package com.conectavizinho.backend;

import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.conectavizinho.backend.model.PerfilUsuario;
import com.conectavizinho.backend.security.UsuarioAutenticado;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

	@GetMapping("/csrf")
	public CsrfResponse csrf(CsrfToken csrfToken) {
		return new CsrfResponse(csrfToken.getToken(), csrfToken.getHeaderName(), csrfToken.getParameterName());
	}

	@GetMapping("/me")
	public UsuarioResponse me(@AuthenticationPrincipal UsuarioAutenticado usuario) {
		return new UsuarioResponse(usuario.id(), usuario.nome(), usuario.perfil());
	}

	public record CsrfResponse(String token, String headerName, String parameterName) {
	}

	public record UsuarioResponse(Long id, String nome, PerfilUsuario perfil) {
	}
}
