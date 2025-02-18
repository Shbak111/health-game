// import { Link } from "react-router-dom";
import { useNavigate } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux'; // Redux 사용
import { logoutUser } from '../auth/authSlice'; // 로그아웃 액션 가져오기
import { setVolume, playBGM, pauseBGM } from '../main/volumeSlice'; // ✅ 볼륨 설정 액션 가져오기
// import axios from "axios";
import './MainPage.css';
import cameraIcon from '../../assets/images/cameraicon.png';
import profileIcon from '../../assets/images/profileicon.png';
import volumeIcon from '../../assets/images/volumeicon.png';
import logoutIcon from '../../assets/images/logouticon.png';
import muteIcon from '../../assets/images/muteicon.png';
import loudIcon from '../../assets/images/loudicon.png';
import { getInfoUser } from '../auth/authSlice';
import buttonClickSound from '../../assets/audio/buttons/button-click.wav';
import battleBGM from '../../assets/audio/game/BattleBGM_InGame.mp3';
// .mp3를 .wav로 변경

// 더미 데이터 사용법
// import dummy from '../../assets/data/dummy.json';
// const users = dummy.users;

const MainPage = () => {
  const navigate = useNavigate();
  const dispatch = useDispatch(); // Redux 디스패치 선언
  const auth = useSelector((state) => state.auth); // ✅ 로그인 상태 확인
  const volume = useSelector((state) => state.volume.volume); // Redux에서 볼륨 가져오기
  const isPlaying = useSelector((state) => state.volume.isPlaying);

  const [isVolumeModalOpen, setIsVolumeModalOpen] = useState(false);

  // Audio 객체 생성 시 button-click.wav 사용
  const [hoverSound] = useState(new Audio(buttonClickSound));

  // BGM을 위한 Audio 객체 생성
  const [bgmSound] = useState(new Audio(battleBGM));

  // 호버 사운드 재생 함수
  const playHoverSound = () => {
    hoverSound.currentTime = 0;
    hoverSound.play();
  };

  // 컴포넌트가 마운트될 때 BGM 재생 시작
  useEffect(() => {
    const timer = setTimeout(() => {
      dispatch(playBGM());
    }, 3000);  // 1000ms = 1초

    // MainPage 언마운트 시, 다음 페이지가 SinglePlay나 MultiPlay가 아니면 BGM 정지
    return () => {
      clearTimeout(timer);  // 컴포넌트 언마운트 시 타이머 정리
      const currentPath = window.location.pathname;
      if (!currentPath.includes('/single') && !currentPath.includes('/multi')) {
        dispatch(pauseBGM());
      }
    };
  }, [dispatch]);

  useEffect(() => {
    if (!isPlaying) {  // 재생 중이 아닐 때만 재생
      dispatch(playBGM());
    }
  }, [dispatch, isPlaying]);

  // useEffect(() => {
  //   const loginId = localStorage.getItem("loginId");
  //   if (loginId) {
  //     console.log("🔥 Redux 상태 복원: 회원 정보 조회 실행");
  //     dispatch(getInfoUser(loginId)); // ✅ Redux 상태 복원
  //   }
  // }, [dispatch]);

  // 싱글 플레이 로비로 이동
  const handleSingle = () => {
    navigate('/single');
  };

  // 멀티 플레이 로비로 이동
  const handleMulti = () => {
    // navigate("/multi");
    navigate('/multi');
  };

  // 랭킹 페이지로 이동
  const handleRanking = () => {
    navigate('/ranking');
  };

  // 카메라 설정 페이지로 이동
  const handleCamera = () => {
    navigate('/camera');
  };

  // 내 정보 페이지로 이동
  const handleProfile = () => {
    navigate('/profile');
  };

  // 음량 설정 모달
  const handleVolume = () => {
    setIsVolumeModalOpen(!isVolumeModalOpen);
  };

  // 음량 조절
  const handleVolumeChange = (event) => {
    dispatch(setVolume(Number(event.target.value))); // Redux 상태 업데이트
  };

  // 로그아웃 후 시작 페이지로 이동
  const handleLogout = async () => {
    console.log('isAuthenticated : ', auth.isAuthenticated);
    if (!auth.isAuthenticated) {
      alert('로그인 후 이용해주세요!'); // ✅ 로그인 안 된 상태면 알림
      navigate('/login'); // ✅ 로그인 페이지로 이동
      return;
    }
    try {
      // await axios.post("http://localhost:8080/api/logout", {}, { withCredentials: true });
      dispatch(logoutUser()); // ✅ Redux에서 로그아웃 실행
      navigate('/login'); // ✅ 로그인 페이지로 이동
    } catch (error) {
      console.error('❌ 로그아웃 실패:', error);
      alert('로그아웃에 실패했습니다. 다시 시도해주세요.');
    }
  };

  return (
    <div className="mainpage">
      <img
        src="../../src/assets/images/logo.png"
        alt="logo"
        className="main-logo"
      />

      <div className="setting-button">
        <img
          src={cameraIcon}
          alt="카메라 설정"
          className="setting-icon"
          onClick={handleCamera}
          onMouseEnter={playHoverSound}
        />
        <img
          src={profileIcon}
          alt="내 정보"
          className="setting-icon"
          onClick={handleProfile}
          onMouseEnter={playHoverSound}
        />

        <div className="volume-container">
          <img
            src={volumeIcon}
            alt="음량 설정"
            className="setting-icon"
            onClick={handleVolume}
            onMouseEnter={playHoverSound}
          />

          {isVolumeModalOpen && (
            <div className="volume-modal">
              <div className="volume-modal-content">
                <h2>음량 설정</h2>
                <div className="volume-slider-container">
                  <img
                    src={muteIcon}
                    alt="음소거"
                    className="volume-icon"
                    onClick={() => {
                      setVolume(0);
                    }}
                  />
                  <input
                    type="range"
                    min="0"
                    max="100"
                    value={volume}
                    onChange={handleVolumeChange}
                    className="volume-slider"
                  />
                  <img
                    src={loudIcon}
                    alt="볼륨업"
                    className="volume-icon"
                    onClick={() => {
                      setVolume(100);
                    }}
                  />
                </div>
                <p>현재 음량: {volume}%</p>
                <button onClick={handleVolume}>닫기</button>
              </div>
            </div>
          )}
        </div>

        <img
          src={logoutIcon}
          alt="로그아웃"
          className="setting-icon"
          onClick={handleLogout}
          onMouseEnter={playHoverSound}
        />
      </div>

      <div className="button-container">
        <button
          className="single-button"
          onClick={handleSingle}
          onMouseEnter={playHoverSound}
        >
          싱글 플레이
        </button>
        <button
          className="multi-button"
          onClick={handleMulti}
          onMouseEnter={playHoverSound}
        >
          멀티 플레이
        </button>
        <button
          className="ranking-button"
          onClick={handleRanking}
          onMouseEnter={playHoverSound}
        >
          랭킹 보기
        </button>
      </div>
    </div>
  );
};

export default MainPage;
