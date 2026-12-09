package com.conectavizinho.backend.service;

import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.time.Period;
import java.util.List;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Sort;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.conectavizinho.backend.dto.UsuarioDto.Atualizacao;
import com.conectavizinho.backend.dto.UsuarioDto.Criacao;
import com.conectavizinho.backend.dto.UsuarioDto.Saida;
import com.conectavizinho.backend.model.Condominio;
import com.conectavizinho.backend.model.PerfilUsuario;
import com.conectavizinho.backend.model.StatusSolicitacao;
import com.conectavizinho.backend.model.Usuario;
import com.conectavizinho.backend.repository.CondominioRepository;
import com.conectavizinho.backend.repository.SolicitacaoRepository;
import com.conectavizinho.backend.repository.UsuarioRepository;

@Service
@Transactional(readOnly = true)
public class UsuarioService {

	private static final int TAMANHO_MINIMO_SENHA = 8;
	private static final int LIMITE_BYTES_BCRYPT = 72;
	private static final List<PerfilUsuario> PERFIS_GERENCIAVEIS =
			List.of(PerfilUsuario.SOLICITANTE, PerfilUsuario.RECEBEDOR);

	private final UsuarioRepository usuarios;
	private final CondominioRepository condominios;
	private final SolicitacaoRepository solicitacoes;
	private final PasswordEncoder passwordEncoder;

	public UsuarioService(UsuarioRepository usuarios, CondominioRepository condominios,
			SolicitacaoRepository solicitacoes, PasswordEncoder passwordEncoder) {
		this.usuarios = usuarios;
		this.condominios = condominios;
		this.solicitacoes = solicitacoes;
		this.passwordEncoder = passwordEncoder;
	}

	public List<Saida> listar() {
		return usuarios.findAllByPerfilIn(PERFIS_GERENCIAVEIS, Sort.by("id")).stream().map(Saida::de).toList();
	}

	public Saida consultar(Long id) {
		Usuario usuario = buscar(id);
		if (!perfilGerenciavel(usuario.getPerfil())) {
			throw new NaoEncontrado();
		}
		return Saida.de(usuario);
	}

	@Transactional
	public Saida cadastrar(Criacao dados) {
		validarPerfil(dados.perfil());
		validarIdade(dados.perfil(), dados.dataNascimento());
		validarSenha(dados.senha());
		Condominio condominio = buscarCondominio(dados.condominioId());
		String email = Usuario.normalizarEmail(dados.email());
		if (usuarios.existsByEmail(email)) {
			throw new EmailDuplicado();
		}

		Usuario usuario = Usuario.novoMorador(condominio, dados.nome().strip(), email, textoOpcional(dados.celular()),
				passwordEncoder.encode(dados.senha()), dados.dataNascimento(), dados.perfil(),
				textoOpcional(dados.apartamento()), textoOpcional(dados.bloco()), dados.disponivel(),
				textoOpcional(dados.sugestaoHorarios()), dados.ativo());
		try {
			return Saida.de(usuarios.saveAndFlush(usuario));
		} catch (DataIntegrityViolationException exception) {
			throw new DadosConflitantes();
		}
	}

	@Transactional
	public Saida atualizar(Long id, Atualizacao dados) {
		Usuario usuario = usuarios.bloquearPorId(id).orElseThrow(NaoEncontrado::new);
		protegerAdministrador(usuario);
		validarPerfil(dados.perfil());
		validarIdade(dados.perfil(), dados.dataNascimento());
		if (usuario.getPerfil() != dados.perfil() || !usuario.getCondominio().getId().equals(dados.condominioId())) {
			// A criação e a troca de recebedor usam o mesmo bloqueio do usuário.
			// Consulte vínculos depois de obter esse bloqueio, sem bloquear as solicitações.
			if (solicitacoes.existsBySolicitante_IdAndStatusIn(id, StatusSolicitacao.ABERTAS)
					|| solicitacoes.existsByRecebedor_IdAndStatusIn(id, StatusSolicitacao.ABERTAS)) {
				throw new ComSolicitacoesAbertas();
			}
		}
		Condominio condominio = buscarCondominio(dados.condominioId());
		String email = Usuario.normalizarEmail(dados.email());
		if (usuarios.existsByEmailAndIdNot(email, id)) {
			throw new EmailDuplicado();
		}

		usuario.atualizar(condominio, dados.nome().strip(), email, textoOpcional(dados.celular()),
				dados.dataNascimento(), dados.perfil(), textoOpcional(dados.apartamento()),
				textoOpcional(dados.bloco()), dados.disponivel(), textoOpcional(dados.sugestaoHorarios()),
				dados.ativo());
		if (dados.senha() != null && !dados.senha().isBlank()) {
			validarSenha(dados.senha());
			usuario.atualizarSenha(passwordEncoder.encode(dados.senha()));
		}
		try {
			usuarios.flush();
			return Saida.de(usuario);
		} catch (DataIntegrityViolationException exception) {
			throw new DadosConflitantes();
		}
	}

	@Transactional
	public void excluir(Long id) {
		Usuario usuario = buscar(id);
		protegerAdministrador(usuario);
		try {
			usuarios.delete(usuario);
			usuarios.flush();
		} catch (DataIntegrityViolationException exception) {
			throw new ComVinculos();
		}
	}

	private Usuario buscar(Long id) {
		return usuarios.findById(id).orElseThrow(NaoEncontrado::new);
	}

	private Condominio buscarCondominio(Long id) {
		return condominios.findById(id).orElseThrow(CondominioNaoEncontrado::new);
	}

	private static void protegerAdministrador(Usuario usuario) {
		if (usuario.getPerfil() == PerfilUsuario.ADMINISTRADOR) {
			throw new ContaAdministrativaProtegida();
		}
	}

	private static void validarPerfil(PerfilUsuario perfil) {
		if (!perfilGerenciavel(perfil)) {
			throw new PerfilNaoPermitido();
		}
	}

	private static boolean perfilGerenciavel(PerfilUsuario perfil) {
		return PERFIS_GERENCIAVEIS.contains(perfil);
	}

	private static void validarIdade(PerfilUsuario perfil, LocalDate nascimento) {
		int idade = Period.between(nascimento, LocalDate.now()).getYears();
		int minimo = perfil == PerfilUsuario.RECEBEDOR ? 60 : 18;
		if (idade < minimo) {
			throw new IdadeMinima(minimo);
		}
	}

	private static void validarSenha(String senha) {
		int caracteres = senha.codePointCount(0, senha.length());
		int bytes = senha.getBytes(StandardCharsets.UTF_8).length;
		if (senha.isBlank() || caracteres < TAMANHO_MINIMO_SENHA || bytes > LIMITE_BYTES_BCRYPT) {
			throw new SenhaInvalida();
		}
	}

	private static String textoOpcional(String valor) {
		return valor == null || valor.isBlank() ? null : valor.strip();
	}

	public static class NaoEncontrado extends RuntimeException {
	}

	public static class CondominioNaoEncontrado extends RuntimeException {
	}

	public static class EmailDuplicado extends RuntimeException {
	}

	public static class PerfilNaoPermitido extends RuntimeException {
	}

	public static class ContaAdministrativaProtegida extends RuntimeException {
	}

	public static class ComVinculos extends RuntimeException {
	}

	public static class ComSolicitacoesAbertas extends RuntimeException {
	}

	public static class DadosConflitantes extends RuntimeException {
	}

	public static class SenhaInvalida extends RuntimeException {
	}

	public static class IdadeMinima extends RuntimeException {
		private final int idade;

		public IdadeMinima(int idade) {
			this.idade = idade;
		}

		public int getIdade() {
			return idade;
		}
	}
}
