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
        if (roomStatus == null) return; // 방이 없으면 실행하지 않음

        // 챌린지 모드의 경우 정해진 limit을 넘으면 게임 종료 후 return
        if (roomStatus.getDifficulty() == 4 && roomStatus.getSpendTime() >= CHALLENGE_LIMIT) {
            for (Player player : roomStatus.getPlayers().values()) {
                player.setWinLose("LOSE");
            }
            gameService.endGame(roomId);
            stopGameScheduler(roomId, roomStatus);
            return; // 추가 연산 중단
        }

        // 게임 상태 전송을 위한 response 객체
        Map<String, Object> response = new HashMap<>();
        response.put("status", roomStatus);
        
        // 챌린지 모드인 경우 남은 시간 추가
        if (roomStatus.getDifficulty() == 4) {
            int remainingTime = CHALLENGE_LIMIT - roomStatus.getSpendTime();
            response.put("remainingTime", remainingTime);
        }

        // 멀티인데, 방에 유저가 적어졌다? 그럼 게임 종료.
        if ("MULTI".equals(roomStatus.getType()) && roomStatus.getPlayers().size() < 2) {
            gameService.endGame(roomId);
            stopGameScheduler(roomId, roomStatus);
            return; // 추가 연산 중단
        }

        // **현재 남은 시간이 5,4,3,2,1,0일 때 모두 전송**
        simpMessagingTemplate.convertAndSend("/topic/" + roomId + "/status", response);
        System.out.println("Broadcasting time for Room " + roomId + ": " + roomStatus);

        // **타이머가 0초일 때 추가 처리**
        if (roomStatus.getActionTime() == 0) {
            // 데미지 계산 및 로그 저장
            gameService.calculateDamage(roomId);
            System.out.println("calculate time for Room " + roomId + ": " + roomStatus);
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

            // 챌린지 모드일 경우 3초의 준비 시간 부여
            if (roomStatus.getDifficulty() == 4) {
                roomStatus.setStatus("PREPARE");  // 준비 상태로 변경
                roomStatus.setActionTime(3);  // 3초의 준비 시간
                
                // 새로운 액션 할당
                for (Player player : roomStatus.getPlayers().values()) {
                    gameService.setRandomAction(player);
                }

                // 준비 시간 상태 전송
                Map<String, Object> prepareResponse = new HashMap<>();
                prepareResponse.put("status", "PREPARE");
                prepareResponse.put("nextAction", roomStatus.getPlayers().values().iterator().next().getAction());
                simpMessagingTemplate.convertAndSend("/topic/" + roomId + "/prepare", prepareResponse);
            } else {
                // 턴이 끝났으므로 액션 타임을 다시 초기화 (30초)
            roomStatus.setActionTime(5);
            roomStatus.setSpendTime(roomStatus.getSpendTime() + 1); // 전체 소요 시간 증가
                gameService.ChangePlayerType(roomId);
            }
            
            roomStatus.setSpendTime(roomStatus.getSpendTime() + 1);
        } else {
            // 1초마다 실행되는 로직
            roomStatus.setActionTime(roomStatus.getActionTime() - 1);
            roomStatus.setSpendTime(roomStatus.getSpendTime() + 1);

            // 챌린지 모드에서 준비 시간이 끝났을 때
            if (roomStatus.getDifficulty() == 4 && 
                "PREPARE".equals(roomStatus.getStatus()) && 
                roomStatus.getActionTime() == 0) {
                roomStatus.setStatus("INGAME");  // 다시 게임 상태로 변경
                roomStatus.setActionTime(5);     // 일반 턴 시간으로 설정
            }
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

        // 스케줄러 다시 실행
        startGameScheduler(roomId);
        System.out.println("Game Resumed for Room " + roomStatus);
    }

    // ✅ 특정 roomId의 게임이 턴이 종료되었다가 다시 시작
    public void resumeTurnScheduler(String roomId) {
        RoomStatus roomStatus = gameService.findRoom(roomId);
        if (roomStatus == null) return;

        // "PAUSED" 상태가 아니라면 재개할 필요 없음
        if (!"PAUSED".equals(roomStatus.getStatus())) return;

        // 게임 상태를 다시 "INGAME"으로 변경
        roomStatus.setStatus("INGAME");
        roomStatus.setActionTime(30);

        // 모든 플레이어의 정확도 정보 초기화
        for (Player player : roomStatus.getPlayers().values()) {
            player.setAccCount(0);
            player.setAccSum(0);
            player.setSuccess(null);
        }

        // 스케줄러 다시 실행
        startGameScheduler(roomId);
        System.out.println("Game turn Resumed for Room " + roomId);
    }
}
