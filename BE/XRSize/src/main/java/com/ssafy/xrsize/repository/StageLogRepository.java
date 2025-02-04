package com.ssafy.xrsize.repository;

import com.ssafy.xrsize.dto.solo_play.StageResult;
import com.ssafy.xrsize.entity.game.StageLogEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

@Repository
public interface StageLogRepository extends JpaRepository<StageLogEntity, Integer> {

    @Query("SELECT new com.ssafy.xrsize.dto.solo_play.StageResult(s.roomId, s.userId, s.difficulty, " +
            "COALESCE(AVG(s.accuracy), 0), " +
            "COALESCE(SUM(s.damage), 0), " +
            "COALESCE(SUM(s.count), 0)) " +
            "FROM StageLogEntity s " +
            "WHERE s.userId = :userId AND s.roomId = :roomId " +
            "AND s.type <> 'DEFENSE' " +  // 🔥 DEFENSE 제외
            "GROUP BY s.roomId, s.userId, s.difficulty")
    StageResult findStageResultByUserAndRoom(@Param("userId") Integer userId,
                                             @Param("roomId") String roomId);
}
