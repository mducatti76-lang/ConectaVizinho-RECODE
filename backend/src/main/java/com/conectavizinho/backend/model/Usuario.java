package com.conectavizinho.backend.model;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.Locale;

import com.fasterxml.jackson.annotation.JsonIgnore;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;

@Entity
@Table(name = "usuarios")
public class Usuario {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@ManyToOne(fetch = FetchType.LAZY)
	@JoinColumn(name = "condominio_id")
	private Condominio condominio;

	@Column(nullable = false, length = 150)
	private String nome;

	@Column(nullable = false, unique = true, length = 254)
	private String email;

	@Column(length = 20)
	private String celular;

	@Column(name = "senha_hash", nullable = false, length = 255)
	private String senhaHash;

	@Column(name = "data_nascimento")
	private LocalDate dataNascimento;

	@Enumerated(EnumType.STRING)
	@Column(nullable = false, length = 20)
	private PerfilUsuario perfil;

	@Column(length = 20)
	private String apartamento;

	@Column(length = 20)
	private String bloco;

	@Column(nullable = false)
	private boolean disponivel;

	@Column(name = "sugestao_horarios", length = 255)
	private String sugestaoHorarios;

	@Column(nullable = false)
	private boolean ativo;

	@Column(name = "criado_em", nullable = false, updatable = false)
	private LocalDateTime criadoEm;

	protected Usuario() {
	}

	public static Usuario novoMorador(Condominio condominio, String nome, String email, String celular,
			String senhaHash, LocalDate dataNascimento, PerfilUsuario perfil, String apartamento, String bloco,
			boolean disponivel, String sugestaoHorarios, boolean ativo) {
		Usuario usuario = new Usuario();
		usuario.atualizar(condominio, nome, email, celular, dataNascimento, perfil, apartamento, bloco, disponivel,
				sugestaoHorarios, ativo);
		usuario.senhaHash = senhaHash;
		return usuario;
	}

	public static Usuario novoAdministrador(String nome, String email, String senhaHash) {
		Usuario usuario = new Usuario();
		usuario.nome = nome;
		usuario.email = normalizarEmail(email);
		usuario.senhaHash = senhaHash;
		usuario.perfil = PerfilUsuario.ADMINISTRADOR;
		usuario.ativo = true;
		return usuario;
	}

	public void atualizar(Condominio condominio, String nome, String email, String celular,
			LocalDate dataNascimento, PerfilUsuario perfil, String apartamento, String bloco, boolean disponivel,
			String sugestaoHorarios, boolean ativo) {
		this.condominio = condominio;
		this.nome = nome;
		this.email = normalizarEmail(email);
		this.celular = celular;
		this.dataNascimento = dataNascimento;
		this.perfil = perfil;
		this.apartamento = apartamento;
		this.bloco = bloco;
		this.disponivel = disponivel;
		this.sugestaoHorarios = sugestaoHorarios;
		this.ativo = ativo;
	}

	public void atualizarSenha(String senhaHash) {
		this.senhaHash = senhaHash;
	}

	public static String normalizarEmail(String email) {
		return email == null ? "" : email.trim().toLowerCase(Locale.ROOT);
	}

	@PrePersist
	@PreUpdate
	private void normalizarEmail() {
		if (email != null) {
			email = normalizarEmail(email);
		}
		if (criadoEm == null) {
			criadoEm = LocalDateTime.now();
		}
	}

	public Long getId() {
		return id;
	}

	public Condominio getCondominio() {
		return condominio;
	}

	public String getNome() {
		return nome;
	}

	public String getEmail() {
		return email;
	}

	public String getCelular() {
		return celular;
	}

	@JsonIgnore
	public String getSenhaHash() {
		return senhaHash;
	}

	public LocalDate getDataNascimento() {
		return dataNascimento;
	}

	public PerfilUsuario getPerfil() {
		return perfil;
	}

	public String getApartamento() {
		return apartamento;
	}

	public String getBloco() {
		return bloco;
	}

	public boolean isDisponivel() {
		return disponivel;
	}

	public String getSugestaoHorarios() {
		return sugestaoHorarios;
	}

	public boolean isAtivo() {
		return ativo;
	}

	public LocalDateTime getCriadoEm() {
		return criadoEm;
	}
}
