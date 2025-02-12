package com.ssafy.xrsize.entity.game;

import jakarta.persistence.*;
import org.hibernate.annotations.Immutable;
import lombok.*;

@Entity
@Table(name = "monsters")
@Immutable  // 읽기 전용 엔티티로 지정 (선택사항)
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class MonsterEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private int id;

    @Column(nullable = false, length = 20)
    private String name;

    @Column(nullable = false)
    private int hp;

    @Column(nullable = false)
    private int damage;

    @Column(name = "standing_img", length = 100)
    private String standingImg;

    @Column(name = "attack_img", length = 100)
    private String attackImg;

    @Column(name = "attack_ani", length = 100)
    private String attackAni;
}