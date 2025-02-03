package com.ssafy.xrsize.repository;

import com.ssafy.xrsize.dto.solo_play.StageResult;
import com.ssafy.xrsize.entity.game.StageLogEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

@Repository
public interface StageLogRepository extends JpaRepository<StageLogEntity, Integer> {

    @Query("SELECT new com.ssafy.xrsize.dto.solo_play.StageResult(s.userId, s.roomId, " +
            "AVG(s.accuracy), SUM(s.damage), SUM(s.count)) " +
            "FROM StageLogEntity s " +
            "WHERE s.userId = :userId AND s.roomId = :roomId " +
            "GROUP BY s.userId, s.roomId")
    StageResult findStageResultByUserAndRoom(@Param("userId") Integer userId,
                                             @Param("roomId") String roomId);

}
