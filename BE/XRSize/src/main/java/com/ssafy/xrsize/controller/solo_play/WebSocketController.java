package com.ssafy.xrsize.controller.solo_play;

import org.springframework.http.ResponseEntity;
import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.messaging.handler.annotation.SendTo;
import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.RequestBody;

import java.util.Map;

@Controller
public class WebSocketController {

    @MessageMapping("/game/solo/hello")
    @SendTo("/topic/hello")
    public String gameHello(Map<String, Object> request) {
        // 요청에서 content 필드 추출
        String content = (String) request.get("content");
        System.out.println("Received: " + content);

        // 클라이언트로 보낼 메시지
        return "Hello! You entered the game. Your message: " + content;
    }
}
