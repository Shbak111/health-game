package com.ssafy.xrsize.dto.solo_play;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class RoomStatus {
    // 방 아이디
    private String roomId;
    // 방 제목
    private String title;
    // 싱글, 멀티 등등 참가자를 관리하는 맵
    @Builder.Default
    private Map<String, Player> players = new HashMap<>();
    // 싱글 용 몬스터 객체
    @Builder.Default
    private List<Monster> monster = new ArrayList<>();
    // 게임 총 소요시간
    private int spendTime = 0;
    // 운동 제한시간
    private int actionTime = 30;
    // 방 상태 (대기, 인게임, 결과 등)
    private String status = "WAIT";
    // 방 타입 (솔로, 길드, 멀티 등)
    private String type;
    // 스테이지 모드의 경우 난이도
    private int difficulty;
    // 스테이지 모드의 경우 현재 몬스터 페이즈 0,1,2 => json에서 list에서 가져다 쓰려면 0,1,2 여야 함.
    @Builder.Default
    private int face = 0;
    // 현재 턴 수
    @Builder.Default
    private int turn = 1;
    private int maxTurn;

    @Override
    public String toString() {
        return "RoomStatus{" +
                "roomId='" + roomId + '\'' +
                ", title='" + title + '\'' +
                ", players=" + players +
                ", monster=" + monster +
                ", spendTime=" + spendTime +
                ", actionTime=" + actionTime +
                ", status='" + status + '\'' +
                ", type='" + type + '\'' +
                ", difficulty=" + difficulty +
                ", face=" + face +
                ", turn=" + turn +
                ", maxTurn=" + maxTurn +
                '}';
    }
}
