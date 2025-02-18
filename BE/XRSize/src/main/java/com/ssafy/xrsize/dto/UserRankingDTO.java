package com.ssafy.xrsize.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class UserRankingDTO {
    private int userId;
    private String nickname;

    @JsonProperty("multi_point") // ✅ JSON 응답에서 "multi_point"을 유지하도록 설정
    private int multiPoint;

    private String tier;

    private int ranking;
}
