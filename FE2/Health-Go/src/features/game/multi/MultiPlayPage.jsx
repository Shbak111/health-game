import './MultiPlayPage.css';
import BackButton from '../../../commons/button/BackButton';
import { useState, useEffect } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { getInfoUser } from '../../auth/authSlice';
import { Client } from '@stomp/stompjs';
import axios from 'axios';

// Character imports
import man1 from '../../../assets/images/character/man1.png';
import man2 from '../../../assets/images/character/man2.png';
import man3 from '../../../assets/images/character/man3.png';
import woman1 from '../../../assets/images/character/woman1.png';
import woman2 from '../../../assets/images/character/woman2.png';
import woman3 from '../../../assets/images/character/woman3.png';

const MultiPlayPage = () => {
  const [rooms, setRooms] = useState([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [stompClient, setStompClient] = useState(null);
  const [selectedRoom, setSelectedRoom] = useState(null);
  const roomsPerPage = 5;
  
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { user, loginId, loading } = useSelector((state) => state.auth);

  const characterImages = {
    1: man1,
    2: man2,
    3: man3,
    4: woman1,
    5: woman2,
    6: woman3,
  };

  // WebSocket 연결 설정
  useEffect(() => {
    if (!user?.nickname) return;

    const socket = new WebSocket('ws://localhost:8080/ws');
    const client = new Client({
      webSocketFactory: () => socket,
      onConnect: () => {
        console.log('Connected to WebSocket');
        setStompClient(client);

        // 방 목록 구독
        client.subscribe('/topic/list', (message) => {
          const data = JSON.parse(message.body);
          console.log('Received room list:', data);
          if (data.list) {
            setRooms(data.list.filter(room => room.status === 'WAIT'));
          }
        });

        // 초기 방 목록 요청
        client.publish({
          destination: '/game/list',
          body: JSON.stringify({ type: 'MULTI' })
        });
      }
    });

    client.activate();
    return () => client.deactivate();
  }, [user?.nickname]);

  // 유저 정보 로딩
  useEffect(() => {
    if (!user && loginId) {
      dispatch(getInfoUser(loginId));
    }
  }, [dispatch, user, loginId]);

  // 방 생성
  const createRoom = async () => {
    try {
      const response = await axios.get('http://localhost:8080/room/generate');
      const roomId = response.data.roomId;
      
      stompClient.publish({
        destination: '/game/solo/generate',
        body: JSON.stringify({
          roomid: roomId,
          nickname: user.nickname,
          difficulty: 1,
          type: 'MULTI'
        })
      });

      stompClient.subscribe(`/topic/${roomId}/status`, (message) => {
        const data = JSON.parse(message.body);
        setSelectedRoom(data.status);
      });
    } catch (error) {
      console.error('Error creating room:', error);
    }
  };

  // 방 참가
  const joinRoom = (roomId) => {
    if (!stompClient) return;

    stompClient.publish({
      destination: '/game/join',
      body: JSON.stringify({
        roomid: roomId,
        nickname: user.nickname
      })
    });

    stompClient.subscribe(`/topic/${roomId}/status`, (message) => {
      const data = JSON.parse(message.body);
      setSelectedRoom(data.status);
    });
  };

  // 페이지 변경 처리
  const handlePageChange = (direction) => {
    if (direction === 'prev' && currentPage > 1) {
      setCurrentPage(prev => prev - 1);
    } else if (direction === 'next' && currentPage < Math.ceil(rooms.length / roomsPerPage)) {
      setCurrentPage(prev => prev + 1);
    }
  };

  // 현재 페이지의 방 목록
  const currentRooms = rooms.slice(
    (currentPage - 1) * roomsPerPage,
    currentPage * roomsPerPage
  );

  if (loading) {
    return <div className="multiplay-page">로딩 중...</div>;
  }

  return (
    <div className="multiplay-page">
      <BackButton onClick={() => navigate(-1)} />
      
      <div className="character-panel">
        <div className="character-image">
          <img 
            src={characterImages[user?.characterImg] || man1}
            alt="Character"
          />
        </div>
        <div className="character-info">
          <div className="grade-info">
            <span className="grade">G3</span>
            <span className="nickname">{user?.nickname}</span>
          </div>
          <div className="stats">
            <p>전적: {user?.multiWin}승 {user?.multiLose}패</p>
            <p>평균 정확도: {user?.avgAccuracy}%</p>
          </div>
        </div>
      </div>

      <button className="create-room-btn" onClick={createRoom}>
        방 만들기
      </button>

      <div className="room-list-container">
        <div className="room-list-header">
          <div>방 번호</div>
          <div>상태</div>
          <div>참가자</div>
          <div>참가</div>
        </div>

        {currentRooms.map((room) => (
          <div key={room.roomId} className="room-list-item">
            <div>{room.roomId.slice(0, 8)}...</div>
            <div>{room.status === 'WAIT' ? '대기중' : '게임중'}</div>
            <div className="room-players">
              {Object.keys(room.players || {}).map(nickname => (
                <span key={nickname} className="player-nickname">
                  {nickname}
                  {room.players[nickname].grant === 'MANAGER' && ' (방장)'}
                </span>
              ))}
              <span className="player-count">
                ({Object.keys(room.players || {}).length}/2)
              </span>
            </div>
            <div>
              <button
                className="join-button"
                onClick={() => joinRoom(room.roomId)}
                disabled={Object.keys(room.players || {}).length >= 2}
              >
                참가하기
              </button>
            </div>
          </div>
        ))}

        <div className="pagination">
          <button 
            className="page-button"
            onClick={() => handlePageChange('prev')}
            disabled={currentPage === 1}
          >
            이전
          </button>
          <span className="page-info">
            {currentPage} / {Math.ceil(rooms.length / roomsPerPage)}
          </span>
          <button 
            className="page-button"
            onClick={() => handlePageChange('next')}
            disabled={currentPage >= Math.ceil(rooms.length / roomsPerPage)}
          >
            다음
          </button>
        </div>
      </div>

      {selectedRoom && (
        <div className="selected-room-overlay">
          <div className="selected-room-content">
            <h2>Room {selectedRoom.roomId}</h2>
            <div className="players-list">
              {Object.entries(selectedRoom.players || {}).map(([nickname, player]) => (
                <div key={nickname} className="player-item">
                  <span>{nickname}</span>
                  <span>{player.grant === 'MANAGER' ? '(방장)' : '(참가자)'}</span>
                </div>
              ))}
            </div>
            <button onClick={() => setSelectedRoom(null)}>나가기</button>
          </div>
        </div>
      )}
    </div>
  );
};

export default MultiPlayPage;