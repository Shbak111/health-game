import './ProfileUpdate.css';
import BackButton from '../../../commons/button/BackButton';
import { useEffect } from 'react';

const ProfileUpdate = () => {

  const [formData, setFormData] = useState({
    loginId: "",
    password: "",
    checkPassword: "",
    nickname: "",
  });

  return (
    <div className='profile-update-container'>
      <BackButton />
      <h1>ProfileUpdate</h1>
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
          
          <input
            type="password"
            name="password"  // ✅ name 추가
            placeholder="비밀번호"
            onChange={handleChange}
            className="profile-update-input"
            value={formData.password}
          />
          {passwordError && <p className="profile-update-error-message">{passwordError}</p>} {/* 🔥 비밀번호 오류 메시지 */}

          <input
            type="password"
            name="checkPassword"  // ✅ name 추가
            placeholder="비밀번호 확인"
            onChange={handleChange}
            className="profile-update-input"
            value={formData.checkPassword}
          />
          {confirmError && <p className="profile-update-error-message">{confirmError}</p>} {/* 🔥 비밀번호 재확인 오류 */}

          <button type="submit" className="profile-update-next-button">
            다음
          </button>
        </form>
      </div>
    </div>
  )
}

export default ProfileUpdate;