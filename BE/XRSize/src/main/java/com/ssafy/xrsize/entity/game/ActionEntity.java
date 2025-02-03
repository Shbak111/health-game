package com.ssafy.xrsize.entity.game;

import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Entity
@Table(name = "actions")
@Data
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

    @Column(name = "calorie", nullable = false)
    private Integer calorie;

    @Override
    public String toString() {
        return "ActionEntity{" +
                "actionId=" + actionId +
                ", type='" + type + '\'' +
                ", path='" + path + '\'' +
                ", calorie=" + calorie +
                '}';
    }
}
