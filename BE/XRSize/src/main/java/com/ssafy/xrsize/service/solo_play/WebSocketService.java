package com.ssafy.xrsize.service.solo_play;

import com.ssafy.xrsize.dto.solo_play.Player;
import com.ssafy.xrsize.dto.solo_play.RoomStatus;
import org.springframework.stereotype.Service;

import java.util.concurrent.ConcurrentHashMap;

@Service
public class WebSocketService {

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
        // 1. 방 생성
        RoomStatus room = rooms.computeIfAbsent(roomId, id -> RoomStatus.builder().roomId(id).status("WAIT").build());
        // 2. 해당 방에 플레이어 추가
        room.getPlayers().put(player.getNickname(), player);
        // 3. rooms에 추가
        rooms.put(roomId, room);
    }
}
