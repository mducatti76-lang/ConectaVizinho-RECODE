package com.conectavizinho.backend.provisionamento;

import java.nio.ByteBuffer;
import java.nio.CharBuffer;
import java.nio.charset.StandardCharsets;
import java.util.regex.Pattern;

import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

import com.conectavizinho.backend.model.PerfilUsuario;
import com.conectavizinho.backend.model.Usuario;
import com.conectavizinho.backend.repository.UsuarioRepository;

@Service
public class ProvisionamentoAdministrador {

	private static final Pattern FORMATO_EMAIL =
			Pattern.compile("[^\\s\\p{Cntrl}@]+@[^\\s\\p{Cntrl}@]+\\.[^\\s\\p{Cntrl}@]+",
					Pattern.UNICODE_CHARACTER_CLASS);

	private final UsuarioRepository usuarios;
	private final PasswordEncoder encoder;

	public ProvisionamentoAdministrador(UsuarioRepository usuarios, PasswordEncoder encoder) {
		this.usuarios = usuarios;
		this.encoder = encoder;
	}

	// No InnoDB, a leitura serializável também bloqueia a inserção concorrente
	// no intervalo pesquisado quando ainda não existe administrador.
	@Transactional(isolation = Isolation.SERIALIZABLE)
	public Long criar(String nome, String email, char[] senha) {
		String nomeNormalizado = nome == null ? "" : nome.strip();
		String emailNormalizado = Usuario.normalizarEmail(email);
		if (nomeNormalizado.isEmpty() || nomeNormalizado.codePointCount(0, nomeNormalizado.length()) > 150) {
			throw new Recusado("Informe um nome com até 150 caracteres.");
		}
		if (emailNormalizado.codePointCount(0, emailNormalizado.length()) > 254
				|| !FORMATO_EMAIL.matcher(emailNormalizado).matches()) {
			throw new Recusado("Informe um e-mail válido com até 254 caracteres.");
		}
		validarSenha(senha);

		if (usuarios.existsByPerfil(PerfilUsuario.ADMINISTRADOR)) {
			throw new Recusado("Já existe uma conta administrativa.");
		}
		if (usuarios.existsByEmail(emailNormalizado)) {
			throw new Recusado("O e-mail já está cadastrado.");
		}

		String hash = encoder.encode(CharBuffer.wrap(senha));
		Usuario administrador = Usuario.novoAdministrador(nomeNormalizado, emailNormalizado, hash);
		return usuarios.saveAndFlush(administrador).getId();
	}

	private static void validarSenha(char[] senha) {
		if (senha == null || Character.codePointCount(senha, 0, senha.length) < 12
				|| CharBuffer.wrap(senha).codePoints().allMatch(Character::isWhitespace)) {
			throw new Recusado("Informe uma senha com pelo menos 12 caracteres.");
		}

		ByteBuffer utf8 = StandardCharsets.UTF_8.encode(CharBuffer.wrap(senha));
		int tamanho = utf8.remaining();
		while (utf8.hasRemaining()) {
			utf8.put((byte) 0);
		}
		if (tamanho > 72) {
			throw new Recusado("A senha excede o limite de 72 bytes em UTF-8 do BCrypt.");
		}
	}

	static class Recusado extends RuntimeException {
		Recusado(String mensagem) {
			super(mensagem);
		}
	}
}
