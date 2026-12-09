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

import com.conectavizinho.backend.dto.CondominioDto.Entrada;
import com.conectavizinho.backend.dto.CondominioDto.Saida;
import com.conectavizinho.backend.service.CondominioService;
import com.conectavizinho.backend.service.CondominioService.ComUsuariosVinculados;
import com.conectavizinho.backend.service.CondominioService.NaoEncontrado;

import jakarta.validation.Valid;

@RestController
@RequestMapping(CondominioController.ROTA)
public class CondominioController {

	static final String ROTA = "/api/admin/condominios";

	private final CondominioService service;

	public CondominioController(CondominioService service) {
		this.service = service;
	}

	@PostMapping
	public ResponseEntity<Saida> cadastrar(@Valid @RequestBody Entrada dados) {
		Saida condominio = service.cadastrar(dados);
		return ResponseEntity.created(URI.create(ROTA + "/" + condominio.id())).body(condominio);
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
	public Saida atualizar(@PathVariable Long id, @Valid @RequestBody Entrada dados) {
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
		return Map.of("erro", "condominio_nao_encontrado", "mensagem", "Condomínio não encontrado.");
	}

	@ExceptionHandler(ComUsuariosVinculados.class)
	@ResponseStatus(HttpStatus.CONFLICT)
	Map<String, String> comUsuariosVinculados() {
		return Map.of("erro", "condominio_com_usuarios_vinculados",
				"mensagem", "Não é possível excluir um condomínio com usuários vinculados.");
	}

	@ExceptionHandler(MethodArgumentNotValidException.class)
	@ResponseStatus(HttpStatus.BAD_REQUEST)
	Map<String, Object> dadosInvalidos(MethodArgumentNotValidException exception) {
		Map<String, String> campos = new LinkedHashMap<>();
		exception.getBindingResult().getFieldErrors()
				.forEach(campo -> campos.putIfAbsent(campo.getField(), campo.getDefaultMessage()));
		return Map.of("erro", "dados_invalidos", "mensagem", "Confira os dados do condomínio.", "campos", campos);
	}

	@ExceptionHandler(HttpMessageNotReadableException.class)
	@ResponseStatus(HttpStatus.BAD_REQUEST)
	Map<String, String> corpoInvalido() {
		return Map.of("erro", "dados_invalidos", "mensagem", "Envie os dados do condomínio em formato JSON válido.");
	}
}
