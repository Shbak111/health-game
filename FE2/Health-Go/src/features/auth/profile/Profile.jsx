import { useEffect, useState } from "react";
import "./Profile.css";
import BackButton from "../../../commons/button/BackButton";
import { useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { deleteUserAccount, getInfoUser, updateUserInfoSlice } from "../../auth/authSlice";
import change from '../../../assets/images/change.png';
import man1 from '../../../assets/images/character/man1.png';
import man2 from '../../../assets/images/character/man2.png';
import man3 from '../../../assets/images/character/man3.png';
import woman1 from '../../../assets/images/character/woman1.png';
import woman2 from '../../../assets/images/character/woman2.png';
import woman3 from '../../../assets/images/character/woman3.png';
import { checkDuplicateNickname } from "../../../commons/api/api";

// 사진 import를 위해 환경변수를 이용한 경로 지정
const API_URL = import.meta.env.VITE_API_URL;

const Profile = () => {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { user, loginId, loading, error, token } = useSelector((state) => state.auth)

  // ✅ 닉네임 변경 모달 상태
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [newNickname, setNewNickname] = useState("");

  const [nicknameChecked, setNicknameChecked] = useState(false); // ✅ 닉네임 중복 확인 여부

  const [nicknameSuccessMessage, setNicknameSuccessMessage] = useState("");
  const [nicknameErrorMessage, setNicknameErrorMessage] = useState(""); // 닉네임 중복 메세지
  const [nicknameValidMessage, setNicknameValidMessage] = useState(""); // 닉네임 유효성 검사 메시지

  useEffect(() => {
    console.log("🔥 Profile 페이지 마운트됨");
    console.log("📌 현재 Redux user 상태:", user);

    if (!user && loginId) {
      console.log("🚀 회원 정보 요청 시작! loginId:", loginId);
      dispatch(getInfoUser(loginId)); // ✅ loginId를 사용하여 회원 정보 조회
    }
  }, [dispatch, user, loginId]);

  // 🔥 회원 탈퇴 처리
  const handleDeleteAccount = () => {
    if (!token) {
      alert("로그인이 필요합니다.");
      return;
    }

    const confirmDelete = window.confirm("정말 회원 탈퇴를 진행하시겠습니까?");
    if (confirmDelete) {
      dispatch(deleteUserAccount(user.loginId))
        .then((response) => {
          if (response.meta.requestStatus === "fulfilled") {
            alert("회원 탈퇴가 완료되었습니다.");
            navigate("/"); // ✅ 메인 페이지로 이동
          } else {
            alert(`회원 탈퇴 실패: ${response.payload}`);
          }
        })
        .catch((error) => {
          console.error("회원 탈퇴 중 오류 발생:", error);
        });
    }
  };

  if (loading) {
    return <p>⏳ 회원 정보를 불러오는 중...</p>;
  }
  if (error) {
    return <p style={{ color: "red" }}>❌ 회원 정보 조회 실패: {error}</p>;
  }
  if (!user) {
    return <p>⏳ 회원 정보 로딩 중...</p>;
  }

  // console.log("✅ 최종 렌더링되는 회원 정보:", user);


  const handleCharacterUpdate = () => {
    navigate("/characterupdate")
  }

  const handlePasswordUpdate = () => {
    navigate("/passwordupdate")
  }

  // ✅ 닉네임 변경 모달 열기
  const openModal = () => {
    setNewNickname(user.nickname); // 기존 닉네임을 입력 필드에 세팅
    setIsModalOpen(true);
  };

  // ✅ 닉네임 변경 모달 닫기
  const closeModal = () => {
    setIsModalOpen(false);
  };

  // ✅ 닉네임 유효성 검사 함수
  const validateNickname = (nickname) => {
    if (nickname.length < 2) {
      return "❌ 닉네임은 최소 2자 이상이어야 합니다.";
    }
    if (nickname.length > 10) {
      return "❌ 닉네임은 최대 10자까지만 가능합니다.";
    }
    return ""; // ✅ 유효성 검사 통과
  };

  // ✅ 닉네임 중복 검사 + 유효성 검사
  const handleNicknameCheckDuplicate = async () => {
    console.log("newnick", newNickname);

    // ✅ 유효성 검사 실행
    const validationMessage = validateNickname(newNickname);
    if (validationMessage) {
      setNicknameValidMessage(validationMessage);
      setNicknameErrorMessage(validationMessage);  // 🚨 에러 메시지로 설정
      setNicknameSuccessMessage("");  // ✅ 성공 메시지 초기화
      setNicknameChecked(false);
      return; // 🚨 유효하지 않으면 중복 확인 요청 보내지 않음
    }

    try {
      setNicknameSuccessMessage("");
      setNicknameErrorMessage("");  // 🔥 메시지 초기화 후 요청 시작
      console.log("닉네임 중복 확인 요청 ID:", newNickname);

      const response = await checkDuplicateNickname(newNickname);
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
  };

  // ✅ 닉네임 변경 요청
  const handleNicknameUpdate = () => {
    if (!nicknameChecked) {
      alert("닉네임 중복 확인을 해주세요!");
      return;
    }

    try {
      dispatch(updateUserInfoSlice({ loginId, userData: { nickname: newNickname } }));
      alert("닉네임이 변경되었습니다.");
      closeModal();
      navigate("/profile");
    } catch (error) {
      console.log("에러 :", error);
    }
  };

  // 🔥 캐릭터 이미지 매핑 (character_img 값에 따라 다른 이미지 선택)
  const characterImages = {
    1: man1,
    2: man2, 
    3: man3,
    4: woman1,
    5: woman2,
    6: woman3,
  };
  const characterImage = characterImages[user.characterImg] || man1; // 기본값 설정

  return (
    <div className="profile-container">
      <BackButton 
        locate="main"
      />

      <div className="profile-card">
        {/* 좌측: 캐릭터 이미지 */}
        <div className="character-section">
          <img src={characterImage} alt="캐릭터" className="character-img" />
          <button className="character-update-button" onClick={handleCharacterUpdate}>캐릭터 변경</button>
        </div>

        {/* 우측: 유저 정보 */}
        <div className="info-section">
          <div className="title">
            <h2>{user.nickname} 님</h2>
            <img src={change} alt="change_button" className="nickname-change-button" onClick={openModal}/>
          </div>

          <div className="stats">
            <div className="stat-row">
              <span>평균 운동 정확도</span>
              <span className="stat-value">{user.avgAccuracy}%</span>
            </div>
            <div className="stat-row">
              <span>스테이지 모드 진행도</span>
              <span className="stat-value">{user.maxDiff}</span>
            </div>
            <div className="stat-row">
              <span>챌린지 모드</span>
              <span className="stat-value">{user.damageSum} ({user.challengeRank}등)</span>
            </div>
            <div className="stat-row">
              <span>멀티 모드</span>
              <span className="stat-value">
                <img src={`${API_URL}/images${user.tier}`} alt="tier" className="tier-img"/>
                {user.multiPoint}
                </span>
            </div>
            {/* <div className="stat-row">
              <span>길드명</span>
              <span className="stat-value">{user.guildName || "없음"}</span>
            </div> */}
          </div>

          <div className="profile-button-container">
            <button className="password-update-button" onClick={handlePasswordUpdate}>비밀 번호 변경</button>
            <button className="delete-button" onClick={handleDeleteAccount}>회원 탈퇴</button>
          </div>
        </div>
      </div>

      {/* ✅ 닉네임 변경 모달 */}
      {isModalOpen && (
        <div className="nickname-modal-overlay">
          <div className="nickname-modal">
              <h2>닉네임 변경</h2>
            <div className="nickname-container">
              <input
                type="text"
                value={newNickname}
                onChange={(e) => setNewNickname(e.target.value)}
                className="nickname-input"
                placeholder="새 닉네임 입력"
              />
              <button className="check-id-button" onClick={handleNicknameCheckDuplicate}>중복 확인</button>
            </div>
          {nicknameErrorMessage && <p className="profile-update-error-message">{nicknameErrorMessage}</p>}
          {nicknameSuccessMessage && <p className="profile-update-success-message">{nicknameSuccessMessage}</p>}

            <div className="nickname-modal-buttons">
              <button className="nickname-modal-confirm" onClick={handleNicknameUpdate}>닉네임 변경</button>
              <button className="nickname-modal-cancel" onClick={closeModal}>취소</button>
            </div>
        </div>
      </div>
      )}
    </div>
  );
};

export default Profile;
