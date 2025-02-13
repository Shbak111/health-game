import React, { useEffect, useState } from 'react';
import './WaitingRoom.css';
import { replace, useLocation, useNavigate } from 'react-router-dom';
import { getStompClient } from '../../../middleware/websocketMiddleware';
import { useSelector } from 'react-redux';

const WaitingRoom = () => {
  const stompClient = getStompClient();
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useSelector((state) => state.auth);

  // ✅ `roomInfo`를 useState로 관리
  const [roomInfo, setRoomInfo] = useState(null);
  const roomId = location.state?.roomId;
  const flag = location.state?.flag;

  useEffect(() => {
    if (!roomId || !stompClient) return;

    console.log("roomId: ", roomId);

    // ✅ 방 상태 구독
    stompClient.subscribe(`/topic/${roomId}/status`, (message) => {
      const data = JSON.parse(message.body);
      setRoomInfo(data.status); // ✅ WebSocket 데이터로 상태 업데이트
      console.log("방 상태 업데이트: ", data);
    });

    if(!flag) {
      // ✅ 방 참가 요청
      stompClient.publish({
        destination: '/game/join',
        body: JSON.stringify({
          roomid: roomId,
          nickname: user.nickname,
        }),
      });
    } else {
      // ✅ 방 참가 요청
      stompClient.publish({
        destination: '/game/status',
        body: JSON.stringify({
          roomid: roomId,
        }),
      });
    }  
  }, [roomId, stompClient]);

  // ✅ 로딩 처리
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

    navigate('/multi')
  }

  const onReadyOrStart = () => {

  }

  return (
    <div className="info-container">
      {/* 유저 정보 */}
      <div className="info-box user-info">
        <h3>👤 Players</h3>

        <button onClick={onExit}>방나가기</button>
        <button onClick={onReadyOrStart}>레디하기</button>
        {roomInfo?.players
          ? Object.values(roomInfo.players).map((player, index) => (
              <div key={index} className="player-card">
                <img
                  src={`http://localhost:8080${player.standingImg}`}
                  alt={`${player.nickname} Character`}
                />
                <p>닉네임: {player.nickname}</p>
                <p>유저 상태: {player.status}</p>
                <p>정확도: {player.accuracy}</p>
                <p>공격 횟수: {player.count}</p>
                <p>체력: {player.hp}</p>
                <p>타입: {player.type || "N/A"}</p>
                <p>권한: {player.grant}</p>
              </div>
            ))
          : <p>플레이어 정보 없음</p>}
      </div>
    </div>
  );
};

export default WaitingRoom;
