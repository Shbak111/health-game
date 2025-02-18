package com.ssafy.xrsize.config;

import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.ResourceHandlerRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

@Configuration
public class WebMvcConfig implements WebMvcConfigurer {
    @Override
    public void addResourceHandlers(ResourceHandlerRegistry registry) {
        registry.addResourceHandler("/images/**")
                .addResourceLocations("file:/BE/XRSize/images/");

        // 필요한 경우 추가 경로 설정
        registry.addResourceHandler("/characters/**")
                .addResourceLocations("file:/BE/XRSize/images/characters/");

        registry.addResourceHandler("/monsters/**")
                .addResourceLocations("file:/BE/XRSize/images/monsters/");

        registry.addResourceHandler("/actions/**")
                .addResourceLocations("file:/BE/XRSize/images/actions/");
    }
}