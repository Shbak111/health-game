package com.ssafy.xrsize;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.context.annotation.EnableAspectJAutoProxy;
import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@SpringBootApplication
@EnableAspectJAutoProxy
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
