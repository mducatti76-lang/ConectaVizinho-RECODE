package com.conectavizinho.backend.provisionamento;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.verifyNoInteractions;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.SpringBootTest.UseMainMethod;
import org.springframework.boot.test.context.SpringBootTest.WebEnvironment;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

@SpringBootTest(useMainMethod = UseMainMethod.ALWAYS, webEnvironment = WebEnvironment.NONE, properties = {
		"spring.datasource.url=jdbc:mysql://127.0.0.1:1/conectavizinho",
		"spring.datasource.username=",
		"spring.datasource.password="
})
class InicializacaoSemProvisionamentoTest {

	@MockitoBean
	private ProvisionamentoAdministrador provisionamento;

	@Autowired
	private PasswordEncoder encoder;

	@Test
	void inicializacaoSemOpcaoNaoChamaProvisionamento() {
		verifyNoInteractions(provisionamento);
		assertThat(encoder).isInstanceOf(BCryptPasswordEncoder.class);
	}
}
