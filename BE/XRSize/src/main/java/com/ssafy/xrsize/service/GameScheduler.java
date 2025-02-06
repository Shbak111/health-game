package com.ssafy.xrsize.service;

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

    private final static int CHALLENGE_TIME_LIMIT = 300;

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
                gameService.sendResult(roomId);
                return; // 게임이 종료되면 스케줄 종료
            }
            updateStatus(roomId, roomStatus);
        }, 0, 1, TimeUnit.SECONDS);

        roomSchedulers.put(roomId, scheduledTask);
    }

    // ✅ 특정 roomId의 스케줄 중단
    public void stopGameScheduler(String roomId, RoomStatus roomStatus) {
        // 게임 종료 시 RESULT로 업데이트 되었음을 마지막으로 알려주기 위해서 송신 준비
        Map<String, Object> response = new HashMap<>();
        response.put("status", roomStatus);
        // 클라이언트로 메시지 전송
        simpMessagingTemplate.convertAndSend("/topic/" + roomId + "/status", response);
        System.out.println("Result for Room " + roomId + ": " + roomStatus);
        // 제거
        ScheduledFuture<?> scheduledTask = roomSchedulers.remove(roomId);
        if (scheduledTask != null) {
            scheduledTask.cancel(true); // 실행 중인 작업을 즉시 취소하지 않고 안전하게 종료
        }
    }

    public void updateStatus(String roomId, RoomStatus roomStatus) {
        Map<String, Object> response = new HashMap<>();
        response.put("status", roomStatus);

        // 챌린지 모드인 경우
        if ("CHALLENGE".equals(roomStatus.getType())) {
            roomStatus.setSpendTime(roomStatus.getSpendTime() + 1);
        } else if ("INGAME".equals(roomStatus.getType())) {
            // 추가로, 30초 는 1턴을 의미하기 때문에 데미지 계산을 하고 반영해 줘야 함
            gameService.calculateDamage(roomId);
            // 30초 마다 스테이지 로그 저장
            gameService.saveStageLog(roomId);
            // 턴 지났으므로 턴 증가
            gameService.increaseTurn(roomId);
            
            // 시간 제한 체크
            if (roomStatus.getSpendTime() >= CHALLENGE_TIME_LIMIT) {
                gameService.endGame(roomId);
                return;
            }

            // 30초마다 데미지 계산 및 로그 저장
            if (roomStatus.getActionTime() <= 0) {
                gameService.calculateChallengeModeDamage(roomId);
                gameService.saveStageLog(roomId);
                roomStatus.setActionTime(30);
            } else {
                roomStatus.setActionTime(roomStatus.getActionTime() - 1);
            }
        } else {
            // 기존 솔로 모드 로직
            // 타이머 감소
            if (roomStatus.getActionTime() > 0) {
                roomStatus.setActionTime(roomStatus.getActionTime() - 1);
                // 전체 소요 시간 증가
                roomStatus.setSpendTime(roomStatus.getSpendTime() + 1);
            } else {
                // 추가로, 30초 는 1턴을 의미하기 때문에 데미지 계산을 하고 반영해 줘야 함
                gameService.calculateDamage(roomId);
                // 30초 마다 스테이지 로그 저장
                gameService.saveStageLog(roomId);
                
                roomStatus.setActionTime(30); // 시간이 0이 되면 다시 초기화
                // 30초 마다 공/방을 바꿔줘야 함.
                gameService.ChangePlayerType(roomId);
            }

            // 챌린지 모드의 경우 총 소요시간이 정해진 limit을 넘으면 종료
            if(roomStatus.getDifficulty() == 4 && roomStatus.getSpendTime() >= CHALLENGE_TIME_LIMIT) {
                gameService.endGame(roomId);
            }
        }

        // 클라이언트로 메시지 전송
        simpMessagingTemplate.convertAndSend("/topic/" + roomId + "/status", response);
        System.out.println("Broadcasting time for Room " + roomId + ": " + roomStatus);
    }
}
