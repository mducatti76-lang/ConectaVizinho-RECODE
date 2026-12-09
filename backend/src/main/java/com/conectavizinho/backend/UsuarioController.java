package com.conectavizinho.backend;

import java.net.URI;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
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

import com.conectavizinho.backend.dto.UsuarioDto.Atualizacao;
import com.conectavizinho.backend.dto.UsuarioDto.Criacao;
import com.conectavizinho.backend.dto.UsuarioDto.Saida;
import com.conectavizinho.backend.service.UsuarioService;
import com.conectavizinho.backend.service.UsuarioService.ComSolicitacoesAbertas;
import com.conectavizinho.backend.service.UsuarioService.ComVinculos;
import com.conectavizinho.backend.service.UsuarioService.CondominioNaoEncontrado;
import com.conectavizinho.backend.service.UsuarioService.ContaAdministrativaProtegida;
import com.conectavizinho.backend.service.UsuarioService.DadosConflitantes;
import com.conectavizinho.backend.service.UsuarioService.EmailDuplicado;
import com.conectavizinho.backend.service.UsuarioService.IdadeMinima;
import com.conectavizinho.backend.service.UsuarioService.NaoEncontrado;
import com.conectavizinho.backend.service.UsuarioService.PerfilNaoPermitido;
import com.conectavizinho.backend.service.UsuarioService.SenhaInvalida;

import jakarta.validation.Valid;

@RestController
@RequestMapping(UsuarioController.ROTA)
public class UsuarioController {

	static final String ROTA = "/api/admin/usuarios";

	private final UsuarioService service;

	public UsuarioController(UsuarioService service) {
		this.service = service;
	}

	@PostMapping
	public ResponseEntity<Saida> cadastrar(@Valid @RequestBody Criacao dados) {
		Saida usuario = service.cadastrar(dados);
		return ResponseEntity.created(URI.create(ROTA + "/" + usuario.id())).body(usuario);
	}

	@GetMapping
	public List<Saida> listar() {
		return service.listar();
	}

	@GetMapping("/{id}")
	public Saida consultar(@PathVariable Long id) {
		return service.consultar(id);
	}

	@PutMapping("/{id}")
	public Saida atualizar(@PathVariable Long id, @Valid @RequestBody Atualizacao dados) {
		return service.atualizar(id, dados);
	}

	@DeleteMapping("/{id}")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	public void excluir(@PathVariable Long id) {
		service.excluir(id);
	}

	@ExceptionHandler(NaoEncontrado.class)
	@ResponseStatus(HttpStatus.NOT_FOUND)
	Map<String, String> naoEncontrado() {
		return erro("usuario_nao_encontrado", "Usuário não encontrado.");
	}

	@ExceptionHandler(EmailDuplicado.class)
	@ResponseStatus(HttpStatus.CONFLICT)
	Map<String, String> emailDuplicado() {
		return erro("email_ja_cadastrado", "Já existe um usuário com este e-mail.");
	}

	@ExceptionHandler(ContaAdministrativaProtegida.class)
	@ResponseStatus(HttpStatus.FORBIDDEN)
	Map<String, String> contaAdministrativaProtegida() {
		return erro("conta_administrativa_protegida", "A conta administrativa não pode ser alterada ou excluída por este recurso.");
	}

	@ExceptionHandler(ComVinculos.class)
	@ResponseStatus(HttpStatus.CONFLICT)
	Map<String, String> comVinculos() {
		return erro("usuario_com_vinculos", "Não é possível excluir um usuário com registros vinculados.");
	}

	@ExceptionHandler(DadosConflitantes.class)
	@ResponseStatus(HttpStatus.CONFLICT)
	Map<String, String> dadosConflitantes() {
		return erro("dados_conflitantes", "Os dados informados entram em conflito com registros existentes.");
	}

	@ExceptionHandler(ComSolicitacoesAbertas.class)
	@ResponseStatus(HttpStatus.CONFLICT)
	Map<String, String> comSolicitacoesAbertas() {
		return erro("usuario_com_solicitacoes_abertas",
				"Conclua as solicitações abertas antes de mudar o perfil ou o condomínio.");
	}

	@ExceptionHandler(CondominioNaoEncontrado.class)
	@ResponseStatus(HttpStatus.BAD_REQUEST)
	Map<String, Object> condominioNaoEncontrado() {
		return erroDeCampo("condominioId", "Condomínio não encontrado.");
	}

	@ExceptionHandler(PerfilNaoPermitido.class)
	@ResponseStatus(HttpStatus.BAD_REQUEST)
	Map<String, Object> perfilNaoPermitido() {
		return erroDeCampo("perfil", "Informe SOLICITANTE ou RECEBEDOR.");
	}

	@ExceptionHandler(SenhaInvalida.class)
	@ResponseStatus(HttpStatus.BAD_REQUEST)
	Map<String, Object> senhaInvalida() {
		return erroDeCampo("senha", "A senha deve ter ao menos 8 caracteres e no máximo 72 bytes.");
	}

	@ExceptionHandler(IdadeMinima.class)
	@ResponseStatus(HttpStatus.BAD_REQUEST)
	Map<String, Object> idadeMinima(IdadeMinima exception) {
		return erroDeCampo("dataNascimento", "A idade mínima para este perfil é " + exception.getIdade() + " anos.");
	}

	@ExceptionHandler(MethodArgumentNotValidException.class)
	@ResponseStatus(HttpStatus.BAD_REQUEST)
	Map<String, Object> dadosInvalidos(MethodArgumentNotValidException exception) {
		Map<String, String> campos = new LinkedHashMap<>();
		exception.getBindingResult().getFieldErrors()
				.forEach(campo -> campos.putIfAbsent(campo.getField(), campo.getDefaultMessage()));
		return Map.of("erro", "dados_invalidos", "mensagem", "Confira os dados do usuário.", "campos", campos);
	}

	@ExceptionHandler(HttpMessageNotReadableException.class)
	@ResponseStatus(HttpStatus.BAD_REQUEST)
	Map<String, String> corpoInvalido() {
		return erro("dados_invalidos", "Envie os dados do usuário em formato JSON válido.");
	}

	private static Map<String, String> erro(String codigo, String mensagem) {
		return Map.of("erro", codigo, "mensagem", mensagem);
	}

	private static Map<String, Object> erroDeCampo(String campo, String mensagem) {
		return Map.of("erro", "dados_invalidos", "mensagem", "Confira os dados do usuário.", "campos",
				Map.of(campo, mensagem));
	}
}
