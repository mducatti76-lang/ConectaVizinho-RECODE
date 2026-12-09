package com.conectavizinho.backend.repository;

import org.springframework.data.jpa.repository.JpaRepository;

import com.conectavizinho.backend.model.Condominio;

public interface CondominioRepository extends JpaRepository<Condominio, Long> {
}
