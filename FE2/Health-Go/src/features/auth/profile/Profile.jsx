import { useEffect, useState } from "react";
import "./Profile.css";
import dummyData from "../../../assets/data/dummy.json";
import { useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { deleteUserAccount } from "../../auth/authSlice";

const Profile = () => {
  const [user, setUser] = useState(null);
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { token } = useSelector((state) => state.auth);


  // 현재 로그인한 사용자 ID (임시로 첫 번째 유저 사용)
  const loggedInUserId = 1;

  useEffect(() => {
    // 더미 데이터에서 로그인된 유저 정보 가져오기
    const foundUser = dummyData.users.find((user) => user.id === loggedInUserId);
    setUser(foundUser);
  }, []);

  if (!user) return <p>로딩 중...</p>;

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

  return (
    <div className="profile-container">
      <button className="back-button" onClick={() => navigate(-1)}>⟲</button>

      <div className="profile-card">
        {/* 좌측: 캐릭터 이미지 */}
        <div className="character-section">
          <img src={user.character_img} alt="캐릭터" className="character-img" />
        </div>

        {/* 우측: 유저 정보 */}
        <div className="info-section">
          <h2 className="title">{user.name}</h2>

          <div className="stats">
            <div className="stat-row">
              <span>평균 운동 정확도</span>
              <span className="stat-value">{user.accuracy}%</span>
            </div>
            <div className="stat-row">
              <span>스테이지 모드 진행도</span>
              <span className="stat-value">{user.stage_progress}</span>
            </div>
            <div className="stat-row">
              <span>챌린지 모드</span>
              <span className="stat-value">{user.challenge_rank}</span>
            </div>
            <div className="stat-row">
              <span>멀티 모드</span>
              <span className="stat-value">{user.multi_rank}</span>
            </div>
            <div className="stat-row">
              <span>길드명</span>
              <span className="stat-value">{user.guild_name}</span>
            </div>
          </div>

          <div className="profile-button-container">
            <button className="edit-button">회원 정보 수정</button>
            <button className="delete-button" onClick={handleDeleteAccount}>회원 탈퇴</button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Profile;
