package com.ssafy.xrsize.repository;

import com.ssafy.xrsize.entity.game.CharacterEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface CharacterRepository extends JpaRepository<CharacterEntity, Integer> {

}
