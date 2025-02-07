package com.ssafy.xrsize.dto.solo_play;

import com.ssafy.xrsize.entity.game.ActionEntity;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class Player {

    private int userId;
    private String sessionId;
    private String nickname;
    // 플레이어 캐릭터 이미지
    private int character;
    // 선택했던 캐릭터 이미지들
    private String standingImg;
    private String attackImg;
    // 공격 방어 타입
    private String type = "";
    private int hp = 1000;
    private int accuracy = 0;
    private int accSum = 0;
    private int accCount = 0;
    // 현재 운동 고유 id
    private ActionEntity action;

    private int count = 0;
    // WAIT, UNREADY, READY, INGAME, RESULT
    private String status = "WAIT";
    // 방에 대한 플레이어의 권한
    // MANAGER, PARTICIPANTS
    private String grant;
    // 공/방 성공 실패 여부
    private boolean isSuccess;
    // 데미지
    private int damage;
    // 현재 참가 중인 roomId
    private String roomId;

    @Override
    public String toString() {
        return "Player{" +
                "userId=" + userId +
                ", sessionId='" + sessionId + '\'' +
                ", nickname='" + nickname + '\'' +
                ", character=" + character +
                ", standingImg='" + standingImg + '\'' +
                ", attackImg='" + attackImg + '\'' +
                ", type='" + type + '\'' +
                ", hp=" + hp +
                ", accuracy=" + accuracy +
                ", accSum=" + accSum +
                ", accCount=" + accCount +
                ", action=" + action +
                ", count=" + count +
                ", status='" + status + '\'' +
                ", grant='" + grant + '\'' +
                ", isSuccess=" + isSuccess +
                ", damage=" + damage +
                ", roomId='" + roomId + '\'' +
                '}';
    }
}
