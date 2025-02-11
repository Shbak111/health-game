package com.ssafy.xrsize.service;

import com.ssafy.xrsize.dto.solo_play.Player;
import com.ssafy.xrsize.dto.solo_play.RoomStatus;
import com.ssafy.xrsize.service.solo_play.GameService;
import com.ssafy.xrsize.service.solo_play.StageLogService;
import lombok.RequiredArgsConstructor;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;

import java.util.HashMap;
import java.util.Map;
import java.util.concurrent.*;

@Service
@RequiredArgsConstructor
public class GameScheduler {

    private final GameService gameService;
    private final SimpMessagingTemplate simpMessagingTemplate;
    private final Map<String, ScheduledFuture<?>> roomSchedulers = new ConcurrentHashMap<>();
    private final ScheduledExecutorService scheduledExecutorService = Executors.newScheduledThreadPool(10);

    private final static int CHALLENGE_LIMIT = 300;

    // ✅ 게임 시작 시 특정 roomId에 대한 스케줄 실행
    public void startGameScheduler(String roomId) {
        RoomStatus roomStatus = gameService.findRoom(roomId);

        if (roomSchedulers.containsKey(roomId)) {
            return; // 이미 스케줄링 중이라면 중복 실행 방지
        }

        ScheduledFuture<?> scheduledTask = scheduledExecutorService.scheduleAtFixedRate(() -> {
            // 플레이어가 강제종료 되거나 뭐 그러면 scheduled 종료
            if(roomStatus == null || roomStatus.getPlayers().isEmpty()) {
                gameService.removeRoom(roomId);
                return;
            }
            if (!"INGAME".equals(roomStatus.getStatus())) {
                stopGameScheduler(roomId, roomStatus);
                if("MULTI".equals(roomStatus.getType())) {
                    gameService.saveMultiResult(roomId);
                }
                gameService.sendResult(roomId);
                return; // 게임이 종료되면 스케줄 종료
            }
            updateStatus(roomId, roomStatus);
        }, 0, 1, TimeUnit.SECONDS);

        roomSchedulers.put(roomId, scheduledTask);
    }

    // ✅ 특정 roomId의 스케줄 중단
    public void stopGameScheduler(String roomId, RoomStatus roomStatus) {
//        // 게임 종료 시 RESULT로 업데이트 되었음을 마지막으로 알려주기 위해서 송신 준비
//        Map<String, Object> response = new HashMap<>();
//        response.put("status", roomStatus);
//        // 클라이언트로 메시지 전송
//        simpMessagingTemplate.convertAndSend("/topic/" + roomId + "/status", response);
        System.out.println("Result for Room " + roomId + ": " + roomStatus);
        // 제거
        ScheduledFuture<?> scheduledTask = roomSchedulers.remove(roomId);
        if (scheduledTask != null) {
            scheduledTask.cancel(false); // 실행 중인 작업을 즉시 취소하지 않고 안전하게 종료
        }
    }

    public void updateStatus(String roomId, RoomStatus roomStatus) {
        Map<String, Object> response = new HashMap<>();
        response.put("status", roomStatus);

        // 멀티인데, 방에 유저가 적어졌다? 그럼 종료.
        if("MULTI".equals(roomStatus.getType())) {
            if(roomStatus.getPlayers().size() < 2) {
                gameService.endGame(roomId);
            }
        }

        // 타이머 감소
        if (roomStatus.getActionTime() > 0) {
            roomStatus.setActionTime(roomStatus.getActionTime() - 1);
            // 전체 소요 시간 증가
            roomStatus.setSpendTime(roomStatus.getSpendTime() + 1);

            // 클라이언트로 메시지 전송
            simpMessagingTemplate.convertAndSend("/topic/" + roomId + "/status", response);
            System.out.println("Broadcasting time for Room " + roomId + ": " + roomStatus);
        } else {
            // 추가로, 30초 는 1턴을 의미하기 때문에 데미지 계산을 하고 반영해 줘야 함
            gameService.calculateDamage(roomId);
            // 30초 마다 스테이지 로그 저장
            gameService.saveStageLog(roomId);

            roomStatus.setActionTime(5); // 시간이 0이 되면 다시 초기화
            // 턴 지났으므로 턴 증가
            gameService.increaseTurn(roomId);
            
            // 클라이언트로 메시지 전송
            simpMessagingTemplate.convertAndSend("/topic/" + roomId + "/status", response);
            System.out.println("calculate time for Room " + roomId + ": " + roomStatus);

            for (Player player : roomStatus.getPlayers().values()) {
                player.setAccuracy(0);
                player.setAccCount(0);
                player.setAccSum(0);
                player.setSuccess(null);
            }

            // roomStatus.setActionTime(5); // 시간이 0이 되면 다시 초기화
            // 30초 마다 공/방을 바꿔줘야 함.
            // 솔로 챌린지 일때 턴이 바뀌지 않음 그래서 if문으로 처리하겠음!(민우)
            if (roomStatus.getDifficulty() != 4) {
                gameService.ChangePlayerType(roomId);
            }
        }

        // 챌린지 모드의 경우 총 소요시간이 정해진 limit을 넘으면 종료
        if(roomStatus.getDifficulty() == 4 && roomStatus.getSpendTime() >= CHALLENGE_LIMIT) {
            gameService.endGame(roomId);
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
            scheduledTask.cancel(false); // 현재 실행 중인 작업을 즉시 취소하지 않고 안전하게 종료
        }

        // 클라이언트에게 상태 업데이트 전송
        Map<String, Object> response = new HashMap<>();
        response.put("paused", roomStatus);
        simpMessagingTemplate.convertAndSend("/topic/" + roomId + "/status", response);

        System.out.println("Game Paused for Room " + roomId);
    }

    // ✅ 특정 roomId의 게임을 다시 시작
    public void resumeGameScheduler(String roomId) {
        RoomStatus roomStatus = gameService.findRoom(roomId);
        if (roomStatus == null) return;

        // "PAUSED" 상태가 아니라면 재개할 필요 없음
        if (!"PAUSED".equals(roomStatus.getStatus())) return;

        // 게임 상태를 다시 "INGAME"으로 변경
        roomStatus.setStatus("INGAME");

        // 클라이언트에게 상태 업데이트 전송
        Map<String, Object> response = new HashMap<>();
        response.put("resume", roomStatus);
        simpMessagingTemplate.convertAndSend("/topic/" + roomId + "/status", response);

        // 스케줄러 다시 실행
        startGameScheduler(roomId);
        System.out.println("Game Resumed for Room " + roomId);
    }
}
