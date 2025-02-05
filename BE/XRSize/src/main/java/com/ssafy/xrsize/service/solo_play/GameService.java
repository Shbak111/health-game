package com.ssafy.xrsize.service.solo_play;

import com.ssafy.xrsize.dto.solo_play.Monster;
import com.ssafy.xrsize.dto.solo_play.Player;
import com.ssafy.xrsize.dto.solo_play.RoomStatus;
import com.ssafy.xrsize.dto.solo_play.StageResult;
import com.ssafy.xrsize.entity.game.ActionEntity;
import com.ssafy.xrsize.entity.game.StageLogEntity;
import com.ssafy.xrsize.exception.XRSizeCustomException;
import com.ssafy.xrsize.exception.XRSizeErrorCode;
import com.ssafy.xrsize.service.GameScheduler;
import lombok.RequiredArgsConstructor;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;

import java.security.SecureRandom;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

@Service
@RequiredArgsConstructor
public class GameService {

    private final MonsterService monsterService;
    private final CharacterService characterService;
    private final StageLogService stageLogService;
    private final ActionService actionService;
    private final SimpMessagingTemplate simpMessagingTemplate;
    private static final SecureRandom secureRandom = new SecureRandom();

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
       Player player = Player.builder()
               .sessionId(sessionId)
               // 임시 유저 아이디 1로 고정
               .userId(1)
               // 임시 캐릭터 이미지는 1로 고정
               .character(1)
               .nickname(nickname)
               .build();
       characterService.setCharacterImg(player, 1);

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

    // 강제 연결 종료 시 room에서 플레이어 삭제
    public void removePlayerFromRooms(String sessionId) {

        // players에서 sessionId로 플레이어 찾아오기
        Player player = players.get(sessionId);
        String nickname = player.getNickname();

        if("WAIT".equals(player.getStatus())) return;

        String roomId = player.getRoomId();
        // 찾아온 player에서 참가 중 이었던 roomId를 찾아내서 해당 room에서 player 삭제
        RoomStatus room = rooms.get(roomId);
        room.getPlayers().remove(nickname);
        System.out.println(roomId + " 방에서 " + nickname +" 유저 삭제");

        // 플레이어를 삭제 했는데, room의 players가 비었으면 해당 방은 그냥 삭제
        if(room.getPlayers().isEmpty()){
            room.setStatus("RESULT");
            rooms.remove(roomId);
        }

        System.out.println("삭제 후 rooms: " + rooms);
    }

    // 방 나가기
    public void exitRoom(String roomId, String nickname) {
        RoomStatus room = rooms.get(roomId);
        Player player = room.getPlayers().get(nickname);
        player.setRoomId(null);
        player.setGrant(null);
        player.setStatus("WAIT");
        room.getPlayers().remove(nickname);

        if(room.getPlayers().isEmpty()){
            rooms.remove(roomId);
        }

        System.out.println("나간 후 방: " + rooms);
    }
    
    public void generateStageRoom(String roomId) {
        // 1.스테이지 모드 방 생성
        // 추후에 이거 생성할 때, 난이도 받아야 함.
        RoomStatus room = rooms.computeIfAbsent(roomId, id ->
                RoomStatus.builder()
                        .roomId(id)
                        .actionTime(30)
                        .status("WAIT")
                        // 난이도가 4인 경우 챌린지 모드
                        // .type(difficulty == 4 ? "CHALLENGE" : "STAGE")
                        .difficulty(1)
                        .build());
        
        // 2. rooms에 추가
        rooms.put(roomId, room);
    }

    // 방에 참가
    public void joinRoom(String roomId, Player player) {
        RoomStatus room = rooms.get(roomId);
        // 1. 플레이어가 해당 방에 참가 했음을 알려주기 위해서 roomId set
        player.setRoomId(roomId);
        // 2. 플레이어가 방에 참가 했으므로 player의 status 변경
        player.setStatus("UNREADY");
        // 3. 해당 방에 플레이어 추가
        room.getPlayers().put(player.getNickname(), player);

        System.out.println("참가한 유저: " + player);
    }

    // 게임 시작 세팅값으로 세팅 해주는 함수
    public void SetFirstType(String roomId) {
        RoomStatus room = rooms.get(roomId);
        Map<String, Player> players = room.getPlayers();
        List<Monster> monsters = room.getMonster();

        // 난이도에 따른 몬스터 생성 로직
        if (room.getDifficulty() == 4) {
            // 챌린지 모드
            monsters.add(monsterService.generateMonster(10));
        } else {
            int baseId = (room.getDifficulty() - 1) * 3 + 1;
            for (int i = 0; i < 3; i++) {
                monsters.add(monsterService.generateMonster(baseId + i));
            }
        }

        // player 초기 공/방 상태 설정
        for(Player player: players.values()) {
            // 플레이어가 게임 시작 상태가 됨
            player.setStatus("INGAME");

            if("MANAGER".equals(player.getGrant())){
                player.setType("ATTACK");
            } else {
                player.setType("DEFENSE");
            }

            player.setHp(1000);
            // 액션 랜덤 생성
            this.setRandomAction(player);
        }

        room.setStatus("INGAME");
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

            // 액션 랜덤 생성
            this.setRandomAction(player);
        }
    }

    // action id 랜덤 생성
    public int randomActionId(String type) {
        if ("ATTACK".equals(type)) {
            return secureRandom.nextInt(5) + 1; // 1~5 사이의 랜덤 값
        } else if ("DEFENSE".equals(type)) {
            return secureRandom.nextInt(5) + 6; // 6~10 사이의 랜덤 값
        } else {
            throw new IllegalArgumentException("Invalid type: " + type);
        }
    }

    public void setRandomAction(Player player) {
        // 액션 랜덤 생성
        int actionId = this.randomActionId(player.getType());
        ActionEntity actionEntity = actionService.selectAction(actionId);
        player.setAction(actionEntity);
    }
    
    // 데미지 계산
    // roomStatus를 받아서 해당 roomStatus의 모든 player를 보고, 공/방 성공여부를 결정한 다음 반영.
    public void calculateDamage(String roomId) {
        RoomStatus roomStatus = rooms.get(roomId);
        int face = roomStatus.getFace();

        // 1) STAGE 모드 데미지 계산
        for(Player player : roomStatus.getPlayers().values()) {
            int acc = player.getAccuracy();
            List<Monster> monster = roomStatus.getMonster();
            Monster currentMonster = monster.get(face);
            // 커스텀 정확도 60. 성공/실패 여부 판단은 추후 조율 예정.
            if(acc < 60) {
                player.setSuccess(false);
                if("DEFENSE".equals(player.getType())) {
                    // 방어 실패 했을 시, 몬스터 공격력 만큼 hp 감소
                    player.setHp(player.getHp() - currentMonster.getDamage());
                    // 유저 체력이 0이하로 내려갔을 시, 게임 끝.
                    if(player.getHp() <= 0) {
                        player.setHp(0);
                        roomStatus.setStatus("RESULT");
                    }
                } else {
                    // 공격 실패 시, 데미지 0
                    player.setDamage(0);
                }
            } else {
                System.out.println("공격/방어 성공! : " + player);
                player.setSuccess(true);

                // 방어면 그냥 넘김
                if("DEFENSE".equals(player.getType())) return;

                // 공격이면 계산
                player.setDamage(acc * 6);
                // 공격력만큼 hp 감소
                currentMonster.setHp(currentMonster.getHp() - (acc * 5));

                if(currentMonster.getHp() <= 0) {
                    currentMonster.setHp(0);

                    if(face == 2) this.endGame(roomId);
                    else roomStatus.setFace(face + 1);
                }
            }
        }

        // 2) MULTI 데미지 계산

    }

    // 게임 종료
    public void endGame(String roomId) {
        RoomStatus roomStatus = rooms.get(roomId);

        // 게임 종료 후, 결과 화면상태로 바꿔주기 위해서 RESULT로 status를 업데이트 해줌.
        roomStatus.setStatus("RESULT");

        /**
         * scheduler나 어디서 이 endGame이 불리는 경우 어차피 유저가
         * result 화면에서 대기화면으로 이동하면서 exitRoom 메서드를 실행 시킬 것이기 때문에
         * 모든 유저가 exitRoom을 발생 시키고 나면 알아서 room은 삭제 됨.
         * 즉, 여기에 추가적인 room 제거 로직을 추가할 필요는 없음.
         */
    }

    // 게임 종료 후 결과 리턴
    public void sendResult(String roomId) {
        RoomStatus roomStatus = rooms.get(roomId);
        try {
            for(Player player: roomStatus.getPlayers().values()) {
                Map<String, Object> response = new HashMap<>();
                StageResult result = stageLogService.stageStatics(roomId, player.getUserId());
                response.put("result", result);
                simpMessagingTemplate.convertAndSend("/topic/" + roomId + "/result", response);
            }
        } catch (Exception e) {
            throw new XRSizeCustomException(XRSizeErrorCode.RETURN_RESULT_ERROR);
        }
    }

    // 스테이지 모드 로그 저장
    public void saveStageLog(String roomId) {
        RoomStatus roomStatus = rooms.get(roomId);

        for(Player player : roomStatus.getPlayers().values()){
            try {
                StageLogEntity logEntity = stageLogService.saveStageLog(roomStatus, player);
                System.out.println("저장되는 log: " + logEntity);
            } catch (Exception e) {
                System.out.println("player log 생성 중 에러발생: " + player);
                throw new XRSizeCustomException(XRSizeErrorCode.INTERNAL_SERVER_ERROR);
            }
        }
    }

    // 챌린지 모드용 데미지 계산 (방어 없이 공격만)
    public void calculateChallengeModeDamage(String roomId) {
        RoomStatus roomStatus = rooms.get(roomId);
        Monster currentMonster = roomStatus.getMonster().get(0);

        for (Player player : roomStatus.getPlayers().values()) {
            int acc = player.getAccuracy();
            
            // 60% 이상일 때만 데미지 적용
            if (acc >= 60) {
                player.setSuccess(true);
                int damage = acc * 6; // 데미지 계산
                player.setDamage(damage);
                currentMonster.setHp(currentMonster.getHp() - damage);

                if (currentMonster.getHp() <= 0) {
                    currentMonster.setHp(0);
                    this.endGame(roomId);
                }
            } else {
                player.setSuccess(false);
                player.setDamage(0);
            }
        }
    }
}
