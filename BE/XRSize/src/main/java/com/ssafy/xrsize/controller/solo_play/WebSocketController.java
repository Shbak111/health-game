package com.ssafy.xrsize.controller.solo_play;

import com.ssafy.xrsize.dto.solo_play.Monster;
import com.ssafy.xrsize.dto.solo_play.Player;
import com.ssafy.xrsize.dto.solo_play.RoomStatus;
import com.ssafy.xrsize.service.GameScheduler;
import com.ssafy.xrsize.service.solo_play.WebSocketService;
import lombok.RequiredArgsConstructor;
import org.springframework.context.event.EventListener;
import org.springframework.core.task.TaskExecutor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.messaging.handler.annotation.DestinationVariable;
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
import java.util.List;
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
    private final GameScheduler gameScheduler;

    @EventListener
    public void handleWebSocketDisconnect(SessionDisconnectEvent event) {
        StompHeaderAccessor headerAccessor = StompHeaderAccessor.wrap(event.getMessage());
        String sessionId = headerAccessor.getSessionId();

        System.out.println("WebSocket disconnected: sessionId = " + sessionId);

        // 연결 종료 시 sessionId에 해당하는 플레이어 데이터 정리
        socketService.removePlayerBySessionId(sessionId);
        Map<String, Player> players = socketService.getPlayers();
        System.out.println("Removed player with sessionId: " + sessionId);
        System.out.println("current users: " + players);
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

        // 대기하면서 플레이어를 검색
        Player player = socketService.getPlayerByNickname(nickname);

        if (player == null) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                    .body("Player not found. Please try again.");
        }

        System.out.println("try join game: " + roomId + " nickname: " + nickname);
        System.out.println(player);

        // 싱글 플레이 기준 방 생성자는 항상 MANAGER 임
        player.setGrant("MANAGER");
        // 방 참가
        socketService.SoloGenerateAndjoin(roomId, player);

        return ResponseEntity.ok(roomId + " join success");
    }

    // 게임 시작
    @MessageMapping("/game/solo/start_game")
    public void startGame(Map<String, Object> request) {
        String roomId = (String) request.get("roomid");

        // 게임을 시작하기 위한 초기 게임값으로 세팅
        socketService.SetFirstType(roomId);
        RoomStatus roomStatus = socketService.getRooms().get(roomId);
        roomStatus.setMonster(new Monster());
        roomStatus.setStatus("INGAME");
        gameScheduler.startGameScheduler(roomId, roomStatus);

        simpMessagingTemplate.convertAndSend("/topic/" + roomId + "/status", "game start");
    }

    // 정확도 수신
    @MessageMapping("/game/solo/{roomId}/acc")
    public void listenAccuracy(@DestinationVariable String roomId, Map<String, Object> request) {
        String nickname = (String) request.get("nickname");
        int acc = (int) request.get("accuracy");

        RoomStatus roomStatus = socketService.getRooms().get(roomId);
        Player player = roomStatus.getPlayers().get(nickname);
        player.setAccuracy(acc);
    }

    // 게임 끝내기
    @MessageMapping("/game/solo/{roomId}/end")
    public void endGame(@DestinationVariable String roomId) {
        // result로 업데이트
        socketService.endGame(roomId);
        // 해당 roomId로 log에서 긁어와서 결과 다시 유저에게 보내주는 로직 필요.

    }

}
