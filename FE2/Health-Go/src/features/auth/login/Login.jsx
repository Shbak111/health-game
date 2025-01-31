import { useNavigate } from "react-router-dom";
import "./Login.css";

const Login = () => {
  const navigate = useNavigate(); // useNavigate 훅 사용

  const handleMain = (e) => {
    e.preventDefault();
    navigate("/main");
  }

  const handleSignup = () => {
    navigate("/signup"); // '/signup' 페이지로 이동
  };

  return (
    <div className="login-container">
      <div className="login-box">
        <div className="login-header">
          <img
            src="../../src/assets/images/dumbell.png"
            alt="dumbell"
            className="dumbell-img"
          />
          <h1 className="login-title">
            헬스장을 <br />
            빼앗겼어요 <br />
            갑니다 헬스장
          </h1>
        </div>
        <form className="login-form" onClick={handleMain}>
          <input type="text" placeholder="아이디" className="login-input" />
          <input
            type="password"
            placeholder="비밀번호"
            className="login-input"
          />
          <button type="submit" className="login-button">
            로그인
          </button>
        </form>
        <div className="login-footer">
          <span>or</span>
          <button className="signup-button" onClick={handleSignup}>
            회원 가입
          </button>
        </div>
      </div>
    </div>
  );
};

export default Login;
