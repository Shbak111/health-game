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

    // 연결 종료 이벤트 발생시 해당 메서드 실행
    @EventListener
    public void handleWebSocketDisconnect(SessionDisconnectEvent event) {
        StompHeaderAccessor headerAccessor = StompHeaderAccessor.wrap(event.getMessage());
        String sessionId = headerAccessor.getSessionId();
        String nickname = gameService.sessionIdToNickname(sessionId);

        System.out.println("WebSocket disconnected: sessionId = " + sessionId);

        // 연결 끊기면 방 업데이트 해주는 코드
        // 근데 지금은 단순하게 player가 빠진 rooomStatus 데이터를 제공하기만 함
        // 그래서 이런 경우에 즉, INGAME인 상태에 players의 size가 2이하가 되면 남아 있는 플레이어에게 승리 저장,
        // 지금 지워지는 유저에게는 패배를 저장하는 로직을 실행 시키면 될듯?
        Player player = gameService.getPlayerByNickname(nickname);

        if(!"WAIT".equals(player.getStatus())) {
            gameService.sendResult(player.getRoomId());
        }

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
        int userId = (int) request.get("userid");
        int character = (int) request.get("character");

        gameService.addPlayer(sessionId, nickname, userId, character);
        System.out.println("added player: " + gameService.getPlayerByNickname(nickname));

        // 클라이언트로 메시지 전송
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

        // 대기하면서 플레이어를 검색
        Player player = gameService.getPlayerByNickname(nickname);

        System.out.println("try join game: " + roomId + " nickname: " + nickname);
        System.out.println(player);

        // 싱글 플레이 기준 방 생성자는 항상 MANAGER 임
        player.setGrant("MANAGER");
        // 방 생성
        gameService.generateRoom(roomId, type, difficulty, title);
        // 방 참가
        gameService.joinRoom(roomId, player);

        // 방에 참가 한 후
        Map<String, Object> statResponse = new HashMap<>();
        // 참가자 등 최소한의 정보를 가진 roomStatus 업데이트
        RoomStatus room = gameService.findRoom(roomId);
        statResponse.put("status", room);
        System.out.println("참가 후 방 정보: " + room);
        // 클라이언트로 메시지 전송
        simpMessagingTemplate.convertAndSend("/topic/" + roomId + "/status", statResponse);
        // 방 생성 후 리스트 반환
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
            System.out.println("이미 존재하지 않는 방입니다.");
        }
        // 방에 아직 있을 모든 클라이언트에게 메시지 전송
        simpMessagingTemplate.convertAndSend("/topic/" + roomId + "/status", response);

        // 나간 플레이어에게 메세지 전송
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
        System.out.println("게임 시작 요청 받음!!! : " + roomId);
        gameService.changePlayerAndRoomToIngame(roomId);
        // 게임 스케쥴링 시작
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
        }
    }

    // 멀티 플레이 빠른 입장
    @MessageMapping("/game/solo/quick-match")
    public void quickMatch(StompHeaderAccessor headerAccessor) {
        String sessionId = headerAccessor.getSessionId();
        String nickname = gameService.sessionIdToNickname(sessionId);
        // 참가할 수 있는 방 아이디 가져오기
        String roomId = gameService.quickMatch();
        System.out.println("퀵매칭 결과: " + roomId);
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
