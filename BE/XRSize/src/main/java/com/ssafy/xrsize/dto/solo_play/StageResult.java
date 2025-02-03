package com.ssafy.xrsize.dto.solo_play;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class StageResult {
    private String roomId;
    private int userId;
    private int difficulty;
    private float avgAcc;
    private int damageSum;
    private int countSum;

    @Override
    public String toString() {
        return "StageResult{" +
                "roomId='" + roomId + '\'' +
                ", userId=" + userId +
                ", type='" + difficulty + '\'' +
                ", avgAcc=" + avgAcc +
                ", damageSum=" + damageSum +
                ", countSum=" + countSum +
                '}';
    }
}
