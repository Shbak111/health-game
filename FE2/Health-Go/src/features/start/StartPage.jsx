import './StartPage.css';
import { Link } from 'react-router-dom';
import { useState, useEffect } from 'react';
import bgMusic from "../../assets/audio/프로틴 레지스탕스_최종.mp3";
import musicPlay from '../../assets/audio/images/musicPlay.png';
import buttonHoverSound from '../../assets/audio/buttons/button-click.wav';
import logo from '../../assets/images/logo.png'
import startImage from '../../assets/images/startimage.png'

const StartPage = () => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [audio] = useState(new Audio(bgMusic));
  const [volume, setVolume] = useState(50);
  const [hoverSound] = useState(new Audio(buttonHoverSound));

  useEffect(() => {
    audio.loop = true;
    audio.volume = volume / 100;

    return () => {
      audio.pause();
      audio.currentTime = 0;
    };
  }, [audio, volume]);

  useEffect(() => {
    audio.volume = volume / 100;
  }, [volume, audio]);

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

  const playHoverSound = () => {
    hoverSound.currentTime = 0;
    hoverSound.play();
  };

  return (
    <div className="startpage">
      <div className="music-control">
        <img
          src={musicPlay}
          alt={isPlaying ? "음악 정지" : "음악 재생"}
          className="music-icon"
          onClick={togglePlay}
          style={{ opacity: isPlaying ? 1 : 0.5 }}
        />
      </div>

      <img
        src={logo}
        alt="logo"
        className="logo-image"
      />

      <img
        src={startImage}
        alt="strongman"
        className="start-image"
      />

      <Link to="/login">
        <button
          className="start-button"
          onMouseEnter={playHoverSound}
        >
          게임 시작
        </button>
      </Link>
    </div>
  )
}

export default StartPage
