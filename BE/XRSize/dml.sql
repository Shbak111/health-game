USE ssafy;

-- 난이도 테이블 데이터 삽입 (먼저 실행)
INSERT INTO difficulties (name) VALUES
('EASY'),
('NORMAL'),
('HARD'),
('CHALLENGE');

-- 길드 테이블 데이터
INSERT INTO guilds (name, description, current_members, created_at) VALUES
('Warriors', '전투를 즐기는 길드', 10, NOW()),
('Mystics', '마법을 연구하는 길드', 8, NOW()),
('Hunters', '사냥꾼들의 모임', 12, NOW());

-- 캐릭터 테이블 데이터 삽입
INSERT INTO characters (start_img, attack_img, attack_ani, defense_ani) VALUES
('/characters/char1_start.png', '/characters/char1_attack.png', '/characters/char1_attack_animation.png', '/shield.png'),
('/characters/char2_start.png', '/characters/char2_attack.png', '/characters/char2_attack_animation.png', '/shield.png'),
('/characters/char3_start.png', '/characters/char3_attack.png', '/characters/char3_attack_animation.png', '/shield.png'),
('/characters/char4_start.png', '/characters/char4_attack.png', '/characters/char4_attack_animation.png', '/shield.png'),
('/characters/char5_start.png', '/characters/char5_attack.png', '/characters/char5_attack_animation.png', '/shield.png'),
('/characters/char6_start.png', '/characters/char6_attack.png', '/characters/char6_attack_animation.png', '/shield.png');

-- 사용자 테이블 데이터 (max_diff 값을 difficulties의 ID 값으로 변경)
INSERT INTO users (login_id, nickname, password, max_diff, character_img, guild_id, multi_win, multi_lose, multi_point, avg_accuracy, damage_sum, refresh_token) VALUES
('user01', 'Knight', 'pass1234', (SELECT id FROM difficulties WHERE name = 'NORMAL'), 1, 1, 10, 5, 1500, 85.5, 5000, 'token1'),
('user02', 'Mage', 'pass5678', (SELECT id FROM difficulties WHERE name = 'HARD'), 2, 2, 20, 8, 1800, 90.2, 7000, 'token2'),
('user03', 'Archer', 'pass9876', (SELECT id FROM difficulties WHERE name = 'EASY'), 3, NULL, 15, 7, 1600, 88.8, 6000, 'token3');

-- 길드 사용자 테이블 데이터
INSERT INTO guild_users (guild_id, user_id, joined_at, remaining_tickets, role) VALUES
(1, 1, NOW(), 5, 'LEADER'),
(1, 2, NOW(), 4, 'MEMBER'),
(2, 3, NOW(), 5, 'MEMBER');

-- 몬스터 테이블 데이터 삽입
INSERT INTO monsters (name, hp, damage, standing_img, attack_img, attack_ani) VALUES
('easy1', 100, 50, '/monsters/easy1_standing.png', '/monsters/easy1_attack.png', '/monsters/easy1_attack_animation.png'),
('easy2', 300, 70, '/monsters/easy2_standing.png', '/monsters/easy2_attack.png', '/monsters/easy2_attack_animation.png'),
('easy3', 500, 100, '/monsters/easy3_standing.png', '/monsters/easy3_attack.png', '/monsters/easy3_attack_animation.png'),
('normal1', 1000, 100, '/monsters/normal1_standing.png', '/monsters/normal1_attack.png', '/monsters/normal1_attack_animation.png'),
('normal2', 1500, 150, '/monsters/normal2_standing.png', '/monsters/normal2_attack.png', '/monsters/normal2_attack_animation.png'),
('normal3', 2000, 200, '/monsters/normal3_standing.png', '/monsters/normal3_attack.png', '/monsters/normal3_attack_animation.png'),
('hard1', 2500, 250, '/monsters/hard1_standing.png', '/monsters/hard1_attack.png', '/monsters/hard1_attack_animation.png'),
('hard2', 3000, 300, '/monsters/hard2_standing.png', '/monsters/hard2_attack.png', '/monsters/hard2_attack_animation.png'),
('hard3', 3500, 350, '/monsters/hard3_standing.png', '/monsters/hard3_attack.png', '/monsters/hard3_attack_animation.png'),
('challenge', 4000, 400, '/monsters/challangemonster.png', '/monsters/challangemonster.png', null),
('guildmonster', 5000, 500, '/monsters/guildmonster.png', '/monsters/guildmonster.png', null);

-- 운동 유형 테이블 데이터
INSERT INTO actions (type, path, easy_count, normal_count, hard_count, calorie) VALUES
('Push-up', '/images/actions/push_up.gif', 6, 8, 10, 10),
('Squat', '/images/actions/squat.gif', 12, 15, 18, 15),
('Jumping Jack', '/images/actions/jumping_jack.gif', 8, 10, 12,8),
('Lunges', '/images/actions/lunges.gif', 4, 5, 6, 12),
('Plank', '/images/actions/plank.gif', 1, 1, 1, 5),
('Burpees', '/images/actions/burpees.gif', 4, 5, 6, 18),
('Mountain Climber', '/images/actions/mountain_climber.gif', 18, 20, 22, 14),
('Knee-up', '/images/actions/knee_up.gif', 12, 15, 18, 10),
('Dead-Lift', '/images/actions/deadlift.gif', 8, 10, 12, 16),
('Jump-Squat', '/images/actions/leg_raises.gif', 8, 10, 12, 12);
