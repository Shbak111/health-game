import { useEffect } from "react";
import "./Profile.css";
import { useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { deleteUserAccount, getInfoUser } from "../../auth/authSlice";
import man1 from '../../../assets/images/character/man1.png';
import man2 from '../../../assets/images/character/man2.png';
import man3 from '../../../assets/images/character/man3.png';
import woman1 from '../../../assets/images/character/woman1.png';
import woman2 from '../../../assets/images/character/woman2.png';
import woman3 from '../../../assets/images/character/woman3.png';


const Profile = () => {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { user, loginId, loading, error, token } = useSelector((state) => state.auth)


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

  console.log("✅ 최종 렌더링되는 회원 정보:", user);

  const handleUpdate = () => {
    navigate("/profile/update")
  }

  // 🔥 캐릭터 이미지 매핑 (character_img 값에 따라 다른 이미지 선택)
  const characterImages = {
    1: man2, 
    2: man3,
    3: woman1,
    4: woman2,
    5: woman3,
    6: man1,
  };
  const characterImage = characterImages[user.characterImg] || man1; // 기본값 설정

  return (
    <div className="profile-container">
      <button className="back-button" onClick={() => navigate(-1)}>⟲</button>

      <div className="profile-card">
        {/* 좌측: 캐릭터 이미지 */}
        <div className="character-section">
        <img src={characterImage} alt="캐릭터" className="character-img" />
        <button>캐릭터 변경</button>
        </div>

        {/* 우측: 유저 정보 */}
        <div className="info-section">
          <div className="title">
          <button className="nickname-update-button">닉네임 변경</button>
          <h2>{user.nickname}</h2>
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
              <span className="stat-value">{user.multiPoint}</span>
            </div>
            <div className="stat-row">
              <span>멀티 모드</span>
              <span className="stat-value">{user.multiWin}</span>
            </div>
            <div className="stat-row">
              <span>길드명</span>
              <span className="stat-value">{user.guildName || "없음"}</span>
            </div>
          </div>

          <div className="profile-button-container">
            <button className="edit-button" onClick={handleUpdate}>비밀 번호 변경</button>
            <button className="delete-button" onClick={handleDeleteAccount}>회원 탈퇴</button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Profile;
