package com.ssafy.xrsize.repository;

import com.ssafy.xrsize.dto.solo_play.Player;
import com.ssafy.xrsize.dto.solo_play.RoomStatus;
import lombok.Getter;
import org.springframework.stereotype.Component;

import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.ScheduledFuture;

@Component
@Getter
public class GameRepository {

    private final ConcurrentHashMap<String, Player> players = new ConcurrentHashMap<>();
    private final ConcurrentHashMap<String, String> nicknameToSession = new ConcurrentHashMap<>();
    private final ConcurrentHashMap<String, RoomStatus> rooms = new ConcurrentHashMap<>();
    private final Map<String, ScheduledFuture<?>> roomSchedulers = new ConcurrentHashMap<>();

}