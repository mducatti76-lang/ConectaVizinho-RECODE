package com.conectavizinho.backend.repository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.conectavizinho.backend.dto.SolicitacaoDto.Participante;
import com.conectavizinho.backend.model.PerfilUsuario;
import com.conectavizinho.backend.model.Usuario;

import jakarta.persistence.LockModeType;

public interface UsuarioRepository extends JpaRepository<Usuario, Long> {

	Optional<Usuario> findByEmail(String email);

	boolean existsByEmail(String email);

	boolean existsByEmailAndIdNot(String email, Long id);

	boolean existsByPerfil(PerfilUsuario perfil);

	boolean existsByCondominio_Id(Long condominioId);

	List<Usuario> findAllByPerfilIn(Collection<PerfilUsuario> perfis, Sort sort);

	@Lock(LockModeType.PESSIMISTIC_WRITE)
	@Query("select u from Usuario u where u.id = :id")
	Optional<Usuario> bloquearPorId(@Param("id") Long id);

	List<Participante> findByCondominio_IdAndPerfilAndAtivoTrueAndDisponivelTrueOrderByNomeAscIdAsc(
			Long condominioId, PerfilUsuario perfil);
}
