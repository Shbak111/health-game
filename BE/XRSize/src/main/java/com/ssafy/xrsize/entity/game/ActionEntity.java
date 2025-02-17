package com.ssafy.xrsize.entity.game;

import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "actions")
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ActionEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "action_id")
    private Integer actionId;

    @Column(name = "type", nullable = false, length = 20)
    private String type;

    @Column(name = "path", nullable = false, length = 100)
    private String path;

    @Column(name = "easy_count", nullable = false)
    private Integer easyCount;

    @Column(name = "normal_count", nullable = false)
    private Integer normalCount;

    @Column(name = "hard_count", nullable = false)
    private Integer hardCount;

    @Column(name = "required_count")
    private Integer requiredCount;

    @Column(name = "calorie", nullable = false)
    private Integer calorie;

    @Override
    public String toString() {
        return "ActionEntity{" +
                "actionId=" + actionId +
                ", type='" + type + '\'' +
                ", path='" + path + '\'' +
                ", easyCount=" + easyCount +
                ", normalCount=" + normalCount +
                ", hardCount=" + hardCount +
                ", requiredCount=" + requiredCount +
                ", calorie=" + calorie +
                '}';
    }
}
