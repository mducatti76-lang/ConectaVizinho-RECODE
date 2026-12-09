package com.conectavizinho.backend.provisionamento;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.BDDMockito.given;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;

import java.nio.CharBuffer;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;

import com.conectavizinho.backend.model.PerfilUsuario;
import com.conectavizinho.backend.model.Usuario;
import com.conectavizinho.backend.repository.UsuarioRepository;

@ExtendWith(MockitoExtension.class)
class ProvisionamentoAdministradorTest {

	private static final String EMAIL = "admin@example.test";
	private static final String SENHA_TESTE = "Credencial-ficticia-4.5A.3";

	@Mock
	private UsuarioRepository usuarios;

	@Mock
	private Usuario usuarioSalvo;

	private final BCryptPasswordEncoder encoder = new BCryptPasswordEncoder();

	@Test
	void criaContaAdministrativaComHashBcrypt() {
		given(usuarios.saveAndFlush(any(Usuario.class))).willReturn(usuarioSalvo);
		given(usuarioSalvo.getId()).willReturn(42L);

		assertThat(servico().criar("  Administrador de Teste  ", " ADMIN@EXAMPLE.TEST ", senha())).isEqualTo(42L);

		ArgumentCaptor<Usuario> registro = ArgumentCaptor.forClass(Usuario.class);
		verify(usuarios).existsByPerfil(PerfilUsuario.ADMINISTRADOR);
		verify(usuarios).existsByEmail(EMAIL);
		verify(usuarios).saveAndFlush(registro.capture());
		Usuario admin = registro.getValue();
		assertThat(admin.getNome()).isEqualTo("Administrador de Teste");
		assertThat(admin.getEmail()).isEqualTo(EMAIL);
		assertThat(admin.getPerfil()).isEqualTo(PerfilUsuario.ADMINISTRADOR);
		assertThat(admin.getCondominio()).isNull();
		assertThat(admin.getDataNascimento()).isNull();
		assertThat(admin.isAtivo()).isTrue();
		assertThat(admin.isDisponivel()).isFalse();
		String hash = admin.getSenhaHash();
		assertThat(hash.startsWith("$2a$") && hash.length() == 60).isTrue();
		assertThat(encoder.matches(CharBuffer.wrap(senha()), hash)).isTrue();
		assertThat(encoder.matches("outra-credencial", hash)).isFalse();
	}

	@Test
	void recusaEmailDuplicadoAposNormalizacao() {
		given(usuarios.existsByEmail(EMAIL)).willReturn(true);

		assertThatThrownBy(() -> servico().criar("Administrador de Teste", " ADMIN@EXAMPLE.TEST ", senha()))
				.isInstanceOf(ProvisionamentoAdministrador.Recusado.class)
				.hasMessage("O e-mail já está cadastrado.");
		verify(usuarios, never()).saveAndFlush(any(Usuario.class));
	}

	@Test
	void recusaSegundoAdministradorMesmoComOutroEmail() {
		given(usuarios.existsByPerfil(PerfilUsuario.ADMINISTRADOR)).willReturn(true);

		assertThatThrownBy(() -> servico().criar("Administrador de Teste", EMAIL, senha()))
				.isInstanceOf(ProvisionamentoAdministrador.Recusado.class)
				.hasMessage("Já existe uma conta administrativa.");
		verify(usuarios, never()).saveAndFlush(any(Usuario.class));
	}

	@Test
	void recusaEntradasInvalidasAntesDeConsultarRepositorio() {
		assertThatThrownBy(() -> servico().criar(" ", EMAIL, senha()))
				.isInstanceOf(ProvisionamentoAdministrador.Recusado.class).hasMessageContaining("nome");
		assertThatThrownBy(() -> servico().criar("Administrador de Teste", "admin-invalido", senha()))
				.isInstanceOf(ProvisionamentoAdministrador.Recusado.class).hasMessageContaining("e-mail");
		assertThatThrownBy(() -> servico().criar("Administrador de Teste", EMAIL, new char[0]))
				.isInstanceOf(ProvisionamentoAdministrador.Recusado.class).hasMessageContaining("12 caracteres");
		assertThatThrownBy(() -> servico().criar("Administrador de Teste", EMAIL, "é".repeat(37).toCharArray()))
				.isInstanceOf(ProvisionamentoAdministrador.Recusado.class).hasMessageContaining("72 bytes");
		verifyNoInteractions(usuarios);
	}

	private ProvisionamentoAdministrador servico() {
		return new ProvisionamentoAdministrador(usuarios, encoder);
	}

	private char[] senha() {
		return SENHA_TESTE.toCharArray();
	}
}
