package com.ssafy.xrsize.service.solo_play;

import com.ssafy.xrsize.dto.solo_play.Monster;
import com.ssafy.xrsize.entity.game.MonsterEntity;
import com.ssafy.xrsize.exception.XRSizeCustomException;
import com.ssafy.xrsize.exception.XRSizeErrorCode;
import com.ssafy.xrsize.repository.MonsterRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.util.Optional;

@Service
@RequiredArgsConstructor
public class MonsterService {
    private final MonsterRepository monsterRepository;

    public Monster generateMonster(int monsterId) {
        return monsterRepository.findById(monsterId)
            .map(monsterEntity -> Monster.builder()
                    .id(monsterEntity.getId())
                    .name(monsterEntity.getName())
                    .hp(monsterEntity.getHp())
                    .damage(monsterEntity.getDamage())
                    .standingImg(monsterEntity.getStandingImg())
                    .attackImg(monsterEntity.getAttackImg())
                    .attackAni(monsterEntity.getAttackAni())
                    .build())
            .orElseThrow(() -> new XRSizeCustomException(XRSizeErrorCode.INVALID_MONSTER_ERROR));
    }

}
