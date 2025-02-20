import "./MultiPlayPage.css";
import BackButton from "../../../commons/button/BackButton";
import { useState, useEffect } from "react";
import { useSelector, useDispatch } from "react-redux";
import { useNavigate } from "react-router-dom";
import { getInfoUser } from "../../auth/authSlice";
import axios from "axios";
import { api } from "../../../commons/api/api.js";

import { getStompClient } from "../../../middleware/websocketMiddleware";

import change from "../../../assets/images/change.png";
import man1 from "../../../assets/images/character/man1.png";
import man2 from "../../../assets/images/character/man2.png";
import man3 from "../../../assets/images/character/man3.png";
import woman1 from "../../../assets/images/character/woman1.png";
import woman2 from "../../../assets/images/character/woman2.png";
import woman3 from "../../../assets/images/character/woman3.png";
import roomButton1 from "../../../assets/images/multi-room/room-button1.png";
import roomButton2 from "../../../assets/images/multi-room/room-button2.png";
import roomButton3 from "../../../assets/images/multi-room/room-button3.png";
import challengeButton from "../../../assets/images/multi-room/challenge_icon.png";
import leftCursor from "../../../assets/images/multi-room/left-cursor.png";
import rightCursor from "../../../assets/images/multi-room/right-cursor.png";
import buttonClickSound from "../../../assets/audio/buttons/button-click.wav";

//배포 환경에서 이미지 출력을 위한 환경변수
const API_URL = import.meta.env.VITE_API_URL;

const MultiPlayPage = () => {
  const [rooms, setRooms] = useState([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showMatchingModal, setShowMatchingModal] = useState(false);
  const [showNullModal, setShowNullModal] = useState(false);
  const [roomTitle, setRoomTitle] = useState("");
  const [characterImage, setCharacterImage] = useState(null);
  const roomsPerPage = 5;

  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { user, loginId, loading } = useSelector((state) => state.auth);
  const isConnected = useSelector((state) => state.websocket.isConnected); // ✅ WebSocket 연결 상태 확인

  // 🔥 캐릭터 이미지 매핑 (character_img 값에 따라 다른 이미지 선택)
  const characterImages = {
    1: man1,
    2: man2,
    3: man3,
    4: woman1,
    5: woman2,
    6: woman3,
  };

  useEffect(() => {
    setCharacterImage(characterImages[user?.characterImg]);
  }, [user?.characterImg]);

  // WebSocket 설정
  const stompClient = getStompClient();

  // 방 목록 요청 및 WebSocket 구독
  useEffect(() => {
    if (!user?.nickname || !stompClient) return;

    console.log("WebSocket 연결 설정:", user.nickname);

    const listSubscription = stompClient.subscribe("/topic/list", (message) => {
      const data = JSON.parse(message.body);
      console.log("Received room list:", data);
      if (Array.isArray(data.list)) {
        setRooms(data.list.filter((room) => room.status === "WAIT"));
      }
    });

    const matchingSub = stompClient.subscribe(
      `/topic/${user.nickname}/matching`,
      (message) => {
        const data = JSON.parse(message.body);
        console.log("Matching Received room id:", data);
        if (data.roomid) {
          joinRoom(data.roomid);
        } else {
          setShowNullModal(true);
          console.log("방 없음 모달 실행");
        }
      }
    );

    stompClient.publish({
      destination: "/game/list",
      body: JSON.stringify({ type: "MULTI" }),
    });

    return () => {
      listSubscription.unsubscribe();
      matchingSub.unsubscribe();
    };
  }, [user?.nickname, stompClient, showMatchingModal]);

  // 유저 정보 로딩
  useEffect(() => {
    if (!user && loginId) {
      dispatch(getInfoUser(loginId));
    }
  }, [dispatch, user, loginId]);

  // 방 생성
  const createRoom = async () => {
    if (!stompClient) return console.log("WebSocket not connected");

    try {
      const { data } = await api.get("/room/generate");
      const roomId = data.roomId;

      stompClient.publish({
        destination: "/game/solo/generate",
        body: JSON.stringify({
          roomid: roomId,
          nickname: user.nickname,
          userid: user.userId,
          difficulty: 2,
          type: "MULTI",
          title: roomTitle || "제목 없음",
        }),
      });

      setShowCreateModal(false);

      navigate("/multi-wait", {
        state: {
          roomId: roomId,
          flag: true,
        },
      });
    } catch (error) {
      console.error("Error creating room:", error);
    }
  };

  // 방 참가
  const joinRoom = async (roomId) => {
    if (!stompClient) return console.log("WebSocket not connected");

    try {
      stompClient.publish({
        destination: "/game/join",
        body: JSON.stringify({
          roomid: roomId,
          nickname: user.nickname,
          userid: user.userId,
          type: "MULTI",
        }),
      });

      navigate("/multi-wait", {
        state: {
          roomId: roomId,
          flag: false,
        },
      });
    } catch (error) {
      console.error("Error joining room:", error);
    }
  };

  useEffect(() => {
    if (!stompClient || !isConnected) return;
    console.log("isconnected: ", isConnected);
    stompClient.publish({
      destination: "/game/solo/remove",
      body: JSON.stringify({
        nickname: user?.nickname,
      }),
    });
  }, [isConnected]);

  const onQuickMatching = () => {
    stompClient.publish({
      destination: "/game/solo/quick-match",
    });
  };

  const onMoveStageMode = () => {
    navigate("/stage-mode");
  };

  const onPlayChallenge = async () => {
    if (!isConnected || !stompClient) {
      console.error("❌ WebSocket 연결이 되어있지 않습니다.");
      return;
    }

    if (!user.nickname) {
      console.error(
        "❌ 닉네임을 가져올 수 없습니다. 로그인 상태를 확인하세요."
      );
      return;
    }

    if (!stompClient) return console.log("WebSocket not connected");

    try {
      const { data } = await api.get("/room/generate");
      const roomId = data.roomId;

      if (roomId && isConnected) {
        stompClient.publish({
          destination: "/game/solo/generate",
          body: JSON.stringify({
            roomid: roomId,
            nickname: user.nickname,
            difficulty: 4,
            type: "STAGE",
          }),
        });
        console.log(`Published to /game/solo/join with roomId: ${roomId}`);

        navigate("/challenge-mode", {
          state: {
            roomId,
            nickname: user.nickname,
            type: "STAGE",
            difficulty: 4,
          },
        });
      } else {
        console.error("❌ WebSocket 연결이 되어있지 않습니다.");
      }
    } catch (error) {
      console.error("Error creating room:", error);
    }
  };

  // 페이지 변경 처리
  const handlePageChange = (direction) => {
    setCurrentPage((prev) =>
      direction === "prev"
        ? Math.max(1, prev - 1)
        : Math.min(prev + 1, Math.ceil(rooms.length / roomsPerPage))
    );
  };

  // 현재 페이지의 방 목록
  const currentRooms = rooms.slice(
    (currentPage - 1) * roomsPerPage,
    currentPage * roomsPerPage
  );

  const playButtonSound = () => {
    const audio = new Audio(buttonClickSound);
    audio.play();
  };

  if (loading) return <div className="multiplay-page">로딩 중...</div>;

  return (
    <div className="multiplay-page">
      <BackButton locate="main" />

      <div className="multiplay-content-wrapper">
        <div className="multiplay-character-panel">
          <div className="multiplay-character-image">
            <img src={characterImage} alt="Character" />
            <hr />
            <p className="rank-text">랭크</p>
            <img
                src={`${API_URL}/images${user?.tier}`}
                alt="tier"
                className="multipage-tier-img"
              />
              <hr />
          </div>
          <div className="multiplay-character-info">
            <p className="my-profile-text">내 정보</p>
            <div className="multiplay-grade-info">
              <span className="multiplay-nickname">{user?.nickname}</span>
            </div>
            <div className="multiplay-stats">
              <p>랭크 포인트: {user?.multiPoint}point</p>
              <p>
                전적: {user?.multiWin}승 {user?.multiLose}패
              </p>
              <p>평균 정확도: {user?.avgAccuracy}%</p>
            </div>
          </div>
        </div>
        <div className="multiplay-right-content">
          <div className="multiplay-room-buttons">
            <div
              className="multiplay-room-button"
              onClick={() => onMoveStageMode()}
            >
              <img src={roomButton2} alt="스테이지 모드" />
              <span>스테이지 모드</span>
            </div>
            <div
              className="multiplay-room-button"
              onClick={() => onPlayChallenge()}
            >
              <img src={challengeButton} alt="챌린지 모드" />
              <span>챌린지 모드</span>
            </div>
            <div
              className="multiplay-room-button"
              onClick={() => onQuickMatching()}
            >
              <img src={roomButton1} alt="quick join" />
              <span>빠른입장</span>
            </div>
            <div
              className="multiplay-room-button"
              onClick={() => setShowCreateModal(true)}
            >
              <img src={roomButton3} alt="enter room" />
              <span>방 만들기</span>
            </div>
          </div>

          <div className="multiplay-room-list-container">
            <div className="multiplay-room-list">
              {currentRooms.map((room, index) => (
                <div
                  key={room.roomId}
                  className="multiplay-room-list-item clickable"
                  onClick={() => {
                    if (
                      room.status === "WAIT" &&
                      Object.keys(room.players || {}).length < 2
                    ) {
                      joinRoom(room.roomId);
                    }
                  }}
                >
                  <div className="room-number">
                    {(currentPage - 1) * roomsPerPage + index + 1}
                  </div>
                  <div>{room.title || "제목 없음"}</div>

                  <div className="multiplay-room-players">
                    <span className="multiplay-player-count">
                      ({Object.keys(room.players || {}).length}/2)
                    </span>
                    <div className="players-hover-info">
                      {Object.keys(room.players || {}).map((nickname) => (
                        <div key={nickname} className="player-info">
                          {nickname}
                          {room.players[nickname].grant === "MANAGER" &&
                            " (방장)"}
                        </div>
                      ))}
                    </div>
                  </div>
                  <div>
                    {room.status !== "WAIT"
                      ? "게임중"
                      : Object.keys(room.players || {}).length >= 2
                      ? "가득참"
                      : "대기중"}
                  </div>
                </div>
              ))}
            </div>

            <div className="multiplay-pagination">
              <img
                src={leftCursor}
                alt="previous"
                className="multiplay-cursor-button"
                onClick={() => handlePageChange("prev")}
                style={{
                  opacity: currentPage === 1 ? 0.5 : 1,
                  cursor: "pointer",
                }}
              />
              <span className="multiplay-page-info">
                {currentPage} / {Math.ceil(rooms.length / roomsPerPage)}
              </span>
              <img
                src={rightCursor}
                alt="next"
                className="multiplay-cursor-button"
                onClick={() => handlePageChange("next")}
                style={{
                  opacity:
                    currentPage >= Math.ceil(rooms.length / roomsPerPage)
                      ? 0.5
                      : 1,
                  cursor: "pointer",
                }}
              />
            </div>
          </div>
        </div>
      </div>

      {showCreateModal && (
        <div className="multiplay-modal-overlay">
          <div className="multiplay-modal-content">
            <h2 className="multiplay-modal-title">방 만들기</h2>
            <input
              type="text"
              value={roomTitle}
              onChange={(e) => setRoomTitle(e.target.value)}
              placeholder="방 제목을 입력하세요"
              className="multiplay-room-title-input"
            />
            <div className="multiplay-modal-buttons">
              <button className="multiplay-modal-button" onClick={createRoom}>
                생성
              </button>
              <button
                className="multiplay-modal-button"
                onClick={() => {
                  setShowCreateModal(false);
                  setRoomTitle("");
                }}
              >
                취소
              </button>
            </div>
          </div>
        </div>
      )}

      {showMatchingModal && (
        <div className="multiplay-modal-overlay">
          <div className="multiplay-modal-content">
            <h2 className="multiplay-modal-title">빠른 입장</h2>
            <p>입장할 수 있는 방을 찾았습니다!</p>
            <p>잠시만 기다려 주세요!!</p>
          </div>
        </div>
      )}

      {showNullModal && (
        <div className="multiplay-modal-overlay">
          <div className="multiplay-modal-content">
            <h2 className="multiplay-modal-title">빠른 입장</h2>
            <p>입장할 수 있는 방이 없습니다...</p>
            <div className="multiplay-modal-buttons">
              <button className="multiplay-modal-button" onClick={createRoom}>
                생성
              </button>
              <button
                className="multiplay-modal-button"
                onClick={() => {
                  setShowNullModal(false);
                  setRoomTitle("");
                }}
              >
                취소
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default MultiPlayPage;
