package com.ssafy.xrsize.repository;

import com.ssafy.xrsize.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

import java.util.*;

@Repository
public interface UserRepository extends JpaRepository<User, Long> {

    // 로그인 아이디로 조회
    Optional<User> findByLoginId(String loginId);
    // 닉네임으로 조회
    Optional<User> findByNickname(String nickname);

    // ✅ 누적 승리 랭킹 (multi_win 기준 내림차순 정렬)
    @Query(value = "SELECT id, nickname, multi_win FROM users ORDER BY multi_win DESC", nativeQuery = true)
    List<Object[]> findAllOrderByMultiWin();

    // ✅ 누적 데미지 랭킹 (damage_sum 기준 내림차순 정렬)
    @Query(value = "SELECT id, nickname, damage_sum FROM users ORDER BY damage_sum DESC", nativeQuery = true)
    List<Object[]> findAllOrderByDamageSum();

    @Query("SELECT u FROM User u JOIN FETCH u.maxDiff WHERE u.loginId = :loginId")
    Optional<User> findByLoginIdWithDifficulty(String loginId);
}

