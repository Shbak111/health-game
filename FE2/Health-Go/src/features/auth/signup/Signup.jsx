import "./Signup.css";
import { useNavigate } from "react-router-dom";
import { useDispatch } from "react-redux";
import { setSignupData } from "../../auth/authSlice";
import { useState } from "react";

const Signup = () => {
  const navigate = useNavigate(); 
  const dispatch = useDispatch();

  const [formData, setFormData] = useState({
    loginId: "",
    password: "",
    checkPassword: "",
    nickname: "",
    characterImg: 1, // ✅ 기본 캐릭터 값 추가
  });
  
  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleNext = (e) => {
    e.preventDefault(); 
    console.log("전송할 데이터:", formData);  // ✅ 디버깅용 콘솔 로그 추가
    dispatch(setSignupData(formData)); 
    navigate('/characterselect'); 
  };

  return (
    <div className="signup-container">
      <div className="signup-box">
        <div className="signup-header">
          <img
            src="../../src/assets/images/dumbell.png"
            alt="dumbell"
            className="dumbell-img"
          />
          <h1 className="signup-title">
            헬스장을 <br /> 빼앗겼어요 <br /> 갑니다 헬스장
          </h1>
        </div>
        <form className="signup-form" onSubmit={handleNext}>
          <input
            type="text"
            name="loginId"  // ✅ name 추가
            placeholder="아이디"
            onChange={handleChange}
            className="signup-input"
            value={formData.loginId}
          />
          <input
            type="password"
            name="password"  // ✅ name 추가
            placeholder="비밀번호"
            onChange={handleChange}
            className="signup-input"
            value={formData.password}
          />
          <input
            type="password"
            name="checkPassword"  // ✅ name 추가
            placeholder="비밀번호 확인"
            onChange={handleChange}
            className="signup-input"
            value={formData.checkPassword}
          />
          <input
            type="text"
            name="nickname"  // ✅ name 추가
            placeholder="닉네임"
            onChange={handleChange}
            className="signup-input"
            value={formData.nickname}
          />
          <button type="submit" className="next-button">
            다음
          </button>
        </form>
      </div>
    </div>
  );
};

export default Signup;
