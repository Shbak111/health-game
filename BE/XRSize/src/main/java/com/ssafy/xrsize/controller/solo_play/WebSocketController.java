package com.ssafy.xrsize.controller.solo_play;

import com.ssafy.xrsize.dto.solo_play.Player;
import com.ssafy.xrsize.dto.solo_play.RoomStatus;
import com.ssafy.xrsize.service.solo_play.WebSocketService;
import lombok.RequiredArgsConstructor;
import org.springframework.context.event.EventListener;
import org.springframework.core.task.TaskExecutor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.messaging.handler.annotation.SendTo;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.socket.messaging.SessionConnectEvent;
import org.springframework.web.socket.messaging.SessionConnectedEvent;
import org.springframework.web.socket.messaging.SessionDisconnectEvent;

import java.util.HashMap;
import java.util.Map;
import java.util.concurrent.Executor;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

@Controller
@EnableScheduling
@RequiredArgsConstructor
public class WebSocketController {

    private final SimpMessagingTemplate simpMessagingTemplate;
    private final WebSocketService socketService;
    private final ExecutorService executorService = Executors.newFixedThreadPool(10);

    @EventListener
    public void handleWebSocketDisconnect(SessionDisconnectEvent event) {
        StompHeaderAccessor headerAccessor = StompHeaderAccessor.wrap(event.getMessage());
        String sessionId = headerAccessor.getSessionId();

        System.out.println("WebSocket disconnected: sessionId = " + sessionId);

        // 연결 종료 시 sessionId에 해당하는 플레이어 데이터 정리
        socketService.removePlayerBySessionId(sessionId);
        System.out.println("Removed player with sessionId: " + sessionId);
    }

    // 웹소켓 연결 시
    @MessageMapping("/game/solo/hello")
    @SendTo("/topic/hello")
    public ResponseEntity<?> gameHello(Map<String, Object> request, StompHeaderAccessor headerAccessor) {
        String sessionId = headerAccessor.getSessionId();
        String nickname = (String) request.get("nickname");

        socketService.addPlayer(sessionId,nickname);
        System.out.println("added player: " + socketService.getPlayerByNickname(nickname));
        // 클라이언트로 보낼 메시지
        return ResponseEntity.ok("Hello!" + nickname + " You entered the game");
    }

    // 방 생성 및 참가
    @MessageMapping("/game/solo/join")
    @SendTo("/topic/hello")
    public ResponseEntity<?> joinGame(Map<String, Object> request) {
        String roomId = (String) request.get("roomid");
        String nickname = (String) request.get("nickname");

        // 최대 대기 시간 설정 (예: 5초)
        int maxWaitTime = 5000; // 밀리초
        int waitedTime = 0;

        // 대기하면서 플레이어를 검색
        Player player = null;
        while (waitedTime < maxWaitTime) {
            player = socketService.getPlayerByNickname(nickname);
            if (player != null) {
                break;
            }
            try {
                Thread.sleep(100); // 100ms 대기
                waitedTime += 100;
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
                return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                        .body("Error while waiting for player to be added.");
            }
        }

        if (player == null) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                    .body("Player not found. Please try again.");
        }

        System.out.println("try join game: " + roomId + " " + nickname);
        System.out.println(player);

        socketService.SoloGenerateAndjoin(roomId, player);

        return ResponseEntity.ok(roomId + " join success");
    }

    // 게임 시작
    @MessageMapping("/game/solo/start_game")
    public void startGame(Map<String, Object> request) {
        String roomId = (String) request.get("roomid");
        
        socketService.getRooms().get(roomId).setStatus("INGAME");

        simpMessagingTemplate.convertAndSend("/topic/" + roomId + "/status", "game start");
    }

    // 게임 세션 시작 후 game status 정기 업데이트 (현재는 시간만. 0123 승훈)
    // 주기적으로 게임 상태 업데이트 브로드캐스트
    @Scheduled(fixedRate = 1000) // 1초마다 실행
    public void gameStatus() {
        socketService.getRooms().forEach((roomId, roomStatus) -> {
            if ("INGAME".equals(roomStatus.getStatus())) {
                executorService.submit(() -> updateStatus(roomId, roomStatus));
            }
        });
    }

    public void updateStatus(String roomId, RoomStatus roomStatus) {
        Map<String, Object> response = new HashMap<>();
        
        // 방이 대기 상태이면 증가 시키지 않음. 인게임 일 때만 증가시킴
        response.put("status", roomStatus);

        // 타이머 감소
        if (roomStatus.getActionTime() > 0) {
            roomStatus.setActionTime(roomStatus.getActionTime() - 1);
            // 전체 소요 시간 증가
            roomStatus.setSpendTime(roomStatus.getSpendTime() + 1);
        } else {
            roomStatus.setActionTime(30); // 시간이 0이 되면 다시 초기화
        }

        // 클라이언트로 메시지 전송
        simpMessagingTemplate.convertAndSend("/topic/" + roomId + "/status", response);
        System.out.println("Broadcasting time for Room " + roomId + ": " + roomStatus);
    }
}
