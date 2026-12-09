package com.conectavizinho.backend.service;

import java.sql.SQLException;
import java.util.List;
import java.util.Locale;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.conectavizinho.backend.dto.CondominioDto.Entrada;
import com.conectavizinho.backend.dto.CondominioDto.Saida;
import com.conectavizinho.backend.model.Condominio;
import com.conectavizinho.backend.repository.CondominioRepository;
import com.conectavizinho.backend.repository.UsuarioRepository;

@Service
@Transactional(readOnly = true)
public class CondominioService {

	private static final int MYSQL_REGISTRO_REFERENCIADO = 1451;

	private final CondominioRepository condominios;
	private final UsuarioRepository usuarios;

	public CondominioService(CondominioRepository condominios, UsuarioRepository usuarios) {
		this.condominios = condominios;
		this.usuarios = usuarios;
	}

	public List<Saida> listar() {
		return condominios.findAll(Sort.by("id")).stream().map(Saida::de).toList();
	}

	public Saida consultar(Long id) {
		return Saida.de(buscar(id));
	}

	@Transactional
	public Saida cadastrar(Entrada dados) {
		Condominio condominio = new Condominio(dados.nome().strip(), dados.cep(), dados.logradouro().strip(),
				dados.numero().strip(), dados.bairro().strip(), dados.cidade().strip(),
				dados.uf().toUpperCase(Locale.ROOT));
		return Saida.de(condominios.save(condominio));
	}

	@Transactional
	public Saida atualizar(Long id, Entrada dados) {
		Condominio condominio = buscar(id);
		condominio.atualizar(dados.nome().strip(), dados.cep(), dados.logradouro().strip(), dados.numero().strip(),
				dados.bairro().strip(), dados.cidade().strip(), dados.uf().toUpperCase(Locale.ROOT));
		return Saida.de(condominio);
	}

	@Transactional
	public void excluir(Long id) {
		Condominio condominio = buscar(id);
		if (usuarios.existsByCondominio_Id(id)) {
			throw new ComUsuariosVinculados();
		}
		try {
			condominios.delete(condominio);
			condominios.flush();
		} catch (DataIntegrityViolationException exception) {
			// A chave estrangeira protege também contra vínculos criados após a consulta.
			if (exception.getMostSpecificCause() instanceof SQLException sql
					&& sql.getErrorCode() == MYSQL_REGISTRO_REFERENCIADO) {
				throw new ComUsuariosVinculados();
			}
			throw exception;
		}
	}

	private Condominio buscar(Long id) {
		return condominios.findById(id).orElseThrow(NaoEncontrado::new);
	}

	public static class NaoEncontrado extends RuntimeException {
	}

	public static class ComUsuariosVinculados extends RuntimeException {
	}
}
