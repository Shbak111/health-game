package com.ssafy.xrsize.service;

import com.ssafy.xrsize.dto.solo_play.Player;
import com.ssafy.xrsize.dto.solo_play.RoomStatus;
import com.ssafy.xrsize.repository.GameRepository;
import com.ssafy.xrsize.service.solo_play.GameService;
import com.ssafy.xrsize.service.solo_play.StageLogService;
import jakarta.annotation.PostConstruct;
import lombok.RequiredArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;

import java.util.HashMap;
import java.util.Map;
import java.util.concurrent.*;

@Service
@RequiredArgsConstructor
public class GameScheduler {

    private final GameService gameService;
    private final GameRepository gameRepository;
    private final SimpMessagingTemplate simpMessagingTemplate;
    private Map<String, ScheduledFuture<?>> roomSchedulers;
    private final ScheduledExecutorService scheduledExecutorService;

    private static final Logger logger = LoggerFactory.getLogger(GameScheduler.class);

    @PostConstruct
    private void init() {
        this.roomSchedulers = gameRepository.getRoomSchedulers();
    }


    // ✅ 게임 시작 시 특정 roomId에 대한 스케줄 실행
    public void startGameScheduler(String roomId) {
        RoomStatus roomStatus = gameService.findRoom(roomId);

        if (roomStatus == null || !"INGAME".equals(roomStatus.getStatus())) {
            return; // 유효하지 않은 상태라면 실행하지 않음
        }

        if (roomSchedulers.containsKey(roomId)) {
//            stopGameScheduler(roomId, roomStatus);
            return;
        }

        logger.info("스케쥴러 등록! {}", roomId);
        ScheduledFuture<?> scheduledTask = scheduledExecutorService.scheduleAtFixedRate(() -> {
            RoomStatus currentStatus = gameService.findRoom(roomId); // ✅ 최신 상태 가져오기

            // ✅ 방이 삭제되었거나 플레이어가 모두 나가면 중단
            if (currentStatus == null || currentStatus.getPlayers().isEmpty()) {
                logger.info("Room {} is empty or deleted. Stopping scheduler.", roomId);
                stopGameScheduler(roomId, currentStatus);
                return;
            }

            // ✅ 게임 상태가 INGAME이 아닌 경우 종료
            if ("RESULT".equals(currentStatus.getStatus()) ) {
                logger.info("Room {} is not in INGAME state. Current state: {}", roomId, currentStatus.getStatus());
                stopGameScheduler(roomId, currentStatus);
                if("MULTI".equals(currentStatus.getType())) {
                    gameService.saveMultiResult(roomId);
                }
                gameService.sendResult(roomId);
                return;
            }

            updateStatus(roomId, roomStatus);
        }, 0, 1, TimeUnit.SECONDS);

        // ✅ 중복 실행 방지를 위해 `putIfAbsent()` 사용
        ScheduledFuture<?> existingTask = roomSchedulers.putIfAbsent(roomId, scheduledTask);
        if (existingTask != null) {
            logger.info("{} 방 중복 실행 취소!", roomId);
            scheduledTask.cancel(true); // 이미 존재하는 경우 새로 만든 스케줄을 취소
        }
    }

    // ✅ 특정 roomId의 스케줄 중단
    public void stopGameScheduler(String roomId, RoomStatus roomStatus) {
        logger.info("Result for Room {}: {}", roomId, roomStatus);
        // 제거
        ScheduledFuture<?> scheduledTask = roomSchedulers.remove(roomId);
        if (scheduledTask != null) {
            scheduledTask.cancel(true); // 실행 중인 작업을 즉시 취소하지 않고 안전하게 종료
        }
    }

    public void updateStatus(String roomId, RoomStatus roomStatus) {
        int turn = roomStatus.getTurn();

        if (roomStatus == null) return; // 방이 없으면 실행하지 않음

        // 게임 상태 전송을 위한 response 객체
        Map<String, Object> response = new HashMap<>();
        response.put("status", roomStatus);

        // 멀티인데, 방에 유저가 적어졌다? 그럼 게임 종료.
        if ("MULTI".equals(roomStatus.getType()) && roomStatus.getPlayers().size() < 2) {
            gameService.endGame(roomId);
            stopGameScheduler(roomId, roomStatus);
            return; // 추가 연산 중단
        }

        // **현재 남은 시간이 5,4,3,2,1,0일 때 모두 전송**
        simpMessagingTemplate.convertAndSend("/topic/" + roomId + "/status", response);
        logger.info("Broadcasting time for Room {}: {}", roomId, roomStatus);

        // **타이머가 0초일 때 추가 처리**
        if (roomStatus.getActionTime() == 0) {
            // 데미지 계산 및 로그 저장
            gameService.calculateDamage(roomId);
            logger.info("Calculate time for Room {}: {}", roomId, roomStatus);
            simpMessagingTemplate.convertAndSend("/topic/" + roomId + "/status", response);

            gameService.saveStageLog(roomId);

            // ✅ 클라이언트로 메시지 전송 추가
            Map<String, Object> calresponse = new HashMap<>();
            calresponse.put("calculateTime", roomStatus); // 새로운 메시지 타입
            simpMessagingTemplate.convertAndSend("/topic/" + roomId + "/calculateTime", calresponse);

            // 턴 증가
            gameService.increaseTurn(roomId);

            // 모든 플레이어의 정확도 정보 초기화
            for (Player player : roomStatus.getPlayers().values()) {
                player.setAccCount(0);
                player.setAccSum(0);
                player.setSuccess(null);
                player.setCount(0);
            }

            // 턴이 끝났으므로 액션 타임을 다시 초기화 (30초)
            roomStatus.setActionTime(30);
            roomStatus.setSpendTime(roomStatus.getSpendTime() + 1); // 전체 소요 시간 증가

            // 챌린지 모드(difficulty == 4)일 때도 새로운 운동 할당
            if (roomStatus.getDifficulty() == 4) {
                for (Player player : roomStatus.getPlayers().values()) {
                    gameService.setRandomAction(player);

                }
                // 챌린지 모드 턴 수 조절
                if (turn == 3) {
                    gameService.endGame(roomId);
                    return;
                }
            } else {
                gameService.ChangePlayerType(roomId);
            }
        } else {
            // 1초마다 실행되는 로직
            roomStatus.setActionTime(roomStatus.getActionTime() - 1);
            roomStatus.setSpendTime(roomStatus.getSpendTime() + 1);
        }
    }


    // ✅ 특정 roomId의 게임을 일시정지
    public void pauseGameScheduler(String roomId) {
        RoomStatus roomStatus = gameService.findRoom(roomId);
        if (roomStatus == null) return;

        // 게임 상태를 "PAUSED"로 변경
        roomStatus.setStatus("PAUSED");

        // 현재 실행 중인 스케줄러 중단
        ScheduledFuture<?> scheduledTask = roomSchedulers.remove(roomId);
        if (scheduledTask != null) {
            scheduledTask.cancel(true); // 현재 실행 중인 작업을 즉시 취소하지 않고 안전하게 종료
        }

        // 클라이언트에게 상태 업데이트 전송
        Map<String, Object> response = new HashMap<>();
        response.put("paused", roomStatus);
        simpMessagingTemplate.convertAndSend("/topic/" + roomId + "/status", response);

        logger.info("Game Paused for Room {}", roomId);

        // ✅ 방 삭제 이후에도 roomSchedulers에 남아있는지 확인
        logger.info("roomSchedulers.containsKey(roomId) after removal: {}", roomSchedulers.containsKey(roomId));
    }

    // ✅ 특정 roomId의 게임을 다시 시작
    public void resumeGameScheduler(String roomId) {
        RoomStatus roomStatus = gameService.findRoom(roomId);
        if (roomStatus == null) return;

        // "PAUSED" 상태가 아니라면 재개할 필요 없음
        if (!"PAUSED".equals(roomStatus.getStatus())) return;

        // 중복 실행 방지: 기존 스케줄러가 있으면 중단
        if (roomSchedulers.containsKey(roomId)) {
            return;
        }

        // 게임 상태를 다시 "INGAME"으로 변경
        roomStatus.setStatus("INGAME");

        // 스케줄러 다시 실행
        startGameScheduler(roomId);
        logger.info("Game Resumed for Room {}", roomStatus);
    }

    // ✅ 특정 roomId의 게임이 턴이 종료되었다가 다시 시작
    public void resumeTurnScheduler(String roomId) {
        RoomStatus roomStatus = gameService.findRoom(roomId);
        if (roomStatus == null) return;

        // "PAUSED" 상태가 아니라면 재개할 필요 없음
        if (!"PAUSED".equals(roomStatus.getStatus())) return;

        // 중복 실행 방지: 기존 스케줄러가 있으면 중단
        if (roomSchedulers.containsKey(roomId)) {
            return;
        }

        // 게임 상태를 다시 "INGAME"으로 변경
        roomStatus.setStatus("INGAME");
        roomStatus.setActionTime(30);

        // 모든 플레이어의 정확도 정보 초기화
        for (Player player : roomStatus.getPlayers().values()) {
            player.setAccCount(0);
            player.setAccSum(0);
            player.setSuccess(null);
            player.setCount(0);
        }

        // 스케줄러 다시 실행
        startGameScheduler(roomId);
        logger.info("Game turn Resumed for Room {}", roomId);
    }
}
