package com.ssafy.xrsize.repository;

import com.ssafy.xrsize.dto.solo_play.Player;
import com.ssafy.xrsize.dto.solo_play.RoomStatus;
import lombok.Getter;
import org.springframework.stereotype.Component;
import java.util.concurrent.ConcurrentHashMap;

@Component
@Getter
public class GameRepository {

    private final ConcurrentHashMap<String, Player> players = new ConcurrentHashMap<>();
    private final ConcurrentHashMap<String, String> nicknameToSession = new ConcurrentHashMap<>();
    private final ConcurrentHashMap<String, RoomStatus> rooms = new ConcurrentHashMap<>();

}
