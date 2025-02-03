package com.ssafy.xrsize.repository;

import com.ssafy.xrsize.entity.game.MonsterEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface MonsterRepository extends JpaRepository<MonsterEntity, Integer> {

}
