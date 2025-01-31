import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import './CharacterSelect.css';

const CharacterSelect = () => {
  const [selectedCharacter, setSelectedCharacter] = useState(0);
  const characters = [
    '/src/assets/images/character/man1.png',
    '/src/assets/images/character/man2.png',
    '/src/assets/images/character/man3.png',
    '/src/assets/images/character/woman1.png',
    '/src/assets/images/character/woman2.png',
    '/src/assets/images/character/woman3.png',
  ];

  const navigate = useNavigate(); // useNavigate 훅 사용

  const handleNext = () => {
    setSelectedCharacter((prev) => (prev + 1) % characters.length);
  };

  const handlePrevious = () => {
    setSelectedCharacter((prev) => (prev - 1 + characters.length) % characters.length);
  };

  const handleSignup = () => {
    navigate('/login'); // '/login' 페이지로 이동
  };

  return (
    <div className="character-select-container">
      <div className="character-card">
        <div className="character-header">
          <img src="/src/assets/images/dumbell.png" alt="Logo" className="character-logo" />
          <h1 className="character-title">헬스장을 <br /> 빼앗겼어요 <br /> 갑니다 헬스장</h1>
        </div>
        <div className="character-image-container">
          <button className="character-arrow" onClick={handlePrevious}>
            &lt;
          </button>
          <img src={characters[selectedCharacter]} alt="Character" className="character-image" />
          <button className="character-arrow" onClick={handleNext}>
            &gt;
          </button>
        </div>
        <button className="character-select-button" onClick={handleSignup}>
          회원가입
        </button>
      </div>
    </div>
  );
};

export default CharacterSelect;
