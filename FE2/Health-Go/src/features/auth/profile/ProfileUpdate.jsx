import './ProfileUpdate.css';
import BackButton from '../../../commons/button/BackButton';
import { useState } from 'react';
import { useDispatch, useSelector } from "react-redux";
import { updateUserInfoSlice } from "../../auth/authSlice";
import { checkDuplicateNickname } from "../../../commons/api/api";
import { useNavigate } from 'react-router-dom';


const ProfileUpdate = () => {

  const navigate = useNavigate();

  const dispatch = useDispatch();
  
  const { loginId } = useSelector((state) => state.auth)

  const [nicknameChecked, setNicknameChecked] = useState(false); // ✅ 닉네임 중복 확인 여부

  const [nicknameSuccessMessage, setNicknameSuccessMessage] = useState("");
  const [nicknameErrorMessage, setNicknameErrorMessage] = useState("");

  const [formData, setFormData] = useState({
    // loginId: "",
    // password: "",
    // checkPassword: "",
    nickname: "",
  });

  // 입력 시 검사
  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData({ ...formData, [name]: value });

    // 닉네임
    if (name == "nickname") {
      setNicknameSuccessMessage("");
      setNicknameErrorMessage("");
    }

  }

  // 닉네임 중복 검사
  const handleNicknameCheckDuplicate = async () => {
    try {
      setNicknameSuccessMessage("");
      setNicknameErrorMessage("");  // 🔥 메시지 초기화 후 요청 시작
      console.log("닉네임 중복 확인 요청 ID:", formData.nickname);

      const response = await checkDuplicateNickname(formData.nickname);
      console.log("🔥 중복 확인 결과:", response);

      if (response.message === "사용 가능한 닉네임입니다.") {
        setNicknameSuccessMessage("✅ 사용 가능한 닉네임입니다.");
        setNicknameChecked(true); // ✅ 중복 확인 성공 시 true로 변경
      } else {
        setNicknameErrorMessage("❌ 이미 사용 중인 닉네임입니다.");
      }
    } catch (error) {
      console.error("🔥 닉네임 중복 확인 실패:", error);
      setNicknameErrorMessage("❌ 이미 사용 중인 닉네임입니다.");
    }
  }



  // 다음 페이지로 넘어가기 전 유효성 검사
  const handleNext = (e) => {
    e.preventDefault(); 

    // // ✅ 비밀번호 유효성 검사
    // if (!validatePassword(formData.password)) {
    //   alert("비밀번호를 올바르게 입력하세요!");
    //   return;
    // }

    // // ✅ 비밀번호 재확인 검사
    // if (formData.password !== formData.checkPassword) {
    //   alert("비밀번호가 일치하지 않습니다!");
    //   return;
    // }

    if (formData.nickname === "") {
      alert("닉네임을 입력하세요");
      return;
    }

    if (!nicknameChecked) {
      alert("닉네임 중복 확인을 해주세요!");
      return;
    }

    console.log("전송할 데이터:", loginId, formData);  // ✅ 디버깅용 콘솔 로그 추가
    dispatch(updateUserInfoSlice(loginId, formData)); 
    // const response = await updateUserInfo(loginId, formData);

    navigate('/characterselect'); 
  };
  

  return (
    <div className='profile-update-container'>
      <BackButton />
      <div className="profile-update-box">
        <div className="profile-update-header">
          <img
            src="../../src/assets/images/dumbell.png"
            alt="dumbell"
            className="dumbell-img"
          />
          <h1 className="profile-update-title">
            헬스장을 <br /> 빼앗겼어요 <br /> 갑니다 헬스장
          </h1>
        </div>
        <form className="profile-update-form" onSubmit={handleNext}>
        
        <div className="profile-update-id-container">
          <input
            type="text"
            name="nickname"  // ✅ nickname 추가
            placeholder="닉네임"
            onChange={handleChange}
            className="profile-update-input"
            value={formData.nickname}
            />
          <button type="button" className="profile-update-check-id-button" onClick={handleNicknameCheckDuplicate}>
              중복 확인
            </button>
          </div>

          {/* ✅ 메시지 표시 (에러가 있을 경우 에러 메시지 출력) */}
          {nicknameErrorMessage && <p className="profile-update-error-message">{nicknameErrorMessage}</p>}
          {nicknameSuccessMessage && <p className="profile-update-success-message">{nicknameSuccessMessage}</p>}
          
          {/* <input
            type="password"
            name="password"  // ✅ name 추가
            placeholder="비밀번호"
            onChange={handleChange}
            className="profile-update-input"
            value={formData.password}
          /> */}
          {/* {passwordError && <p className="profile-update-error-message">{passwordError}</p>} 🔥 비밀번호 오류 메시지 */}

          {/* <input
            type="password"
            name="checkPassword"  // ✅ name 추가
            placeholder="비밀번호 확인"
            onChange={handleChange}
            className="profile-update-input"
            value={formData.checkPassword}
          /> */}
          {/* {confirmError && <p className="profile-update-error-message">{confirmError}</p>} 🔥 비밀번호 재확인 오류 */}

          <button type="submit" className="profile-update-next-button">
            회원 정보 변경
          </button>
        </form>
      </div>
    </div>
  )
}

export default ProfileUpdate;