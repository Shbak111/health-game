import './PasswordUpdate.css';
import BackButton from '../../../commons/button/BackButton';
import { useState } from 'react';
import { useDispatch, useSelector } from "react-redux";
import { updateUserInfoSlice, logoutUser } from "../../auth/authSlice";
import { useNavigate } from 'react-router-dom';
import dumbell from '../../../assets/images/dumbell.png';

const ProfileUpdate = () => {

  const navigate = useNavigate();

  const dispatch = useDispatch();
  
  const { loginId } = useSelector((state) => state.auth)
  
  const [passwordError, setPasswordError] = useState(""); // 비밀번호 유효성 검사 오류
  const [confirmError, setConfirmError] = useState(""); // 비밀번호 재확인 오류

  const [formData, setFormData] = useState({
    password: "",
    checkPassword: "",
  });

  // 🔥 비밀번호 유효성 검사 함수
  const validatePassword = (password) => {
    const passwordRegex = /^(?=.*[A-Za-z])(?=.*\d)(?=.*[@$!%*#?&])[A-Za-z\d@$!%*#?&]{8,16}$/;
    return passwordRegex.test(password);
  };

  
  // 입력 시 검사
  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData({ ...formData, [name]: value });
    console.log(formData)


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
    
  }

  // 다음 페이지로 넘어가기 전 유효성 검사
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

    // console.log("전송할 데이터:", loginId, formData);  // ✅ 디버깅용 콘솔 로그 추가
    try {
      dispatch(updateUserInfoSlice({loginId, userData:formData})); 
      alert("비밀번호가 변경되었습니다!");
      alert("다시 로그인 해주세요.");
      navigate("/profile");
      dispatch(logoutUser()); // ✅ Redux에서 로그아웃 실행
      navigate("/login"); // ✅ 로그인 페이지로 이동
    } catch (error) {
      console.error(error)
    }

  };
  

  return (
    <div className='profile-update-container'>
      <BackButton 
        locate="profile"
      />
      <div className="profile-update-box">
        <div className="profile-update-header">
          <img
            src={dumbell}
            alt="dumbell"
            className="dumbell-img"
          />
          <h1 className="profile-update-title">
            헬스장을 <br /> 빼앗겼어요 <br /> 갑니다 헬스장
          </h1>
        </div>
        <form className="profile-update-form" onSubmit={handleNext}>
        

          <input
            type="password"
            name="password"  // ✅ name 추가
            placeholder="변경하고 싶은 비밀번호를 입력하세요"
            onChange={handleChange}
            className="profile-update-input"
            value={formData.password}
          />
          {passwordError && <p className="profile-update-error-message">{passwordError}</p>} {/* 🔥 비밀번호 오류 메시지 */}

          <input
            type="password"
            name="checkPassword"  // ✅ name 추가
            placeholder="비밀번호를 한 번 더 입력해주세요"
            onChange={handleChange}
            className="profile-update-input"
            value={formData.checkPassword}
          />
          {confirmError && <p className="profile-update-error-message">{confirmError}</p>} {/* 🔥 비밀번호 재확인 오류*/}

          <button type="submit" className="profile-update-next-button">
            비밀번호 변경
          </button>
        </form>
      </div>
    </div>
  )
}

export default ProfileUpdate;