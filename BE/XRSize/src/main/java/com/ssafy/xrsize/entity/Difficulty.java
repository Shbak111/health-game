package com.ssafy.xrsize.entity;

import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "difficulties")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@AllArgsConstructor
@Builder
public class Difficulty {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Integer id;

    @Column(nullable = false)
    private String name;
}
