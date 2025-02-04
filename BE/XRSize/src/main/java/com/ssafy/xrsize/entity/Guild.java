package com.ssafy.xrsize.entity;

import lombok.*;
import jakarta.persistence.*;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "guilds")
@Getter
@Setter
@Builder
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@AllArgsConstructor
public class Guild extends BaseTimeEntity {
    
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(columnDefinition = "INT UNSIGNED")
    private Integer id; // 길드 pk
    
    @Column(length = 20, nullable = false, unique = true)
    private String name; // 길드 이름
    
    @Column(length = 255)
    private String description; // 길드 설명
    
    @Column(name = "current_members", nullable = false)
    @Builder.Default
    private Integer currentMembers = 0;
    
    // BaseTimeEntity에서 상속받으므로 created_at, updated_at은 제거
    
    // 길드와 유저는 1:N 관계
    @OneToMany(mappedBy = "guild", cascade = CascadeType.ALL)
    @Builder.Default
    private List<User> users = new ArrayList<>();
    
    // 연관관계 편의 메서드
    public void addUser(User user) {
        this.users.add(user);
        user.setGuild(this);
    }
} 