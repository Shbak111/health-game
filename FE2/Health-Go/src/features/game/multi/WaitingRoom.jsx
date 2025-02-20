import React, { useEffect, useState, useCallback } from "react";
import "./WaitingRoom.css";
import { replace, useLocation, useNavigate } from "react-router-dom";
import { getStompClient } from "../../../middleware/websocketMiddleware";
import { useSelector, useDispatch } from "react-redux";
import vsImage from "../../../assets/images/multi-room/VS.png";
import readyImage from "../../../assets/images/multi-room/Ready.png";
import readySound from "../../../assets/audio/game/readySound.mp3";
import fightSound from "../../../assets/audio/game/fightSound.mp3";
import { pauseBGM } from "../../main/volumeSlice";
import ExerciseGuide from '../ExerciseGuide';

//배포 환경에서 이미지 출력을 위한 환경변수
const API_URL = import.meta.env.VITE_API_URL;

const WaitingRoom = () => {
  const stompClient = getStompClient();
  const isConnected = useSelector((state) => state.websocket.isConnected); // ✅ WebSocket 연결 상태 확인
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useSelector((state) => state.auth);
  const dispatch = useDispatch();

  const [roomInfo, setRoomInfo] = useState(null);
  const roomId = location.state?.roomId;
  const flag = location.state?.flag;

  // 시작 운동 종류 설정
  const [newExercise, setNewExercise] = useState(null);
  const [enemyExercise, setEnemyExercise] = useState(null);
  const [enemyNickname, setEnemyNickname] = useState(null);
  const [exerciseGuide, setExerciseGuide] = useState(ExerciseGuide[1]);

  const mynickname = useSelector((state) => state.auth.user?.nickname); // ✅ Redux에서 현재 로그인한 유저 닉네임 가져오기 // ✅ 현재 플레이어 닉네임 (임시 값)

  useEffect(() => {
    console.log("내 운동:", newExercise);
    console.log("룸 아이디: ", roomId);
    console.log("플래그: ", flag);
  }, []);

  useEffect(() => {
    if (!roomId || !stompClient || !isConnected) {
      navigate("/multi", {
        replace: true,
      });
      return;
    }

    console.log("roomId: ", roomId);

    const statusSubscribe = stompClient.subscribe(
      `/topic/${roomId}/status`,
      (message) => {
        const data = JSON.parse(message.body);
        const players = data.status.players;
        setRoomInfo(data.status);
        console.log("방 상태 업데이트: ", data);
        setEnemyNickname(
          Object.keys(players).find((nickname) => nickname !== mynickname)
        );
        setNewExercise(data?.status.players?.[mynickname]?.action?.actionId);
        setEnemyExercise(data?.status.players?.[enemyNickname]?.action?.actionId);
      }
    );

    const flagSubscribe = stompClient.subscribe(
      `/topic/${roomId}/flag`,
      (message) => {
        const flagData = JSON.parse(message.body);
        console.log("🚩 flag 상태 업데이트:", flagData);
        console.log("ddd", enemyExercise)

        if (flagData.flag === true) {
          const audio = new Audio(fightSound);
          audio.play();
          console.log("인게임 넘어가기 직전 newExercise: ", newExercise);
          navigate("/multi-ingame", {
            state: {
              roomId: roomId,
              firstExercise: newExercise,
              enemyExercise: enemyExercise,
            },
            replace: true,
          });
        }
      }
    );

    if (!flag) {
      stompClient.publish({
        destination: "/game/join",
        body: JSON.stringify({
          roomid: roomId,
          nickname: user.nickname,
        }),
      });
    } else {
      stompClient.publish({
        destination: "/game/status",
        body: JSON.stringify({
          roomid: roomId,
        }),
      });
    }

    return () => {
      flagSubscribe.unsubscribe();
      statusSubscribe.unsubscribe();
    };
  }, [roomId, stompClient, newExercise, isConnected, enemyExercise]);

  const onExit = () => {
    stompClient.publish({
      destination: `/game/exit`,
      body: JSON.stringify({
        roomid: roomId,
        nickname: user.nickname,
      }),
    });
    navigate("/multi", { replace: true });
  };

  const playReadySound = () => {
    const audio = new Audio(readySound);
    audio.play();
  };

  const onReadyOrStart = () => {
    if (isManager) {
      dispatch(pauseBGM());
      stompClient.publish({
        destination: "/game/solo/flag",
        body: JSON.stringify({
          roomid: roomId,
        }),
      });
    } else {
      // 현재 준비 상태가 아닐 때만 사운드 재생
      if (currentPlayer?.status !== "READY") {
        playReadySound();
      }

      stompClient.publish({
        destination: `/game/solo/ready`,
        body: JSON.stringify({
          roomid: roomId,
          nickname: user.nickname,
        }),
      });
    }

    // navigate('/multi-ingame2')
  };

  // 현재 플레이어의 정보 확인
  const currentPlayer = roomInfo?.players[user.nickname];
  const isManager = currentPlayer?.grant === "MANAGER";

  // 참가자의 준비 상태 확인
  const isParticipantReady = Object.values(roomInfo?.players || {}).some(
    (player) => player.grant === "PARTICIPANT" && player.status === "READY"
  );

  // 버튼 렌더링 함수
  const renderButton = () => {
    if (isManager) {
      return (
        <button
          onClick={onReadyOrStart}
          className={`multiplay-start-button ${
            isParticipantReady ? "active" : "disabled"
          }`}
          disabled={!isParticipantReady}
        >
          게임 시작
        </button>
      );
    } else {
      const isReady = currentPlayer?.status === "READY";
      return (
        <button
          onClick={onReadyOrStart}
          className={`multiplay-ready-button ${isReady ? "ready" : ""}`}
        >
          {isReady ? "준비 완료" : "게임 준비"}
        </button>
      );
    }
  };

  if (!roomInfo || !roomInfo.players) {
    return <div className="loading">Loading...</div>;
  }

  return (
    <div className="multiplay-waiting-room-container">
      <button className="game-exit-button" onClick={onExit}>
        게임 나가기
      </button>
      <div className="multiplay-vs-display">
        <div className="multiplay-player-section manager">
          {Object.values(roomInfo.players)
            .filter((player) => player.grant === "MANAGER")
            .map((player) => (
              <div key={player.nickname} className="multiplay-player-card">
                <img
                  src={`${API_URL}/images${player.standingImg}`}
                  alt={`${player.nickname} Character`}
                />
                <div className="multiplay-player-info">
                  <div className="nickname-tier">
                    <img src={`${API_URL}/images${player.tier}`} alt="tier" className="waiting-tier" />
                    <p className="multiplay-nickname">{player.nickname}</p>
                  </div>
                  <p className="multiplay-stats">전적: {user?.multiWin}승 {user?.multiLose}패</p>
                  <p className="multiplay-accuracy">
                    평균 정확도: {user?.avgAccuracy}%
                  </p>
                  <p className="multiplay-status">
                    {player.status === "READY" ? "준비 완료" : "대기 중"}
                  </p>
                </div>
              </div>
            ))}
        </div>

        <div className="multiplay-vs-image">
          <img src={vsImage} alt="VS" />
        </div>

        <div className="multiplay-player-section participant">
          {Object.values(roomInfo.players)
            .filter((player) => player.grant === "PARTICIPANT")
            .map((player) => (
              <div
                key={player.nickname}
                className="multiplay-player-card"
                data-status={player.status}
              >
                {player.status === "READY" && (
                  <img src={readyImage} alt="Ready" className="ready-overlay" />
                )}
                <img
                  src={`${API_URL}/images${player.standingImg}`}
                  alt={`${player.nickname} Character`}
                  className="waiting-enemy-img"
                />
                <div className="multiplay-player-info">
                  <div>
                    <img src={`${API_URL}/images${player.tier}`} alt="tier" className="waiting-tier" />
                    <p className="multiplay-nickname">{player.nickname}</p>
                  </div>
                  <p className="multiplay-stats">전적: {player.count}승</p>
                  <p className="multiplay-accuracy">
                    평균 정확도: {player.accuracy}%
                  </p>
                  <p className="multiplay-status">
                    {player.status === "READY" ? "준비 완료" : "대기 중"}
                  </p>
                </div>
              </div>
            ))}
        </div>
      </div>

      <div className="multiplay-button-container">{renderButton()}</div>
    </div>
  );
};

export default WaitingRoom;
