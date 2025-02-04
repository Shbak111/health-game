package com.ssafy.xrsize.entity.game;

import jakarta.persistence.*;
import lombok.*;

@Getter
@Setter
@NoArgsConstructor
@Builder
@AllArgsConstructor
@Entity
@Table(name = "stage_logs")
public class StageLogEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "log_id")
    private int logId;

    @Column(name = "user_id", nullable = false)
    private int userId;

    @Column(name = "room_id", nullable = false, length = 36)  // UUID 저장을 위한 String 컬럼
    private String roomId;

    @Column(name = "difficulty", nullable = false)
    private int difficulty;

    @Column(name = "accuracy", nullable = false)
    private float accuracy;

    @Column(name = "count")
    private int count;

    @Column(name = "hp")
    private int hp;

    @Column(name = "action_id", nullable = false)
    private int action;

    @Column(name = "damage", nullable = false)
    private int damage;

    @Enumerated(EnumType.STRING)
    @Column(name = "type", nullable = false)
    private LogType type;

    public enum LogType {
        ATTACK, DEFENSE
    }

    @Override
    public String toString() {
        return "StageLogEntity{" +
                "logId=" + logId +
                ", userId=" + userId +
                ", roomId='" + roomId + '\'' +
                ", difficulty=" + difficulty +
                ", accuracy=" + accuracy +
                ", count=" + count +
                ", hp=" + hp +
                ", action=" + action +
                ", damage=" + damage +
                ", type=" + type +
                '}';
    }
}
