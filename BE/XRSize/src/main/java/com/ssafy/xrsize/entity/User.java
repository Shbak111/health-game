package com.ssafy.xrsize.entity;

import jakarta.persistence.*;
import lombok.*;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import java.io.Serializable;

@Entity
@Table(name = "users")
@Getter
@Setter
@Builder
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@AllArgsConstructor
@ToString
public class User extends BaseTimeEntity implements Serializable {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(unique = true)
    private Integer id; // id는 pk임

    @Column(name = "login_id", nullable = false, unique = true)
    private String loginId; // 로그인 아이디

    @Column(nullable = false)
    private String password; // 비밀번호

    @Column(nullable = false, unique = true)
    private String nickname; // 닉네임

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "max_diff")
    private Difficulty maxDiff;

    @Column(name = "character_img", nullable = false)
    private Integer characterImg; // 캐릭터 이미지

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "guild_id")
    private Guild guild; // 길드 pk

    @Column(name = "multi_win")
    @Builder.Default
    private Integer multiWin = 0; // 멀티 승리 경기 수

    @Column(name = "multi_lose")
    @Builder.Default
    private Integer multiLose = 0; // 멀티 패배 경기 수

    @Column(name = "multi_point")
    @Builder.Default
    private Integer multiPoint = 0; // 멀티 포인트

    @Column(name = "avg_accuracy")
    @Builder.Default
    private Float avgAccuracy = 0.0f; // 평균 정확도

    @Column(name = "damage_sum", nullable = false, columnDefinition = "FLOAT DEFAULT 0")
    @Builder.Default
    private Float damageSum = 0.0f; // ✅ 누적 데미지 부분 추가됨.

    @Column(name = "refresh_token")
    private String refreshToken; // 리프레시 토큰

    public void updateRefreshToken(String refreshToken) {
        this.refreshToken = refreshToken;
    }

    public void encodePassword(BCryptPasswordEncoder passwordEncoder) {
        this.password = passwordEncoder.encode(this.password);
    }
}
