USE ssafy;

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

-- 사용자 테이블 데이터 삽입 (damage_sum 초기값 추가)
INSERT INTO users (login_id, nickname, password, max_diff, character_img, guild_id, multi_win, multi_lose, multi_point, avg_accuracy, damage_sum) VALUES
('user01', 'Knight01', 'pass01', 1, 1, 1, 5, 2, 50, 80.5, 0),
('user02', 'Archer02', 'pass02', 2, 2, 2, 10, 3, 70, 85.0, 0),
('user03', 'Wizard03', 'pass03', 3, 3, NULL, 0, 0, 0, 0, 0);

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

-- 결과 테이블 데이터 삽입 (트리거 작동으로 users.damage_sum 자동 업데이트)
INSERT INTO results (room_id, user_id, game_type, avg_acc, damage_sum, count_sum) VALUES
(1, 1, 1, 85.0, 1000, 50),
(2, 2, 2, 90.0, 1500, 60),
(3, 3, 3, 70.0, 800, 40);
