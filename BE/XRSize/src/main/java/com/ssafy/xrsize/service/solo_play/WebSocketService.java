package com.ssafy.xrsize.service.solo_play;

import com.ssafy.xrsize.dto.solo_play.Player;
import com.ssafy.xrsize.dto.solo_play.RoomStatus;
import org.springframework.stereotype.Service;

import java.util.concurrent.ConcurrentHashMap;

@Service
public class WebSocketService {

    private static final ConcurrentHashMap<String, Player> players = new ConcurrentHashMap<>();
    private static final ConcurrentHashMap<Integer, RoomStatus> rooms = new ConcurrentHashMap<>();

    public ConcurrentHashMap<Integer, RoomStatus> getRooms() {
        return rooms;
    }
    public ConcurrentHashMap<String, Player> getPlayers() {
        return players;
    }

    public void addPlayer(Player player) {
        players.put(player.getNickname(), player);
    }

    public void SoloGenerateAndjoin(int roomId, Player player) {
        // 1. 방 생성
        RoomStatus room = rooms.computeIfAbsent(roomId, id -> RoomStatus.builder().roomId(id).status("WAIT").build());
        System.out.println("player: " + player);
        // 2. 해당 방에 플레이어 추가
        room.getPlayers().put(player.getNickname(), player);
        // 3. rooms에 추가
        rooms.put(roomId, room);

        System.out.println(room);
    }
}
