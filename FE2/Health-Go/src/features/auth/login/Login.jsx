import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { loginUser } from "../../auth/authSlice";
import "./Login.css";
import BackButton from "../../../commons/button/BackButton";
import successLoginSound from '../../../assets/audio/login/successLogin.mp3';
import buttonClickSound from '../../../assets/audio/buttons/button-click.wav';

// Login.jsx 파일 위치가 src/features/auth/login 폴더 내에 있다고 가정
import dumbellImg from "../../../assets/images/dumbell.png";

const Login = () => {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  
  // Redux 상태에서 로그인 로딩/에러 상태 가져오기
  const { loading, error } = useSelector((state) => state.auth);

  // 로그인 입력 데이터 상태
  const [formData, setFormData] = useState({ loginId: "", password: "" });

  // Audio 객체 생성 >> 로그인 성공 사운드 재생 추가 코드
  const [loginSound] = useState(new Audio(successLoginSound));

  // 호버 사운드를 위한 Audio 객체 생성
  const [hoverSound] = useState(new Audio(buttonClickSound));

  // 입력값 변경 핸들러
  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  // 로그인 버튼 클릭 시 처리
  const handleSubmit = async (e) => {
    e.preventDefault();

    console.log("🔥 로그인 버튼 클릭! 데이터 전송 중...");

    const response = await dispatch(loginUser(formData));

    console.log("🔥 로그인 응답:", response);
    console.log("🔥 로그인 응답 payload:", response.payload);

    if (response.meta.requestStatus === "fulfilled") {
      console.log("✅ 로그인 성공! 메인 페이지로 이동");
      loginSound.currentTime = 0;  // 사운드 위치 초기화 >> 사운드 재생 추가 코드드
      loginSound.play();  // 로그인 성공 사운드 재생 >> 사운드 재생 추가 코드드
      navigate("/main"); // 로그인 성공 시 메인 페이지로 이동
    }
    else {
      alert("로그인 실패: " + response.payload);
    }
  };

  // 회원가입 페이지 이동
  const handleSignup = () => {
    navigate("/signup");
  };

  // 호버 사운드 재생 함수
  const playHoverSound = () => {
    hoverSound.currentTime = 0;
    hoverSound.play();
  };

  return (
    <div className="login-container">
      <BackButton />
      <div className="login-box">
        <div className="login-header">
          <img
            src={dumbellImg}
            alt="dumbell"
            className="dumbell-img"
          />
          <h1 className="login-title">
            헬스장을 <br />
            빼앗겼어요 <br />
            갑니다 헬스장
          </h1>
        </div>
        
        <form className="login-form" onSubmit={handleSubmit}>
          <input
            type="text"
            name="loginId"
            placeholder="아이디"
            className="login-input"
            value={formData.loginId}
            onChange={handleChange}
          />
          <input
            type="password"
            name="password"
            placeholder="비밀번호"
            className="login-input"
            value={formData.password}
            onChange={handleChange}
          />
          <button
            type="submit"
            className="login-button"
            disabled={loading}
            onMouseEnter={playHoverSound}  // 호버 사운드 추가
          >
            {loading ? "로그인 중..." : "로그인"}
          </button>
          {error && <p className="error-message">{typeof error === 'string' ? error : error.message}</p>}
        </form>

        <div className="login-footer">
          <span>or</span>
          <button
            className="signup-button"
            onClick={handleSignup}
            onMouseEnter={playHoverSound}  // 호버 사운드 추가
          >
            회원 가입
          </button>
        </div>
      </div>
    </div>
  );
};

export default Login;
