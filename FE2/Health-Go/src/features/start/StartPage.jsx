import './StartPage.css';
import { Link } from 'react-router-dom';
import { useState, useEffect } from 'react';
import bgMusic from "../../assets/audio/프로틴 레지스탕스_최종.mp3";
import musicPlay from '../../assets/audio/images/musicPlay.png';

const StartPage = () => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [audio] = useState(new Audio(bgMusic));
  const [volume, setVolume] = useState(50);  // 기본 음량 50%

  // 배경음악 초기 설정 및 자동재생
  useEffect(() => {
    audio.loop = true;
    audio.volume = volume / 100;

    return () => {
      audio.pause();
      audio.currentTime = 0;
    };
  }, [audio, volume]);

  // 볼륨 조절 시 오디오 볼륨 업데이트
  useEffect(() => {
    audio.volume = volume / 100;
  }, [volume, audio]);

  // 재생/정지 토글 함수 수정
  const togglePlay = async () => {
    try {
      if (isPlaying) {
        await audio.pause();
      } else {
        await audio.play();
      }
      setIsPlaying(!isPlaying);
    } catch (error) {
      console.log("Audio toggle failed:", error);
    }
  };

  return (
    <div className="startpage">
      {/* 음악 재생/정지 버튼 */}
      <div className="music-control">
        <img 
          src={musicPlay} 
          alt={isPlaying ? "음악 정지" : "음악 재생"} 
          className="music-icon" 
          onClick={togglePlay} 
          style={{ opacity: isPlaying ? 1 : 0.5 }} 
        />
      </div>

      {/* 로고 이미지 */}
      <img
        src="../../src/assets/images/logo.png"
        alt="logo"
        className="logo-image"
      />

      {/* 캐릭터 이미지 */}
      <img
        src="../../src/assets/images/startimage.png"
        alt="strongman"
        className="start-image"
      />

      {/* 시작 버튼 */}
      <Link to="/login">
        <button className="start-button">게임 시작</button>
      </Link>
    </div>
  );
};

export default StartPage;
