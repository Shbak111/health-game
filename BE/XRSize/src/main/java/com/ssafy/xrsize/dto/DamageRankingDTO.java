package com.ssafy.xrsize.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

//누적 데미지 랭킹
//유저 ID, 닉네임, 총 데미지, 랭킹 정보를 포함한 DTO
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class DamageRankingDTO {
    private int userId;
    private String nickname;

    @JsonProperty("damage_sum") // ✅ JSON 응답에서 damage_sum을 유지하도록 설정
    private float damageSum;

    private int characterImg;

    private int ranking;
}


