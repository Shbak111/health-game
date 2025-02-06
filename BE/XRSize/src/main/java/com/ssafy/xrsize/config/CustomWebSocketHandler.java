package com.ssafy.xrsize.config;

import org.springframework.stereotype.Component;
import org.springframework.web.socket.*;
import org.springframework.web.socket.handler.TextWebSocketHandler;
import java.util.concurrent.ConcurrentHashMap;

@Component  // Bean으로 등록
public class CustomWebSocketHandler extends TextWebSocketHandler {

    private static final ConcurrentHashMap<String, WebSocketSession> sessionMap = new ConcurrentHashMap<>();

    @Override
    public void afterConnectionEstablished(WebSocketSession session) {
        String sessionId = session.getId();
        sessionMap.put(sessionId, session);
        System.out.println("WebSocket 연결됨: " + sessionId);
    }

    @Override
    public void afterConnectionClosed(WebSocketSession session, CloseStatus status) {
        sessionMap.remove(session.getId());
        System.out.println("WebSocket 연결 종료: " + session.getId());
    }

    public void disconnectSession(String sessionId) {
        WebSocketSession session = sessionMap.remove(sessionId);
        if (session != null && session.isOpen()) {
            try {
                session.close();
                System.out.println("WebSocket 연결 해제: " + sessionId);
            } catch (Exception e) {
                System.err.println("WebSocket 해제 실패: " + e.getMessage());
            }
        }
    }
}
