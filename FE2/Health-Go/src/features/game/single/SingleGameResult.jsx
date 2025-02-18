import './SingleGameResult.css';
// import {isWin, accuracy, calories, time, onClose} from './SingleGamePlay.jsx';
import { useNavigate } from 'react-router-dom';
import PropTypes from 'prop-types';

const SingleGameResult = ({isWin, accuracy, calories}) => {

  const navigate = useNavigate();

  const handleToMain = () => {
    navigate("/main", { replace: true });
  }

  return (
    <div className="game-result-modal">
    <div className="result-modal-content">
    <h1 className="result-title">
      {isWin === "WIN" ? "🎉 WIN 🎉" : isWin === "LOSE" ? "💀 LOSE 💀" : "⚖️ DRAW ⚖️"}
    </h1>

      
      <div className="result-details">
        <div className="result-item">
          <p className="result-label">평균 정확도</p>
          <span>{accuracy.toFixed(0)}%</span>
        </div>
        <div className="result-item">
          <p className="result-label">소모 칼로리</p>
          <span>{calories}kcal</span>
        </div>
      </div>

      <button className="main-menu-btn" onClick={handleToMain}>메인으로</button>
    </div>
  </div>
  )
}

// ✅ prop-types 적용 (props 타입 검증)
SingleGameResult.propTypes = {
  isWin: PropTypes.string,
  accuracy: PropTypes.number,
  calories: PropTypes.number,
  timeSpent: PropTypes.number
};

export default SingleGameResult;