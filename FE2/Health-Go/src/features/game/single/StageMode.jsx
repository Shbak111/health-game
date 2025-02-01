import './StageMode.css';
import BackButton from '../../../commons/button/BackButton';
import { useNavigate } from 'react-router-dom';
import { useState } from 'react';
import lockicon from '../../../assets/images/lockicon.png';

const StageMode = () => {
  const navigate = useNavigate();

  // Easy 모드 클리어 여부 상태값
  const [isEasyCleared, setIsEasyCleared] = useState(false);

  // Normal 모드 클리어 여부 상태값
  const [isNormalCleared, setIsNormalCleared] = useState(false);

  // Easy 모드 완료 시 호출될 함수
  const handleEasyClear = () => {
    setIsEasyCleared(true); // Easy 모드 클리어하면 상태 업데이트
  }

  // Normal 모드 완료 시 호출될 함수
  const handleNormalClear = () => {
    setIsNormalCleared(true); // Normal 모드 클리어하면 상태 업데이트
  }

  return (
    <div className="stagemode-container">
      <BackButton />
      <div className="stage-mode-title">
        <h2>스테이지 모드</h2>
      </div>
      <div className="stage-selection">
        {/* Easy 모드 카드 */}
        <div className="stage-mode-card stage-mode description" onClick={() => {
          navigate("/stage-mode");
          handleEasyClear();  // Easy 모드를 클리어한 것으로 설정
        }}>
          <h2>Easy</h2>
          <p>아래 목록 중 랜덤으로 운동을 수행하게 됩니다.</p>
          <ul>
            <li>스쿼트 10회</li>
            <li>플랭크 30초</li>
            <li>푸쉬업 5회</li>
            <li>런지 15회</li>
            <li>버피 테스트 10회</li>
          </ul>
          <span className="stage-play-button">Play!</span>
        </div>

        {/* Normal 모드 카드(Easy 모드 클리어 전까지 비활성화) */}
        <div
          className={`stage-mode-card challenge-mode description ${!isEasyCleared ? "disabled" : ""}`}
          onClick={() => {
            if (isEasyCleared) {
              navigate("/singlegameplay");
              handleNormalClear(); // Normal 클리어 처리
            }
          }}
        >
          <h2>Normal</h2>
          <p>아래 목록 중 랜덤으로 운동을 수행하게 됩니다.</p>
          <ul>
            <li>스쿼트 20회</li>
            <li>플랭크 1분</li>
            <li>푸쉬업 10회</li>
            <li>런지 20회</li>
            <li>버피 테스트 15회</li>
          </ul>
          <span className="stage-play-button">Play!</span>
          {!isEasyCleared && <span className="stage-lock">
            <img src={lockicon} alt="lock" className="stage-lock-icon"/>
            </span>} {/* 자물쇠 표시 */}
        </div>

        {/* Hard 모드 카드(Normal 모드 클리어 전까지 비활성화) */}
        <div
          className={`stage-mode-card challenge-mode description ${!isNormalCleared ? "disabled" : ""}`}
          onClick={() => isNormalCleared && navigate("/stage-mode")}
        >
          <h2>Hard</h2>
          <p>아래 목록 중 랜덤으로 운동을 수행하게 됩니다.</p>
          <ul>
            <li>스쿼트 30회</li>
            <li>플랭크 1분 20초</li>
            <li>푸쉬업 20회</li>
            <li>런지 30회</li>
            <li>버피 테스트 20회</li>
          </ul>
          <span className="stage-play-button">Play!</span>
          {!isNormalCleared && <span className="stage-lock">
            <img src={lockicon} alt="lock" className="stage-lock-icon"/>
            </span>} {/* 자물쇠 표시 */}
        </div>
      </div>
    </div>
  )
}

export default StageMode;