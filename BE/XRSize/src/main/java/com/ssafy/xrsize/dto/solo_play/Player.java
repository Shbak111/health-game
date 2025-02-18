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
    private String attackAni;
    private String defenseAni;
    // 공격 방어 타입
    private String type = "";
    private int hp = 1000;
    private int accuracy = 0;
    private int accSum = 0;
    private int accCount = 0;
    private int requiredCount = 0;
    // 현재 운동 고유 id
    private ActionEntity action;
    private int calorie;
    // 운동횟수
    private int count = 0;
    // WAIT, UNREADY, READY, INGAME, RESULT
    private String status = "WAIT";
    // 방에 대한 플레이어의 권한
    // MANAGER, PARTICIPANTS
    private String grant;
    // 공/방 성공 실패 여부
    private String success;
    // 데미지
    private int damage;
    // 현재 참가 중인 roomId
    private String roomId;
    // 승/패 여부
    private String winLose;
    private int combo = 0;  // 콤보 카운트 추가
    private String tier;

    @Override
    public String toString() {
        return "Player{" +
                "userId=" + userId +
                ", sessionId='" + sessionId + '\'' +
                ", nickname='" + nickname + '\'' +
                ", character=" + character +
                ", standingImg='" + standingImg + '\'' +
                ", attackImg='" + attackImg + '\'' +
                ", attackAni='" + attackAni + '\'' +
                ", defenseAni='" + defenseAni + '\'' +
                ", type='" + type + '\'' +
                ", hp=" + hp +
                ", accuracy=" + accuracy +
                ", accSum=" + accSum +
                ", accCount=" + accCount +
                ", requiredCount=" + requiredCount +
                ", action=" + action +
                ", calorie=" + calorie +
                ", count=" + count +
                ", status='" + status + '\'' +
                ", grant='" + grant + '\'' +
                ", success=" + success +
                ", damage=" + damage +
                ", roomId='" + roomId + '\'' +
                ", winLose='" + winLose + '\'' +
                ", combo=" + combo +
                ", tier='" + tier + '\'' +
                '}';
    }
}
