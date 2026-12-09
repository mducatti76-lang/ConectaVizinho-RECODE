package com.conectavizinho.backend.security;

import java.util.Collection;
import java.util.List;

import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.userdetails.UserDetails;

import com.conectavizinho.backend.model.PerfilUsuario;
import com.fasterxml.jackson.annotation.JsonIgnore;

public record UsuarioAutenticado(
		Long id,
		String nome,
		String email,
		@JsonIgnore String senhaHash,
		PerfilUsuario perfil,
		boolean ativo) implements UserDetails {

	@Override
	public Collection<? extends GrantedAuthority> getAuthorities() {
		return List.of(new SimpleGrantedAuthority("ROLE_" + perfil.name()));
	}

	@Override
	@JsonIgnore
	public String getPassword() {
		return senhaHash;
	}

	@Override
	public String getUsername() {
		return email;
	}

	@Override
	public boolean isEnabled() {
		return ativo;
	}

	@Override
	public String toString() {
		return "UsuarioAutenticado[id=" + id + ", nome=" + nome + ", email=" + email + ", perfil=" + perfil
				+ ", ativo=" + ativo + "]";
	}
}
