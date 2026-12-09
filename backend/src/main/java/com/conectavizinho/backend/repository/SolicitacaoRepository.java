package com.conectavizinho.backend.repository;

import java.util.List;
import java.util.Optional;
import java.util.Set;

import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.conectavizinho.backend.model.Solicitacao;
import com.conectavizinho.backend.model.StatusSolicitacao;

import jakarta.persistence.LockModeType;

public interface SolicitacaoRepository extends JpaRepository<Solicitacao, Long> {

	@EntityGraph(attributePaths = { "solicitante", "recebedor" })
	@Query("""
			select s from Solicitacao s
			where s.solicitante.id = :usuario or s.recebedor.id = :usuario
			order by s.id desc
			""")
	List<Solicitacao> listarDoParticipante(@Param("usuario") Long usuarioId);

	@EntityGraph(attributePaths = { "solicitante", "recebedor" })
	@Query("""
			select s from Solicitacao s where s.id = :id
			and (s.solicitante.id = :usuario or s.recebedor.id = :usuario)
			""")
	Optional<Solicitacao> consultarDoParticipante(@Param("id") Long id, @Param("usuario") Long usuarioId);

	@Lock(LockModeType.PESSIMISTIC_WRITE)
	@Query("""
			select s from Solicitacao s where s.id = :id
			and (s.solicitante.id = :usuario or s.recebedor.id = :usuario)
			""")
	Optional<Solicitacao> bloquearDoParticipante(@Param("id") Long id, @Param("usuario") Long usuarioId);

	boolean existsBySolicitante_IdAndStatusIn(Long usuarioId, Set<StatusSolicitacao> status);

	boolean existsByRecebedor_IdAndStatusIn(Long usuarioId, Set<StatusSolicitacao> status);
}
