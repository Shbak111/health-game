import './StartPage.css';
import { Link } from 'react-router-dom';
import logo from '../../assets/images/logo.png'
import startImage from '../../assets/images/startimage.png'

const StartPage = () => {
  return (
    <div className="startpage">
      {/* 로고 이미지 */}
      <img
        src={logo}
        alt="logo"
        className="logo-image"
      />

      {/* 캐릭터 이미지 */}
      <img
        src={startImage}
        alt="strongman"
        className="start-image"
      />

      <Link to="/login">
        <button className="start-button">게임 시작</button>
      </Link>
    </div>
  )
}

export default StartPage
