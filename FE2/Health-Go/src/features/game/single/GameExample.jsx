import './GameExample.css';
import WhiteBackButton from '../../../commons/button/WhiteBackButton';
import man1 from '../../../assets/images/character/man1.png';
import man1_1 from '../../../assets/images/character/man1-1.png';
import man1_attack from '../../../assets/images/man1_attack.png';
import easy1 from '../../../assets/images/monster/easy1.png';
import easy1_1 from '../../../assets/images/monster/easy1-1.png';
import easy1_attack from '../../../assets/images/easy1_attack.png';
import shield from '../../../assets/images/shield.png';
import { useState, useEffect } from 'react';

const GameExample = () => {
  const [turn, setTurn] = useState("attack");
  const [attackSuccess, setAttackSuccess] = useState(null);
  const [defenseSuccess, setDefenseSuccess] = useState(null);
  const [damageText, setDamageText] = useState("");
  const [characterImage, setCharacterImage] = useState(man1);
  const [monsterImage, setMonsterImage] = useState(easy1);
  const [characterAttackImage, setCahracterAttackImage] = useState(null);
  const [damagePosition, setDamagePosition] = useState({ top: "30%", left: "80%" });
  const [userDead, setUserDead] = useState(null);
  const [monsterDead, setMonsterDead] = useState(null);


  const handleAttackTurn = () => {
    setTurn("attack");
    setAttackSuccess(null);
    setDamageText("");
  };

  const handleDefenseTurn = () => {
    setTurn("defense");
    setDefenseSuccess(null);
    setDamageText("");
  };

  useEffect(() => {
    const timer = setInterval(() => {
      setTurn(prevTurn => (prevTurn === "attack" ? "defense" : "attack"));
      setAttackSuccess(null);
      setDefenseSuccess(null);
      setDamageText("");
    }, 5000);

    return () => clearInterval(timer);
  }, []);

  const handleAttack = () => {
    const isSuccess = Math.random() > 0.1;
    if (isSuccess) {
      setCharacterImage(man1_1);
      // setCahracterAttackImage(man1_attack);
      setAttackSuccess("user-attack-success");
      setDamageText(`-${Math.floor(Math.random() * 5000 + 5000)}`);
      setDamagePosition({ top: "30%", left: "80%" });
      
      setTimeout(() => {
        setCharacterImage(man1); // 원래 이미지로 복구
        setDamageText("");
        setAttackSuccess(null);
      }, 800);
    } else {
      setAttackSuccess("user-attack-fail");
      setDamageText("Miss");
      setDamagePosition({ top: "30%", left: "80%" });
      
      setTimeout(() => {
        setDamageText("");
        setAttackSuccess(null);
      }, 800);
    }
  };

  const handleDefense = () => {
    const isSuccess = Math.random() > 0.7; // 50% 확률로 방어 성공

    if (isSuccess) {
      setDefenseSuccess("user-defense-success");
      setDamageText("방어 성공!!");
      setDamagePosition({ top: "30%", left: "30%" });

      setTimeout(() => {
        setDamageText("");
        setDefenseSuccess(null);
      }, 800);
    } else {
      setMonsterImage(easy1_1);
      setDefenseSuccess("user-defense-fail");
      setDamageText(`-${Math.floor(Math.random() * 5000 + 5000)}`);
      setDamagePosition({ top: "30%", left: "10%" });
      
      setTimeout(() => {
        setMonsterImage(easy1); // 원래 이미지로 복구
        setDamageText("");
        setDefenseSuccess(null);
      }, 800);
    }
  };

  const handleUserDead = () => {
    setUserDead(true);
  }

  const handleMonsterDead = () => {
    setMonsterDead(true);
  }

  return (
    <div className="example-game-container">
      <WhiteBackButton locate="stage-mode" />

      {/* 상단 체력바 및 타이머 */}
      <div className="example-game-header">
        <div className="example-health-bar">
          <div className="example-health player-health"></div>
        </div>
        <div className="example-timer">00:00</div>
        <div className="example-health-bar">
          <div className="example-health enemy-health"></div>
        </div>
      </div>

      {/* 캐릭터 영역 */}
      <div className="example-game-characters">
        <img src={characterImage} alt="Player" className={`example-player ${(defenseSuccess === "user-defense-fail" ? "user-hit" : "") || (userDead? "user-dead" : "")}`} />
        {attackSuccess === "user-attack-success" && <img src={man1_attack} alt="man1_attack" className="example-user-attack-img"/>}
        {defenseSuccess === "user-defense-fail" && <img src={easy1_attack} alt="easy1_attack" className="example-monster-attack-img"/>}
        {defenseSuccess === "user-defense-success" && <img src={shield} alt="easy1_attack" className="example-shield-img"/>}
        {/* {attackSuccess === "user-attack-success" && <img src={man1_attack} alt="man1_attack" className="example-attack-img"/>} */}
        <img src={monsterImage} alt="Enemy" className={`example-enemy ${(attackSuccess === "user-attack-success" ? "enemy-hit" : "") || (monsterDead? "monster-dead" : "")}`} />
        {attackSuccess !== null && (
          <span className={`damage-text ${attackSuccess === "user-attack-success" ? "damage-success" : "damage-fail"}`} 
              style={{ top: damagePosition.top, left: damagePosition.left }}>
            {damageText}
          </span>
        )}
        {defenseSuccess !== null && (
          <span className={`damage-text ${defenseSuccess === "user-defense-fail" ? "damage-success" : "damage-fail"}`} 
              style={{ top: damagePosition.top, left: damagePosition.left }}>
            {damageText}
          </span>
        )}
      </div>

      {/* 운동 정보 표시 */}
      <div className="example-exercise-info">
        <img src="../../../assets/exercise/pushup-example.jpg" alt="Push-up Example" className="example-exercise-example" />
        <div className="example-exercise-details">
          <p>제한시간 <span>01:00</span></p>
          <p>푸쉬업 <span>0/10회</span></p>
          <p>운동 정확도 <span>0%</span></p>
        </div>
      </div>

      {/* 예시 영상 버튼 */}
      <div className="example-button-container">
        <button className="example-attack-turn-button" onClick={handleAttackTurn}>공격 턴</button>
        <button className="example-defense-turn-button" onClick={handleDefenseTurn}>방어 턴</button>
        <button className="example-user-attack-button" onClick={handleAttack}>유저 공격</button>
        <button className="example-monster-attack-button" onClick={handleDefense}>몬스터 공격</button>
        <button className="example-user-dead-button" onClick={handleUserDead}>유저 사망</button>
        <button className="example-monster-dead-button" onClick={handleMonsterDead}>몬스터 사망</button>
      </div>
    </div>
  );
};

export default GameExample;
