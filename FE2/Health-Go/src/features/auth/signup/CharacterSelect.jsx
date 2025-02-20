import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { signUpUser, setSignupData } from "../../auth/authSlice";
import "./CharacterSelect.css";
import BackButton from "../../../commons/button/BackButton";
import man1 from "../../../assets/images/character/man1.png";
import man2 from "../../../assets/images/character/man2.png";
import man3 from "../../../assets/images/character/man3.png";
import woman1 from "../../../assets/images/character/woman1.png";
import woman2 from "../../../assets/images/character/woman2.png";
import woman3 from "../../../assets/images/character/woman3.png";
import dumbellImg from "../../../assets/images/dumbell.png";
import logo from "../../../assets/images/logo.png";
const CharacterSelect = () => {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  
  // Redux 스토어에서 회원가입 데이터 가져오기
  const signupData = useSelector((state) => state.auth.signupData);

  // 선택 가능한 캐릭터 이미지 리스트
  const characters = [man1, man2, man3, woman1, woman2, woman3];

  const [selectedCharacter, setSelectedCharacter] = useState(0); 

  // 캐릭터 선택 (다음)
  const handleNext = () => {
    setSelectedCharacter((prev) => (prev + 1) % characters.length);
  };

  // 캐릭터 선택 (이전)
  const handlePrevious = () => {
    setSelectedCharacter((prev) => (prev - 1 + characters.length) % characters.length);
  };

  // 회원가입 최종 완료 요청
  const handleSignup = async () => {
    const finalSignupData = {
      ...signupData, 
      characterImg: selectedCharacter + 1, 
    };
    console.log("회원가입 최종 데이터:", finalSignupData);

    // Redux 상태 업데이트
    dispatch(setSignupData({ characterImg: selectedCharacter }));

    try {
      // 회원가입 API 요청
      const response = await dispatch(signUpUser(finalSignupData));

      if (response.meta.requestStatus === "fulfilled") {
        alert("회원가입이 완료되었습니다!");
        navigate("/login"); // 로그인 페이지로 이동
      } else {
        alert("회원가입 실패: " + response.payload);
      }
    } catch (error) {
      console.error("회원가입 오류:", error);
    }
  };

  return (
    <div className="character-select-container">
      <BackButton
        locate="signup"
      />
      <div className="character-card">
        <div className="character-header">
          <img src={dumbellImg} alt="dumbellImg" className="character-logo" />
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
        <button className="character-select-button" onClick={handleSignup}>
          회원가입
        </button>
      </div>
    </div>
  );
};

export default CharacterSelect;
