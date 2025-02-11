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
    private String nickname;
    private int difficulty;
    private float avgAcc;
    private int damageSum;
    private int countSum;
    private int calorie;
    private String winLose;

    // jpql에서 stageresult를 만들어서 반환하기 위한 생성자.
    // jpql의 sum, avg 등과 같은 함수의 리턴값을 처리해주기 위해서는 명시적인 생성자가 필요함.
    // 왜냐면 반환 타입을 맞춰주기 위해서임.
    public StageResult(String roomId, int userId, int difficulty, Double avgAcc, Number damageSum, Number countSum) {
        this.roomId = roomId;
        this.userId = userId;
        this.difficulty = difficulty;
        this.avgAcc = avgAcc != null ? avgAcc.floatValue() : 0.0f;
        this.damageSum = damageSum != null ? damageSum.intValue() : 0;
        this.countSum = countSum != null ? countSum.intValue() : 0;
    }

    @Override
    public String toString() {
        return "StageResult{" +
                "roomId='" + roomId + '\'' +
                ", userId=" + userId +
                ", nickname='" + nickname + '\'' +
                ", difficulty=" + difficulty +
                ", avgAcc=" + avgAcc +
                ", damageSum=" + damageSum +
                ", countSum=" + countSum +
                ", calorie=" + calorie +
                ", winLose='" + winLose + '\'' +
                '}';
    }
}
