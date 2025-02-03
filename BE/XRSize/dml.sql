use ssafy;

-- 길드 테이블 데이터 삽입
INSERT INTO guilds (name, description, current_members, created_at) VALUES
('Knights', 'A guild for brave knights', 10, NOW()),
('Archers', 'A guild for skilled archers', 15, NOW()),
('Wizards', 'A guild for wise wizards', 8, NOW());

-- 난이도 테이블 데이터 삽입
INSERT INTO difficulties (name) VALUES
('Easy'),
('Normal'),
('Hard');

-- 캐릭터 테이블 데이터 삽입
INSERT INTO characters (start_img, attack_img) VALUES
('/characters/char1_start.png', '/characters/char1_attack.png'),
('/characters/char2_start.png', '/characters/char2_attack.png'),
('/characters/char3_start.png', '/characters/char3_attack.png');

-- 사용자 테이블 데이터 삽입
INSERT INTO users (login_id, nickname, password, max_diff, character_img, guild_id, multi_win, multi_lose, multi_point, avg_accuracy) VALUES
('user01', 'Knight01', 'pass01', 1, 1, 1, 5, 2, 50, 80.5),
('user02', 'Archer02', 'pass02', 2, 2, 2, 10, 3, 70, 85.0),
('user03', 'Wizard03', 'pass03', 3, 3, NULL, 0, 0, 0, 0);

-- 길드 사용자 테이블 데이터 삽입
INSERT INTO guild_users (guild_id, user_id, joined_at, remaining_tickets, role) VALUES
(1, 1, NOW(), 5, 'LEADER'),
(2, 2, NOW(), 5, 'MEMBER'),
(3, 3, NOW(), 4, 'MEMBER');

-- 방 유형 테이블 데이터 삽입
INSERT INTO room_types (type) VALUES
('Solo'),
('Multiplayer'),
('Guild War');

-- 방 정보 테이블 데이터 삽입
INSERT INTO rooms (host_id, type, title, created_at, is_active) VALUES
(1, 1, 'Knight Training Room', NOW(), 1),
(2, 2, 'Archery Competition', NOW(), 1),
(3, 3, 'Wizard Guild Room', NOW(), 1);

-- 길드 전쟁 방 테이블 데이터 삽입
INSERT INTO guild_war_rooms (room_id, start_date, end_date, status) VALUES
(1, '2025-01-01 10:00:00', '2025-01-02 10:00:00', 'ENDED'),
(2, '2025-01-10 10:00:00', '2025-01-11 10:00:00', 'ONGOING'),
(3, '2025-01-20 10:00:00', '2025-01-21 10:00:00', 'PREPARING');

-- 몬스터 테이블 데이터 삽입
INSERT INTO monsters (name, hp, damage, standing_img, attack_img) VALUES
('easy1', 1000, 50, '/monsters/easy1_standing.png', '/monsters/easy1_attack.png'),
('easy2', 1300, 70, '/monsters/easy2_standing.png', '/monsters/easy2_attack.png'),
('easy3', 1500, 100, '/monsters/easy3_standing.png', '/monsters/easy3_attack.png');

-- 운동 유형 테이블 데이터 삽입
INSERT INTO actions (type, calorie) VALUES
('Push-ups', 10),
('Running', 15),
('Squats', 12);

-- 스테이지 플레이 로그 테이블 데이터 삽입
INSERT INTO stage_logs (user_id, room_id, difficulty, accuracy, count, hp, action_id, damage, type) VALUES
(1, 1, 1, 85.5, 50, 100, 1, 500, 'ATTACK'),
(2, 2, 2, 90.0, 60, 120, 2, 600, 'ATTACK'),
(3, 3, 3, 70.0, 40, 80, 3, 300, 'DEFEND');

-- 멀티플레이 로그 테이블 데이터 삽입
INSERT INTO multi_logs (room_id, user_id, count, accuracy, action_id, hp, type) VALUES
(1, 1, 30, 88.5, 1, 90, 'ATTACK'),
(2, 2, 40, 92.0, 2, 110, 'DEFEND'),
(3, 3, 25, 78.0, 3, 80, 'ATTACK');

-- 결과 테이블 데이터 삽입
INSERT INTO results (room_id, user_id, game_type, avg_acc, damage_sum, count_sum) VALUES
(1, 1, 1, 85.0, 1000, 50),
(2, 2, 2, 90.0, 1500, 60),
(3, 3, 3, 70.0, 800, 40);