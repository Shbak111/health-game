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

    // 웹소켓 연결 시, 즉 게임 참가 시.
    @MessageMapping("/game/solo/hello")
    @SendTo("/topic/hello")
    public ResponseEntity<?> gameHello(Map<String, Object> request) {
        // 요청에서 content 필드 추출
        String content = (String) request.get("content");
        System.out.println("Received: " + content);

        // 예시 용 player 생성 및 임시 방 생성과 참가
        Player player = Player.builder().nickname("user1").build();
        socketService.SoloGenerateAndjoin(player);

        // 클라이언트로 보낼 메시지
        return ResponseEntity.ok("Hello! You entered the game. Your message: " + content);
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
