package com.ssafy.xrsize.config;

import lombok.RequiredArgsConstructor;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.server.ServerHttpRequest;
import org.springframework.messaging.simp.config.MessageBrokerRegistry;
import org.springframework.web.socket.WebSocketHandler;
import org.springframework.web.socket.config.annotation.*;
import org.springframework.web.socket.server.support.DefaultHandshakeHandler;

import java.security.Principal;
import java.util.Map;

@Configuration
@EnableWebSocketMessageBroker
public class WebSocketConfig implements WebSocketMessageBrokerConfigurer {

    @Override
    public void registerStompEndpoints(StompEndpointRegistry registry) {
        // STOMP 환경 상에서 * 특수 문자로 설정이 불가능
        registry.addEndpoint("/api/ws").setAllowedOrigins("https://i12e202.p.ssafy.io", "http://localhost:8080");
    }

    @Override
    public void configureMessageBroker(MessageBrokerRegistry registry) {
        // server -> client, use like subscribe("/topic/status")
        registry.enableSimpleBroker("/topic", "/queue");
        // client -> server, use like publish("/game/hello")
        registry.setUserDestinationPrefix("/user");
    }
}
