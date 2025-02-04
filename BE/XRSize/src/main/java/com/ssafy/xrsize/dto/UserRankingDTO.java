package com.ssafy.xrsize.dto;

import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

//누적 승수 랭킹
//유저 ID, 닉네임, 멀티 승수, 랭킹 정보를 포함한 DTO
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class UserRankingDTO {
    private Long userId;
    private String nickname;
    private int multiWin;
    private int ranking;
}

