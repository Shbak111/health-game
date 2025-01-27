package com.ssafy.xrsize.dto.solo_play;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class Player {
    private String sessionId;
    private String nickname;
    // 공격 방어 타입
    private String type = "";
    private int hp = 1000;
    private int accuracy = 0;
    // 현재 운동 고유 id
    private int currentAction = -1;
    private int count = 0;
    // WAIT, UNREADY, READY, INGAME, RESULT
    private String status = "WAIT";
    // 방에 대한 플레이어의 권한
    private String grant;

    @Override
    public String toString() {
        return "Player{" +
                "sessionId='" + sessionId + '\'' +
                ", nickname='" + nickname + '\'' +
                ", type='" + type + '\'' +
                ", hp=" + hp +
                ", accuracy=" + accuracy +
                ", currentAction=" + currentAction +
                ", count=" + count +
                ", status='" + status + '\'' +
                ", grant='" + grant + '\'' +
                '}';
    }
}
