use ssafy;

-- 길드 테이블 데이터
INSERT INTO guilds (name, description, current_members, created_at) VALUES
('Warriors', '전투를 즐기는 길드', 10, NOW()),
('Mystics', '마법을 연구하는 길드', 8, NOW()),
('Hunters', '사냥꾼들의 모임', 12, NOW());

-- 난이도 테이블 데이터
INSERT INTO difficulties (name) VALUES
('Easy'),
('Medium'),
('Hard');

-- 캐릭터 테이블 데이터 삽입
INSERT INTO characters (start_img, attack_img) VALUES
('/characters/char1_start.png', '/characters/char1_attack.png'),
('/characters/char2_start.png', '/characters/char2_attack.png'),
('/characters/char3_start.png', '/characters/char3_attack.png');

-- 사용자 테이블 데이터
INSERT INTO users (login_id, nickname, password, max_diff, character_img, guild_id, multi_win, multi_lose, multi_point, avg_accuracy, refresh_token) VALUES
('user01', 'Knight', 'pass1234', 2, 1, 1, 10, 5, 1500, 85.5, 'token1'),
('user02', 'Mage', 'pass5678', 3, 2, 2, 20, 8, 1800, 90.2, 'token2'),
('user03', 'Archer', 'pass9876', 1, 3, NULL, 15, 7, 1600, 88.8, 'token3');

-- 길드 사용자 테이블 데이터
INSERT INTO guild_users (guild_id, user_id, joined_at, remaining_tickets, role) VALUES
(1, 1, NOW(), 5, 'LEADER'),
(1, 2, NOW(), 4, 'MEMBER'),
(2, 3, NOW(), 5, 'MEMBER');

-- 몬스터 테이블 데이터 삽입
INSERT INTO monsters (name, hp, damage, standing_img, attack_img) VALUES
('easy1', 1000, 50, '/monsters/easy1_standing.png', '/monsters/easy1_attack.png'),
('easy2', 1300, 70, '/monsters/easy2_standing.png', '/monsters/easy2_attack.png'),
('easy3', 1500, 100, '/monsters/easy3_standing.png', '/monsters/easy3_attack.png');

-- 운동 유형 테이블 데이터
INSERT INTO actions (type, calorie) VALUES
('Push-up', 10),
('Squat', 15),
('Jumping Jack', 8);

-- 스테이지 플레이 로그 테이블 데이터
INSERT INTO stage_logs (user_id, room_id, difficulty, accuracy, count, hp, action_id, damage, type) VALUES
(1, 'room-abc', 1, 95.5, 10, 100, 1, 20, 'ATTACK'),
(2, 'room-def', 2, 88.2, 8, 90, 2, 15, 'DEFEND'),
(3, 'room-xyz', 3, 92.7, 12, 80, 3, 25, 'ATTACK');

-- 멀티플레이 로그 테이블 데이터
INSERT INTO multi_logs (room_id, user_id, count, accuracy, type, action_id, hp) VALUES
('multi-room-001', 1, 5, 97.3, 'ATTACK', 1, 90),
('multi-room-002', 2, 7, 85.4, 'DEFEND', 2, 85),
('multi-room-003', 3, 10, 91.2, 'ATTACK', 3, 70);

-- 결과 테이블 데이터
INSERT INTO results (room_id, user_id, game_type, avg_acc, damage_sum, count_sum, game_time) VALUES
('result-room-001', 1, 1, 95.0, 300.5, 20, NOW()),
('result-room-002', 2, 2, 89.3, 250.8, 18, NOW()),
('result-room-003', 3, 1, 92.1, 275.4, 22, NOW());
