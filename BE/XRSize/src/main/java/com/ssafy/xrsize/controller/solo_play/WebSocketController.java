package com.ssafy.xrsize.controller.solo_play;

import com.ssafy.xrsize.dto.solo_play.Player;
import com.ssafy.xrsize.dto.solo_play.RoomStatus;
import com.ssafy.xrsize.service.solo_play.WebSocketService;
import lombok.RequiredArgsConstructor;
import org.springframework.core.task.TaskExecutor;
import org.springframework.http.ResponseEntity;
import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.messaging.handler.annotation.SendTo;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.RequestBody;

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
    private final ExecutorService executorService = Executors.newCachedThreadPool();

    // 웹소켓 연결 시
    @MessageMapping("/game/solo/hello")
    @SendTo("/topic/hello")
    public ResponseEntity<?> gameHello(Map<String, Object> request) {
        Player player = Player.builder().nickname((String) request.get("nickname")).build();

        socketService.addPlayer(player);
        System.out.println(player);
        // 클라이언트로 보낼 메시지
        return ResponseEntity.ok("Hello! You entered the game");
    }

    // 게임 시작
    @MessageMapping("/game/solo/ingame")
    public ResponseEntity<?> startGame(Map<String, Object> request) {
        int roomId = (int) request.get("roomId");
        
        socketService.getRooms().get(roomId).setStatus("INGAME");

        return ResponseEntity.ok("game start");
    }

    // 게임 세션 시작 후 game status 정기 업데이트 (현재는 시간만. 0123 승훈)
    // 주기적으로 게임 상태 업데이트 브로드캐스트
    @Scheduled(fixedRate = 1000) // 1초마다 실행
    public void gameStatus() {
        socketService.getRooms().forEach((roomId, RoomStatus) -> {
            executorService.submit(() -> updateStatus(roomId,RoomStatus));
        });
    }

    public void updateStatus(Integer roomId, RoomStatus roomStatus) {
        // 방이 대기 상태이면 증가 시키지 않음. 인게임 일 때만 증가시킴
        if("INGAME".equals(roomStatus.getStatus())) {
            Map<String, Object> response = new HashMap<>();
            response.put("status", roomStatus);

            // 클라이언트로 메시지 전송
            simpMessagingTemplate.convertAndSend("/topic/" + roomId + "/status", response);

            // 타이머 감소
            if (roomStatus.getActionTime() > 0) {
                roomStatus.setActionTime(roomStatus.getActionTime() - 1);
            } else {
                roomStatus.setActionTime(30); // 시간이 0이 되면 다시 초기화
            }

            // 전체 소요 시간 증가
            roomStatus.setSpendTime(roomStatus.getSpendTime() + 1);

            System.out.println("Broadcasting time for Room " + roomId + ": " + roomStatus);
        }
    }
}
