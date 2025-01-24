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
    private String roomId;
    private final Map<String, Player> players = new HashMap<>();
    private Monster monster;
    private int spendTime = 0;
    private int actionTime = 30;
    private String status = "WAIT";

    @Override
    public String toString() {
        return "RoomStatus{" +
                "roomId=" + roomId +
                ", players=" + players +
                ", monster=" + monster +
                ", spendTime=" + spendTime +
                ", actionTime=" + actionTime +
                ", status='" + status + '\'' +
                '}';
    }
}
