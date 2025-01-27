package com.ssafy.xrsize.service.solo_play;

import com.ssafy.xrsize.dto.solo_play.Player;
import com.ssafy.xrsize.dto.solo_play.RoomStatus;
import org.springframework.stereotype.Service;

import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

@Service
public class WebSocketService {

    // 지금 이 부분을 생성자 주입으로 바꿔야 할지 고민 중.
    private static final ConcurrentHashMap<String, Player> players = new ConcurrentHashMap<>();
    private static final ConcurrentHashMap<String, String> nicknameToSession = new ConcurrentHashMap<>();
    private static final ConcurrentHashMap<String, RoomStatus> rooms = new ConcurrentHashMap<>();
    
    public ConcurrentHashMap<String, RoomStatus> getRooms() {
        return rooms;
    }
    public ConcurrentHashMap<String, Player> getPlayers() {
        return players;
    }

    // 세션 id와 닉네임으로 유저 추가
    public void addPlayer(String sessionId, String nickname) {
       Player player = Player.builder().sessionId(sessionId).nickname(nickname).build();

       players.put(sessionId, player);
       nicknameToSession.put(nickname, sessionId);
    }

    // 닉네임으로 플레이어 조회
    public Player getPlayerByNickname(String nickname) {
        String sessionId = nicknameToSession.get(nickname);
        return players.get(sessionId);
    }

    // 세션 ID로 플레이어 삭제
    public void removePlayerBySessionId(String sessionId) {
        Player player = players.remove(sessionId);
        if (player != null) {
            nicknameToSession.remove(player.getNickname());
            System.out.println("Removed player: " + player.getNickname());
        }
    }
    
    public void SoloGenerateAndjoin(String roomId, Player player) {
        // 1.스테이지 모드 방 생성
        RoomStatus room = rooms.computeIfAbsent(roomId, id -> RoomStatus.builder().roomId(id).actionTime(30).status("WAIT").type("STAGE").build());
        // 2. 해당 방에 플레이어 추가
        room.getPlayers().put(player.getNickname(), player);
        // 3. rooms에 추가
        rooms.put(roomId, room);
    }

    // 게임 시작 세팅값으로 세팅 해주는 함수
    public void SetFirstType(String roomId) {
        RoomStatus room = rooms.get(roomId);
        Map<String, Player> players = room.getPlayers();

        for(Player player: players.values()) {
            if("MANAGER".equals(player.getGrant())){
                player.setType("ATTACK");
            } else {
                player.setType("DEFENSE");
            }

            player.setHp(1000);
        }
    }

    // 게임 중에 30초 마다 호출되어 플레이어 공/방 상태 변경
    public void ChangePlayerType(String roomId) {
        RoomStatus room = rooms.get(roomId);
        Map<String, Player> players = room.getPlayers();

        for(Player player: players.values()) {
            if("ATTACK".equals(player.getType())){
                player.setType("DEFENSE");
            } else {
                player.setType("ATTACK");
            }
        }
    }
    
    // 데미지 계산
    public void CalculateDamage() {}
}
