package com.ssafy.xrsize.config;

import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.ResourceHandlerRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

@Configuration
public class WebMvcConfig implements WebMvcConfigurer {
    @Override
    public void addResourceHandlers(ResourceHandlerRegistry registry) {
        registry.addResourceHandler("/images/**")
                .addResourceLocations("file:/app/images/");

        registry.addResourceHandler("/characters/**")
                .addResourceLocations("file:/app/images/characters/");

        registry.addResourceHandler("/monsters/**")
                .addResourceLocations("file:/app/images/monsters/");

        registry.addResourceHandler("/actions/**")
                .addResourceLocations("file:/app/images/actions/");
    }
}