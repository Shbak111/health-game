// import { Link } from "react-router-dom";
import { useNavigate } from "react-router-dom";
import './MainPage.css';
// import dummy from '../../assets/data/dummy.json';

// const users = dummy.users;


const MainPage = () => {
  const navigate = useNavigate();

  const handleSingle = () => {
    navigate("/single");  // 싱글 플레이 로비로 이동
  }

  const handleMulti = () => {
    navigate("/multi");  // 멀티 플레이 로비로 이동
  }

  const handleRanking = () => {
    navigate("/ranking");  // 랭킹 페이지로 이동
  }

  return (
    <div className="mainpage">
      <img
        src="../../src/assets/images/logo.png"
        alt="logo"
        className="logo-image"
      />
      
      {/* <h1>{users[0].name}</h1> */}
      <div className="button-container">
        <button className="single-button" onClick={handleSingle}>싱글 플레이</button>
        <button className="multi-button" onClick={handleMulti}>멀티 플레이</button>
        <button className="ranking-button" onClick={handleRanking}>랭킹 보기</button>
      </div>  
    </div>
 )
}

export default MainPage;