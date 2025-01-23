package com.ssafy.xrsize.service.solo_play;

import com.ssafy.xrsize.dto.solo_play.Player;
import com.ssafy.xrsize.dto.solo_play.RoomStatus;
import org.springframework.stereotype.Service;

import java.util.concurrent.ConcurrentHashMap;

@Service
public class WebSocketService {

    private static final ConcurrentHashMap<Integer, RoomStatus> rooms = new ConcurrentHashMap<>();

    public ConcurrentHashMap<Integer, RoomStatus> getRooms() {
        return rooms;
    }

    public void SoloGenerateAndjoin(Player player) {
        // 1. 방 생성
        int roomId = 100; // db 연결 안되서 아직 임의의 roomID
        int roomId2 = 201;

        RoomStatus room = rooms.computeIfAbsent(roomId, id -> RoomStatus.builder().roomId(id).build());
        RoomStatus room2 = rooms.computeIfAbsent(roomId2, id -> RoomStatus.builder().roomId(id).build());
        System.out.println("player: " + player);
        // 2. 해당 방에 플레이어 추가
        room.getPlayers().put(player.getNickname(), player);
        room2.getPlayers().put(player.getNickname(), player);
        // 3. rooms에 추가
        rooms.put(roomId, room);
        rooms.put(roomId2, room2);

        System.out.println(room);
    }
}
