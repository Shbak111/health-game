package com.ssafy.xrsize.controller.solo_play;

import com.ssafy.xrsize.dto.solo_play.Player;
import com.ssafy.xrsize.dto.solo_play.RoomStatus;
import com.ssafy.xrsize.exception.XRSizeCustomException;
import com.ssafy.xrsize.exception.XRSizeErrorCode;
import com.ssafy.xrsize.service.GameScheduler;
import com.ssafy.xrsize.service.solo_play.MonsterService;
import com.ssafy.xrsize.service.solo_play.GameService;
import lombok.RequiredArgsConstructor;
import org.springframework.context.event.EventListener;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.messaging.handler.annotation.DestinationVariable;
import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.messaging.handler.annotation.SendTo;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.stereotype.Controller;
import org.springframework.web.socket.messaging.SessionDisconnectEvent;

import java.util.HashMap;
import java.util.Map;

@Controller
@EnableScheduling
@RequiredArgsConstructor
public class WebSocketController {

    private final SimpMessagingTemplate simpMessagingTemplate;
    private final GameService gameService;
    private final GameScheduler gameScheduler;

    // 연결 종료 이벤트 발생시 해당 메서드 실행
    @EventListener
    public void handleWebSocketDisconnect(SessionDisconnectEvent event) {
        StompHeaderAccessor headerAccessor = StompHeaderAccessor.wrap(event.getMessage());
        String sessionId = headerAccessor.getSessionId();

        System.out.println("WebSocket disconnected: sessionId = " + sessionId);

        // 연결 종료 시 플레이어 상태가 WAIT이 아니었으면, 방 참가 중이라는 뜻이기 때문에 해당 room에서도 삭제
        try {
            gameService.removePlayerFromRooms(sessionId);
        } catch (Exception e) {
            throw new XRSizeCustomException(XRSizeErrorCode.INVALID_ROOM_ID);
        }
        // 연결 종료 시 sessionId에 해당하는 플레이어 데이터 정리
        try {
            gameService.removePlayerBySessionId(sessionId);
        } catch (Exception e) {
            throw new XRSizeCustomException(XRSizeErrorCode.INVALID_PLAYER);
        }

        // 연결 종료 후 현재 플레이어들 log 용 코드
        Map<String, Player> players = gameService.getPlayers();
        System.out.println("Removed player with sessionId: " + sessionId);
        System.out.println("current users: " + players);
    }

    // 웹소켓 초기 연결 시
    @MessageMapping("/game/solo/hello")
    public void gameHello(Map<String, Object> request, StompHeaderAccessor headerAccessor) {
        String sessionId = headerAccessor.getSessionId();
        String nickname = (String) request.get("nickname");

        gameService.addPlayer(sessionId, nickname);
        System.out.println("added player: " + gameService.getPlayerByNickname(nickname));

        // 클라이언트로 메시지 전송
        simpMessagingTemplate.convertAndSend("/topic/hello", "Hello! " + nickname + " You entered the game");
    }

    // 스테이지 방 생성 및 참가 => 추후에 두 단계로 구분해야함. 엔드 포인트 분리 해서 방 생성이랑 참가랑 따로
    @MessageMapping("/game/solo/join")
    public ResponseEntity<?> joinGame(Map<String, Object> request) {
        String roomId = (String) request.get("roomid");
        String nickname = (String) request.get("nickname");
        int difficulty = (int) request.get("difficulty");
        String type = (String) request.get("type");

        // 대기하면서 플레이어를 검색
        Player player = gameService.getPlayerByNickname(nickname);

        System.out.println("try join game: " + roomId + " nickname: " + nickname);
        System.out.println(player);

        // 싱글 플레이 기준 방 생성자는 항상 MANAGER 임
        player.setGrant("MANAGER");
        // 방 생성
        gameService.generateStageRoom(roomId, type, difficulty);
        // 방 참가
        gameService.joinRoom(roomId, player);

        // 방에 참가 한 후
        Map<String, Object> response = new HashMap<>();
        // 참가자 등 최소한의 정보를 가진 roomStatus 업데이트
        RoomStatus room = gameService.findRoom(roomId);
        response.put("status", room);
        // 클라이언트로 메시지 전송
        simpMessagingTemplate.convertAndSend("/topic/" + roomId + "/status", response);

        return ResponseEntity.ok(roomId + " join success");
    }

    // 방 나가기
    @MessageMapping("/game/exit")
    public void exit(Map<String, Object> request) {
        String roomId = (String) request.get("roomid");
        String nickname = (String) request.get("nickname");

        gameService.exitRoom(roomId, nickname);

        Map<String, Object> response = new HashMap<>();
        try {
            response.put("status", gameService.findRoom(roomId));
        } catch (Exception e) {
            System.out.println("이미 존재하지 않는 방입니다.");
        }
        // 방에 아직 있을 모든 클라이언트에게 메시지 전송
        simpMessagingTemplate.convertAndSend("/topic/" + roomId + "/status", response);

        // 나간 플레이어에게 메세지 전송
        simpMessagingTemplate.convertAndSend("/topic/" + nickname + "/hello", "방 나가기 성공");
    }

    // 게임 시작
    @MessageMapping("/game/solo/start_game")
    public void startGame(Map<String, Object> request) {
        String roomId = (String) request.get("roomid");

        // 게임을 시작하기 위한 초기 게임값으로 세팅
        gameService.SetFirstType(roomId);
        // 게임 스케쥴링 시작
        gameScheduler.startGameScheduler(roomId);

        simpMessagingTemplate.convertAndSend("/topic/" + roomId + "/status", "game start");
    }

    // 정확도 수신
    @MessageMapping("/game/solo/{roomId}/acc")
    public void listenAccuracy(@DestinationVariable String roomId, Map<String, Object> request) {
        String nickname = (String) request.get("nickname");
        int acc = (int) request.get("accuracy");

        RoomStatus roomStatus = gameService.findRoom(roomId);
        Player player = roomStatus.getPlayers().get(nickname);
        player.setAccuracy(acc);
    }

    // 게임 일시정지 신호 수신
    @MessageMapping("/game/solo/{roomId}/pause")
    public void listenPause(@DestinationVariable String roomId) {
        gameScheduler.pauseGameScheduler(roomId);
    }

    // 게임 재시작 신호 수신
    @MessageMapping("/game/solo/{roomId}/resume")
    public void listenResume(@DestinationVariable String roomId) {
        gameScheduler.resumeGameScheduler(roomId);
    }

    // 게임 끝내기
    @MessageMapping("/game/solo/{roomId}/end")
    public void endGame(@DestinationVariable String roomId) {
        // result로 업데이트
        gameService.endGame(roomId);
    }

    // 민우 코딩 추가

    // 솔로 챌린지 시작
    @MessageMapping("/game/solo_challenge/join")
    public ResponseEntity<?> joinChallengeGame(Map<String, Object> request) {
        String roomId = (String) request.get("roomid");
        String nickname = (String) request.get("nickname");
        int difficulty = (int) request.get("difficulty");
        String type = (String) request.get("type");

        // 대기하면서 플레이어를 검색
        Player player = gameService.getPlayerByNickname(nickname);

        System.out.println("try join challenge game: " + roomId + " nickname: " + nickname);
        System.out.println(player);

        // 싱글 플레이 기준 방 생성자는 항상 MANAGER 임
        player.setGrant("MANAGER");
        // 챌린지 모드용 방 생성 (공격 전용)
        gameService.generateStageRoom(roomId, type, difficulty);
        // 방 참가
        gameService.joinRoom(roomId, player);

        // 방에 참가 한 후
        Map<String, Object> response = new HashMap<>();
        // 참가자 등 최소한의 정보를 가진 roomStatus 업데이트
        RoomStatus room = gameService.findRoom(roomId);
        response.put("status", room);
        // 클라이언트로 메시지 전송
        simpMessagingTemplate.convertAndSend("/topic/" + roomId + "/status", response);

        return ResponseEntity.ok(roomId + " join success");
    }

    // 솔로 챌린지 게임 시작
    @MessageMapping("/game/solo_challenge/start_game")
    public void startChallengeGame(Map<String, Object> request) {
        String roomId = (String) request.get("roomid");

            // 게임을 시작하기 위한 초기 게임값으로 세팅
            gameService.SetFirstType(roomId);
            // 게임 스케쥴링 시작
            gameScheduler.startGameScheduler(roomId);
    
            simpMessagingTemplate.convertAndSend("/topic/" + roomId + "/status", "game start");
        }
    
    // 솔로 챌린지 정확도 수신
    @MessageMapping("/game/solo_challenge/{roomId}/acc")
    public void listenChallengeAccuracy(@DestinationVariable String roomId, Map<String, Object> request) {
        String nickname = (String) request.get("nickname");
        int acc = (int) request.get("accuracy");

        RoomStatus roomStatus = gameService.findRoom(roomId);
        Player player = roomStatus.getPlayers().get(nickname);
        player.setAccuracy(acc);
    }

    // 솔로 챌린지 게임 끝내기
    @MessageMapping("/game/solo_challenge/{roomId}/end")
    public void endChallengeGame(@DestinationVariable String roomId) {
        // result로 업데이트
        gameService.endGame(roomId);
    }

}
