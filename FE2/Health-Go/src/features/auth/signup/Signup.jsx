import "./Signup.css";
import { useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { setSignupData } from "../../auth/authSlice";
import { useState } from "react";
import { checkDuplicateId } from "../../../commons/api/api";

const Signup = () => {
  const navigate = useNavigate(); 
  const dispatch = useDispatch();
  const { isUserIdAvailable } = useSelector((state) => state.auth);

  const [formData, setFormData] = useState({
    loginId: "",
    password: "",
    checkPassword: "",
    nickname: "",
    characterImg: 1, // ✅ 기본 캐릭터 값 추가
  });

  const [passwordError, setPasswordError] = useState(""); // 비밀번호 유효성 검사 오류
  const [confirmError, setConfirmError] = useState(""); // 비밀번호 재확인 오류
  const [nicknameError, setNicknameError] = useState(""); // 닉네임 유효성 검사 오류

  const [successMessage, setSuccessMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

  // 🔥 비밀번호 유효성 검사 함수
  const validatePassword = (password) => {
    const passwordRegex = /^(?=.*[A-Za-z])(?=.*\d)(?=.*[@$!%*#?&])[A-Za-z\d@$!%*#?&]{8,16}$/;
    return passwordRegex.test(password);
  };

  
  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData({ ...formData, [name]: value });

    // 입력이 변경될 때 메시지 초기화
    if (name === "loginId") {
      setSuccessMessage("");
      setErrorMessage("");
    }

    // ✅ 비밀번호 유효성 검사
    if (name === "password") {
      if (!validatePassword(value)) {
        setPasswordError("비밀번호는 8~16자로 영문, 숫자, 특수문자를 포함해야 합니다.");
      } else {
        setPasswordError(""); // ✅ 올바르면 에러 메시지 제거
      }
    }

    // ✅ 비밀번호 재확인 검사
    if (name === "checkPassword") {
      if (value !== formData.password) {
        setConfirmError("비밀번호가 일치하지 않습니다.");
      } else {
        setConfirmError(""); // ✅ 일치하면 에러 메시지 제거
      }
    }

  };

  const handleCheckDuplicate = async () => {
    try {
      setSuccessMessage("");
      setErrorMessage(""); // 🔥 메시지 초기화 후 요청 시작
      console.log("아이디 중복 확인 요청 ID:", formData.loginId);

      const response = await checkDuplicateId(formData.loginId);
      console.log("🔥 중복 확인 결과:", response);

      if (response.message === "사용 가능한 아이디입니다.") {
        setSuccessMessage("✅ 사용 가능한 아이디입니다.");
      } else {
        setErrorMessage("❌ 이미 사용 중인 아이디입니다.");
      }
    } catch (error) {
      console.error("🔥 아이디 중복 확인 실패:", error);
      setErrorMessage("❌ 이미 사용 중인 아이디입니다.");
    }
  };

  const handleNext = (e) => {
    e.preventDefault(); 

    // ✅ 비밀번호 유효성 검사
    if (!validatePassword(formData.password)) {
      alert("비밀번호를 올바르게 입력하세요!");
      return;
    }

    // ✅ 비밀번호 재확인 검사
    if (formData.password !== formData.checkPassword) {
      alert("비밀번호가 일치하지 않습니다!");
      return;
    }

    if (isUserIdAvailable === false) {
      alert("이미 사용 중인 아이디입니다.");
      return;
    }

    if (formData.nickname === "") {
      alert("닉네임을 입력하세요");
      return;
    }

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
        <div className="id-container">
          <input
            type="text"
            name="loginId"  // ✅ name 추가
            placeholder="아이디"
            onChange={handleChange}
            className="signup-input"
            value={formData.loginId}
          />
          <button type="button" className="check-id-button" onClick={handleCheckDuplicate}>
              중복 확인
            </button>
        </div>

        <div className="id-container">
          <input
            type="text"
            name="nickname"  // ✅ name 추가
            placeholder="닉네임"
            onChange={handleChange}
            className="signup-input"
            value={formData.nickname}
          />
          {nicknameError && <p className="error-message">{nicknameError}</p>} {/* 🔥 비밀번호 재확인 오류 */}

          <button type="button" className="check-id-button" onClick={handleCheckDuplicate}>
              중복 확인
            </button>
          </div>
          
          {/* ✅ 메시지 표시 (에러가 있을 경우 에러 메시지 출력) */}
          {errorMessage && <p className="error-message">{errorMessage}</p>}
          {successMessage && <p className="success-message">{successMessage}</p>}
          <input
            type="password"
            name="password"  // ✅ name 추가
            placeholder="비밀번호"
            onChange={handleChange}
            className="signup-input"
            value={formData.password}
          />
          {passwordError && <p className="error-message">{passwordError}</p>} {/* 🔥 비밀번호 오류 메시지 */}

          <input
            type="password"
            name="checkPassword"  // ✅ name 추가
            placeholder="비밀번호 확인"
            onChange={handleChange}
            className="signup-input"
            value={formData.checkPassword}
          />
          {confirmError && <p className="error-message">{confirmError}</p>} {/* 🔥 비밀번호 재확인 오류 */}

          <button type="submit" className="next-button">
            다음
          </button>
        </form>
      </div>
    </div>
  );
};

export default Signup;
