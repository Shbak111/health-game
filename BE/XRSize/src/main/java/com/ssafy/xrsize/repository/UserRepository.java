package com.ssafy.xrsize.repository;

import com.ssafy.xrsize.entity.Difficulty;
import com.ssafy.xrsize.entity.User;
import jakarta.transaction.Transactional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.*;

@Repository
public interface UserRepository extends JpaRepository<User, Long> {

    // 로그인 아이디로 조회
    Optional<User> findByLoginId(String loginId);
    // 닉네임으로 조회
    Optional<User> findByNickname(String nickname);

    // ✅ 누적 승리 랭킹 (multi_win 기준 내림차순 정렬)
    @Query(value = """
        SELECT u.id, u.nickname, u.multi_point 
        FROM users u 
        ORDER BY u.multi_point DESC
        """, nativeQuery = true)
    List<Object[]> findAllOrderByMultiPoint();

    // ✅ 누적 데미지 랭킹 (damage_sum 기준 내림차순 정렬)
    @Query(value = """
        SELECT u.id, u.nickname, u.damage_sum, u.character_img
        FROM users u
        ORDER BY u.damage_sum DESC
        """, nativeQuery = true)
    List<Object[]> findAllOrderByDamageSum();

    @Query("SELECT u FROM User u JOIN FETCH u.maxDiff WHERE u.loginId = :loginId")
    Optional<User> findByLoginIdWithDifficulty(String loginId);

    @Modifying
    @Transactional
    @Query("UPDATE User u SET u.maxDiff = :nextDiff " +
            "WHERE u.id = :userId AND u.maxDiff.id = :currentDiffId " +
            "AND :currentDiffId = (SELECT d.id FROM Difficulty d WHERE d.id = u.maxDiff.id)")
    int updateMaxDiffIfEligible(@Param("userId") int userId,
                                @Param("currentDiffId") int currentDiffId,
                                @Param("nextDiff") Difficulty nextDiff);

    @Modifying
    @Query("UPDATE User u SET u.multiWin = u.multiWin + 1, " +
            "u.multiPoint = u.multiPoint + 50, " +
            "u.avgAccuracy = ((u.avgAccuracy * NULLIF((u.multiWin + u.multiLose), 0) + :newAccuracy) / NULLIF((u.multiWin + u.multiLose + 1), 0)) " +
            "WHERE u.id = :userId")
    void updateWin(@Param("userId") Integer userId, @Param("newAccuracy") Float newAccuracy);

    @Modifying
    @Query("UPDATE User u SET u.multiLose = u.multiLose + 1, " +
            "u.multiPoint = GREATEST(0, u.multiPoint - 50), " +  // multiPoint가 0 이하로 내려가지 않도록 방지
            "u.avgAccuracy = ((u.avgAccuracy * NULLIF((u.multiWin + u.multiLose), 0) + :newAccuracy) / NULLIF((u.multiWin + u.multiLose + 1), 0)) " +
            "WHERE u.id = :userId")
    void updateLose(@Param("userId") Integer userId, @Param("newAccuracy") Float newAccuracy);

    @Query(value = """
        SELECT ranking FROM (
            SELECT id, RANK() OVER (ORDER BY multi_win DESC) as ranking 
            FROM users
        ) ranked 
        WHERE id = :userId
        """, nativeQuery = true)
    Integer findMultiWinRankByUserId(@Param("userId") int userId);

    @Query(value = """
        SELECT ranking FROM (
            SELECT id, RANK() OVER (ORDER BY damage_sum DESC) as ranking 
            FROM users
        ) ranked 
        WHERE id = :userId
        """, nativeQuery = true)
    Integer findDamageRankByUserId(@Param("userId") int userId);
}

