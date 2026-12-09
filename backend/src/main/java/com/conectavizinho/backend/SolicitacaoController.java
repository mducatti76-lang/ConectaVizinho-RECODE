package com.conectavizinho.backend;

import java.net.URI;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import org.springframework.dao.PessimisticLockingFailureException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.conectavizinho.backend.dto.SolicitacaoDto.Entrada;
import com.conectavizinho.backend.dto.SolicitacaoDto.Participante;
import com.conectavizinho.backend.dto.SolicitacaoDto.Saida;
import com.conectavizinho.backend.security.UsuarioAutenticado;
import com.conectavizinho.backend.service.SolicitacaoService;
import com.conectavizinho.backend.service.SolicitacaoService.DataPrevistaInvalida;
import com.conectavizinho.backend.service.SolicitacaoService.EstadoInvalido;
import com.conectavizinho.backend.service.SolicitacaoService.NaoEncontrada;
import com.conectavizinho.backend.service.SolicitacaoService.ParticipantesInelegiveis;
import com.conectavizinho.backend.service.SolicitacaoService.SessaoInvalida;

import jakarta.validation.Valid;

@RestController
@RequestMapping(SolicitacaoController.ROTA)
public class SolicitacaoController {

	static final String ROTA = "/api/solicitacoes";

	private final SolicitacaoService service;

	public SolicitacaoController(SolicitacaoService service) {
		this.service = service;
	}

	@PostMapping
	public ResponseEntity<Saida> cadastrar(@AuthenticationPrincipal UsuarioAutenticado usuario,
			@Valid @RequestBody Entrada dados) {
		Saida solicitacao = service.cadastrar(usuario.id(), dados);
		return ResponseEntity.created(URI.create(ROTA + "/" + solicitacao.id())).body(solicitacao);
	}

	@GetMapping
	public List<Saida> listar(@AuthenticationPrincipal UsuarioAutenticado usuario) {
		return service.listar(usuario.id());
	}

	@GetMapping("/recebedores-disponiveis")
	public List<Participante> listarRecebedoresDisponiveis(@AuthenticationPrincipal UsuarioAutenticado usuario) {
		return service.listarRecebedoresDisponiveis(usuario.id());
	}

	@GetMapping("/{id}")
	public Saida consultar(@AuthenticationPrincipal UsuarioAutenticado usuario, @PathVariable Long id) {
		return service.consultar(usuario.id(), id);
	}

	@PutMapping("/{id}")
	public Saida atualizar(@AuthenticationPrincipal UsuarioAutenticado usuario, @PathVariable Long id,
			@Valid @RequestBody Entrada dados) {
		return service.atualizar(usuario.id(), id, dados);
	}

	@DeleteMapping("/{id}")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	public void excluir(@AuthenticationPrincipal UsuarioAutenticado usuario, @PathVariable Long id) {
		service.excluir(usuario.id(), id);
	}

	@PostMapping("/{id}/aceitar")
	public Saida aceitar(@AuthenticationPrincipal UsuarioAutenticado usuario, @PathVariable Long id) {
		return service.aceitar(usuario.id(), id);
	}

	@PostMapping("/{id}/recusar")
	public Saida recusar(@AuthenticationPrincipal UsuarioAutenticado usuario, @PathVariable Long id) {
		return service.recusar(usuario.id(), id);
	}

	@PostMapping("/{id}/confirmar-recebimento")
	public Saida confirmarRecebimento(@AuthenticationPrincipal UsuarioAutenticado usuario, @PathVariable Long id) {
		return service.confirmarRecebimento(usuario.id(), id);
	}

	@PostMapping("/{id}/confirmar-retirada")
	public Saida confirmarRetirada(@AuthenticationPrincipal UsuarioAutenticado usuario, @PathVariable Long id) {
		return service.confirmarRetirada(usuario.id(), id);
	}

	@ExceptionHandler(NaoEncontrada.class)
	@ResponseStatus(HttpStatus.NOT_FOUND)
	Map<String, String> naoEncontrada() {
		return Map.of("erro", "solicitacao_nao_encontrada", "mensagem", "Solicitação não encontrada.");
	}

	@ExceptionHandler(EstadoInvalido.class)
	@ResponseStatus(HttpStatus.CONFLICT)
	Map<String, String> estadoInvalido() {
		return Map.of("erro", "estado_invalido", "mensagem", "O status atual não permite essa operação.");
	}

	@ExceptionHandler(ParticipantesInelegiveis.class)
	@ResponseStatus(HttpStatus.CONFLICT)
	Map<String, String> participantesInelegiveis() {
		return Map.of("erro", "participantes_inelegiveis", "mensagem",
				"Confira se os participantes estão ativos e no mesmo condomínio e se o recebedor está disponível.");
	}

	@ExceptionHandler(PessimisticLockingFailureException.class)
	@ResponseStatus(HttpStatus.CONFLICT)
	Map<String, String> operacaoConcorrente() {
		return Map.of("erro", "solicitacao_concorrente", "mensagem", "Atualize os dados antes de tentar novamente.");
	}

	@ExceptionHandler(SessaoInvalida.class)
	@ResponseStatus(HttpStatus.UNAUTHORIZED)
	Map<String, String> sessaoInvalida() {
		return Map.of("erro", "sessao_invalida");
	}

	@ExceptionHandler(DataPrevistaInvalida.class)
	@ResponseStatus(HttpStatus.BAD_REQUEST)
	Map<String, Object> dataPrevistaInvalida() {
		return errosDosCampos(Map.of("dataPrevista", "Informe uma data prevista entre os anos 1000 e 9999."));
	}

	@ExceptionHandler(MethodArgumentNotValidException.class)
	@ResponseStatus(HttpStatus.BAD_REQUEST)
	Map<String, Object> dadosInvalidos(MethodArgumentNotValidException exception) {
		Map<String, String> campos = new LinkedHashMap<>();
		exception.getBindingResult().getFieldErrors()
				.forEach(campo -> campos.putIfAbsent(campo.getField(), campo.getDefaultMessage()));
		return errosDosCampos(campos);
	}

	@ExceptionHandler(HttpMessageNotReadableException.class)
	@ResponseStatus(HttpStatus.BAD_REQUEST)
	Map<String, String> corpoInvalido() {
		return Map.of("erro", "dados_invalidos", "mensagem", "Envie os dados da solicitação em formato JSON válido.");
	}

	private static Map<String, Object> errosDosCampos(Map<String, String> campos) {
		return Map.of("erro", "dados_invalidos", "mensagem", "Confira os dados da solicitação.", "campos", campos);
	}
}
