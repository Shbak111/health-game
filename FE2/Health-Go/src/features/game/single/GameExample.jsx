import './GameExample.css';
import WhiteBackButton from '../../../commons/button/WhiteBackButton';
import man1 from '../../../assets/images/character/man1.png';
import easy1 from '../../../assets/images/monster/easy1.png';
import { useState } from 'react';

const GameExample = () => {
  const [turn, setTurn] = useState("attack");
  const [attackSuccess, setAttackSuccess] = useState(null);
  const [defenseSuccess, setDefenseSuccess] = useState(null);
  const [damageText, setDamageText] = useState("");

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

  const handleAttack = () => {
    const isSuccess = Math.random() > 0.3; // 70% 확률로 성공
    setAttackSuccess(isSuccess ? "user-attack-success" : "user-attack-fail");
    setDamageText(isSuccess ? `-${Math.floor(Math.random() * 5000 + 5000)}` : "Miss");
  };

  const handleDefense = () => {
    const isSuccess = Math.random() > 0.5; // 50% 확률로 방어 성공
    setDefenseSuccess(isSuccess ? "user-defense-success" : "user-defense-fail");
    setDamageText(isSuccess ? "방어 성공" : `-${Math.floor(Math.random() * 3000 + 2000)}`);
  };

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
        <img src={man1} alt="Player" className={`example-player ${attackSuccess} ${defenseSuccess}`} />
        <img src={easy1} alt="Enemy" className={`example-enemy ${attackSuccess === "user-attack-success" ? "enemy-hit" : ""}`} />
        {damageText && <div className="damage-text">{damageText}</div>}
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
      </div>
    </div>
  );
};

export default GameExample;
