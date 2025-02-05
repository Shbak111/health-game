package com.ssafy.xrsize.repository;

import com.ssafy.xrsize.entity.Difficulty;
import org.springframework.data.jpa.repository.JpaRepository;

public interface DifficultyRepository extends JpaRepository<Difficulty, Integer> {
    Difficulty findByName(String name);
} 