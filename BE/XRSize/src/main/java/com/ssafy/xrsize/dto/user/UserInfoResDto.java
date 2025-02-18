package com.ssafy.xrsize.dto.user;

import com.ssafy.xrsize.entity.User;
import lombok.Builder;
import lombok.Getter;
import lombok.AllArgsConstructor;

@Getter
@Builder
@AllArgsConstructor
public class UserInfoResDto {
    private Integer id;
    private String loginId;
    private String nickname;
    private Integer characterImg;
    private String maxDiff;
    private String characterAttackImgUrl;
    private Integer guildId;
    private String guildName;
    private Integer multiWin;
    private Integer multiLose;
    private Integer multiPoint;
    private Float avgAccuracy;
    private Float damageSum;
    private String tier;
    
    public static UserInfoResDto from(User user) {
        return UserInfoResDto.builder()
                .id(user.getId())
                .loginId(user.getLoginId())
                .nickname(user.getNickname())
                .characterImg(user.getCharacterImg())
                .maxDiff(user.getMaxDiff().getName())
                .guildId(user.getGuild() != null ? user.getGuild().getId() : null)
                .guildName(user.getGuild() != null ? user.getGuild().getName() : null)
                .multiWin(user.getMultiWin())
                .multiLose(user.getMultiLose())
                .multiPoint(user.getMultiPoint())
                .avgAccuracy(user.getAvgAccuracy())
                .damageSum(user.getDamageSum())
                .build();
    }

    public void setTier(String tier) {
        this.tier = tier;
    }
} 