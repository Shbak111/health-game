import React, { useState, useEffect } from "react";
import { useSelector, useDispatch } from "react-redux";
import { useNavigate } from "react-router-dom";
import { getInfoUser } from "../../auth/authSlice";
import BackButton from "../../../commons/button/BackButton";
import axios from "axios";
import { getStompClient } from "../../../middleware/websocketMiddleware";
import WaitingRoom from "./WaitingRoom";
import "./MultiPlayPage.css";

// 캐릭터 이미지 가져오기
import man1 from "../../../assets/images/character/man1.png";
import man2 from "../../../assets/images/character/man2.png";
import man3 from "../../../assets/images/character/man3.png";
import woman1 from "../../../assets/images/character/woman1.png";
import woman2 from "../../../assets/images/character/woman2.png";
import woman3 from "../../../assets/images/character/woman3.png";

const MultiPlayPage = () => {
  const [rooms, setRooms] = useState([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [stompClient, setStompClient] = useState(null);
  const [selectedRoom, setSelectedRoom] = useState(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [roomTitle, setRoomTitle] = useState("");
  const [isConnected, setIsConnected] = useState(false);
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

    const client = getStompClient();
    if (!client) return;

    setStompClient(client);
    setIsConnected(true);

    const listSubscription = client.subscribe('/topic/list', (message) => {
      const data = JSON.parse(message.body);
      if (data.list) {
        setRooms(data.list.filter((room) => room.status === 'WAIT'));
      }
    });

    client.publish({
      destination: '/game/list',
      body: JSON.stringify({ type: 'MULTI' }),
    });

    return () => {
      if (listSubscription) {
        listSubscription.unsubscribe();
      }
    };
  }, [user?.nickname]);

  // 방 생성
  const createRoom = async () => {
    try {
      const response = await axios.get('http://localhost:8080/room/generate');
      const roomId = response.data.roomId;

      if (!stompClient || !isConnected) {
        console.log('WebSocket not connected');
        return;
      }

      stompClient.publish({
        destination: '/game/solo/generate',
        body: JSON.stringify({
          roomid: roomId,
          nickname: user.nickname,
          userid: user.id,
          difficulty: 1,
          type: 'MULTI',
          title: roomTitle || '제목 없음',
          character: user.characterImg,
        }),
      });

      setSelectedRoom({
        roomId: roomId,
        title: roomTitle || '제목 없음',
        status: 'WAIT',
        type: 'MULTI',
        players: {
          [user.nickname]: {
            nickname: user.nickname,
            character: user.characterImg,
            grant: 'MANAGER',
            multi_win: user.multiWin,
            multi_lose: user.multiLose,
            avg_accuracy: user.avgAccuracy,
            userid: user.id,
          },
        },
      });

      setShowCreateModal(false);
      setRoomTitle('');
    } catch (error) {
      console.error('Error creating room:', error);
    }
  };

  // 방 참가
  const handleJoinRoom = async (room) => {
    if (!stompClient) {
      console.error('WebSocket client not found');
      return;
    }

    try {
      await new Promise((resolve) => {
        stompClient.publish({
          destination: '/game/join',
          body: JSON.stringify({
            roomid: room.roomId,
            nickname: user.nickname,
            multi_win: user.multiWin,
            multi_lose: user.multiLose,
            avg_accuracy: user.avgAccuracy,
            character: user.characterImg,
          }),
        });
        setTimeout(resolve, 100);
      });

      setSelectedRoom(room);
    } catch (error) {
      console.error('Error joining room:', error);
    }
  };

  // 방 나가기 처리
  const handleRoomExit = () => {
    setSelectedRoom(null);
    if (stompClient) {
      stompClient.publish({
        destination: '/game/list',
        body: JSON.stringify({ type: 'MULTI' }),
      });
    }
  };

  // 페이지 변경 처리
  const handlePageChange = (direction) => {
    if (direction === "prev" && currentPage > 1) {
      setCurrentPage((prev) => prev - 1);
    } else if (
      direction === "next" &&
      currentPage < Math.ceil(rooms.length / roomsPerPage)
    ) {
      setCurrentPage((prev) => prev + 1);
    }
  };

  // 유저 정보 로딩
  useEffect(() => {
    if (!user && loginId) {
      dispatch(getInfoUser(loginId));
    }
  }, [dispatch, user, loginId]);

  const currentRooms = rooms.slice(
    (currentPage - 1) * roomsPerPage,
    currentPage * roomsPerPage
  );

  const renderJoinButton = (room) => {
    const playerCount = Object.keys(room.players || {}).length;
    
    if (room.status !== 'WAIT' || playerCount >= 2) {
      return (
        <button className="join-button" disabled>
          입장불가
        </button>
      );
    }

    return (
      <button className="join-button" onClick={() => handleJoinRoom(room)}>
        참가하기
      </button>
    );
  };

  if (loading) {
    return <div className="multiplay-page">로딩 중...</div>;
  }

  return (
    <div className="multiplay-page">
      {selectedRoom ? (
        <WaitingRoom
          roomInfo={selectedRoom}
          user={user}
          characterImages={characterImages}
          onExit={handleRoomExit}
        />
      ) : (
        <>
          <BackButton onClick={() => navigate(-1)} />
          
          <div className="multiplay-content">
            {/* 왼쪽 캐릭터 패널 */}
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
                <div className="record-info">
                  <div className="stat-item">
                    <p>전적: {user?.multiWin}승 {user?.multiLose}패</p>
                  </div>
                </div>
                <div className="accuracy-info">
                  <div className="stat-item">
                    <p>평균 정확도: {user?.avgAccuracy}%</p>
                  </div>
                </div>
              </div>
            </div>

            {/* 오른쪽 컨텐츠 */}
            <div className="right-content">
              <button
                className="create-room-button"
                onClick={() => setShowCreateModal(true)}
              >
                방 만들기
              </button>

              <div className="room-list-container">
                {currentRooms.map((room) => (
                  <div key={room.roomId} className="room-list-item">
                    <div className="room-title">{room.title || "제목 없음"}</div>
                    <div className="room-players">
                      {Object.keys(room.players || {}).map((nickname) => (
                        <span key={nickname} className="player-nickname">
                          {nickname}
                          {room.players[nickname].grant === "MANAGER" && " (방장)"}
                        </span>
                      ))}
                      <span className="player-count">
                        ({Object.keys(room.players || {}).length}/2)
                      </span>
                    </div>
                    <div className="room-status">
                      {room.status === "WAIT" ? "대기중" : "게임중"}
                    </div>
                  </div>
                ))}

                <div className="pagination">
                  <button className="page-button" onClick={() => handlePageChange("prev")} disabled={currentPage === 1}>
                    이전
                  </button>
                  <span className="page-info">
                    {currentPage} / {Math.ceil(rooms.length / roomsPerPage)}
                  </span>
                  <button className="page-button" onClick={() => handlePageChange("next")} disabled={currentPage >= Math.ceil(rooms.length / roomsPerPage)}>
                    다음
                  </button>
                </div>
              </div>
            </div>
          </div>

          {showCreateModal && (
            <div className="modal-overlay">
              <div className="modal-content">
                <h2>방 만들기</h2>
                <input
                  type="text"
                  value={roomTitle}
                  onChange={(e) => setRoomTitle(e.target.value)}
                  placeholder="방 제목을 입력하세요"
                  className="room-title-input"
                />
                <div className="modal-buttons">
                  <button onClick={createRoom}>생성</button>
                  <button onClick={() => {
                    setShowCreateModal(false);
                    setRoomTitle("");
                  }}>
                    취소
                  </button>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default MultiPlayPage;