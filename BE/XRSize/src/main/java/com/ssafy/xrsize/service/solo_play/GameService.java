package com.ssafy.xrsize.service.solo_play;

import com.ssafy.xrsize.controller.GameController;
import com.ssafy.xrsize.dto.solo_play.*;
import com.ssafy.xrsize.entity.game.ActionEntity;
import com.ssafy.xrsize.entity.game.StageLogEntity;
import com.ssafy.xrsize.exception.XRSizeCustomException;
import com.ssafy.xrsize.exception.XRSizeErrorCode;
import com.ssafy.xrsize.repository.GameRepository;
import com.ssafy.xrsize.service.user.UserService;
import jakarta.annotation.PostConstruct;
import lombok.RequiredArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;
import com.ssafy.xrsize.dto.user.UserInfoResDto;

import java.security.SecureRandom;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;

@Service
@RequiredArgsConstructor
public class GameService {

    private final MonsterService monsterService;
    private final CharacterService characterService;
    private final StageLogService stageLogService;
    private final ActionService actionService;
    private final UserService userService;
    private final SimpMessagingTemplate simpMessagingTemplate;
    private static final SecureRandom secureRandom = new SecureRandom();

    private static final Logger logger = LoggerFactory.getLogger(GameService.class);
    // 지금 이 부분을 생성자 주입으로 바꿔야 할지 고민 중.
    private final GameRepository gameRepository;

    private ConcurrentHashMap<String, Player> players;
    private ConcurrentHashMap<String, String> nicknameToSession;
    private ConcurrentHashMap<String, RoomStatus> rooms;

    // 난이도별 종료 턴 설정
    private static final Map<Integer, Integer> TURN_LIMITS = Map.of(
            1, 5,
            2, 3,
            3, 7
    );

    @PostConstruct
    private void init() {
        this.players = gameRepository.getPlayers();
        this.nicknameToSession = gameRepository.getNicknameToSession();
        this.rooms = gameRepository.getRooms();
    }

    public void setRequiredCount(String roomId) {
        Player player = players.get(roomId);
        player.setRequiredCount(player.getAction().getNormalCount());
    }

    public ConcurrentHashMap<String, Player> getPlayers() {
        return gameRepository.getPlayers();
    }

    // 세션 id와 닉네임으로 유저 추가
    public void addPlayer(String sessionId, String nickname, int userId, int character) {
        if (sessionId == null || nickname == null) {
            throw new XRSizeCustomException(XRSizeErrorCode.INVALID_PLAYER);
        }

        String oldSessionId = nicknameToSession.get(nickname);
        if (oldSessionId != null) {
            players.remove(oldSessionId);
            nicknameToSession.remove(nickname);
            logger.info("기존 세션 해제: {}", oldSessionId);
        }

        String tier = "/tier/tierBronze.png"; // 기본 티어 설정
        
        try {
            // 티어 조회
            UserInfoResDto userInfo = userService.getUserInfoByNickname(nickname);
            if (userInfo != null && userInfo.getTier() != null) {
                tier = userInfo.getTier();
            }
        } catch (Exception e) {
            logger.error("Failed to get user tier: ", e);
            // 티어 조회 실패시 기본 티어 사용
        }

        Player player = Player.builder()
                .sessionId(sessionId)
                .userId(userId)
                .character(character)
                .nickname(nickname)
                .status("WAIT")
                .tier(tier)
                .build();
        characterService.setCharacterImg(player, character);

        players.put(sessionId, player);
        nicknameToSession.put(nickname, sessionId);
        logger.info("새 플레이어 추가: {} , {}, {}", sessionId, nickname, player);
    }

    // 특정 방 찾기 (예외 처리 포함)
    public RoomStatus findRoom(String roomId) {
        return Optional.ofNullable(rooms.get(roomId))
                .orElseThrow(() -> new XRSizeCustomException(XRSizeErrorCode.INVALID_ROOM_ID));
    }

    // 방 삭제
    public void removeRoom(String roomId) {
        rooms.remove(roomId);
    }

    // 세션아이디로 닉네임 조회
    public String sessionIdToNickname(String sessionId) {
        return players.get(sessionId).getNickname();
    }

    // 닉네임으로 플레이어 조회
    public Player getPlayerByNickname(String nickname) {
        String sessionId = nicknameToSession.get(nickname);
        Player player = players.get(sessionId);

        if(player == null) {
            throw new XRSizeCustomException(XRSizeErrorCode.INVALID_PLAYER);
        }

        return player;
    }

    // 세션 ID로 플레이어 삭제
    public void removePlayerBySessionId(String sessionId) {
        if (sessionId == null || !players.containsKey(sessionId)) {
            throw new XRSizeCustomException(XRSizeErrorCode.INVALID_PLAYER);
        }

        Player player = players.remove(sessionId);
        nicknameToSession.remove(player.getNickname());
        logger.info("Removed Player: {}", player.getNickname());
    }

    // 강제 연결 종료 시 room에서 플레이어 삭제
    public void removePlayerFromRooms(String sessionId) {

        // players에서 sessionId로 플레이어 찾아오기
        Player player = players.get(sessionId);
        String nickname = player.getNickname();

        if("WAIT".equals(player.getStatus())) return;

        String roomId = player.getRoomId();
        // 찾아온 player에서 참가 중 이었던 roomId를 찾아내서 해당 room에서 player 삭제
        RoomStatus room = findRoom(roomId);
        exitRoom(roomId, nickname);
        logger.info("{} 방에서 {} 유저 삭제", roomId, nickname);

        // 플레이어를 삭제 했는데, room의 players가 비었으면 해당 방은 그냥 삭제
        if(room.getPlayers().isEmpty()){
            room.setStatus("RESULT");
            removeRoom(roomId);
            logger.info("유저가 존재하지 않는 방이므로 방 삭제!");
            // 방이 삭제 되었음으로 방 재조회 결과 반환
            selectRoomList(room.getType());
        }
        logger.info("삭제 후 rooms: {}" ,rooms);
    }

    // 플레이어가 방에서 나가기
    public void exitRoom(String roomId, String nickname) {
        RoomStatus room = findRoom(roomId);
        Player player = room.getPlayers().get(nickname);

        boolean isManager = "MANAGER".equals(player.getGrant()); // 나가는 유저가 MANAGER인지 체크

        // 플레이어 정보 초기화 및 제거
        player.setRoomId(null);
        player.setGrant(null);
        player.setStatus("WAIT");
        room.getPlayers().remove(nickname);

        // 매니저가 떠났다면 남아 있는 유저 중 첫 번째 유저를 새로운 매니저로 설정
        if (isManager && !room.getPlayers().isEmpty()) {
            Player newManager = room.getPlayers().values().iterator().next(); // 첫 번째 유저 가져오기
            newManager.setGrant("MANAGER");
            logger.info("새로운 매니저 선정: {}" ,newManager.getNickname());
        }
        logger.info("{} 방 유저 나감 {}", roomId, room);
        logger.info("방 나간 뒤 유저: {}", player);

        if (room.getPlayers().isEmpty()) {
            logger.info("유저가 존재하지 않는 방이므로 방 삭제!");
            removeRoom(roomId);
            selectRoomList("MULTI");
        } else if ("INGAME".equals(room.getStatus()) && room.getPlayers().size() < 2) {
            sendResult(roomId);
        } else {
            selectRoomStatus(roomId);
        }
    }

    public void removePlayerFromAllrooms(String nickname) {
        logger.info("멀티 로비 진입으로 인해 모든 방에서 플레이어 제거 시도");
        for(RoomStatus room : rooms.values()) {
            exitRoom(room.getRoomId(), nickname);
        }
        logger.info("플레이어가 참가된 모든 방에서 제거 후: {}", rooms.values());
        selectRoomList("MULTI");
    }

    // 방 생성
    public void generateRoom(String roomId, String type, int difficulty, String title) {
        int maxTurn = TURN_LIMITS.getOrDefault(difficulty, 3); // 기본값 10
        // 1.방 생성
        RoomStatus room = rooms.computeIfAbsent(roomId, id ->
                RoomStatus.builder()
                        .roomId(id)
                        .title(title)
                        .actionTime(30)
                        .status("WAIT")
                        .type(type)
                        .difficulty(difficulty)
                        .maxTurn(maxTurn)
                        .build());
        
        // 2. rooms에 추가
        rooms.put(roomId, room);
    }

    // 타입을 입력받아 해당 타입에 맞는 방 리스트 조회
    public void selectRoomList(String type) {
        List<RoomStatus> roomList = new ArrayList<>();

        for(RoomStatus room: rooms.values()) {
            if(type.equals(room.getType())) {
                roomList.add(room);
            }
        }

        Map<String, Object> response = new HashMap<>();
        response.put("list", roomList);

        logger.info("조회된 방 리스트: {}", roomList);
        simpMessagingTemplate.convertAndSend("/topic/list", response);
    }
    
    // 방에 참가하기
    public void joinRoom(String roomId, Player player) {
        RoomStatus room = findRoom(roomId);

        if(room.getPlayers().size() == 2) {
            throw new XRSizeCustomException(XRSizeErrorCode.FULL_ROOM);
        }

        player.setRoomId(roomId);
        player.setStatus("UNREADY");

        room.getPlayers().put(player.getNickname(), player);
        setFirstType(roomId);

        logger.info("{} 방에 유저 참가: {}" , roomId, player);
    }

    // 레디, 레디 풀기
    public void readyGame(String roomId, String nickname) {
        RoomStatus room = findRoom(roomId);

        Player player = room.getPlayers().get(nickname);

        if("UNREADY".equals(player.getStatus())) {
            player.setStatus("READY");
        } else if("READY".equals(player.getStatus())){
            player.setStatus("UNREADY");
        }
    }

    public void selectRoomStatus(String roomId) {
        Map<String, Object> response = new HashMap<>();
        RoomStatus room = findRoom(roomId);
        response.put("status", room);
        // 클라이언트로 메시지 전송
        simpMessagingTemplate.convertAndSend("/topic/" + roomId + "/status", response);
    }

    // 게임 시작 전 초기 세팅
    public void setFirstType(String roomId) {
        RoomStatus room = findRoom(roomId);
        Map<String, Player> players = room.getPlayers();
        List<Monster> monsters = room.getMonster();

        // 플레이어 초기화
        for (Player player : players.values()) {
            player.setSuccess(null);
            player.setAccuracy(0);
            player.setAccSum(0);
            player.setAccCount(0);
            player.setCombo(0);
            player.setWinLose(null);
            player.setCalorie(0);
            player.setCount(0);
        }
        // 스테이지 모드의 경우
        // 난이도에 따른 몬스터 생성 
        // 난이도에 따른 플레이어 상태 설정을 IF ELSE문안에 넣기(민우)
        if("STAGE".equals(room.getType())){
            if (room.getDifficulty() == 4) {
                monsters.add(monsterService.generateMonster(10));
                for (Player player : players.values()) {
                    player.setHp(1000);
                    player.setType("ATTACK");
                    setRandomAction(player);
                }
            } else {
                int baseId = (room.getDifficulty() - 1) * 3 + 1;
                for (int i = 0; i < 3; i++) {
                    monsters.add(monsterService.generateMonster(baseId + i));
                }
                // 일반 모드에서는 공수교대를 설정
                for (Player player : players.values()) {
                    player.setHp(1000);
                    player.setType("MANAGER".equals(player.getGrant()) ? "ATTACK" : "DEFENSE");
                    setRandomAction(player);
                }
            }
        // 방 타입이 MULTI인 경우
        } else if ("MULTI".equals(room.getType())) {
            // 일반 모드에서는 공수교대를 설정
            for (Player player : players.values()) {
                player.setHp(1000);
                player.setType("MANAGER".equals(player.getGrant()) ? "ATTACK" : "DEFENSE");
                setRandomAction(player);
            }
        }
    }

    public void changePlayerAndRoomToIngame(String roomId) {
        RoomStatus room = findRoom(roomId);
        for (Player player : players.values()) {
            player.setStatus("INGAME");
        }
        room.setStatus("INGAME");
    }

    // 게임 중에 30초 마다 호출되어 플레이어 공/방 상태 변경
    public void ChangePlayerType(String roomId) {
        RoomStatus room = findRoom(roomId);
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
        RoomStatus roomStatus = findRoom(player.getRoomId());
        int requiredCount;
        // 난이도별 필요 운동 횟수 설정
        switch(roomStatus.getDifficulty()) {
            case 1: // EASY
                requiredCount = actionEntity.getEasyCount();
                break;
            case 2: // NORMAL
                requiredCount = actionEntity.getNormalCount();
                break;
            case 3: // HARD
                requiredCount = actionEntity.getHardCount();
                break;
            default:
                requiredCount = actionEntity.getNormalCount();
        }
        player.setAction(actionEntity);
        player.setRequiredCount(requiredCount);
        logger.info("setRandomAction 실행됨 {} 의 운동: {}", player.getNickname(), player.getAction().getType());
        player.setCount(0);
        player.setAccCount(0);
    }

    // 데미지 계산
    // roomStatus를 받아서 해당 roomStatus의 모든 player를 보고, 공/방 성공여부를 결정한 다음 반영.
    public void calculateDamage(String roomId) {
        RoomStatus roomStatus = findRoom(roomId);
        int face = roomStatus.getFace();

        if("STAGE".equals(roomStatus.getType())) {
            // 챌린지 모드 (difficulty == 4)일 때의 데미지 계산
            if (roomStatus.getDifficulty() == 4) {
                for (Player player : roomStatus.getPlayers().values()) {
                    int acc = player.getAccuracy();
                    int requiredCount = player.getRequiredCount();

                    List<Monster> monster = roomStatus.getMonster();
                    Monster currentMonster = monster.get(0);

                    if (acc < 5 || player.getCount() < requiredCount) {
                        player.setSuccess("FALSE");
                        player.setCombo(0); // 실패 시 콤보 초기화
                        player.setDamage(0);
                    } else {
                        player.setSuccess("TRUE");
                        player.setCombo(player.getCombo() + 1); // 성공 시 콤보 증가

                        // 콤보에 따른 데미지 계산 (콤보당 20% 추가 데미지)
                        double baseDamage = (player.getAccSum() / player.getAccCount()) * 15;
                        double comboMultiplier = 1 + (player.getCombo()); // 콤보당 100% 추가
                        double finalDamage = baseDamage * comboMultiplier;

                        player.setDamage((int) finalDamage);
                        currentMonster.setHp(currentMonster.getHp() - player.getDamage());
                        player.setAccCount(0);

                        // 몬스터 처치 시 승리 처리
                        if (currentMonster.getHp() <= 0) {
                            currentMonster.setHp(0);
                            player.setWinLose("WIN");
                            endGame(roomId);
                        }
                    }

                    player.setCalorie(player.getCalorie() + player.getAction().getCalorie());
                }
            } else {
                for (Player player : roomStatus.getPlayers().values()) {
                    int acc = player.getAccuracy();
                    int requiredCount = player.getRequiredCount();

                    List<Monster> monster = roomStatus.getMonster();
                    Monster currentMonster = monster.get(face);

                    if (acc < 5 || player.getCount() < requiredCount) {
                        player.setSuccess("FALSE");
                        if ("DEFENSE".equals(player.getType())) {
                            player.setHp(player.getHp() - currentMonster.getDamage() * 10);
                            if (player.getHp() <= 0) {
                                player.setHp(0);
                                player.setWinLose("LOSE");
                                endGame(roomId);
                            }
                        } else {
                            player.setDamage(0);
                        }
                    } else {
                        player.setSuccess("TRUE");
                        if (!"DEFENSE".equals(player.getType())) {
                            player.setDamage((player.getAccSum() / player.getAccCount()) * 15);
                            currentMonster.setHp(currentMonster.getHp() - player.getDamage());

                            if (currentMonster.getHp() <= 0) {
                                currentMonster.setHp(0);
                                if (face == 2) {
                                    userService.updateMaxDifficulty(player.getUserId(), roomStatus.getDifficulty());
                                    player.setWinLose("WIN");
                                    endGame(roomId);
                                }
                                else roomStatus.setFace(face + 1);
                            }
                        }
                    }

                    player.setCalorie(player.getCalorie() + player.getAction().getCalorie());
                }
            }
        }
        else if ("MULTI".equals(roomStatus.getType())) {
            int countMet = 0;
            Player winner = null;
            Player loser = null;

            for (Player player : roomStatus.getPlayers().values()) {
                if (player.getCount() >= player.getRequiredCount()) {
                    countMet++;
                }
            }

            if (countMet == 2) {
                winner = roomStatus.getPlayers().values().stream()
                        .max(Comparator.comparingInt(Player::getAccuracy)
                                .thenComparing(p -> "DEFENSE".equals(p.getType()) ? 1 : 0))
                        .orElse(null);
            } else if (countMet == 1) {
                for (Player player : roomStatus.getPlayers().values()) {
                    if (player.getCount() >= player.getRequiredCount()) {
                        winner = player;
                        break;
                    }
                }
            } else {
                for (Player player : roomStatus.getPlayers().values()) {
                    if ("DEFENSE".equals(player.getType())) {
                        winner = player;
                        break;
                    }
                }
            }

            for (Player player : roomStatus.getPlayers().values()) {
                if (player != winner) {
                    loser = player;
                }
            }

            if (winner != null && loser != null) {
                winner.setSuccess("TRUE");
                loser.setSuccess("FALSE");

                if ("ATTACK".equals(winner.getType())) {
                    int damage = winner.getAccuracy() * 6;
                    winner.setDamage(damage);
                    loser.setHp(Math.max(0, loser.getHp() - damage));
                } else if ("DEFENSE".equals(winner.getType())) {
                    winner.setDamage(0);
                    loser.setDamage(0);
                    winner.setHp(winner.getHp());
                }

                winner.setCalorie(winner.getCalorie() + winner.getAction().getCalorie());
                loser.setCalorie(loser.getCalorie() + loser.getAction().getCalorie());

                if(loser.getHp() == 0) {
                    winner.setWinLose("WIN");
                    loser.setWinLose("LOSE");
                    endGame(roomId);
                }
            }
        }
    }


    // 턴 증가
    public void increaseTurn(String roomId) {
        RoomStatus room = findRoom(roomId);
        room.setTurn(room.getTurn() + 1);

        // 한계 턴 수인 10턴을 넘어가면 게임 종료
        // 챌린지에서는 턴 수 제한이 필요없어서 제외(민우)
        if (room.getDifficulty() != 4 && room.getTurn() > TURN_LIMITS.getOrDefault(room.getDifficulty(), 5)) {
            if ("MULTI".equals(room.getType())) {
                Player winner = null;
                int maxHp = -1;

                // 가장 높은 HP를 가진 플레이어 찾기
                for (Player player : room.getPlayers().values()) {
                    if (player.getHp() > maxHp) {
                        maxHp = player.getHp();
                        winner = player;
                    } else if (player.getHp() == maxHp && "DEFENSE".equals(player.getType())) {
                        // 동일한 HP라면 DEFENSE 타입이 우선 승리
                        winner = player;
                    }
                }

                // 승자가 결정되면 나머지 플레이어는 패배 처리
                for (Player player : room.getPlayers().values()) {
                    player.setWinLose(player == winner ? "WIN" : "LOSE");
                }
            } else {
                for (Player player : room.getPlayers().values()) {
                    player.setWinLose("LOSE");
                }
            }

            endGame(roomId);
        }
    }

    // 게임 종료
    public void endGame(String roomId) {
        RoomStatus roomStatus = findRoom(roomId);
        roomStatus.setStatus("RESULT");

        /**
         * scheduler나 어디서 이 endGame이 불리는 경우 어차피 유저가
         * result 화면에서 대기화면으로 이동하면서 exitRoom 메서드를 실행 시킬 것이기 때문에
         * 모든 유저가 exitRoom을 발생 시키고 나면 알아서 room은 삭제 됨.
         * 즉, 여기에 추가적인 room 제거 로직을 추가할 필요는 없음.
         */
    }

    // 결과 전송
    public void sendResult(String roomId) {
        RoomStatus roomStatus = findRoom(roomId);
        if (roomStatus == null) {
            logger.info("sendResult 실패: roomStatus가 null입니다.");
            return;
        }

        Map<String, Object> response = new HashMap<>();
        Map<String, StageResult> resultList = new HashMap<>();
        logger.info("sendResult 호출, roomId: {}, status: {}", roomId, roomStatus.getStatus());
        try {
            if (roomStatus.getPlayers().isEmpty()) {
                logger.info("sendResult 실패: 플레이어 목록이 비어 있음.");
                return;
            }

            for (Player player : roomStatus.getPlayers().values()) {
                logger.info("플레이어 정보: {}", player);

                StageResult result = stageLogService.stageStatics(roomId, player.getUserId());

                // result가 null이면 기본값을 가진 StageResult 생성
                if (result == null) {
                    logger.info("stageStatics 조회 결과 없음, 기본값 생성");
                    result = new StageResult();
                }

                result.setRoomId(roomId);
                result.setNickname(player.getNickname());
                result.setCalorie(player.getCalorie());
                result.setWinLose(player.getWinLose());
                resultList.put(player.getNickname(), result);
            }

            response.put("result", resultList);
            logger.info("게임 종료로 인한 결과 send: {}", resultList);

            simpMessagingTemplate.convertAndSend("/topic/" + roomId + "/result", response);
            logger.info("메시지 전송 완료: {}", response);
        } catch (Exception e) {
            simpMessagingTemplate.convertAndSend("/topic/" + roomId + "/result", response);
            throw new XRSizeCustomException(XRSizeErrorCode.RETURN_RESULT_ERROR);
        }
    }

    // 스테이지 모드 로그 저장
    public void saveStageLog(String roomId) {
        RoomStatus roomStatus = findRoom(roomId);

        for(Player player : roomStatus.getPlayers().values()){
            try {
                StageLogEntity logEntity = stageLogService.saveStageLog(roomStatus, player);
                logger.info("저장되는 log: {}", logEntity);
            } catch (Exception e) {
                logger.info("player log 생성 중 에러발생: {}", player);
                throw new XRSizeCustomException(XRSizeErrorCode.INTERNAL_SERVER_ERROR);
            }
        }
    }

    // 승패 계산 및 유저 반영
    public void saveMultiResult(String roomId) {
        RoomStatus room = findRoom(roomId);
        logger.info("멀티 결과 저장");

        for(Player player : room.getPlayers().values()) {
            if ("WIN".equals(player.getWinLose())){
                userService.updateWin(player.getUserId(), (float) player.getAccSum() / (player.getAccCount()+1));
            } else if ("LOSE".equals(player.getWinLose())){
                userService.updateLose(player.getUserId(), (float) player.getAccSum() / (player.getAccCount()+1));
            }
        }
    }

    // 멀티 퀵매칭
    public synchronized String quickMatch() {
        return rooms.values().parallelStream()
                .filter(room -> room.getPlayers().size() == 1)
                .filter(room -> "MULTI".equals(room.getType()))
                .map(RoomStatus::getRoomId)
                .findFirst()
                .orElse(null);
    }

}
