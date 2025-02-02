import './SingleGamePlay.css';
import WhiteBackButton from '../../../commons/button/WhiteBackButton';
import { useState, useEffect, useRef } from 'react';
import man1 from '../../../assets/images/character/man1.png';
import easy3 from '../../../assets/images/monster/easy3.png';

const SingleGamePlay = () => {

  const [playerHP, setPlayerHP] = useState(100); // 플레이어 체력
  const [enemyHP, setEnemyHP] = useState(100); // 몬스터 체력
  const [timeLeft, setTimeLeft] = useState(60); // 제한 시간 (초 단위)
  const [exerciseCount, setExerciseCount] = useState(0); // 수행한 운동 횟수
  const [accuracy, setAccuracy] = useState(0); // 운동 정확도 (예제값)
  const videoRef = useRef(null);

  useEffect(() => {
    // 타이머 작동 (1초마다 감소)
    const timer = setInterval(() => {
      setTimeLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const startCamera = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: true,
        });
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      } catch (error) {
        console.error("카메라 접근이 불가능합니다.", error);
      }
    };

    startCamera();
  }, []);

  // 공격 & 방어 로직 (예제)
  const attackEnemy = () => {
    if (enemyHP > 0) {
      setEnemyHP((prev) => Math.max(prev - 10, 0));
    }
  };

  const takeDamage = () => {
    if (playerHP > 0) {
      setPlayerHP((prev) => Math.max(prev - 10, 0));
    }
  };


  return (
    <div className="singlegameplay-container">
      <WhiteBackButton />
            {/* 체력 바 & 타이머 */}
      <div className="game-status">
        <div className="hp-bar-container">
          <div className="hp-bar player" style={{ width: `${playerHP}%` }}></div>
        </div>

        {/* 1분 타이머 */}
        <div className="timer">{String(Math.floor(timeLeft / 60)).padStart(2, '0')}:{String(timeLeft % 60).padStart(2, '0')}</div>
        <div className="hp-bar-container">
          <div className="hp-bar enemy" style={{ width: `${enemyHP}%` }}></div>
        </div>
      </div>

      {/* 캐릭터와 몬스터 */}
      <div className="battle-scene">
        <img src={man1} alt="Player" className="character" />
        <img src={easy3} alt="Enemy" className="character" />
      </div>

      {/* 웹캠 & 운동 상태 */}
      <div className="exercise-panel">
        <div className="webcam-container">
          <video ref={videoRef} autoPlay playsInline className="webcam-view"></video>
        </div>
        <div className="exercise-status">
          <p>제한시간 <span>{String(Math.floor(timeLeft / 60)).padStart(2, '0')}:{String(timeLeft % 60).padStart(2, '0')}</span></p>
          <p>푸쉬업 <span>{exerciseCount}/10회</span></p>
          <p>운동 정확도 <span>{accuracy}%</span></p>
          <p>❗정확도가 떨어지고 있습니다. 자세를 유지하세요!</p>
        </div>
      </div>
    </div>
  )
}

export default SingleGamePlay;