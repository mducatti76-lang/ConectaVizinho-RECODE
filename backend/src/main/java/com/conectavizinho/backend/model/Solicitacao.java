package com.conectavizinho.backend.model;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;

import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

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
import jakarta.persistence.Table;

@Entity
@Table(name = "solicitacoes")
public class Solicitacao {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "solicitante_id", nullable = false, updatable = false)
	private Usuario solicitante;

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "recebedor_id", nullable = false)
	private Usuario recebedor;

	@Column(nullable = false, length = 500)
	private String descricao;

	@Column(name = "data_prevista")
	private LocalDate dataPrevista;

	@Enumerated(EnumType.STRING)
	@JdbcTypeCode(SqlTypes.VARCHAR)
	@Column(nullable = false, length = 20)
	private StatusSolicitacao status;

	@Column(name = "criado_em", nullable = false, updatable = false)
	private LocalDateTime criadoEm;

	@Column(name = "atualizado_em", nullable = false)
	private LocalDateTime atualizadoEm;

	protected Solicitacao() {
	}

	public Solicitacao(Usuario solicitante, Usuario recebedor, String descricao, LocalDate dataPrevista) {
		this.solicitante = solicitante;
		status = StatusSolicitacao.PENDENTE;
		atualizar(recebedor, descricao, dataPrevista);
		criadoEm = atualizadoEm;
	}

	public void atualizar(Usuario recebedor, String descricao, LocalDate dataPrevista) {
		this.recebedor = recebedor;
		this.descricao = descricao;
		this.dataPrevista = dataPrevista;
		marcarAtualizacao();
	}

	public void alterarStatus(StatusSolicitacao status) {
		this.status = status;
		marcarAtualizacao();
	}

	private void marcarAtualizacao() {
		atualizadoEm = LocalDateTime.now().truncatedTo(ChronoUnit.MICROS);
	}

	public Long getId() {
		return id;
	}

	public Usuario getSolicitante() {
		return solicitante;
	}

	public Usuario getRecebedor() {
		return recebedor;
	}

	public String getDescricao() {
		return descricao;
	}

	public LocalDate getDataPrevista() {
		return dataPrevista;
	}

	public StatusSolicitacao getStatus() {
		return status;
	}

	public LocalDateTime getCriadoEm() {
		return criadoEm;
	}

	public LocalDateTime getAtualizadoEm() {
		return atualizadoEm;
	}
}
