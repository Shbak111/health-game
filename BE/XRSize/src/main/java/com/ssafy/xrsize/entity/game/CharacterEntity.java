package com.ssafy.xrsize.entity.game;

import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import net.jcip.annotations.Immutable;

@Entity
@Table(name = "characters")
@Immutable
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class CharacterEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private int id;

    @Column(nullable = false, length = 100)
    private String startImg;

    @Column(nullable = false, length = 100)
    private String attackImg;

    @Column(nullable = false, length = 100)
    private String attackAni;

    @Column(nullable = false, length = 100)
    private String defenseAni;
}
