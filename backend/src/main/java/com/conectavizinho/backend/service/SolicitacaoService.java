package com.conectavizinho.backend.service;

import static com.conectavizinho.backend.model.PerfilUsuario.RECEBEDOR;
import static com.conectavizinho.backend.model.PerfilUsuario.SOLICITANTE;
import static com.conectavizinho.backend.model.StatusSolicitacao.ACEITA;
import static com.conectavizinho.backend.model.StatusSolicitacao.CONCLUIDA;
import static com.conectavizinho.backend.model.StatusSolicitacao.PENDENTE;
import static com.conectavizinho.backend.model.StatusSolicitacao.RECEBIDA;
import static com.conectavizinho.backend.model.StatusSolicitacao.RECUSADA;

import java.time.LocalDate;
import java.util.List;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.conectavizinho.backend.dto.SolicitacaoDto.Entrada;
import com.conectavizinho.backend.dto.SolicitacaoDto.Participante;
import com.conectavizinho.backend.dto.SolicitacaoDto.Saida;
import com.conectavizinho.backend.model.PerfilUsuario;
import com.conectavizinho.backend.model.Solicitacao;
import com.conectavizinho.backend.model.StatusSolicitacao;
import com.conectavizinho.backend.model.Usuario;
import com.conectavizinho.backend.repository.SolicitacaoRepository;
import com.conectavizinho.backend.repository.UsuarioRepository;

@Service
@Transactional(readOnly = true)
public class SolicitacaoService {

	private final SolicitacaoRepository solicitacoes;
	private final UsuarioRepository usuarios;

	public SolicitacaoService(SolicitacaoRepository solicitacoes, UsuarioRepository usuarios) {
		this.solicitacoes = solicitacoes;
		this.usuarios = usuarios;
	}

	public List<Saida> listar(Long usuarioId) {
		return solicitacoes.listarDoParticipante(usuarioId).stream().map(Saida::de).toList();
	}

	public Saida consultar(Long usuarioId, Long id) {
		return Saida.de(solicitacoes.consultarDoParticipante(id, usuarioId).orElseThrow(NaoEncontrada::new));
	}

	public List<Participante> listarRecebedoresDisponiveis(Long solicitanteId) {
		Usuario solicitante = usuarios.findById(solicitanteId).orElse(null);
		validarAtor(solicitante, SOLICITANTE);
		return usuarios.findByCondominio_IdAndPerfilAndAtivoTrueAndDisponivelTrueOrderByNomeAscIdAsc(
				solicitante.getCondominio().getId(), RECEBEDOR);
	}

	@Transactional
	public Saida cadastrar(Long solicitanteId, Entrada dados) {
		validarDataPrevista(dados.dataPrevista());
		Participantes par = bloquearParticipantes(solicitanteId, dados.recebedorId());
		validarAtor(par.solicitante(), SOLICITANTE);
		validarElegibilidade(par);
		Solicitacao solicitacao = new Solicitacao(par.solicitante(), par.recebedor(),
				dados.descricao().strip(), dados.dataPrevista());
		return Saida.de(solicitacoes.save(solicitacao));
	}

	@Transactional
	public Saida atualizar(Long solicitanteId, Long id, Entrada dados) {
		Solicitacao solicitacao = bloquearParaAcao(id, solicitanteId, SOLICITANTE, PENDENTE);
		validarDataPrevista(dados.dataPrevista());
		Usuario recebedor = solicitacao.getRecebedor();
		if (recebedor.getId().equals(dados.recebedorId())) {
			validarAtor(bloquearUsuario(solicitanteId), SOLICITANTE);
		} else {
			Participantes par = bloquearParticipantes(solicitanteId, dados.recebedorId());
			validarAtor(par.solicitante(), SOLICITANTE);
			validarElegibilidade(par);
			recebedor = par.recebedor();
		}
		solicitacao.atualizar(recebedor, dados.descricao().strip(), dados.dataPrevista());
		return Saida.de(solicitacao);
	}

	@Transactional
	public void excluir(Long solicitanteId, Long id) {
		Solicitacao solicitacao = bloquearParaAcao(id, solicitanteId, SOLICITANTE, PENDENTE);
		validarAtor(bloquearUsuario(solicitanteId), SOLICITANTE);
		solicitacoes.delete(solicitacao);
	}

	@Transactional
	public Saida aceitar(Long recebedorId, Long id) {
		Solicitacao solicitacao = bloquearParaAcao(id, recebedorId, RECEBEDOR, PENDENTE);
		Participantes par = bloquearParticipantes(solicitacao.getSolicitante().getId(), recebedorId);
		validarAtor(par.recebedor(), RECEBEDOR);
		validarElegibilidade(par);
		solicitacao.alterarStatus(ACEITA);
		return Saida.de(solicitacao);
	}

	@Transactional
	public Saida recusar(Long recebedorId, Long id) {
		return transicionar(id, recebedorId, RECEBEDOR, PENDENTE, RECUSADA);
	}

	@Transactional
	public Saida confirmarRecebimento(Long recebedorId, Long id) {
		return transicionar(id, recebedorId, RECEBEDOR, ACEITA, RECEBIDA);
	}

	@Transactional
	public Saida confirmarRetirada(Long solicitanteId, Long id) {
		return transicionar(id, solicitanteId, SOLICITANTE, RECEBIDA, CONCLUIDA);
	}

	private Saida transicionar(Long id, Long atorId, PerfilUsuario papel, StatusSolicitacao origem,
			StatusSolicitacao destino) {
		Solicitacao solicitacao = bloquearParaAcao(id, atorId, papel, origem);
		validarAtor(bloquearUsuario(atorId), papel);
		solicitacao.alterarStatus(destino);
		return Saida.de(solicitacao);
	}

	private Solicitacao bloquearParaAcao(Long id, Long atorId, PerfilUsuario papel, StatusSolicitacao origem) {
		Solicitacao solicitacao = solicitacoes.bloquearDoParticipante(id, atorId).orElseThrow(NaoEncontrada::new);
		Usuario responsavel = papel == SOLICITANTE ? solicitacao.getSolicitante() : solicitacao.getRecebedor();
		if (!responsavel.getId().equals(atorId)) {
			throw new NaoEncontrada();
		}
		if (solicitacao.getStatus() != origem) {
			throw new EstadoInvalido();
		}
		return solicitacao;
	}

	private Participantes bloquearParticipantes(Long solicitanteId, Long recebedorId) {
		if (solicitanteId.equals(recebedorId)) {
			throw new ParticipantesInelegiveis();
		}
		// A solicitação existente é bloqueada primeiro. Usuários são bloqueados em ordem de ID.
		if (solicitanteId < recebedorId) {
			return new Participantes(bloquearUsuario(solicitanteId), bloquearUsuario(recebedorId));
		}
		Usuario recebedor = bloquearUsuario(recebedorId);
		return new Participantes(bloquearUsuario(solicitanteId), recebedor);
	}

	private Usuario bloquearUsuario(Long id) {
		return usuarios.bloquearPorId(id).orElse(null);
	}

	private static void validarAtor(Usuario usuario, PerfilUsuario perfil) {
		if (!ativoComPerfil(usuario, perfil)) {
			throw new SessaoInvalida();
		}
	}

	private static void validarElegibilidade(Participantes par) {
		if (!ativoComPerfil(par.solicitante(), SOLICITANTE) || !ativoComPerfil(par.recebedor(), RECEBEDOR)
				|| !par.recebedor().isDisponivel() || par.solicitante().getCondominio() == null
				|| par.recebedor().getCondominio() == null
				|| !par.solicitante().getCondominio().getId().equals(par.recebedor().getCondominio().getId())) {
			throw new ParticipantesInelegiveis();
		}
	}

	private static boolean ativoComPerfil(Usuario usuario, PerfilUsuario perfil) {
		return usuario != null && usuario.isAtivo() && usuario.getPerfil() == perfil;
	}

	private static void validarDataPrevista(LocalDate data) {
		if (data != null && (data.getYear() < 1000 || data.getYear() > 9999)) {
			throw new DataPrevistaInvalida();
		}
	}

	private record Participantes(Usuario solicitante, Usuario recebedor) {
	}

	public static class NaoEncontrada extends RuntimeException {
	}

	public static class EstadoInvalido extends RuntimeException {
	}

	public static class ParticipantesInelegiveis extends RuntimeException {
	}

	public static class SessaoInvalida extends RuntimeException {
	}

	public static class DataPrevistaInvalida extends RuntimeException {
	}
}
