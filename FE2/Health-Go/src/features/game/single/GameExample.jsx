import './GameExample.css';
import WhiteBackButton from '../../../commons/button/WhiteBackButton';
import man1 from '../../../assets/images/character/man1.png';
import easy1 from '../../../assets/images/monster/easy1.png';


const GameExample = () => {
  return (
    <div className="example-game-container">
      <WhiteBackButton
        locate="stage-mode"
      />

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
        <img src={man1} alt="Player" className="example-player" />
        <img src={easy1} alt="Enemy" className="example-enemy" />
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
      {/* <button className="example-video-button">예시 영상</button> */}
    </div>
  );
}

export default GameExample;
