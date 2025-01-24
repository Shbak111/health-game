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
    private String type = "";
    private int hp = 1000;
    private int accuracy = 0;
    private int currentAction = -1;
    private int count = 0;
    // WAIT, UNREADY, READY, INGAME, RESULT
    private String status = "WAIT";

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
                '}';
    }
}
