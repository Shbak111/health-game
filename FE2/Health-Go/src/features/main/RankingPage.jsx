import './RankingPage.css';
import BackButton from '../../commons/button/BackButton';
import buttonSound from '../../assets/audio/buttons/buttonSwitch.mp3';
import { useState, useEffect } from 'react';
import { getDamageRanking, getMultiWinRanking } from '../../commons/api/api';
import man1 from '../../assets/images/character/man1.png';
import man2 from '../../assets/images/character/man2.png';
import man3 from '../../assets/images/character/man3.png';
import woman1 from '../../assets/images/character/woman1.png';
import woman2 from '../../assets/images/character/woman2.png';
import woman3 from '../../assets/images/character/woman3.png';

const RankingPage = () => {
  const [challengeRanking, setChallengeRanking] = useState([]);
  const [multiplayerRanking, setMultiplayerRanking] = useState([]);
  const [challengePage, setChallengePage] = useState(0);
  const [multiplayerPage, setMultiplayerPage] = useState(0);
  const [isLoading, setIsLoading] = useState(true);

  


  useEffect(() => {
    const fetchRankings = async () => {
      try {
        const [damageData, multiWinData] = await Promise.all([
          getDamageRanking(),
          getMultiWinRanking()
        ]);

        setChallengeRanking(
          damageData.map((player, index) => {
            // 캐릭터 이미지 매핑
            const characterImages = {
              1: man1,
              2: man2,
              3: man3,
              4: woman1,
              5: woman2,
              6: woman3,
            };
            
            return {
              rank: index + 1,
              name: player.nickname,
              score: player.damage_sum || 0,
              characterImg: characterImages[player.characterImg] || man1 // 기본값으로 man1 설정
            };
          })
        );

        setMultiplayerRanking(
          multiWinData.map((player, index) => ({
            rank: index + 1,
            name: player.nickname,
            tier: player.tier,
            point: player.multi_point || 0
          }))
        );
        
      } catch (error) {
        console.error("❌ 랭킹 데이터 로딩 실패:", error);
      } finally {
        setIsLoading(false);
      }
    };

    fetchRankings();
  }, []);

  // 한 페이지당 나오는 랭킹 개수
  const itemsPerPage = 5;

  // 전체 페이지 개수
  const challengeTotalPages = Math.ceil(challengeRanking.length / itemsPerPage);
  const multiplayerTotalPages = Math.ceil(multiplayerRanking.length / itemsPerPage);

  // 페이지에 보여지는 랭킹 인덱스
  const challengeDisplayed = challengeRanking.slice(
    challengePage * itemsPerPage,
    (challengePage + 1) * itemsPerPage
  );

  const multiplayerDisplayed = multiplayerRanking.slice(
    multiplayerPage * itemsPerPage,
    (multiplayerPage + 1) * itemsPerPage
  );

  // 버튼 클릭 효과음 재생 함수
  const playButtonSound = () => {
    const audio = new Audio(buttonSound);
    audio.play();
  };

  // 페이지 변경 함수들
  const handleChallengePage = (newPage) => {
    playButtonSound();
    setChallengePage(newPage);
  };

  const handleMultiplayerPage = (newPage) => {
    playButtonSound();
    setMultiplayerPage(newPage);
  };

  if (isLoading) {
    return <div className="rankingpage-container">로딩 중...</div>;
  }

  return (
    <div className="rankingpage-container">
      <BackButton locate="main" />
      <div className="ranking-title">
        <p>랭킹</p>
      </div>
      <div className="ranking-tables">
        {/* 챌린지 모드 랭킹 */}
        <div className="ranking-section">
          <h2>챌린지 모드</h2>
          <div className="podium-container">
            {challengeRanking.slice(0, 3).map((player, index) => {
              const order = [1, 0, 2];  // [2등, 1등, 3등] 순서
              const position = order[index];
              const rankClass = `podium-${index + 1}`;
              
              return (
                <div key={player.rank} className="podium-item" style={{order: position}}>
                  {/* 2등과 3등의 클래스를 다르게 지정 */}
                  {position === 0 && <div className="podium-rank-second">2</div>}
                  {position === 2 && <div className="podium-rank-third">3</div>}
                  {position === 1 && <div className="crown">👑</div>}
                  <div className={`podium-bar ${rankClass}`}>
                    <div className="player-circle">
                      <img 
                        src={player.characterImg}
                        alt="character"
                        className="podium-character-icon"
                      />
                    </div>
                  </div>
                  <div className="podium-name">@{player.name}</div>
                  <div className={`podium-score-${position === 1 ? 'first' : position === 0 ? 'second' : 'third'}`}>
                    {player.score?.toLocaleString()}
                  </div>
                </div>
              );
            })}
          </div>
          <table>
            <thead>
              <tr>
                <th>순위</th>
                <th>닉네임</th>
                <th>누적 딜량</th>
              </tr>
            </thead>
            <tbody>
              {challengeDisplayed.length > 0 && challengeDisplayed.map((player) => (
                <tr key={player.rank}>
                  <td>{player.rank}</td>
                  <td>{player.name}</td>
                  <td>{player.score?.toLocaleString() || "0"}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="pagination">
            <button 
              onClick={() => handleChallengePage(Math.max(challengePage - 1, 0))} 
              disabled={challengePage === 0}
            >
              ◀
            </button>
            <span>{challengePage + 1} / {challengeTotalPages}</span>
            <button 
              onClick={() => handleChallengePage(Math.min(challengePage + 1, challengeTotalPages - 1))} 
              disabled={challengePage === challengeTotalPages - 1}
            >
              ▶
            </button>
          </div>
        </div>

        {/* 멀티 플레이 랭킹 */}
        <div className="ranking-section">
          <h2>멀티 플레이</h2>
          <div className="podium-container">
            {multiplayerRanking.slice(0, 3).map((player, index) => {
              const order = [1, 0, 2];  // [2등, 1등, 3등] 순서
              const position = order[index];
              const rankClass = `podium-${index + 1}`;
              
              return (
                <div key={player.rank} className="podium-item" style={{order: position}}>
                  {/* 2등과 3등의 클래스를 다르게 지정 */}
                  {position === 0 && <div className="podium-rank-second">2</div>}
                  {position === 2 && <div className="podium-rank-third">3</div>}
                  {position === 1 && <div className="crown">👑</div>}
                  <div className={`podium-bar ${rankClass}`}>
                    <div className="player-circle">
                      <img 
                        src={`http://localhost:8080${player.tier}`}
                        alt="tier"
                        className="podium-tier-icon"
                      />
                    </div>
                  </div>
                  <div className="podium-name">@{player.name}</div>
                  <div className={`podium-score-${position === 1 ? 'first' : position === 0 ? 'second' : 'third'}`}>
                    {player.point?.toLocaleString()}
                  </div>
                </div>
              );
            })}
          </div>
          <table>
            <thead>
              <tr>
                <th>순위</th>
                <th>닉네임</th>
                <th>포인트</th>
              </tr>
            </thead>
            <tbody>
              {multiplayerDisplayed.length > 0 && multiplayerDisplayed.map((player) => (
                <tr key={player.rank}>
                  <td>{player.rank}</td>
                  <td>
                    <img 
                      src={`http://localhost:8080${player.tier}`}
                      alt="tier" 
                      className="tier-icon"
                    />
                    {player.name}
                  </td>
                  <td>{player.point?.toLocaleString() || "0"}</td> {/* ✅ 안전하게 처리 */}
                </tr>
              ))}
            </tbody>
          </table>
          <div className="pagination">
            <button 
              onClick={() => handleMultiplayerPage(Math.max(multiplayerPage - 1, 0))} 
              disabled={multiplayerPage === 0}
            >
              ◀
            </button>
            <span>{multiplayerPage + 1} / {multiplayerTotalPages}</span>
            <button 
              onClick={() => handleMultiplayerPage(Math.min(multiplayerPage + 1, multiplayerTotalPages - 1))} 
              disabled={multiplayerPage === multiplayerTotalPages - 1}
            >
              ▶
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default RankingPage;
