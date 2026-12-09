package com.conectavizinho.backend;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

import com.conectavizinho.backend.provisionamento.ComandoProvisionarAdministrador;

@SpringBootApplication
public class BackendApplication {

	public static void main(String[] args) {
		if (ComandoProvisionarAdministrador.solicitado(args)) {
			System.exit(ComandoProvisionarAdministrador.executar(args, System.console()));
			return;
		}
		SpringApplication.run(BackendApplication.class, args);
	}

}
