package com.ssafy.xrsize.dto.solo_play;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@AllArgsConstructor
@NoArgsConstructor
public class Monster {
    private int id;
    private String name = "DUMMY";
    private int damage = 100;
    private int hp = 1000;
    private String standingImg;
    private String attackImg;
    private String attackAni;

    @Override
    public String toString() {
        return "Monster{" +
                "id=" + id +
                ", name='" + name + '\'' +
                ", damage=" + damage +
                ", hp=" + hp +
                ", standingImg='" + standingImg + '\'' +
                ", attackImg='" + attackImg + '\'' +
                ", attackAni='" + attackAni + '\'' +
                '}';
    }


}
