import './StageMode.css';
import BackButton from '../../../commons/button/BackButton';
import { useNavigate } from 'react-router-dom';
import { useState } from 'react';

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
      <div className="stage-selection">
        {/* Easy 모드 카드 */}
        <div className="stage-mode-card stage-mode description" onClick={() => {
          navigate("/stage-mode");
          handleEasyClear();  // Easy 모드를 클리어한 것으로 설정
        }}>
          <h2>Easy</h2>
          <br />
          <p>아래 목록 중 랜덤으로 운동을 수행하게 됩니다.</p>
          <br />
          <ul>
            <li>스쿼트 10회</li>
            <li>플랭크 30초</li>
            <li>푸쉬업 5회</li>
            <li>런지 15회</li>
            <li>버피 테스트 10회</li>
          </ul>
        </div>

        {/* Normal 모드 카드(Easy 모드 클리어 전까지 비활성화) */}
        <div
          className={`stage-mode-card challenge-mode description ${!isEasyCleared ? "disabled" : ""}`}
          onClick={() => {
            if (isEasyCleared) {
              navigate("/challenge-mode");
              handleNormalClear(); // Normal 클리어 처리
            }
          }}
        >
          <div className="stage-mode-card-header">
            <h2>Normal</h2>
          </div>
          <div className="stage-mode-card-body">
          <p>아래 목록 중 랜덤으로 운동을 수행하게 됩니다.</p>
          <ul>
            <li>스쿼트 10회</li>
            <li>플랭크 30초</li>
            <li>푸쉬업 5회</li>
            <li>런지 15회</li>
            <li>버피 테스트 10회</li>
          </ul>
          </div>
          <br />
          {!isEasyCleared && <span className="lock-icon">🔒</span>} {/* 자물쇠 표시 */}
        </div>

        {/* Hard 모드 카드(Normal 모드 클리어 전까지 비활성화) */}
        <div
          className={`stage-mode-card challenge-mode description ${!isNormalCleared ? "disabled" : ""}`}
          onClick={() => isNormalCleared && navigate("/challenge-mode")}
        >
          <h2>Hard</h2>
          <br />
          <p>아래 목록 중 랜덤으로 운동을 수행하게 됩니다.</p>
          <br />
          <ul>
            <li>스쿼트 10회</li>
            <li>플랭크 30초</li>
            <li>푸쉬업 5회</li>
            <li>런지 15회</li>
            <li>버피 테스트 10회</li>
          </ul>
          <br />
          {!isNormalCleared && <span className="lock-icon">🔒</span>} {/* 자물쇠 표시 */}
        </div>
      </div>
    </div>
  )
}

export default StageMode;