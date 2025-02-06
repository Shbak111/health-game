import './SingleGameResult.css';
// import {isWin, accuracy, calories, time, onClose} from './SingleGamePlay.jsx';
import { useNavigate } from 'react-router-dom';
import PropTypes from 'prop-types';

const SingleGameResult = ({isWin, accuracy, calories, timeSpent}) => {

  const navigate = useNavigate();

  const handleToMain = () => {
    navigate("/main")
  }

  return (
    <div className="game-result-modal">
    <div className="modal-content">
      <h1 className="result-title">{isWin ? "🎉 WIN 🎉" : "💀 LOSE 💀"}</h1>
      
      <div className="result-details">
        <div className="result-item">
          <p className="result-label">평균 정확도</p>
          <span>{accuracy}%</span>
        </div>
        <div className="result-item">
          <p className="result-label">소모 칼로리</p>
          <span>{calories}kcal</span>
        </div>
        <div className="result-item">
          <p className="result-label">소요 시간</p>
          <span>{timeSpent}min</span>
        </div>
      </div>

      <button className="main-menu-btn" onClick={handleToMain}>메인메뉴</button>
    </div>
  </div>
  )
}

// ✅ prop-types 적용 (props 타입 검증)
SingleGameResult.propTypes = {
  isWin: PropTypes.bool,
  accuracy: PropTypes.number,
  calories: PropTypes.number,
  timeSpent: PropTypes.number
};

// ✅ 기본값 설정
SingleGameResult.defaultProps = {
  isWin: false,
  accuracy: 0,
  calories: 0,
  timeSpent: 0
};

export default SingleGameResult;