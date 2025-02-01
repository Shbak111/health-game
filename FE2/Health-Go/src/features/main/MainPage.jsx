// import { Link } from "react-router-dom";
import { useNavigate } from "react-router-dom";
import { useState } from "react";
import { useDispatch } from "react-redux"; // Redux 사용
import { logoutUser } from "../auth/authSlice"; // 로그아웃 액션 가져오기
import './MainPage.css';
import cameraIcon from '../../assets/images/cameraicon.png';
import profileIcon from '../../assets/images/profileicon.png';
import volumeIcon from '../../assets/images/volumeicon.png';
import logoutIcon from '../../assets/images/logouticon.png';
import muteIcon from '../../assets/images/muteicon.png';
import loudIcon from '../../assets/images/loudicon.png';


// 더미 데이터 사용법
// import dummy from '../../assets/data/dummy.json';
// const users = dummy.users;


const MainPage = () => {
  const navigate = useNavigate();
  const dispatch = useDispatch(); // Redux 디스패치 선언

  const [isVolumeModalOpen, setIsVolumeModalOpen] = useState(false);

  const [volume, setVolume] = useState(50);  // 기본 음량 50%


  // 싱글 플레이 로비로 이동
  const handleSingle = () => {
    navigate("/single"); 
  }

  // 멀티 플레이 로비로 이동
  const handleMulti = () => {
    navigate("/multi"); 
  }

  // 랭킹 페이지로 이동
  const handleRanking = () => {
    navigate("/ranking");
  }

  // 카메라 설정 페이지로 이동
  const handleCamera = () => {
    navigate("/camera");
  }

  // 내 정보 페이지로 이동
  const handleProfile = () => {
    navigate("/profile");
  }

  // 음량 설정 모달
  const handleVolume = () => {
    setIsVolumeModalOpen(!isVolumeModalOpen);
  }

  // 음량 조절
  const handleVolumeChange = (event) => {
    setVolume(event.target.value);
  };

  // 로그아웃 후 시작 페이지로 이동
  const handleLogout = () => {
    dispatch(logoutUser()); // Redux에서 로그아웃 실행
    localStorage.removeItem("token"); // 토큰 삭제
    localStorage.removeItem("refreshToken");
    console.log("🔥 로그아웃 완료");
    
    navigate("/"); // 시작 페이지로 이동
  }

  return (
    <div className="mainpage">
      <img
        src="../../src/assets/images/logo.png"
        alt="logo"
        className="main-logo"
      />

      <div className="setting-button">
        <img src={cameraIcon} alt="카메라 설정" className="setting-icon" onClick={handleCamera} />
        <img src={profileIcon} alt="내 정보" className="setting-icon" onClick={handleProfile} />
        
        {/* 음량 설정 버튼 아래에 모달을 위치하기 위해 div 태그로 감싸기 */}
        <div className="volume-container">
          <img src={volumeIcon} alt="음량 설정" className="setting-icon" onClick={handleVolume} />

          {/* 음량 설정 모달 (버튼 아래에 위치) */}
          {isVolumeModalOpen && (
            <div className="modal">
              <div className="modal-content">
                <h2>음량 설정</h2>
                <div className="volume-slider-container">
                  <img src={muteIcon} alt="음소거" className="volume-icon" onClick={() => {setVolume(0)}}/>
                  <input 
                    type="range" 
                    min="0" 
                    max="100" 
                    value={volume} 
                    onChange={handleVolumeChange} 
                    className="volume-slider"
                  />
                  <img src={loudIcon} alt="볼륨업" className="volume-icon" onClick={() => {setVolume(100)}}/>
                </div>
                <p>현재 음량: {volume}%</p>
                <button onClick={handleVolume}>닫기</button>
              </div>
            </div>
          )}
        </div>

        <img src={logoutIcon} alt="로그아웃" className="setting-icon" onClick={handleLogout} />
      </div>
      
      <div className="button-container">
        <button className="single-button" onClick={handleSingle}>싱글 플레이</button>
        <button className="multi-button" onClick={handleMulti}>멀티 플레이</button>
        <button className="ranking-button" onClick={handleRanking}>랭킹 보기</button>
      </div>  

    </div>
 )
}

export default MainPage;