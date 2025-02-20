import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { updateUserInfoSlice } from "../../auth/authSlice";
import "../signup/CharacterSelect.css";
import BackButton from "../../../commons/button/BackButton";
import { getStompClient } from "../../../middleware/websocketMiddleware";

const CharacterUpdate = () => {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const stompClient = getStompClient();
  
  const { loginId, user } = useSelector((state) => state.auth)


  // 선택 가능한 캐릭터 이미지 리스트
  const characters = [
    "/src/assets/images/character/man1.png",
    "/src/assets/images/character/man2.png",
    "/src/assets/images/character/man3.png",
    "/src/assets/images/character/woman1.png",
    "/src/assets/images/character/woman2.png",
    "/src/assets/images/character/woman3.png",
  ];

  const [selectedCharacter, setSelectedCharacter] = useState(user.characterImg - 1); 

  // 캐릭터 선택 (다음)
  const handleNext = () => {
    setSelectedCharacter((prev) => (prev + 1) % characters.length);
  };

  // 캐릭터 선택 (이전)
  const handlePrevious = () => {
    setSelectedCharacter((prev) => (prev - 1 + characters.length) % characters.length);
  };



  // 캐릭터 변경 요청
  const handleUpdate = async () => {
    const characterUpdateData = {
      characterImg: selectedCharacter + 1, 
    };
    console.log("전송할 데이터:", loginId, characterUpdateData);

    try {
      dispatch(updateUserInfoSlice({loginId, userData:characterUpdateData}))
      stompClient.publish({
        destination: "/game/solo/hello",
        body: JSON.stringify({
          nickname: user.nickname,
          userid: user.userId,
          character: characterUpdateData.characterImg,
        }),
      });
      
      navigate("/profile");
    } catch (error) {
      console.error(error)
    }
  };

  return (
    <div className="character-select-container">
      <BackButton 
        locate="profile"
      />
      <div className="character-card">
        <div className="character-header">
          <img src="/src/assets/images/dumbell.png" alt="Logo" className="character-logo" />
          <h1 className="character-title">헬스장을 <br /> 빼앗겼어요 <br /> 갑니다 헬스장</h1>
        </div>
        <div className="character-image-container">
          <button className="character-left-arrow" onClick={handlePrevious}>
            &lt;
          </button>
          <img src={characters[selectedCharacter]} alt="Character" className="character-image" />
          <button className="character-right-arrow" onClick={handleNext}>
            &gt;
          </button>
        </div>
        <button className="character-change-button" onClick={handleUpdate}>
          캐릭터 변경
        </button>
      </div>
    </div>
  );
};

export default CharacterUpdate;
