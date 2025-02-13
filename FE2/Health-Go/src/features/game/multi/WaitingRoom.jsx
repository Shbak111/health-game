import React, { useEffect, useState } from 'react';
import './WaitingRoom.css';
import { useLocation, useNavigate } from 'react-router-dom';
import { getStompClient } from '../../../middleware/websocketMiddleware';
import { useSelector } from 'react-redux';
import vsImage from '../../../assets/images/multi-room/VS.png';

const WaitingRoom = () => {
  const stompClient = getStompClient();
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useSelector((state) => state.auth);

  const [roomInfo, setRoomInfo] = useState(null);
  const roomId = location.state?.roomId;
  const flag = location.state?.flag;

  useEffect(() => {
    if (!roomId || !stompClient) return;

    console.log("roomId: ", roomId);

    stompClient.subscribe(`/topic/${roomId}/status`, (message) => {
      const data = JSON.parse(message.body);
      setRoomInfo(data.status);
      console.log("방 상태 업데이트: ", data);
    });

    if(!flag) {
      stompClient.publish({
        destination: '/game/join',
        body: JSON.stringify({
          roomid: roomId,
          nickname: user.nickname,
        }),
      });
    } else {
      stompClient.publish({
        destination: '/game/status',
        body: JSON.stringify({
          roomid: roomId,
        }),
      });
    }  
  }, [roomId, stompClient]);

  if (!roomInfo || !roomInfo.players) {
    return <div className="loading">Loading...</div>;
  }

  const onExit = () => {
    stompClient.publish({
      destination: `/game/exit`,
      body: JSON.stringify({
        roomid: roomId,
        nickname: user.nickname,
      }),
    });

    navigate('/multi', {
      replace: true
    })
  }

  const onReadyOrStart = () => {
    // 기존 레디/시작 기능 유지
    stompClient.publish({
      destination: `/game/solo/ready`,
      body: JSON.stringify({
        roomid: roomId,
        nickname: user.nickname,
      }),
    });
  }

  // 플레이어들을 MANAGER와 PARTICIPANT로 분류
  const managerPlayers = Object.values(roomInfo.players).filter(player => player.grant === "MANAGER");
  const participantPlayers = Object.values(roomInfo.players).filter(player => player.grant === "PARTICIPANT");

  return (
    <div className="multiplay-waiting-room-container">
      <div 
        className="close-button" 
        onClick={onExit}
      />
      <div className="multiplay-vs-display">
        <div className="multiplay-player-section manager">
          {managerPlayers.map((player, index) => (
            <div key={index} className="multiplay-player-card">
              <img
                src={`http://localhost:8080${player.standingImg}`}
                alt={`${player.nickname} Character`}
              />
              <div className="multiplay-player-info">
                <p className="multiplay-nickname">D{index + 1} {player.nickname}</p>
                <p className="multiplay-stats">전적: {player.count}승</p>
                <p className="multiplay-accuracy">평균 정확도: {player.accuracy}%</p>
              </div>
            </div>
          ))}
        </div>

        <div className="multiplay-vs-image">
          <img src={vsImage} alt="VS" />
        </div>

        <div className="multiplay-player-section participant">
          {participantPlayers.map((player, index) => (
            <div key={index} className="multiplay-player-card">
              <img
                src={`http://localhost:8080${player.standingImg}`}
                alt={`${player.nickname} Character`}
              />
              <div className="multiplay-player-info">
                <p className="multiplay-nickname">D{index + 1} {player.nickname}</p>
                <p className="multiplay-stats">전적: {player.count}승</p>
                <p className="multiplay-accuracy">평균 정확도: {player.accuracy}%</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="multiplay-button-container">
        <button onClick={onExit} className="multiplay-exit-button">방나가기</button>
        <button onClick={onReadyOrStart} className="multiplay-ready-button">게임준비</button>
      </div>
    </div>
  );
};

export default WaitingRoom;
