package com.ssafy.xrsize;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.context.annotation.EnableAspectJAutoProxy;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.data.jpa.repository.config.EnableJpaAuditing;

@SpringBootApplication
@EnableAspectJAutoProxy
@EnableJpaAuditing
@RestController
public class XrSizeApplication {

	@GetMapping("/")
	public String home() {
		return "hi";
	}

	public static void main(String[] args) {
		SpringApplication.run(XrSizeApplication.class, args);
	}

}
