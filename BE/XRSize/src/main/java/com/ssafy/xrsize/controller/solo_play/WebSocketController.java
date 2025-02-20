package com.ssafy.xrsize.controller.solo_play;

import com.ssafy.xrsize.controller.GameController;
import com.ssafy.xrsize.dto.solo_play.Player;
import com.ssafy.xrsize.dto.solo_play.RoomStatus;
import com.ssafy.xrsize.exception.XRSizeCustomException;
import com.ssafy.xrsize.exception.XRSizeErrorCode;
import com.ssafy.xrsize.service.GameScheduler;
import com.ssafy.xrsize.service.solo_play.MonsterService;
import com.ssafy.xrsize.service.solo_play.GameService;
import lombok.RequiredArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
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
import org.springframework.web.socket.messaging.SessionConnectedEvent;
import org.springframework.web.socket.messaging.SessionDisconnectEvent;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Controller
@EnableScheduling
@RequiredArgsConstructor
public class WebSocketController {

    private final SimpMessagingTemplate simpMessagingTemplate;
    private final GameService gameService;
    private final GameScheduler gameScheduler;

    private static final Logger logger = LoggerFactory.getLogger(WebSocketController.class);

    @EventListener
    public void handleWebSocketDisconnect(SessionDisconnectEvent event) {
        StompHeaderAccessor headerAccessor = StompHeaderAccessor.wrap(event.getMessage());
        String sessionId = headerAccessor.getSessionId();
        String nickname = gameService.sessionIdToNickname(sessionId);

        logger.info("WebSocket disconnected: sessionId = {}", sessionId);

        Player player = gameService.getPlayerByNickname(nickname);

        if (!"WAIT".equals(player.getStatus())) {
            gameService.sendResult(player.getRoomId());
        }

        try {
            gameService.removePlayerFromRooms(sessionId);
        } catch (Exception e) {
            throw new XRSizeCustomException(XRSizeErrorCode.INVALID_ROOM_ID);
        }

        try {
            gameService.removePlayerBySessionId(sessionId);
        } catch (Exception e) {
            throw new XRSizeCustomException(XRSizeErrorCode.INVALID_PLAYER);
        }

        logger.info("Removed player with sessionId: {}", sessionId);
        logger.info("Current users: {}", gameService.getPlayers());
    }

    // 웹소켓 초기 연결 시
    @MessageMapping("/game/solo/hello")
    public void gameHello(Map<String, Object> request, StompHeaderAccessor headerAccessor) {
        String sessionId = headerAccessor.getSessionId();
        String nickname = (String) request.get("nickname");
        int userId = (int) request.get("userid");
        int character = (int) request.get("character");

        gameService.addPlayer(sessionId, nickname, userId, character);
        logger.info("Added player: {}", gameService.getPlayerByNickname(nickname));

        simpMessagingTemplate.convertAndSend("/topic/hello", "Hello! " + nickname + " You entered the game");
    }

    // 스테이지 방 생성 및 참가 였는데
    // 지금 바껴서 이게 그냥 모든 방 생성을 담당하는 컨트롤러가 됨
    // 이유는 type으로  rooms에서 얘가 멀티 방인지 스테이지 방인지 인식 가능하기 때문에.
    @MessageMapping("/game/solo/generate")
    public ResponseEntity<?> generateGame(Map<String, Object> request, StompHeaderAccessor headerAccessor) {
        String roomId = (String) request.get("roomid");
        String sessionId = headerAccessor.getSessionId();
        String nickname = gameService.sessionIdToNickname(sessionId);
        String title = (String) request.get("title");
        int difficulty = (int) request.get("difficulty");
        String type = (String) request.get("type");

        Player player = gameService.getPlayerByNickname(nickname);

        logger.info("Try join game: {} | nickname: {}", roomId, nickname);
        logger.info("Player: {}", player);

        player.setGrant("MANAGER");
        gameService.generateRoom(roomId, type, difficulty, title);
        gameService.joinRoom(roomId, player);

        Map<String, Object> statResponse = new HashMap<>();
        RoomStatus room = gameService.findRoom(roomId);
        statResponse.put("status", room);
        logger.info("Joined room: {}", room);

        simpMessagingTemplate.convertAndSend("/topic/" + roomId + "/status", statResponse);
        gameService.selectRoomList(type);

        return ResponseEntity.ok(roomId + " generate success");
    }

    // 타입으로 방 조회
    @MessageMapping("/game/list")
    public void selectRooms(Map<String, Object> request) {
        String type = (String) request.get("type");
        gameService.selectRoomList(type);
    }

    // 특정 게임 방에 참가
    // 모든 케이스의 방 참가에 이 컨트롤러가 쓰임
    @MessageMapping("/game/join")
    public void joinGame(Map<String, Object> request, StompHeaderAccessor headerAccessor) {
        String roomId = (String) request.get("roomid");
        String sessionId = headerAccessor.getSessionId();
        String nickname = gameService.sessionIdToNickname(sessionId);
        Player player = gameService.getPlayerByNickname(nickname);

        // 권한 참가자로 설정
        player.setGrant("PARTICIPANT");
        // 참가하고자 하는 방에 참가
        gameService.joinRoom(roomId, player);
        // 방 상태 전파
        gameService.selectRoomStatus(roomId);
        // 방 리스트 업데이트
        gameService.selectRoomList("MULTI");
    }

    // 그냥 방 스탯 단순 조회
    @MessageMapping("/game/status")
    public void sendFirstStatus(Map<String, Object> request) {
        String roomId = (String) request.get("roomid");

        gameService.selectRoomStatus(roomId);
    }

    // 방 나가기
    @MessageMapping("/game/exit")
    public void exit(Map<String, Object> request, StompHeaderAccessor headerAccessor) {
        String roomId = (String) request.get("roomid");
        String sessionId = headerAccessor.getSessionId();
        String nickname = gameService.sessionIdToNickname(sessionId);

        gameService.exitRoom(roomId, nickname);

        Map<String, Object> response = new HashMap<>();
        try {
            response.put("status", gameService.findRoom(roomId));
        } catch (Exception e) {
            logger.warn("Room does not exist: {}", roomId);
        }

        simpMessagingTemplate.convertAndSend("/topic/" + roomId + "/status", response);
        simpMessagingTemplate.convertAndSend("/topic/" + nickname + "/hello", "방 나가기 성공");
    }

    // 예상치 못한 경우에 대해 유저를 방에서 제거하는 엔드포인트
    @MessageMapping("/game/solo/remove")
    public void removePlayerFromAllRooms(Map<String, Object> request, StompHeaderAccessor headerAccessor) {
        String sessionId = headerAccessor.getSessionId();
        String nickname = gameService.sessionIdToNickname(sessionId);

        gameService.removePlayerFromAllrooms(nickname);
    }

    // 유저 준비 상태 변경
    @MessageMapping("/game/solo/ready")
    public void readyGame(Map<String, Object> request, StompHeaderAccessor headerAccessor) {
        String roomId = (String) request.get("roomid");
        String sessionId = headerAccessor.getSessionId();
        String nickname = gameService.sessionIdToNickname(sessionId);

        // 준비 상태 변경
        gameService.readyGame(roomId, nickname);
        // 변경된 준비 상태 전파
        gameService.selectRoomStatus(roomId);
    }

    // 게임 시작
    @MessageMapping("/game/solo/start_game")
    public void startGame(Map<String, Object> request) {
        String roomId = (String) request.get("roomid");
        logger.info("게임 시작 요청 받음: {}", roomId);
        gameService.changePlayerAndRoomToIngame(roomId);
        gameScheduler.startGameScheduler(roomId);

        simpMessagingTemplate.convertAndSend("/topic/" + roomId + "/status", "game start");
    }

    // 멀티 플레이의 경우 인게임 페이지로 진입하는 것을 알려줘야 함. 그러기 위한 메서드
    @MessageMapping("/game/solo/flag")
    public void listenStartFlag(Map<String, Object> request) {
        String roomId = (String) request.get("roomid");

        Map<String, Object> response = new HashMap<>();
        response.put("flag", true);

        simpMessagingTemplate.convertAndSend("/topic/" + roomId + "/flag", response);
    }

    // 정확도 수신
    @MessageMapping("/game/solo/{roomId}/acc")
    public void listenAccuracy(@DestinationVariable String roomId, Map<String, Object> request, StompHeaderAccessor headerAccessor) {
        String sessionId = headerAccessor.getSessionId();
        String nickname = gameService.sessionIdToNickname(sessionId);
        int acc = (int) request.get("accuracy");
        int count = (int) request.get("count");  // 운동 횟수도 함께 받음

        RoomStatus roomStatus = gameService.findRoom(roomId);
        if(!"PAUSED".equals(roomStatus.getStatus())) {
            Player player = gameService.getPlayerByNickname(nickname);
            player.setAccSum(player.getAccSum() + acc);
            player.setAccCount(player.getAccCount() + 1);
            player.setAccuracy((player.getAccSum() / player.getAccCount()));
            player.setCount(count);  // 운동 횟수 업데이트
            logger.info("{} 유저 현재 acc: {} , 현재 count: {}", player.getNickname(), player.getAccuracy(), player.getCount());
        }
    }

    // 멀티 플레이 빠른 입장
    @MessageMapping("/game/solo/quick-match")
    public void quickMatch(StompHeaderAccessor headerAccessor) {
        String sessionId = headerAccessor.getSessionId();
        String nickname = gameService.sessionIdToNickname(sessionId);
        // 참가할 수 있는 방 아이디 가져오기
        String roomId = gameService.quickMatch();
        logger.info("큌매칭 결과: {}", roomId);
        // 결과 roomId를 리턴 (null or String)
        Map<String, Object> response = new HashMap<>();
        response.put("roomid", roomId);
        simpMessagingTemplate.convertAndSend("/topic/" + nickname + "/matching", response);
    }

    // 게임 일시정지 신호 수신
    @MessageMapping("/game/solo/{roomId}/pause")
    public void listenPause(@DestinationVariable String roomId) {
        gameScheduler.pauseGameScheduler(roomId);
    }

    // 게임 재시작 신호 수신 => 진짜 게임 정지 했다가 재시작
    @MessageMapping("/game/solo/{roomId}/resume")
    public void listenResume(@DestinationVariable String roomId) {
        gameScheduler.resumeGameScheduler(roomId);
    }

    // 게임 턴 재시작 신호 수신 => 턴 종료 되었을 때만 사용
    @MessageMapping("/game/solo/{roomId}/turn")
    public void listenResumeTurn(@DestinationVariable String roomId) {
        gameScheduler.resumeTurnScheduler(roomId);
    }

    // 게임 끝내기
    @MessageMapping("/game/solo/{roomId}/end")
    public void endGame(@DestinationVariable String roomId) {
        // result로 업데이트
        gameService.endGame(roomId);
    }

}
