import './StartPage.css';
import { Link } from 'react-router-dom';

const StartPage = () => {
  return (
    <div className="startpage">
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
