package com.conectavizinho.backend.security;

import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.conectavizinho.backend.model.Usuario;
import com.conectavizinho.backend.repository.UsuarioRepository;

@Service
public class UsuarioUserDetailsService implements UserDetailsService {

	private final UsuarioRepository usuarioRepository;

	public UsuarioUserDetailsService(UsuarioRepository usuarioRepository) {
		this.usuarioRepository = usuarioRepository;
	}

	@Override
	@Transactional(readOnly = true)
	public UserDetails loadUserByUsername(String email) throws UsernameNotFoundException {
		String emailNormalizado = Usuario.normalizarEmail(email);
		Usuario usuario = usuarioRepository.findByEmail(emailNormalizado)
				.orElseThrow(() -> new UsernameNotFoundException("Credenciais invalidas"));

		return new UsuarioAutenticado(
				usuario.getId(),
				usuario.getNome(),
				usuario.getEmail(),
				usuario.getSenhaHash(),
				usuario.getPerfil(),
				usuario.isAtivo());
	}
}
