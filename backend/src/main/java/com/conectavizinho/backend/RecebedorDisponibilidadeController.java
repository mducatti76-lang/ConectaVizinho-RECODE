package com.conectavizinho.backend;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import com.conectavizinho.backend.model.PerfilUsuario;
import com.conectavizinho.backend.model.Usuario;
import com.conectavizinho.backend.repository.UsuarioRepository;
import com.conectavizinho.backend.security.UsuarioAutenticado;

@RestController
public class RecebedorDisponibilidadeController {

	public static final String ROTA = "/api/recebedor/disponibilidade";

	private final UsuarioRepository usuarios;

	public RecebedorDisponibilidadeController(UsuarioRepository usuarios) {
		this.usuarios = usuarios;
	}

	@GetMapping(ROTA)
	public DisponibilidadeResponse consultar(@AuthenticationPrincipal UsuarioAutenticado autenticado) {
		Usuario recebedor = usuarios.findById(autenticado.id())
				.filter(usuario -> usuario.isAtivo() && usuario.getPerfil() == PerfilUsuario.RECEBEDOR)
				.orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED));
		return new DisponibilidadeResponse(recebedor.isDisponivel(), recebedor.getSugestaoHorarios());
	}

	public record DisponibilidadeResponse(boolean disponivel, String sugestaoHorarios) {
	}
}
