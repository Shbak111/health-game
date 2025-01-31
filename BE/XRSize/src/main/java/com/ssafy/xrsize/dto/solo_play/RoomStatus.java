package com.ssafy.xrsize.dto.solo_play;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.HashMap;
import java.util.Map;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class RoomStatus {
    // 방 아이디
    private String roomId;
    // 싱글, 멀티 등등 참가자를 관리하는 맵
    private final Map<String, Player> players = new HashMap<>();
    // 싱글 용 몬스터 객체
    private Monster monster;
    // 게임 총 소요시간
    private int spendTime = 0;
    // 운동 제한시간
    private int actionTime = 30;
    // 방 상태 (대기, 인게임, 결과 등)
    private String status = "WAIT";
    // 방 타입 (솔로, 길드, 멀티 등)
    private String type;

    @Override
    public String toString() {
        return "RoomStatus{" +
                "roomId='" + roomId + '\'' +
                ", players=" + players +
                ", monster=" + monster +
                ", spendTime=" + spendTime +
                ", actionTime=" + actionTime +
                ", status='" + status + '\'' +
                ", type='" + type + '\'' +
                '}';
    }
}
