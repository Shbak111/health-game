package com.ssafy.xrsize.service.solo_play;

import com.ssafy.xrsize.dto.solo_play.Player;
import com.ssafy.xrsize.dto.solo_play.RoomStatus;
import com.ssafy.xrsize.dto.solo_play.StageResult;
import com.ssafy.xrsize.entity.game.StageLogEntity;
import com.ssafy.xrsize.repository.StageLogRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
public class StageLogService {
    private final StageLogRepository stageLogRepository;

    public StageLogEntity saveStageLog(RoomStatus roomStatus, Player player) {
        return stageLogRepository.save(StageLogEntity
                .builder()
                        .roomId(roomStatus.getRoomId())
                        .userId(player.getUserId())
                        .accuracy(player.getAccuracy())
                        .action(player.getAction().getActionId())
                        .damage(player.getDamage())
                        .count(player.getCount())
                        .hp(player.getHp())
                        .difficulty(roomStatus.getDifficulty())
                        .type(StageLogEntity.LogType.valueOf(player.getType()))
                .build());
    }

    public StageResult stageStatics(String roomId, int userId) {
        return stageLogRepository
                .findStageResultByUserAndRoom(userId, roomId);
    }
}
