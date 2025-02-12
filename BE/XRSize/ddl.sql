-- 기존 데이터베이스 삭제
DROP DATABASE IF EXISTS ssafy;

-- 데이터베이스 생성
CREATE DATABASE ssafy;

-- 데이터베이스 사용
USE ssafy;

-- 기존 테이블 삭제
DROP TABLE IF EXISTS results;
DROP TABLE IF EXISTS multi_logs;
DROP TABLE IF EXISTS stage_logs;
DROP TABLE IF EXISTS actions;
DROP TABLE IF EXISTS monsters;
DROP TABLE IF EXISTS guild_users;
DROP TABLE IF EXISTS users;
DROP TABLE IF EXISTS characters;
DROP TABLE IF EXISTS difficulties;
DROP TABLE IF EXISTS guilds;

-- 길드 테이블
CREATE TABLE guilds (
                        id INT PRIMARY KEY AUTO_INCREMENT,
                        name VARCHAR(20) NOT NULL UNIQUE,
                        description VARCHAR(255),
                        current_members INT NOT NULL,
                        created_at DATETIME
);

-- 난이도 테이블 추가 ✅
CREATE TABLE difficulties (
                              id INT PRIMARY KEY AUTO_INCREMENT,
                              name VARCHAR(20) NOT NULL UNIQUE
);

-- 캐릭터 테이블
CREATE TABLE characters (
                            id INT PRIMARY KEY AUTO_INCREMENT,
                            start_img VARCHAR(100),
                            attack_img VARCHAR(100)
);

-- 사용자 테이블 (difficulty를 ENUM → 외래키로 변경)
CREATE TABLE users (
                       id INT PRIMARY KEY AUTO_INCREMENT,
                       login_id VARCHAR(20) NOT NULL,
                       nickname VARCHAR(20) NOT NULL,
                       password VARCHAR(100) NOT NULL,
                       max_diff INT DEFAULT 1,  -- ✅ ENUM 제거 후 difficulties 테이블과 FK 관계
                       character_img INT NOT NULL,
                       guild_id INT DEFAULT NULL,
                       multi_win INT DEFAULT 0,
                       multi_lose INT DEFAULT 0,
                       multi_point INT DEFAULT 0,
                       avg_accuracy FLOAT DEFAULT 0,
                       damage_sum FLOAT DEFAULT 0,
                       created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                       updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                       refresh_token TEXT,
                       FOREIGN KEY (guild_id) REFERENCES guilds(id) ON DELETE SET NULL,
                       FOREIGN KEY (character_img) REFERENCES characters(id),
                       FOREIGN KEY (max_diff) REFERENCES difficulties(id) ON DELETE SET NULL  -- ✅ 난이도 테이블과 관계 맺음
);

-- 길드 사용자 테이블
CREATE TABLE guild_users (
                             guild_id INT NOT NULL,
                             user_id INT NOT NULL,
                             joined_at DATETIME,
                             remaining_tickets INT DEFAULT 5,
                             role ENUM('LEADER', 'MEMBER') NOT NULL,
                             PRIMARY KEY (guild_id, user_id),
                             FOREIGN KEY (guild_id) REFERENCES guilds(id) ON DELETE CASCADE,
                             FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- 몬스터 테이블
CREATE TABLE monsters (
                          id INT PRIMARY KEY AUTO_INCREMENT,
                          name VARCHAR(20) NOT NULL,
                          hp INT NOT NULL,
                          damage INT NOT NULL,
                          standing_img VARCHAR(100),
                          attack_img VARCHAR(100)
);

-- 운동 유형 테이블
CREATE TABLE actions (
                         action_id INT PRIMARY KEY AUTO_INCREMENT,
                         type VARCHAR(20) NOT NULL,
                         path VARCHAR(100) NOT NULL,
                         calorie INT NOT NULL
);

-- 스테이지 플레이 로그 테이블 (difficulty → difficulties 테이블과 FK 설정)
CREATE TABLE stage_logs (
                            log_id INT PRIMARY KEY AUTO_INCREMENT,
                            user_id INT NOT NULL,
                            room_id TEXT NOT NULL,
                            difficulty INT,  -- ✅ ENUM 제거 후 difficulties 테이블과 FK 관계 설정
                            accuracy FLOAT,
                            count INT,
                            hp INT,
                            action_id INT NOT NULL,
                            log_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                            damage INT,
                            type ENUM('ATTACK', 'DEFENSE'),
                            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
                            FOREIGN KEY (action_id) REFERENCES actions(action_id) ON DELETE CASCADE,
                            FOREIGN KEY (difficulty) REFERENCES difficulties(id) ON DELETE SET NULL  -- ✅ 난이도 테이블과 관계 맺음
);

-- 멀티플레이 로그 테이블 (difficulty 제거)
CREATE TABLE multi_logs (
                            log_id INT PRIMARY KEY AUTO_INCREMENT,
                            room_id TEXT NOT NULL,
                            user_id INT NOT NULL,
                            count INT,
                            accuracy FLOAT,
                            log_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                            type ENUM('ATTACK', 'DEFENSE'),
                            action_id INT NOT NULL,
                            hp INT,
                            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
                            FOREIGN KEY (action_id) REFERENCES actions(action_id) ON DELETE CASCADE
);

-- 결과 테이블
CREATE TABLE results (
                         result_id INT PRIMARY KEY AUTO_INCREMENT,
                         room_id TEXT NOT NULL,
                         user_id INT NOT NULL,
                         game_type INT NOT NULL,
                         avg_acc FLOAT NOT NULL,
                         damage_sum FLOAT NOT NULL,
                         count_sum INT NOT NULL,
                         log_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                         game_time TIMESTAMP,
                         FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
