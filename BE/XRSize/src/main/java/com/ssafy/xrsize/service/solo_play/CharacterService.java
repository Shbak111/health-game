package com.ssafy.xrsize.service.solo_play;

import com.ssafy.xrsize.dto.solo_play.Player;
import com.ssafy.xrsize.entity.game.CharacterEntity;
import com.ssafy.xrsize.exception.XRSizeCustomException;
import com.ssafy.xrsize.exception.XRSizeErrorCode;
import com.ssafy.xrsize.repository.CharacterRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
public class CharacterService {
    private final CharacterRepository characterRepository;

    public void setCharacterImg(Player player, int characterId) {
        characterRepository
                .findById(characterId)
                .ifPresentOrElse(characterEntity -> {
                    player.setCharacter(characterEntity.getId());
                    player.setStandingImg(characterEntity.getStartImg());
                    player.setAttackImg(characterEntity.getAttackImg());
                    player.setAttackAni(characterEntity.getAttackAni());
                    player.setDefenseAni(characterEntity.getDefenseAni());
                }, () -> {
                    throw new XRSizeCustomException(XRSizeErrorCode.INTERNAL_SERVER_ERROR);
                });
    }
}
