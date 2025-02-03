-- 기존 데이터베이스 삭제
DROP DATABASE IF EXISTS ssafy;

-- 데이터베이스 생성
CREATE DATABASE ssafy;

-- 데이터베이스 사용
USE ssafy;

-- 길드 테이블
CREATE TABLE guilds (
    id INT PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(20) NOT NULL UNIQUE,
    description VARCHAR(255),
    current_members INT NOT NULL,
    created_at DATETIME
);

-- 난이도 테이블
CREATE TABLE difficulties (
    id INT PRIMARY KEY AUTO_INCREMENT,
    name TEXT NOT NULL
);

-- 캐릭터 테이블
CREATE TABLE characters (
    id INT PRIMARY KEY AUTO_INCREMENT,
    start_img VARCHAR(100),
    attack_img VARCHAR(100)
);

-- 사용자 테이블 (damage_sum 추가)
CREATE TABLE users (
    id INT PRIMARY KEY AUTO_INCREMENT,
    login_id VARCHAR(20) NOT NULL,
    nickname VARCHAR(20) NOT NULL,
    password VARCHAR(100) NOT NULL,
    max_diff INT DEFAULT 0,
    character_img INT NOT NULL,
    guild_id INT DEFAULT NULL,
    multi_win INT DEFAULT 0,
    multi_lose INT DEFAULT 0,
    multi_point INT DEFAULT 0,
    avg_accuracy FLOAT DEFAULT 0,
    damage_sum FLOAT DEFAULT 0,  -- ✅ 추가된 부분 (누적 데미지)
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    refresh_token TEXT,
    FOREIGN KEY (guild_id) REFERENCES guilds(id) ON DELETE SET NULL,
    FOREIGN KEY (max_diff) REFERENCES difficulties(id),
    FOREIGN KEY (character_img) REFERENCES characters(id)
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

-- 방 유형 테이블
CREATE TABLE room_types (
    id INT PRIMARY KEY AUTO_INCREMENT,
    type VARCHAR(20) NOT NULL
);

-- 방 정보 테이블
CREATE TABLE rooms (
    room_id INT PRIMARY KEY AUTO_INCREMENT,
    host_id INT NOT NULL,
    type INT NOT NULL,
    title VARCHAR(30) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    ended_at TIMESTAMP,
    is_active TINYINT DEFAULT 1,
    FOREIGN KEY (host_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (type) REFERENCES room_types(id) ON DELETE CASCADE
);

-- 결과 테이블
CREATE TABLE results (
    result_id INT PRIMARY KEY AUTO_INCREMENT,
    room_id INT NOT NULL,
    user_id INT NOT NULL,
    game_type INT NOT NULL,
    avg_acc FLOAT NOT NULL,
    damage_sum FLOAT NOT NULL,
    count_sum INT NOT NULL,
    log_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    game_time TIMESTAMP,
    FOREIGN KEY (room_id) REFERENCES rooms(room_id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (game_type) REFERENCES room_types(id)
);

-- ✅ 트리거 추가: results 테이블에 데이터 삽입 시 users 테이블의 damage_sum 업데이트
DELIMITER //
CREATE TRIGGER update_user_damage_sum
AFTER INSERT ON results
FOR EACH ROW
BEGIN
    UPDATE users 
    SET damage_sum = damage_sum + NEW.damage_sum
    WHERE id = NEW.user_id;
END;
//
DELIMITER ;
